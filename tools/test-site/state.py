"""测试站的内存状态：提交记录、模拟判题、验证码、开关。

全部数据只保存在进程内存里，重启测试站即清空；不写磁盘、不联网。
"""

import re
import threading
import time

# 结果码与文字表（与 HUSTOJ judge_result 一致，客户端脚本也按此索引）
RESULT_LABELS = {
    0: "等待", 1: "等待重判", 2: "编译中", 3: "运行并评判", 4: "正确",
    5: "格式错误", 6: "答案错误", 7: "时间超限", 8: "内存超限", 9: "输出超限",
    10: "运行错误", 11: "编译错误", 12: "编译成功", 13: "运行完成",
    14: "自动评测通过，等待人工确认", 15: "提交中", 16: "远程等待", 17: "远程判题",
}

# 代码里的 `// expect: XXX` 标记 → 最终结果码；AC 为默认
EXPECT_RESULTS = {
    "AC": 4, "WA": 6, "TLE": 7, "MLE": 8, "OLE": 9, "RE": 10, "CE": 11,
    "PE": 5, "WAIT": 3,
}

MEMORY_TIME = {
    4: (1234, 15), 5: (1200, 14), 6: (1250, 16), 7: (2048, 2001), 8: (65536, 20),
    9: (1024, 18), 10: (1250, 15), 11: (0, 0),
}

LANGUAGES = {"0": "C", "1": "C++", "2": "Python3"}

EXPECT_RE = re.compile(r"//\s*expect\s*:\s*([A-Za-z]+)")
PENDING_POLLS = 2      # 前 2 次轮询返回「编译中」，第 3 次给出最终结果
DEMO_PENDING_SECONDS = 8
DEMO_RESET_GAP = 6     # 演示行结束后至少空闲这么久，再访问 ?pending=1 才重新开始 8 秒倒计时


class State(object):
    def __init__(self):
        self.lock = threading.Lock()
        self.next_id = 1
        self.submissions = {}
        self.vcode_code = ""
        self.vcode_mode = "digits"
        self.vcode_check = True
        self.pending_until = 0.0

    # ---- 验证码 ----
    def set_vcode(self, code, mode):
        with self.lock:
            self.vcode_code = code
            self.vcode_mode = mode

    def get_vcode(self):
        with self.lock:
            return self.vcode_code, self.vcode_mode

    def set_vcode_check(self, enabled):
        with self.lock:
            self.vcode_check = enabled
            return self.vcode_check

    # ---- 提交 ----
    def create_submission(self, cid, pid, language, source, vcode):
        """返回 (kind, payload)：
        kind = "ok" -> payload 为 (solution_id, expect_label)
        kind = "bad_vcode" / "rate" -> payload 为 None
        """
        expect_match = EXPECT_RE.search(source or "")
        expect = expect_match.group(1).upper() if expect_match else "AC"
        with self.lock:
            if self.vcode_check and (vcode or "").strip() != self.vcode_code:
                return "bad_vcode", None
            if expect == "RATE":
                return "rate", None
            sid = self.next_id
            self.next_id += 1
            self.submissions[sid] = {
                "id": sid,
                "cid": str(cid),
                "pid": str(pid),
                "language": LANGUAGES.get(str(language), "C++"),
                "source": source or "",
                "expect": expect,
                "result": 2,
                "memory": 0,
                "time": 0,
                "polls": 0,
                "created": time.strftime("%Y-%m-%d %H:%M:%S"),
            }
            return "ok", (sid, expect)

    def poll(self, sid):
        with self.lock:
            sub = self.submissions.get(sid)
            if not sub:
                return None
            sub["polls"] += 1
            if sub["polls"] <= PENDING_POLLS:
                if sub["polls"] == 1:
                    sub["result"] = 2
                else:
                    sub["result"] = 3
            elif sub["result"] < 4:
                if sub["expect"] == "WAIT":
                    sub["result"] = 3
                else:
                    sub["result"] = EXPECT_RESULTS.get(sub["expect"], 4)
                    mem, tm = MEMORY_TIME.get(sub["result"], (1000, 10))
                    sub["memory"], sub["time"] = mem, tm
            return sub["result"], sub["memory"], sub["time"]

    def get(self, sid):
        with self.lock:
            sub = self.submissions.get(sid)
            return dict(sub) if sub else None

    def list_recent(self, limit=20):
        with self.lock:
            items = sorted(self.submissions.values(), key=lambda s: s["id"], reverse=True)
            return [dict(s) for s in items[:limit]]

    # ---- 状态页「模拟评测中」演示行 ----
    def demo_pending(self):
        """?pending=1 时使用：前 8 秒返回进行中，之后变已完成，便于验证自动刷新的开启与自动停止。

        注意不能「过期就重新计时」——自动刷新每 3 秒重载一次，会在过期那一刻再次触发并
        重新开启 8 秒窗口，页面就永远不会变成「正确」。这里结束后留出 DEMO_RESET_GAP 的
        空闲期，期内返回已完成；空闲期过后再次访问才开启新一轮演示。
        """
        now = time.time()
        with self.lock:
            if self.pending_until <= 0 or now - self.pending_until >= DEMO_RESET_GAP:
                self.pending_until = now + DEMO_PENDING_SECONDS
                return True
            return now < self.pending_until


def parse_expect(source):
    """页面提示用：读出代码里声明的期望结果（默认 AC）。"""
    m = EXPECT_RE.search(source or "")
    return m.group(1).upper() if m else "AC"
