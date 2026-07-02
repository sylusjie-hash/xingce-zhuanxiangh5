from PIL import Image, ImageDraw, ImageFont


W, H = 375, 1200
S = 3


def c(hex_color: str):
    hex_color = hex_color.lstrip("#")
    return tuple(int(hex_color[i : i + 2], 16) for i in (0, 2, 4))


COLORS = {
    "bg": c("#f4f7fb"),
    "ink": c("#182233"),
    "muted": c("#718095"),
    "blue": c("#2868e8"),
    "blue_soft": c("#edf4ff"),
    "red": c("#df5260"),
    "red_soft": c("#fff0f2"),
    "green": c("#1fa980"),
    "green_soft": c("#e9fbf4"),
    "amber": c("#d98b11"),
    "amber_soft": c("#fff7e8"),
    "gray": c("#8a96a8"),
    "gray_soft": c("#f2f5f9"),
    "line": c("#e3e9f2"),
    "soft": c("#f6f8fb"),
    "white": c("#ffffff"),
    "bar": c("#cfd8e7"),
}

FONT_REGULAR = "/System/Library/Fonts/STHeiti Light.ttc"
FONT_BOLD = "/System/Library/Fonts/STHeiti Medium.ttc"


def font(size: int, bold: bool = False):
    return ImageFont.truetype(FONT_BOLD if bold else FONT_REGULAR, size * S)


def sc(value: float):
    return int(round(value * S))


def xy(box):
    return tuple(sc(v) for v in box)


img = Image.new("RGB", (W * S, H * S), COLORS["bg"])
draw = ImageDraw.Draw(img)


def rr(box, radius=8, fill=None, outline=None, width=1):
    draw.rounded_rectangle(xy(box), radius=sc(radius), fill=fill, outline=outline, width=sc(width))


def line(points, fill, width=1):
    draw.line([(sc(x), sc(y)) for x, y in points], fill=fill, width=sc(width), joint="curve")


def text(pos, value, size=11, fill="ink", bold=False, anchor=None):
    draw.text((sc(pos[0]), sc(pos[1])), value, font=font(size, bold), fill=COLORS[fill], anchor=anchor)


def centered(x, y, value, size=11, fill="ink", bold=False):
    text((x, y), value, size=size, fill=fill, bold=bold, anchor="mm")


def metric(x, y, w, label, value, value_color="blue"):
    rr((x, y, x + w, y + 32), 7, fill=COLORS["soft"])
    text((x + 8, y + 11), label, 9, "muted")
    text((x + 8, y + 25), value, 11, value_color, True)


def card(x, y, w, h):
    rr((x, y, x + w, y + h), 8, fill=COLORS["white"], outline=COLORS["line"])


def progress_row(x, y, name, current, target, status, color):
    rr((x, y, x + 164, y + 42), 8, fill=c("#fbfcfe"), outline=c("#edf1f6"))
    text((x + 8, y + 16), name, 12, "ink", True)
    text((x + 156, y + 16), current, 9, "muted", anchor="ra")
    draw.rounded_rectangle(xy((x + 8, y + 26, x + 8 + target, y + 29)), sc(2), fill=COLORS["bar"])
    draw.rounded_rectangle(xy((x + 8, y + 33, x + 8 + status, y + 36)), sc(2), fill=color)


def ability_row(y, name, state, mine, target, score, done, color):
    x = 20
    rr((x, y, x + 337, y + 25), 7, fill=c("#fbfcfe"), outline=c("#edf1f6"))
    rr((x, y, x + 3, y + 25), 2, fill=color)
    text((x + 10, y + 16), name, 12, "ink", True)
    text((x + 77, y + 16), state, 9, "muted")
    for cx, label, value in [(130, "当前", mine), (184, "目标", target), (238, "贡献", score)]:
        text((cx, y + 10), label, 9, "muted", anchor="ma")
        text((cx, y + 21), value, 9, "blue", True, anchor="ma")
    text((333, y + 16), done, 9, "muted", anchor="ra")


def priority_row(y, num, name, detail, action, color):
    x = 20
    rr((x, y, x + 337, y + 31), 8, fill=c("#fbfcfe"), outline=c("#edf1f6"))
    draw.ellipse(xy((x + 6, y + 5.5, x + 26, y + 25.5)), fill=color)
    centered(x + 16, y + 16, str(num), 9, "white", True)
    text((x + 34, y + 14), name, 12, "ink", True)
    text((x + 34, y + 26), detail, 9, "muted")
    text((x + 327, y + 19), action, 9, "blue", True, anchor="ra")


def pill(x, y, w, label, color_name, fill_name):
    rr((x, y, x + w, y + 20), 10, fill=COLORS[fill_name])
    draw.ellipse(xy((x + 7, y + 7, x + 13, y + 13)), fill=COLORS[color_name])
    text((x + 18, y + 14), label, 9, color_name)


def map_node(x, y, w, label, stroke, fill=None, text_color=None):
    rr((x, y, x + w, y + 22), 11, fill=fill or COLORS["white"], outline=stroke)
    centered(x + w / 2, y + 12, label, 9, text_color or "ink", True)


# Header
line([(28, 17), (20, 25), (28, 33)], COLORS["muted"], 2)
centered(187.5, 17, "行测能力报告", 16, "ink", True)
centered(187.5, 32, "目标考试：2027 湖南省考", 10, "muted")
line([(337, 28), (353, 28)], COLORS["muted"], 1.6)
draw.arc(xy((337, 10, 353, 31)), 180, 360, fill=COLORS["muted"], width=sc(1.6))
line([(339, 31), (351, 31)], COLORS["muted"], 1.6)

# Hero
card(9, 45, 357, 95)
draw.ellipse(xy((24, 56, 98, 130)), fill=COLORS["white"], outline=c("#dbe8ff"), width=sc(6))
draw.arc(xy((24, 56, 98, 130)), 270, 360, fill=COLORS["blue"], width=sc(6))
centered(61, 80, "当前预测分", 10, "muted", True)
centered(61, 105, "63", 25, "blue", True)
centered(61, 122, "/100", 11, "muted")
metric(96, 55, 78, "目标分", "78")
metric(180, 55, 78, "距离目标", "差 15 分", "red")
metric(264, 55, 78, "可信度", "中")
text((96, 110), "当前主要拖分板块为言语理解、数量关系；资料分析样本不足，", 10, "ink", True)
text((96, 126), "建议优先补齐高频薄弱考点。", 10, "ink", True)

# Section gap
card(9, 144, 357, 186)
text((21, 165), "板块目标差距", 15, "ink", True)
text((354, 164), "目标正确率 / 我的当前正确率", 9, "muted", anchor="ra")
progress_row(19, 177, "言语理解", "58% / 82%", 132, 93, COLORS["red"])
progress_row(192, 177, "判断推理", "72% / 80%", 128, 115, COLORS["green"])
progress_row(19, 227, "资料分析", "样本不足", 125, 13, COLORS["gray"])
progress_row(192, 227, "数量关系", "42% / 70%", 112, 67, COLORS["red"])
progress_row(19, 277, "常识判断", "55% / 68%", 109, 88, COLORS["red"])
progress_row(192, 277, "政治理论", "64% / 78%", 125, 102, COLORS["amber"])

# Ability rank
card(9, 334, 357, 152)
text((21, 354), "板块能力榜", 15, "ink", True)
text((354, 352), "稳定 / 拖分 / 样本不足", 9, "muted", anchor="ra")
ability_row(365, "判断推理", "稳定", "72%", "80%", "16.5分", "44题", COLORS["green"])
ability_row(395, "言语理解", "拖分", "58%", "82%", "10.9分", "50题", COLORS["red"])
ability_row(425, "数量关系", "拖分", "42%", "70%", "6.5分", "20题", COLORS["red"])
ability_row(455, "资料分析", "样本不足", "--", "78%", "3.0分", "0题", COLORS["gray"])

# Priority
card(9, 490, 357, 139)
text((21, 510), "最值得优先补的考点", 15, "ink", True)
text((354, 508), "按提分价值排序", 9, "muted", anchor="ra")
priority_row(521, 1, "实词辨析", "目标差距 80% - 0%，高频 6/6", "建议刷 10 题", COLORS["red"])
priority_row(557, 2, "基础方程", "目标差距 70% - 35%，分值权重高", "专项训练", COLORS["red"])
priority_row(593, 3, "比重变化", "样本不足，高频 6/6", "先刷 8 题", COLORS["gray"])

# Map
card(9, 633, 357, 318)
text((21, 653), "考点图谱", 15, "ink", True)
text((354, 651), "颜色代表掌握状态", 9, "muted", anchor="ra")
pill(19, 663, 58, "做题少", "gray", "gray_soft")
pill(84, 663, 46, "薄弱", "red", "red_soft")
pill(137, 663, 58, "待突破", "amber", "amber_soft")
pill(202, 663, 46, "稳定", "green", "green_soft")
rr((19, 690, 356, 832), 8, fill=c("#f9fbfe"), outline=c("#e8edf5"))
line([(187, 761), (79, 720), (187, 761), (297, 720), (187, 761), (300, 772), (187, 761), (245, 808), (187, 761), (101, 808), (187, 761), (77, 772)], c("#dbe2ed"), 1)
draw.ellipse(xy((162, 736, 212, 786)), fill=COLORS["blue"])
centered(187, 762, "行测", 12, "white", True)
map_node(64, 708, 45, "言语", COLORS["red"], c("#fff8f9"), "red")
map_node(269, 708, 45, "判断", COLORS["green"], c("#f3fffa"), "green")
map_node(289, 762, 45, "资料", COLORS["gray"], COLORS["white"], "gray")
map_node(229, 802, 45, "数量", COLORS["red"], c("#fff8f9"), "red")
map_node(84, 802, 45, "常识", COLORS["red"], c("#fff8f9"), "red")
map_node(49, 762, 45, "政治", COLORS["amber"], c("#fffaf0"), "amber")
map_node(101, 742, 55, "实词辨析", COLORS["red"], c("#fff8f9"), "red")
map_node(227, 776, 55, "基础方程", COLORS["red"], c("#fff8f9"), "red")
map_node(248, 742, 55, "比重变化", COLORS["gray"], COLORS["gray"], "white")
rr((19, 838, 356, 940), 8, fill=c("#fbfcfe"), outline=c("#e8edf5"))
text((27, 856), "比重变化", 12, "ink", True)
text((27, 871), "行测 > 资料分析 > 比重 > 比重变化", 9, "muted")
rr((295, 846, 343, 864), 9, fill=COLORS["gray_soft"])
centered(319, 856, "做题少", 9, "gray", True)
details = [("当前正确率", "--"), ("目标正确率", "78%"), ("做题量", "0"), ("近30天", "暂无数据"), ("考频", "6/6"), ("分值权重", "高")]
for i, (lab, val) in enumerate(details):
    x = 27 + i * 52
    text((x, 891), lab, 8, "muted")
    text((x, 905), val, 9, "blue", True)
rr((27, 915, 348, 939), 8, fill=COLORS["blue"])
centered(187.5, 928, "进入该考点刷题", 11, "white", True)

# Trends
card(9, 955, 357, 128)
text((21, 975), "趋势与验证", 15, "ink", True)
text((354, 973), "完成推荐训练后的状态变化", 9, "muted", anchor="ra")
trend_rows = [("正确率", "52% → 68%", 121), ("掌握度", "薄弱 → 待突破", 103), ("平均用时", "74秒 → 58秒", 128)]
for i, (name, val, width) in enumerate(trend_rows):
    y = 989 + i * 29
    text((21, y + 10), name, 12, "ink", True)
    text((91, y + 10), val, 9, "muted")
    rr((154, y + 3, 332, y + 11), 4, fill=c("#eef2f7"))
    rr((154, y + 3, 154 + width, y + 11), 4, fill=COLORS["blue"])
    rr((154 + width - 30, y + 3, 154 + width, y + 11), 4, fill=COLORS["green"])

# Bottom action
rr((9, 1088, 366, 1142), 8, fill=COLORS["white"], outline=c("#dce7f7"))
text((21, 1107), "今日推荐", 9, "muted")
text((21, 1124), "先补实词辨析 10 题", 12, "ink", True)
rr((186, 1099, 256, 1131), 8, fill=COLORS["blue_soft"], outline=c("#dbe8ff"))
centered(221, 1116, "查看错题", 11, "blue", True)
rr((264, 1099, 355, 1131), 8, fill=COLORS["blue"])
centered(309.5, 1116, "开始推荐训练", 11, "white", True)

img = img.resize((W, H), Image.Resampling.LANCZOS)
img.save("designs/xingce-report-mockup.png", "PNG")
