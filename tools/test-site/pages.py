"""测试站页面 HTML。

页面刻意模仿 HUSTOJ（bs3 模板）的结构与类名，让 oj-enhancer 的
页面识别、题单搜索、快速提交、提交页增强、判题结果面板、错误详情
表格等逻辑都能在本地被真实触发。
"""

import html

from state import RESULT_LABELS

PROBLEMS = [
    {
        "pid": 0, "id": "1000", "title": "A + B Problem", "source": "入门", "ac": 1234, "total": 2345,
        "desc": "输入两个整数 a 和 b，输出它们的和。",
        "input": "一行两个整数 a、b（-10^9 ≤ a, b ≤ 10^9）。",
        "output": "输出一个整数，表示 a + b 的值。",
        "sample_in": "1 2", "sample_out": "3",
    },
    {
        "pid": 1, "id": "1001", "title": "Hello, HUSTOJ", "source": "入门", "ac": 987, "total": 1201,
        "desc": "输出一行 Hello, HUSTOJ。",
        "input": "无输入。",
        "output": "输出 Hello, HUSTOJ。",
        "sample_in": "（无）", "sample_out": "Hello, HUSTOJ",
    },
    {
        "pid": 2, "id": "1002", "title": "数字反转", "source": "模拟", "ac": 654, "total": 1100,
        "desc": "输入一个非负整数，输出它各位数字反转后的结果。",
        "input": "一个非负整数 n（0 ≤ n ≤ 10^9）。",
        "output": "输出反转后的整数（去掉前导零）。",
        "sample_in": "1200", "sample_out": "21",
    },
    {
        "pid": 3, "id": "1003", "title": "区间求和", "source": "前缀和", "ac": 432, "total": 998,
        "desc": "给出长度为 n 的序列，多次询问区间 [l, r] 的元素之和。",
        "input": "第一行 n、q；第二行 n 个整数；接下来 q 行每行 l、r。",
        "output": "对每个询问输出一行，表示区间和。",
        "sample_in": "5 2\n1 2 3 4 5\n1 3\n2 5", "sample_out": "6\n14",
    },
    {
        "pid": 4, "id": "1004", "title": "走迷宫", "source": "搜索", "ac": 321, "total": 875,
        "desc": "在一个 n×m 的网格中从起点走到终点，求最少步数。",
        "input": "第一行 n、m；接下来 n 行每行一个长度为 m 的字符串。",
        "output": "输出最少步数，无法到达输出 -1。",
        "sample_in": "3 3\nS..\n.#.\n..E", "sample_out": "4",
    },
    {
        "pid": 5, "id": "1005", "title": "最长上升子序列", "source": "动态规划", "ac": 210, "total": 760,
        "desc": "求一个序列的最长严格上升子序列长度。",
        "input": "第一行 n；第二行 n 个整数。",
        "output": "输出最长上升子序列的长度。",
        "sample_in": "6\n1 3 2 4 6 5", "sample_out": "4",
    },
]

NAV_ITEMS = [
    ("problemset.php", "题目", "problemset"),
    ("status.php", "状态", "status"),
    ("submitpage.php", "提交", "submit"),
    ("ranklist.php", "排名", "ranklist"),
    ("contest.php", "比赛", "contest"),
]

SAMPLE_SOURCE = """// expect: AC    ← 测试站约定：改这里的值可切换模拟的评测结果（AC/WA/TLE/MLE/OLE/RE/CE/PE/WAIT/RATE）
#include <iostream>
using namespace std;

int main() {
    long long a, b;
    if (cin >> a >> b) cout << a + b << '\\n';
    return 0;
}
"""

DEFAULT_SOURCE = SAMPLE_SOURCE


def esc(text):
    return html.escape(str(text), quote=True)


def layout(title, body, active="", extra_script=""):
    nav = "".join(
        '<a class="item%s" href="%s">%s</a>' % (" active" if key == active else "", href, label)
        for href, label, key in NAV_ITEMS
    )
    return (
        "<!DOCTYPE html>\n<html lang=\"zh-CN\">\n<head>\n"
        "<meta charset=\"utf-8\">\n"
        "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n"
        "<title>" + esc(title) + " - OJ 测试站</title>\n"
        "<link rel=\"icon\" type=\"image/svg+xml\" href=\"/favicon.svg?v=2\">\n"
        "<link rel=\"stylesheet\" href=\"/template/bs3/css/style.css\">\n"
        "</head>\n<body>\n"
        "<div class=\"ui menu\" id=\"menu\">"
        "<a class=\"item brand\" href=\"problemset.php\">"
        "<img class=\"brand-icon\" src=\"/favicon.svg?v=2\" alt=\"\" width=\"24\" height=\"24\">OJ 测试站</a>"
        + nav +
        "<div class=\"right menu\"><a class=\"item\" href=\"loginpage.php\">登录</a></div>"
        "</div>\n"
        "<div class=\"ui container\">\n" + body + "\n</div>\n"
        + extra_script +
        "</body>\n</html>\n"
    )


def _find_problem(pid):
    for p in PROBLEMS:
        if p["pid"] == pid:
            return p
    return PROBLEMS[0]


# ==================== 题目列表 ====================
def problemset_page():
    rows = []
    for p in PROBLEMS:
        href = "problem.php?cid=1&pid=%d" % p["pid"]
        rows.append(
            "<tr><td><a href=\"%s\">%s</a></td><td><a href=\"%s\">%s</a></td>"
            "<td>%s</td><td>%d / %d</td></tr>"
            % (href, p["id"], href, esc(p["title"]), esc(p["source"]), p["ac"], p["total"])
        )
    body = (
        "<h2>题目列表</h2>\n"
        "<div class=\"note\">本页可验证：<b>题单搜索</b>（表格上方出现搜索框，输入关键字筛选题目；<code>Ctrl+F</code> 聚焦搜索框）、"
        "<b>顶栏徽章</b>（右上角盾牌 Logo + 版本印章，点击打开功能介绍）。</div>\n"
        "<table class=\"ui table\" id=\"problem-table\">\n"
        "<thead><tr><th>题号</th><th>标题</th><th>来源</th><th>通过 / 提交</th></tr></thead>\n"
        "<tbody>\n" + "\n".join(rows) + "\n</tbody>\n</table>\n"
        "<div class=\"note\">更多对照页面：<a href=\"/guide.html\">测试指引</a> · "
        "<a href=\"/other/plain.html\">普通网页（不应启用）</a> · "
        "<a href=\"/other/weak.html\">弱特征页（不应启用）</a> · "
        "<a href=\"/other/source-view.html\">源码查看页（不应启用）</a></div>"
    )
    return layout("题目列表", body, active="problemset")


# ==================== 题目页 ====================
def problem_page(pid):
    p = _find_problem(pid)
    body = (
        "<h2>%s. %s</h2>\n"
        "<div class=\"meta\">时间限制：1.0 s　内存限制：128 MB　来源：%s</div>\n"
        "<div class=\"statement\">\n"
        "<h3>题目描述</h3><p>%s</p>\n"
        "<h3>输入格式</h3><p>%s</p>\n"
        "<h3>输出格式</h3><p>%s</p>\n"
        "<h3>样例输入</h3><pre>%s</pre>\n"
        "<h3>样例输出</h3><pre>%s</pre>\n"
        "</div>\n"
        "<div id=\"submit-buttons\" class=\"problem-actions\">\n"
        "  <div class=\"ui buttons\">\n"
        "    <a class=\"ui button primary\" href=\"submitpage.php?cid=1&pid=%d\">提交代码</a>\n"
        "  </div>\n"
        "</div>\n"
        "<div class=\"note\">本页可验证：右下角「🚀 快速提交」按钮（点击后新标签页打开提交页）、"
        "「◀ 上一题 / 下一题 ▶」导航按钮（自动注入到上方按钮组里）。</div>"
    ) % (
        p["id"], esc(p["title"]), esc(p["source"]), esc(p["desc"]), esc(p["input"]),
        esc(p["output"]), esc(p["sample_in"]), esc(p["sample_out"]), p["pid"],
    )
    return layout("%s %s" % (p["id"], p["title"]), body)


# ==================== 提交页 ====================
_SUBMIT_JS = """
<script>
var VCODE_MODE = "__VCODE_MODE__";
var SUBMIT_PID = "__SUBMIT_PID__";
function refreshVcode() {
  var img = document.getElementById('vcode');
  if (!img) return;
  var url = 'vcode.php?t=' + Date.now();
  if (VCODE_MODE === 'alpha') url += '&mode=alpha';
  img.src = url;
}
function do_submit() {
  var form = document.getElementById('frmSolution');
  var vcode = document.querySelector('input[name="vcode"]');
  if (vcode && vcode.offsetParent !== null && !vcode.value.trim()) {
    alert('请输入验证码');
    refreshVcode();
    vcode.focus();
    return false;
  }
  var btn = document.getElementById('Submit');
  if (btn) { btn.disabled = true; btn.value = '提交(5)'; }
  setTimeout(function () { form.submit(); }, 30);
  return false;
}
function peekVcode() {
  fetch('/api/vcode-peek', { cache: 'no-store' }).then(function (r) { return r.text(); })
    .then(function (t) { document.getElementById('peek-result').textContent = '当前答案：' + t; })
    .catch(function () { document.getElementById('peek-result').textContent = '读取失败'; });
}
function toggleVcodeCheck() {
  fetch('/api/config', { method: 'POST', cache: 'no-store' }).then(function (r) { return r.json(); })
    .then(function (j) {
      document.getElementById('vcode-check-state').textContent =
        j.vcode_check ? '开启（提交时会校验验证码）' : '关闭（提交时不校验验证码）';
    })
    .catch(function () {});
}
</script>
"""


def submit_page(pid, vcode_check, notice="", vcode_code="", vcode_mode="digits"):
    p = _find_problem(pid)
    vcode_state = "开启（提交时会校验验证码）" if vcode_check else "关闭（提交时不校验验证码）"
    notice_html = ("<div class=\"notice\">%s</div>\n" % esc(notice)) if notice else ""
    # vcode_code 由服务端渲染时生成，让图片地址带上当前答案：
    # 这样自动化探针可以直接知道正确验证码，不必和异步的 OCR 抢时间。
    # 普通手动测试不受影响，OCR 依然是从图片像素里识别。
    is_alpha = (vcode_mode == "alpha")
    vcode_w, vcode_h = (120, 24) if is_alpha else (60, 24)
    if vcode_code:
        vcode_src = "vcode.php?code=%s%s" % (vcode_code, "&mode=alpha" if is_alpha else "")
    else:
        vcode_src = "vcode.php" + ("?mode=alpha" if is_alpha else "")
    mode_href = "submitpage.php?pid=%d&vcode=%s" % (p["pid"], "digits" if is_alpha else "alpha")
    mode_text = "切回普通模式（4 位数字）" if is_alpha else "切换困难模式（8 位字母）"
    mode_label = "困难模式（8 位字母）" if is_alpha else "普通模式（4 位数字）"
    body = (
        "<h2>提交代码 — %s. %s</h2>\n" % (p["id"], esc(p["title"])) +
        notice_html +
        "<form id=\"frmSolution\" action=\"submit.php\" method=\"post\">\n"
        "  <input type=\"hidden\" id=\"cid\" name=\"cid\" value=\"1\">\n"
        "  <input type=\"hidden\" id=\"pid\" name=\"pid\" value=\"%d\">\n"
        "  <div class=\"field\">\n"
        "    <label for=\"language\">语言</label>\n"
        "    <select id=\"language\" name=\"language\">\n"
        "      <option value=\"0\">C</option>\n"
        "      <option value=\"1\" selected>C++</option>\n"
        "      <option value=\"2\">Python3</option>\n"
        "    </select>\n"
        "  </div>\n"
        "  <div class=\"field\">\n"
        "    <label for=\"source\">源代码</label>\n"
        "    <textarea id=\"source\" name=\"source\" rows=\"14\" spellcheck=\"false\">%s</textarea>\n"
        "  </div>\n"
        "  <div class=\"field vcode-row\">\n"
        "    <label for=\"vcode-input\">验证码</label>\n"
        "    <input id=\"vcode-input\" name=\"vcode\" type=\"text\" size=\"8\" autocomplete=\"off\">\n"
        "    <img id=\"vcode\" src=\"" + vcode_src + "\" width=\"" + str(vcode_w) + "\" height=\"" + str(vcode_h) + "\" alt=\"验证码\" title=\"点击刷新\" onclick=\"refreshVcode()\">\n"
        "    <a href=\"#\" class=\"link-btn\" onclick=\"refreshVcode(); return false;\">换一张</a>\n"
        "  </div>\n"
        "  <div class=\"field\">\n"
        "    <input type=\"submit\" id=\"Submit\" class=\"ui button primary\" value=\"提交\" onclick=\"return do_submit()\">\n"
        "  </div>\n"
        "</form>\n"
        "<div class=\"testbox\">\n"
        "  <b>🧪 测试站辅助（真实 OJ 没有这些）</b>\n"
        "  <ul>\n"
        "    <li>在源代码里写 <code>// expect: WA</code> 可指定模拟结果（AC / WA / TLE / MLE / OLE / RE / CE / PE / WAIT / RATE）。</li>\n"
        "    <li>验证码：<button type=\"button\" class=\"mini\" onclick=\"peekVcode()\">查看当前答案</button> "
        "<span id=\"peek-result\"></span></li>\n"
        "    <li>验证码校验：<button type=\"button\" class=\"mini\" onclick=\"toggleVcodeCheck()\">切换开关</button> "
        "<span id=\"vcode-check-state\">" + vcode_state + "</span></li>\n"
        "    <li>验证码难度：<span id=\"vcode-mode-state\">" + mode_label + "</span> "
        "<a class=\"link-btn\" href=\"" + mode_href + "\">" + mode_text + "</a> "
        "（困难模式为 120×24、8 位大小写字母，用于测试字母模板识别）</li>\n"
        "    <li>草稿恢复：改几行代码后等 1 秒自动保存，再刷新页面，应出现底部「发现 … 的草稿，是否恢复？」提示条。</li>\n"
        "    <li>增强编辑区：页面右边缘的「⚡ 增强」标签或 <code>Ctrl+Shift+E</code>；字体 A-/A+、模板、安全提交都在里面。</li>\n"
        "    <li>请先核对自动填入的验证码与「查看当前答案」一致，再点「提交」；结果面板出现在表单下方。</li>\n"
        "  </ul>\n"
        "</div>"
    ) % (p["pid"], esc(DEFAULT_SOURCE))
    submit_js = (_SUBMIT_JS.replace("__VCODE_MODE__", vcode_mode)
                 .replace("__SUBMIT_PID__", str(p["pid"])))
    return layout("提交代码", body, active="submit", extra_script=submit_js)


# ==================== 状态页 ====================
def _result_label(code):
    return RESULT_LABELS.get(int(code), "未知")


def status_page(submissions, demo_pending=False, demo_requested=False):
    rows = []
    for s in submissions:
        rows.append(
            "<tr><td>%d</td><td>test</td><td>%s.%s</td><td>%s</td><td>%d KB</td><td>%d ms</td><td>%s</td><td>%s</td></tr>"
            % (s["id"], "1000", s["pid"], esc(_result_label(s["result"])), s["memory"], s["time"], esc(s["language"]), esc(s["created"]))
        )
    if demo_requested:
        label = "运行并评判" if demo_pending else "正确"
        rows.append(
            "<tr><td>demo</td><td>demo</td><td>1000</td><td>%s</td><td>1234 KB</td><td>15 ms</td><td>C++</td><td>%s</td></tr>"
            % (label, "刚刚")
        )
    if not rows:
        rows.append("<tr><td colspan=\"8\" class=\"empty\">还没有提交记录，去 <a href=\"submitpage.php\">提交页</a> 交一发试试。</td></tr>")
    body = (
        "<h2>评测状态</h2>\n"
        "<div class=\"note\">本页可验证：右下角「🔄 自动刷新」开关。"
        "打开后只有页面里存在进行中的结果（如「运行并评判」「编译中」）才会每 3 秒刷新；"
        "全部出结果后自动关闭并提示「评测全部完成，已停止自动刷新」。"
        "测试入口：<a href=\"status.php?pending=1\">status.php?pending=1</a>（会临时加一行进行中的结果，约 8 秒后变成「正确」）。</div>\n"
        "<table class=\"ui table\" id=\"status-table\">\n"
        "<thead><tr><th>RunID</th><th>用户</th><th>题目</th><th>结果</th><th>内存</th><th>时间</th><th>语言</th><th>提交时间</th></tr></thead>\n"
        "<tbody>\n" + "\n".join(rows) + "\n</tbody>\n</table>"
    )
    return layout("评测状态", body, active="status")


# ==================== 错误详情页 ====================
def run_error_text(expect):
    expect = (expect or "WA").upper()
    if expect == "RE":
        return "\n".join([
            "测试点|结果|时间|内存",
            "--|--|--|--",
            "1|运行错误|15ms|1250KB",
            "Runtime Error: 退出码 139（段错误）",
            "得分: 0",
        ])
    if expect == "TLE":
        return "\n".join([
            "测试点|结果|时间|内存",
            "--|--|--|--",
            "1|正确|15ms|1234KB",
            "2|时间超限|1050ms|1250KB",
            "得分: 50",
        ])
    if expect == "MLE":
        return "\n".join([
            "测试点|结果|时间|内存",
            "--|--|--|--",
            "1|内存超限|20ms|65536KB",
            "得分: 0",
        ])
    if expect == "OLE":
        return "\n".join([
            "测试点|结果|时间|内存",
            "--|--|--|--",
            "1|输出超限|18ms|1024KB",
            "得分: 0",
        ])
    if expect == "PE":
        return "\n".join([
            "测试点|结果|时间|内存",
            "--|--|--|--",
            "1|格式错误|14ms|1200KB",
            "得分: 0",
        ])
    return "\n".join([
        "测试点|结果|时间|内存",
        "--|--|--|--",
        "1|正确|15ms|1234KB",
        "2|答案错误|16ms|1250KB",
        "3|正确|15ms|1236KB",
        "Expected|Yours",
        "--|--",
        "3|4",
        "得分: 66",
    ])


def ce_error_text():
    return "\n".join([
        "test.cpp: In function 'int main()':",
        "test.cpp:4:5: error: 'x' was not declared in this scope",
        "    4 |     x = 1;",
        "      |     ^",
        "test.cpp:5:5: error: expected ';' before 'return'",
        "得分: 0",
    ])


_ERROR_TABLE_EXPECTS = ("WA", "RE", "TLE", "MLE", "OLE", "PE")
_ERROR_EXPECT_RESULT = {"WA": 6, "RE": 10, "TLE": 7, "MLE": 8, "OLE": 9, "PE": 5, "CE": 11}


def error_page(kind, sid, sub):
    """错误详情页（reinfo.php / ceinfo.php）。

    ceinfo 固定展示编译错误、reinfo 固定展示运行错误表格（页面类型决定内容）。
    如果 URL 里的 sid 对应的提交正好属于该页面对应的错误类型，就按它的 expect 展示；
    否则回退到 WA / CE 演示并标注「演示」，避免出现
    「标题写编译错误、meta 却写 expect=WA、正文又是编译报错」这种自相矛盾的页面。
    """
    sub_expect = (sub or {}).get("expect", "").upper() if sub else ""
    demo = False
    if kind == "ceinfo":
        title = "编译错误详情"
        expect = "CE"
        text = ce_error_text()
        if sub_expect != "CE":
            demo = True
    else:
        title = "运行结果详情"
        if sub_expect in _ERROR_TABLE_EXPECTS:
            expect = sub_expect
        else:
            expect = "WA"
            demo = True
        text = run_error_text(expect)
    result = _ERROR_EXPECT_RESULT[expect]
    content = "<br>".join(esc(line) for line in text.splitlines())
    meta = "模拟提交结果：%s（expect=%s%s）" % (_result_label(result), expect, "，演示" if demo else "")
    if kind == "ceinfo":
        note = ("本页可验证「编译错误详情美化」：#errtxt 里的编译报错文本会被脚本逐行渲染"
                "（保留原有换行与缩进），末尾的得分单独高亮成徽章。")
    else:
        note = ("本页可验证「报错表格美化」：#errtxt 里的竖线文本会被脚本渲染成对齐表格，"
                "Expected/Yours 对比与得分单独高亮。")
    body = (
        "<h2>%s #%s</h2>\n"
        "<div class=\"meta\">%s</div>\n"
        "<div id=\"errtxt\">%s</div>\n"
        "<p><a href=\"status.php\">返回状态页</a> · <a href=\"submitpage.php\">再做一题</a></p>\n"
        "<div class=\"note\">%s</div>"
    ) % (title, esc(sid), meta, content, note)
    return layout(title, body)


# ==================== 登录 / 排名 / 比赛 ====================
_LOGIN_JS = ""


def login_page(user=""):
    body = (
        "<h2>登录</h2>\n"
        "<div class=\"note\">本页可验证：登录表单不会破坏插件；页面识别会把登录页也视作本 OJ。输入任意用户名即可登录。</div>\n"
        "<form action=\"login.php\" method=\"post\" class=\"login-form\">\n"
        "  <div class=\"field\"><label for=\"user_id\">用户名</label>"
        "<input id=\"user_id\" name=\"user_id\" type=\"text\" value=\"%s\"></div>\n"
        "  <div class=\"field\"><label for=\"password\">密码</label>"
        "<input id=\"password\" name=\"password\" type=\"password\" value=\"\"></div>\n"
        "  <div class=\"field\"><input type=\"submit\" class=\"ui button primary\" value=\"登录\"></div>\n"
        "</form>" % esc(user)
    )
    return layout("登录", body)


def ranklist_page():
    data = [
        ("1", "alice", "12", "2", "0"),
        ("2", "bob", "10", "5", "1"),
        ("3", "test", "8", "7", "2"),
        ("4", "charlie", "6", "6", "0"),
    ]
    rows = "".join(
        "<tr><td>%s</td><td>%s</td><td>%s</td><td>%s</td><td>%s</td></tr>" % (r[0], esc(r[1]), r[2], r[3], r[4])
        for r in data
    )
    body = (
        "<h2>排名</h2>\n"
        "<div class=\"note\">本页可验证：已记住的站点在任意页面都启用（排名页没有题目/提交流程，仍有顶栏徽章）。</div>\n"
        "<table class=\"ui table\"><thead><tr><th>排名</th><th>用户</th><th>通过</th><th>提交</th><th>罚时</th></tr></thead>"
        "<tbody>" + rows + "</tbody></table>"
    )
    return layout("排名", body, active="ranklist")


def contest_page():
    rows = "".join(
        "<tr><td>%s</td><td>%s</td><td>%s</td><td><a href=\"problemset.php\">进入</a></td></tr>"
        % (c[0], esc(c[1]), c[2])
        for c in [
            ("1", "入门练习赛", "2026-01-01 09:00 ~ 12:00"),
            ("2", "搜索与动态规划", "2026-01-02 14:00 ~ 17:00"),
            ("3", "模拟赛 #1", "2026-01-03 19:00 ~ 21:00"),
        ]
    )
    body = (
        "<h2>比赛列表</h2>\n"
        "<table class=\"ui table\"><thead><tr><th>编号</th><th>标题</th><th>时间</th><th>操作</th></tr></thead>"
        "<tbody>" + rows + "</tbody></table>"
    )
    return layout("比赛列表", body, active="contest")


# ==================== 测试指引 ====================
def guide_page(base_url):
    inject = base_url + "/problemset.php?__inject=1"
    body = (
        "<h2>OJ 测试站使用指引</h2>\n"
        "<div class=\"note\">这个站点是给 oj-enhancer 用的本地迷你 HUSTOJ：只跑在本机内存里，不写磁盘、不联网，"
        "页面结构、文件名、路由、验证码渲染参数都与真实 HUSTOJ 对齐。</div>\n"
        "<h3>一、让脚本跑起来（三选一）</h3>\n"
        "<ol>\n"
        "  <li><b>已安装 Tampermonkey + 脚本</b>：直接打开下面的页面即可，脚本会自动识别本站（启动服务时已把地址限制在本机 127.0.0.1）。</li>\n"
        "  <li><b>没装油猴</b>：给任意页面加 <code>?__inject=1</code>（例如 <a href=\"/problemset.php?__inject=1\">" + esc(inject) + "</a>），"
        "测试站会把仓库里的 <code>oj-enhancer.user.js</code> 作为普通脚本注入页面，效果等价（脚本本身不需要油猴 API）。</li>\n"
        "  <li><b>浏览器控制台</b>：在已打开的页面按 F12，把 <code>oj-enhancer.user.js</code> 的内容整段粘贴进 Console 回车。</li>\n"
        "</ol>\n"
        "<div class=\"notice\">注意：第 1 种方式与第 2、3 种方式不要同时用，否则脚本会运行两遍，按钮和面板会重复。</div>\n"
        "<h3>二、功能对照表</h3>\n"
        "<table class=\"ui table\">\n"
        "<thead><tr><th>功能</th><th>去哪里测</th><th>预期现象</th></tr></thead>\n"
        "<tbody>\n"
        "<tr><td>顶部 Logo / 图标</td><td>任意页面（浏览器标签页图标为 <code>/favicon.svg</code>）</td><td>左上角烧瓶图标 + 「OJ 测试站」；标签页显示同款图标（烧瓶代表「实验 / 测试」，绿色对勾表示通过）。</td></tr>\n"
        "<tr><td>页面识别 / 顶栏徽章 / 介绍弹窗</td><td><a href=\"problemset.php\">problemset.php</a></td><td>右上角盾牌 Logo + 「通用测试版」印章 + 版本号；首次自动弹出介绍；点 Logo 可再看；Esc 可关。</td></tr>\n"
        "<tr><td>题单搜索</td><td><a href=\"problemset.php\">problemset.php</a></td><td>表格上方出现搜索框，输入「迷宫」只剩 1 行；清除按钮恢复；Ctrl+F 聚焦搜索框。</td></tr>\n"
        "<tr><td>快速提交 / 上下题</td><td><a href=\"problem.php?cid=1&pid=2\">problem.php?cid=1&amp;pid=2</a></td><td>右下角悬浮「🚀 快速提交」；提交按钮组里多出「◀ 上一题 / 下一题 ▶」。</td></tr>\n"
        "<tr><td>验证码自动识别</td><td><a href=\"submitpage.php?cid=1&pid=0\">submitpage.php</a></td><td>验证码图 60×24，输入框自动填入 4 位数字；点「查看当前答案」核对；点图或「换一张」后重新识别。测试站底部「验证码难度」可切换 <a href=\"submitpage.php?cid=1&pid=0&amp;vcode=alpha\">困难模式（120×24、8 位字母）</a>。</td></tr>\n"
        "<tr><td>草稿 / 模板 / 字体 / 增强编辑区</td><td><a href=\"submitpage.php?cid=1&pid=0\">submitpage.php</a></td><td>改代码等 1 秒或 Ctrl+S 保存；刷新后底部出现恢复条；右侧「⚡ 增强」标签或 Ctrl+Shift+E 打开增强编辑区；A-/A+、模板下拉可用。</td></tr>\n"
        "<tr><td>提交修复 / 页内判题结果</td><td><a href=\"submitpage.php?cid=1&pid=0\">submitpage.php</a></td><td>点「提交」不跳页，表单下方出现「判题结果 #N」面板，约 4 秒后显示徽章与内存/时间；AC 绿色，WA 等红色/橙色。</td></tr>\n"
        "<tr><td>报错详情表格 / 得分</td><td>在提交页把代码改成 <code>// expect: WA</code> 或 <code>// expect: RE</code> 再提交</td><td>面板里自动展开对齐表格（测试点 / 结果 / 时间 / 内存）、Expected/Yours 独立对比小表、得分：66。</td></tr>\n"
        "<tr><td>编译错误详情</td><td>代码改成 <code>// expect: CE</code> 提交，或直接打开 <a href=\"ceinfo.php?sid=1\">ceinfo.php?sid=1</a> / <a href=\"reinfo.php?sid=1\">reinfo.php?sid=1</a></td><td>面板展开编译错误文本；单独打开时页面原文被美化。ceinfo 固定展示编译错误，reinfo 按该编号提交的实际错误类型展示表格；若该提交不是这类错误，则回退为 meta 里标注了「演示」的标准示例。</td></tr>\n"
        "<tr><td>频率限制 / 验证码错误提示</td><td>代码写 <code>// expect: RATE</code> 提交；或关闭「验证码校验」后故意改错验证码</td><td>分别提示「提交过于频繁」/「提交失败：验证码错误或已失效」。</td></tr>\n"
        "<tr><td>状态页自动刷新</td><td><a href=\"status.php?pending=1\">status.php?pending=1</a></td><td>点右下角「🔄 自动刷新：关」变开；页面每 3 秒刷新；约 8 秒后全部完成，自动停止并提示。</td></tr>\n"
        "<tr><td>防误关闭</td><td>提交页改代码后不保存直接关标签页</td><td>浏览器弹出「离开此网站？」确认（代码为空或已提交时不拦）。</td></tr>\n"
        "<tr><td>更新检查</td><td>介绍弹窗点「设置更新源」填 <code>" + esc(base_url) + "/update.json</code></td><td>提示保存并检查，显示发现新版本 99.0.0 的更新卡片；点「立即更新」打开本地脚本地址（不会真正替换）。</td></tr>\n"
        "<tr><td>手动启用（Alt+Shift+O）</td><td><a href=\"/other/plain.html\">/other/plain.html</a></td><td>默认不出现任何插件元素；按 Alt+Shift+O 后提示已手动启用并记住该路径。</td></tr>\n"
        "<tr><td>误判防护（对照组）</td><td><a href=\"/other/plain.html\">plain.html</a> · <a href=\"/other/weak.html\">weak.html</a> · <a href=\"/other/source-view.html\">source-view.html</a></td><td>三个页面都不应出现插件徽章/按钮（未手动启用时）。</td></tr>\n"
        "</tbody>\n</table>\n"
        "<h3>三、清理测试痕迹</h3>\n"
        "<p>脚本的数据都存在浏览器 localStorage（键前缀 <code>ojEnh_</code>）。在控制台执行下面一行可清空，回到「首次使用」状态：</p>\n"
        "<pre>Object.keys(localStorage).filter(k =&gt; k.indexOf('ojEnh_') === 0).forEach(k =&gt; localStorage.removeItem(k)); location.reload();</pre>\n"
        "<div class=\"note\">测试站本身不保存任何数据，关闭终端（Ctrl+C）即全部消失。</div>"
    )
    return layout("测试指引", body)


# ==================== 对照组页面（非 OJ） ====================
_CTRL_STYLE = (
    "<style>body{font-family:'Segoe UI','Microsoft YaHei',sans-serif;max-width:760px;margin:40px auto;"
    "padding:0 20px;line-height:1.8;color:#333;background:#fff}code,pre{background:#f4f5f7;border-radius:4px}"
    "pre{padding:12px;overflow:auto}h1{font-size:22px}</style>"
)


def _plain_doc(title, inner):
    return (
        "<!DOCTYPE html>\n<html lang=\"zh-CN\"><head><meta charset=\"utf-8\">"
        "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">"
        "<title>" + esc(title) + "</title>" + _CTRL_STYLE + "</head><body>\n" + inner + "\n</body></html>\n"
    )


def other_plain_page():
    inner = (
        "<h1>普通网页（对照组）</h1>\n"
        "<p>这个页面没有任何 HUSTOJ 特征，打开后<b>不应该</b>出现「OJ 刷题增强器」的顶栏徽章、搜索框或悬浮按钮。</p>\n"
        "<p>如果这里出现了徽章，说明页面识别发生了误判。</p>\n"
        "<p>也可以在这里按 <code>Alt+Shift+O</code> 手动启用：启用后该路径（<code>/other/</code>）会被记住，"
        "同目录下的页面再次打开时会启用。清掉记忆可在控制台执行 "
        "<code>localStorage.removeItem('ojEnh_knownOrigins')</code>。</p>\n"
        "<p><a href=\"/guide.html\">返回测试指引</a></p>"
    )
    return _plain_doc("普通网页（不应启用插件）", inner)


def other_weak_page():
    inner = (
        "<h1>弱特征页面（对照组）</h1>\n"
        "<p>本页只有 1 个 HUSTOJ 路由链接（<a href=\"status.php\">状态页</a>），按识别规则只值 1 分，"
        "达不到 3 分阈值，所以<b>不应该</b>启用插件。</p>\n"
        "<p>如果这里出现了徽章，说明识别阈值被改坏了。</p>\n"
        "<p><a href=\"/guide.html\">返回测试指引</a></p>"
    )
    return _plain_doc("弱特征页面（不应启用插件）", inner)


def other_source_view_page():
    inner = (
        "<h1>源码查看页（对照组）</h1>\n"
        "<p>下面这段代码文字里出现了 HUSTOJ 项目地址与模板变量，但都放在 <code>&lt;pre&gt;</code> 里。"
        "识别逻辑会先剔除 script/style/pre/code/textarea 中的内容，因此本页<b>不应该</b>被识别为 OJ。</p>\n"
        "<pre>// upstream: https://github.com/zhblue/hustoj\n"
        "$OJ_TEMPLATE = 'bs3';\n"
        "&lt;?php echo 'Powered by HUSTOJ'; ?&gt;</pre>\n"
        "<p>如果这里出现了徽章，说明「剔除代码块后再识别」的防护失效了。</p>\n"
        "<p><a href=\"/guide.html\">返回测试指引</a></p>"
    )
    return _plain_doc("源码查看页（不应启用插件）", inner)
