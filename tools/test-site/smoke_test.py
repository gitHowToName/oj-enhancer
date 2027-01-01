#!/usr/bin/env python3
"""测试站自动化冒烟测试（可选工具，不参与脚本运行）。

流程：在随机端口启动测试站 → 用无头 Edge / Chrome 打开带 ?__inject=1 的页面
（测试站会把仓库里的 oj-enhancer.user.js 作为普通脚本注入）→ 检查 DOM 里
是否出现了对应的注入元素、以及验证码识别 / 提交后结果面板是否正常。
对照组页面（/other/*）必须不出现任何注入元素。

用法：
    python tools/test-site/smoke_test.py
    python tools/test-site/smoke_test.py --browser "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"

退出码 0 表示全部通过。依赖：本机有无头浏览器（Windows 通常自带 Edge），不需要第三方 Python 包。
"""

import argparse
import os
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import urllib.request
from http.server import ThreadingHTTPServer

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import serve as site  # noqa: E402

site.QUIET = True


def find_browser(explicit=None):
    if explicit:
        return explicit if os.path.isfile(explicit) else None
    candidates = []
    if sys.platform.startswith("win"):
        env = os.environ
        pf = env.get("ProgramFiles", r"C:\Program Files")
        pf86 = env.get("ProgramFiles(x86)", r"C:\Program Files (x86)")
        lad = env.get("LOCALAPPDATA", "")
        candidates = [
            os.path.join(pf86, r"Microsoft\Edge\Application\msedge.exe"),
            os.path.join(pf, r"Microsoft\Edge\Application\msedge.exe"),
            os.path.join(lad, r"Microsoft\Edge\Application\msedge.exe"),
            os.path.join(pf, r"Google\Chrome\Application\chrome.exe"),
            os.path.join(pf86, r"Google\Chrome\Application\chrome.exe"),
            os.path.join(lad, r"Google\Chrome\Application\chrome.exe"),
        ]
    else:
        import shutil as _shutil
        for name in ("msedge", "microsoft-edge", "google-chrome", "chromium", "chromium-browser"):
            found = _shutil.which(name)
            if found:
                candidates.append(found)
    for path in candidates:
        if path and os.path.isfile(path):
            return path
    return None


def dump_dom(browser, url, profile, budget):
    cmd = [
        browser, "--headless=new", "--disable-gpu", "--no-first-run",
        "--no-default-browser-check", "--disable-extensions",
        "--user-data-dir=" + profile,
        "--virtual-time-budget=%d" % budget,
        "--dump-dom", url,
    ]
    proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, timeout=120)
    return proc.stdout.decode("utf-8", errors="replace")


def main():
    parser = argparse.ArgumentParser(description="oj-enhancer 测试站自动化冒烟测试")
    parser.add_argument("--browser", default=None, help="指定浏览器可执行文件路径")
    args = parser.parse_args()

    browser = find_browser(args.browser)
    if not browser:
        print("跳过：没有找到无头浏览器（Edge / Chrome）。可用 --browser 显式指定路径。")
        return 2

    httpd = ThreadingHTTPServer(("127.0.0.1", 0), site.Handler)
    port = httpd.server_address[1]
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    base = "http://127.0.0.1:%d" % port
    profile = tempfile.mkdtemp(prefix="ojenh-smoke-")

    passed = 0
    failed = 0

    def check(cond, name, detail=""):
        nonlocal passed, failed
        if cond:
            passed += 1
            print("PASS  " + name)
        else:
            failed += 1
            print("FAIL  " + name + ("  " + detail if detail else ""))

    def attr(dom, name):
        m = re.search(re.escape(name) + r'="([^"]*)"', dom)
        return m.group(1) if m else ""

    try:
        # ---- OJ 页面：应注入对应功能 ----
        dom = dump_dom(browser, base + "/problemset.php?__inject=1", profile, 4000)
        check('id="oj-header-badge"' in dom, "problemset: 顶栏徽章已注入")
        check('id="oj-problem-search"' in dom, "problemset: 题单搜索框已注入")
        check('id="oj-intro-overlay"' in dom, "problemset: 首次访问弹出功能介绍")

        dom = dump_dom(browser, base + "/problem.php?cid=1&pid=2&__inject=1", profile, 4000)
        check('id="oj-quick-submit"' in dom, "problem: 快速提交按钮已注入")
        check("上一题" in dom and "下一题" in dom, "problem: 上一题/下一题按钮已注入")

        dom = dump_dom(browser, base + "/submitpage.php?cid=1&pid=0&__inject=1", profile, 4000)
        check('id="oj-enhanced-toggle"' in dom, "submitpage: 增强编辑区入口已注入")
        check('id="oj-editor-resizer"' in dom, "submitpage: 编辑器拖拽手柄已注入")

        # ---- 验证码识别：OCR 填进输入框的值应与服务器当前验证码一致 ----
        dom = dump_dom(browser, base + "/submitpage.php?cid=1&pid=0&__inject=1&__probe=vcode", profile, 12000)
        filled = attr(dom, "data-probe-vcode")
        with urllib.request.urlopen(base + "/api/vcode-peek", timeout=10) as resp:
            answer = resp.read().decode("utf-8").strip()
        check(bool(re.fullmatch(r"\d{4}", filled)) and filled == answer,
              "submitpage: 验证码自动识别结果正确", "填入=%r 答案=%r" % (filled, answer))

        # ---- 端到端提交：点提交 → 页内结果面板 → 模拟判题完成（AC）----
        dom = dump_dom(browser, base + "/submitpage.php?cid=1&pid=0&__inject=1&__probe=submit", profile, 18000)
        result = attr(dom, "data-probe-result")
        check("判题结果" in result and "正确" in result,
              "submitpage: 提交后页内出现判题结果面板（AC）", "probe=%r" % result[:120])

        # ---- 端到端提交 WA：应展开错误详情表格与得分 ----
        dom = dump_dom(browser, base + "/submitpage.php?cid=1&pid=0&__inject=1&__probe=submit_wa", profile, 18000)
        result = attr(dom, "data-probe-result")
        check("答案错误" in result and "得分：66" in result and "Expected" in result,
              "submitpage: 非 AC 时自动展开错误表格与得分（WA）", "probe=%r" % result[:160])

        # ---- 状态页自动刷新开关 ----
        dom = dump_dom(browser, base + "/status.php?pending=1&__inject=1", profile, 4000)
        check('id="oj-auto-refresh"' in dom, "status: 自动刷新按钮已注入")

        # ---- 错误详情页美化 ----
        dom = dump_dom(browser, base + "/reinfo.php?sid=1&__inject=1", profile, 4000)
        check('class="ojerr"' in dom and "得分" in dom, "reinfo: 错误信息已美化成表格")
        check('class="diff"' in dom and "Expected" in dom and "Yours" in dom,
              "reinfo: Expected/Yours 对比表单独成表（不再并进测试点表）")

        # ---- 编译错误详情页：逐行美化且保留缩进 ----
        dom = dump_dom(browser, base + "/ceinfo.php?sid=1&__inject=1", profile, 4000)
        check('class="ojerr"' in dom and 'class="raw"' in dom and "was not declared" in dom,
              "ceinfo: 编译错误逐行渲染并保留缩进样式")

        # ---- 登录页（普通页面也应识别）----
        dom = dump_dom(browser, base + "/loginpage.php?__inject=1", profile, 4000)
        check('id="oj-header-badge"' in dom, "loginpage: 已识别的站点在登录页也注入徽章")

        # ---- 对照组页面：不应注入任何元素 ----
        for path, label in [("/other/plain.html", "普通网页"), ("/other/weak.html", "弱特征页"),
                            ("/other/source-view.html", "源码查看页")]:
            dom = dump_dom(browser, base + path + "?__inject=1", profile, 4000)
            clean = ('id="oj-header-badge"' not in dom and 'id="oj-problem-search"' not in dom
                     and 'id="oj-enhanced-toggle"' not in dom and 'id="oj-quick-submit"' not in dom)
            check(clean, "对照组 %s: 未注入插件" % label)
    except subprocess.TimeoutExpired:
        print("FAIL  浏览器运行超时")
        failed += 1
    finally:
        httpd.shutdown()
        httpd.server_close()
        shutil.rmtree(profile, ignore_errors=True)

    print("\n总计：通过 %d，失败 %d" % (passed, failed))
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
