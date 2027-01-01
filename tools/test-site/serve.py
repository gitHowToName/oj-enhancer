#!/usr/bin/env python3
"""oj-enhancer 本地测试站：一个只在本机运行的迷你 HUSTOJ。

用途：在没有真实 OJ 账号 / 不方便在真实 OJ 上反复提交的情况下，完整验证
oj-enhancer 的页面识别、题单搜索、快速提交、提交页增强、草稿、验证码识别、
页内判题结果、报错表格、状态页自动刷新、更新检查与误判防护等功能。

特点：
- 只用 Python 标准库（http.server），不装任何第三方包；数据全在内存，不写磁盘、不联网。
- 页面文件名、路由、DOM 结构、验证码图像几何都与真实 HUSTOJ 对齐。
- 任何页面加 ?__inject=1 即把仓库里的 oj-enhancer.user.js 作为普通脚本注入，
  没装油猴也能测试（脚本不依赖油猴 API）；已装油猴时直接开页面即可。

用法：
    python tools/test-site/serve.py            # 默认 http://127.0.0.1:8765/
    python tools/test-site/serve.py --port 9000 --open
"""

import argparse
import json
import os
import sys
import time
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, quote, urlsplit

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import pages            # noqa: E402
import state as appstate  # noqa: E402
import vcode            # noqa: E402

REPO_DIR = os.path.normpath(os.path.join(HERE, "..", ".."))
USERSCRIPT_PATH = os.path.join(REPO_DIR, "oj-enhancer.user.js")
STYLE_PATH = os.path.join(HERE, "style.css")

STATE = appstate.State()

# 供 smoke_test.py 静默请求日志用；正常启动时为 False（打印访问日志）
QUIET = False

CONTENT_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".png": "image/png",
    ".txt": "text/plain; charset=utf-8",
}


def read_file(path):
    with open(path, "rb") as fh:
        return fh.read()


# 仅用于自动化冒烟测试（serve.py 自带 smoke_test.py）的探针：
# 页面加载后把脚本注入的结果写回 DOM 属性，--dump-dom 即可断言。
# 普通手动测试不需要它们，加 ?__probe=... 才会插入。
PROBE_SCRIPTS = {
    "vcode": (
        "(function(){"
        "var tries=0;"
        "function check(){"
        "tries++;"
        "var i=document.querySelector('input[name=\"vcode\"]');"
        "var v=i?i.value:'';"
        "if(!v && tries<60){setTimeout(check,200);return;}"
        "document.documentElement.setAttribute('data-probe-vcode', i?i.value:'NOINPUT');"
        "}"
        "setTimeout(check,1000);})();"
    ),
    "submit": (
        "(function(){"
        "setTimeout(function(){var b=document.getElementById('Submit');if(b)b.click();},1800);"
        "setTimeout(function(){"
        "var p=document.getElementById('oj-result-panel');"
        "var t=p?p.textContent.replace(/\\s+/g,' ').trim():'NO-PANEL';"
        "document.documentElement.setAttribute('data-probe-result',t);"
        "},10500);})();"
    ),
    "submit_wa": (
        "(function(){"
        "setTimeout(function(){"
        "var code='// expect: WA\\n#include <iostream>\\nint main(){return 0;}';"
        "var ta=document.getElementById('source');"
        "if(ta){ta.value=code;ta.dispatchEvent(new Event('input',{bubbles:true}));}"
        "var area=document.getElementById('oj-enhanced-textarea');if(area)area.value=code;"
        "var b=document.getElementById('Submit');if(b)b.click();"
        "},1800);"
        "setTimeout(function(){"
        "var p=document.getElementById('oj-result-panel');"
        "var t=p?p.textContent.replace(/\\s+/g,' ').trim():'NO-PANEL';"
        "document.documentElement.setAttribute('data-probe-result',t);"
        "},10500);})();"
    ),
}


class Handler(BaseHTTPRequestHandler):
    server_version = "OJTestSite/1.0"
    protocol_version = "HTTP/1.1"

    # ---------- 基础工具 ----------
    def log_message(self, fmt, *args):
        if QUIET:
            return
        sys.stderr.write("[%s] %s\n" % (time.strftime("%H:%M:%S"), fmt % args))

    def _send(self, status, body, ctype, extra_headers=None):
        if isinstance(body, str):
            body = body.encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        for key, value in (extra_headers or {}).items():
            self.send_header(key, value)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def _html(self, status, text, query):
        if query.get("__inject") == ["1"] and "/oj-enhancer.user.js" not in text:
            tag = '<script src="/oj-enhancer.user.js"></script>\n'
            if "</body>" in text:
                text = text.replace("</body>", tag + "</body>", 1)
            else:
                text += tag
        probe = query.get("__probe", [""])[0]
        if probe in PROBE_SCRIPTS:
            tag = "<script>" + PROBE_SCRIPTS[probe] + "</script>\n"
            if "</body>" in text:
                text = text.replace("</body>", tag + "</body>", 1)
            else:
                text += tag
        self._send(status, text, "text/html; charset=utf-8")

    def _json(self, obj, status=200):
        self._send(status, json.dumps(obj, ensure_ascii=False), "application/json; charset=utf-8")

    def _redirect(self, location, extra_headers=None):
        headers = {"Location": location}
        headers.update(extra_headers or {})
        self.send_response(302)
        for key, value in headers.items():
            self.send_header(key, value)
        self.send_header("Content-Length", "0")
        self.end_headers()

    def _not_found(self):
        self._send(404, "<!DOCTYPE html><meta charset=\"utf-8\"><h1>404</h1>"
                        "<p>测试站没有这个地址，<a href=\"/guide.html\">回到测试指引</a>。</p>",
                   "text/html; charset=utf-8")

    def _query(self):
        return parse_qs(urlsplit(self.path).query, keep_blank_values=True)

    def _first(self, query, key, default=""):
        values = query.get(key)
        return values[0] if values else default

    def _int(self, query, key, default=0):
        try:
            return int(self._first(query, key, str(default)))
        except (TypeError, ValueError):
            return default

    def _base_url(self):
        host = self.headers.get("Host") or ("127.0.0.1:%d" % self.server.server_address[1])
        return "http://" + host

    # ---------- GET ----------
    def do_GET(self):
        parts = urlsplit(self.path)
        path = parts.path
        query = self._query()

        if path == "/":
            self._redirect("/problemset.php")
        elif path == "/problemset.php":
            self._html(200, pages.problemset_page(), query)
        elif path == "/problem.php":
            self._html(200, pages.problem_page(self._int(query, "pid", 0)), query)
        elif path == "/submitpage.php":
            notice = ""
            if self._first(query, "err") == "vcode":
                notice = "上次提交的验证码不正确，请重新输入。"
            self._html(200, pages.submit_page(self._int(query, "pid", 0), STATE.vcode_check, notice), query)
        elif path == "/vcode.php":
            mode = "alpha" if self._first(query, "mode") == "alpha" else "digits"
            code = vcode.new_code(mode)
            png, code = vcode.render(code, mode)
            STATE.set_vcode(code, mode)
            self._send(200, png, "image/png")
        elif path == "/status-ajax.php":
            sid = self._int(query, "solution_id", 0)
            res = STATE.poll(sid)
            if res is None:
                res = (0, 0, 0)
            self._send(200, "%d,%d,%d" % res, "text/plain; charset=utf-8")
        elif path == "/status.php":
            demo_req = self._first(query, "pending") == "1"
            demo_running = STATE.demo_pending() if demo_req else False
            self._html(200, pages.status_page(STATE.list_recent(), demo_running, demo_req), query)
        elif path in ("/reinfo.php", "/ceinfo.php"):
            sid = self._first(query, "sid", "1")
            sub = STATE.get(sid) if sid.isdigit() else None
            kind = "ceinfo" if path == "/ceinfo.php" else "reinfo"
            self._html(200, pages.error_page(kind, sid, sub), query)
        elif path == "/loginpage.php":
            self._html(200, pages.login_page(self._cookie_value("ojtest_user")), query)
        elif path == "/login.php":
            self._redirect("/loginpage.php")
        elif path == "/ranklist.php":
            self._html(200, pages.ranklist_page(), query)
        elif path == "/contest.php":
            self._html(200, pages.contest_page(), query)
        elif path == "/csrf.php":
            self._send(200, "ojtest-csrf-token", "text/plain; charset=utf-8")
        elif path == "/guide.html":
            self._html(200, pages.guide_page(self._base_url()), query)
        elif path == "/other/plain.html":
            self._html(200, pages.other_plain_page(), query)
        elif path == "/other/weak.html":
            self._html(200, pages.other_weak_page(), query)
        elif path == "/other/source-view.html":
            self._html(200, pages.other_source_view_page(), query)
        elif path == "/template/bs3/css/style.css":
            self._send(200, read_file(STYLE_PATH), "text/css; charset=utf-8")
        elif path == "/oj-enhancer.user.js":
            self._send(200, read_file(USERSCRIPT_PATH), "text/javascript; charset=utf-8")
        elif path == "/update.json":
            # 测试用更新清单：版本号故意写高，用来验证「检查更新」提示与下载地址映射。
            # download 指向本机脚本副本（脚本只允许 https 或 localhost/127.0.0.1 的 http）。
            manifest = {
                "version": "99.0.0",
                "date": time.strftime("%Y-%m-%d"),
                "notes": "本地测试站提供的测试清单，仅用于验证「发现新版本」提示，不会真的替换你的脚本。",
                "download": self._base_url() + "/oj-enhancer.user.js",
            }
            self._send(200, json.dumps(manifest, ensure_ascii=False, indent=2), "application/json; charset=utf-8")
        elif path == "/api/vcode-peek":
            code, _mode = STATE.get_vcode()
            self._send(200, code or "（还没有生成验证码，请先打开提交页）", "text/plain; charset=utf-8")
        elif path == "/api/config":
            self._json({"vcode_check": STATE.vcode_check})
        else:
            self._not_found()

    # ---------- POST ----------
    def do_POST(self):
        parts = urlsplit(self.path)
        path = parts.path
        query = self._query()
        length = int(self.headers.get("Content-Length") or 0)
        raw = self.rfile.read(length).decode("utf-8", errors="replace") if length else ""

        if path == "/submit.php":
            form = parse_qs(raw, keep_blank_values=True)
            data = {k: v[0] if v else "" for k, v in form.items()}
            kind, payload = STATE.create_submission(
                data.get("cid", "1"), data.get("pid", "0"), data.get("language", "1"),
                data.get("source", ""), data.get("vcode", ""))
            is_ajax = "ajax" in query
            if is_ajax:
                if kind == "ok":
                    self._send(200, str(payload[0]), "text/plain; charset=utf-8")
                elif kind == "rate":
                    self._send(200, "0", "text/plain; charset=utf-8")
                else:
                    self._send(200, "验证码错误", "text/plain; charset=utf-8")
            else:
                if kind == "ok":
                    self._redirect("/status.php")
                else:
                    self._redirect("/submitpage.php?err=vcode")
        elif path == "/login.php":
            form = parse_qs(raw, keep_blank_values=True)
            user = (form.get("user_id") or [""])[0].strip() or "test"
            self._redirect("/problemset.php",
                           {"Set-Cookie": "ojtest_user=" + quote(user) + "; Path=/"})
        elif path == "/api/config":
            enabled = STATE.set_vcode_check(not STATE.vcode_check)
            self._json({"vcode_check": enabled})
        else:
            self._not_found()

    # ---------- 小工具 ----------
    def _cookie_value(self, key):
        raw = self.headers.get("Cookie") or ""
        for part in raw.split(";"):
            name, _, value = part.strip().partition("=")
            if name == key:
                return value
        return ""


def main(argv=None):
    parser = argparse.ArgumentParser(description="oj-enhancer 本地测试站（迷你 HUSTOJ，仅本机运行）")
    parser.add_argument("--port", type=int, default=8765, help="监听端口（默认 8765）")
    parser.add_argument("--host", default="127.0.0.1", help="监听地址（默认只监听本机 127.0.0.1）")
    parser.add_argument("--open", action="store_true", help="启动后自动打开默认浏览器")
    args = parser.parse_args(argv)

    try:
        vcode.load_templates()
    except Exception as exc:  # noqa: BLE001
        sys.stderr.write("[错误] 读取验证码模板失败：%s\n" % exc)
        return 1

    httpd = ThreadingHTTPServer((args.host, args.port), Handler)
    httpd.daemon_threads = True
    base = "http://%s:%d" % (args.host, args.port)
    print("=" * 62)
    print("  OJ 刷题增强器 本地测试站（迷你 HUSTOJ）")
    print("=" * 62)
    print("  首页 / 测试指引 : %s/guide.html" % base)
    print("  不装油猴直接试 : %s/problemset.php?__inject=1" % base)
    print("  更新检查测试源  : %s/update.json" % base)
    print("  按 Ctrl+C 停止；数据只保存在内存，重启即清空。")
    print("=" * 62)
    sys.stdout.flush()

    if args.open:
        try:
            webbrowser.open(base + "/guide.html")
        except Exception:
            pass
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\n已停止测试站。")
    finally:
        httpd.server_close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
