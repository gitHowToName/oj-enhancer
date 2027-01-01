"""为本地测试站生成验证码 PNG。

真实 HUSTOJ 的 vcode.php 输出 60x24（4 位数字）或 120x24（8 位字母）图像：
背景是随机纯色，字符笔画是背景色的精确反色，每字符占 12px 等距槽位。
oj-enhancer 的识别逻辑依赖同一套模板与几何参数，所以这里直接读取
oj-enhancer.user.js 里的 VCODE_TEMPLATES / VCODE_TEMPLATES_ALPHA 位图来
绘制测试图：测试图与识别模板像素级一致，「验证码自动识别」才能被稳定地
端到端验证；如果以后识别模板改了，测试图会自动跟着变，不会脱节。
"""

import os
import random
import re
import struct
import zlib

HERE = os.path.dirname(os.path.abspath(__file__))
USERSCRIPT = os.path.normpath(os.path.join(HERE, "..", "..", "oj-enhancer.user.js"))

DIGIT_W, DIGIT_H = 60, 24
ALPHA_W, ALPHA_H = 120, 24
SLOT_X0 = 4          # 每行第一个字符的起始 x
SLOT_W = 12          # 每字符槽位宽度
ALPHA_CHARS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ"


def _parse_templates(js_text, const_name):
    match = re.search(r"const\s+" + const_name + r"\s*=\s*\{([\s\S]*?)\n\s*\};", js_text)
    if not match:
        raise RuntimeError("在 oj-enhancer.user.js 中找不到 " + const_name)
    entries = {}
    for ch, pattern in re.findall(r"'([^']+)'\s*:\s*'([^']+)'", match.group(1)):
        entries[ch] = pattern.split("/")
    if not entries:
        raise RuntimeError(const_name + " 解析结果为空")
    return entries


_templates_cache = None


def load_templates():
    global _templates_cache
    if _templates_cache is None:
        with open(USERSCRIPT, "r", encoding="utf-8") as fh:
            js_text = fh.read()
        _templates_cache = {
            "digits": _parse_templates(js_text, "VCODE_TEMPLATES"),
            "alpha": _parse_templates(js_text, "VCODE_TEMPLATES_ALPHA"),
        }
    return _templates_cache


def _assert_tight(rows, ch):
    """模板必须是「紧凑」位图（首尾行列都有墨迹），否则裁剪后匹配不上。"""
    if not rows or not rows[0]:
        raise RuntimeError("模板 %r 为空" % ch)
    width = len(rows[0])
    if any(len(r) != width for r in rows):
        raise RuntimeError("模板 %r 各行宽度不一致" % ch)
    if "#" not in rows[0] or "#" not in rows[-1]:
        raise RuntimeError("模板 %r 首/尾行没有墨迹，无法作为裁剪结果" % ch)
    if not any(r[0] == "#" for r in rows) or not any(r[-1] == "#" for r in rows):
        raise RuntimeError("模板 %r 首/尾列没有墨迹，无法作为裁剪结果" % ch)


def _encode_png(width, height, pixels):
    """pixels: 长度 width*height*3 的 RGB bytes，返回 PNG 字节串（标准库实现）。"""
    def chunk(tag, data):
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    raw = bytearray()
    stride = width * 3
    for y in range(height):
        raw.append(0)  # 每行过滤器类型 0（None）
        raw += pixels[y * stride:(y + 1) * stride]
    ihdr = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    return (b"\x89PNG\r\n\x1a\n"
            + chunk(b"IHDR", ihdr)
            + chunk(b"IDAT", zlib.compress(bytes(raw), 9))
            + chunk(b"IEND", b""))


def render(code, mode="digits"):
    """按识别模板绘制验证码，返回 (png_bytes, code)。"""
    templates = load_templates()[mode]
    if mode == "digits":
        width, height = DIGIT_W, DIGIT_H
    else:
        width, height = ALPHA_W, ALPHA_H
    slot_w = SLOT_W
    if SLOT_X0 + slot_w * len(code) >= width:
        raise ValueError("验证码长度 %d 超出图像宽度 %d" % (len(code), width))

    # 背景随机纯色；笔画用精确反色
    bg = (random.randint(0, 190), random.randint(0, 190), random.randint(0, 190))
    fg = (255 - bg[0], 255 - bg[1], 255 - bg[2])
    pixels = bytearray(bytes(bg) * (width * height))

    def put(x, y, color):
        if 0 <= x < width and 0 <= y < height:
            idx = (y * width + x) * 3
            pixels[idx:idx + 3] = bytes(color)

    for i, ch in enumerate(code):
        rows = templates[ch]
        _assert_tight(rows, ch)
        glyph_w = len(rows[0])
        if glyph_w > slot_w:
            raise RuntimeError("模板 %r 宽度 %d 超过槽位 %d" % (ch, glyph_w, slot_w))
        top = max(0, (height - len(rows)) // 2)
        left = SLOT_X0 + slot_w * i
        for dy, row in enumerate(rows):
            for dx, cell in enumerate(row):
                if cell == "#":
                    put(left + dx, top + dy, fg)

    # 噪点：随机亮色点，不使用精确反色（识别逻辑会把它当笔画）
    for _ in range(80):
        while True:
            color = (random.randint(0, 255), random.randint(0, 255), random.randint(0, 255))
            if color != bg and color != fg:
                break
        put(random.randrange(width), random.randrange(height), color)

    return _encode_png(width, height, bytes(pixels)), code


def new_code(mode="digits"):
    """随机生成验证码文本：digits 为 4 位数字，alpha 为 8 位字母。"""
    if mode == "alpha":
        return "".join(random.choice(ALPHA_CHARS) for _ in range(8))
    return "".join(random.choice("0123456789") for _ in range(4))
