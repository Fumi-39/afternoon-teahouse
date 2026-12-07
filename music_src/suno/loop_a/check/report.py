"""把各个脚本量出来的数字汇总成 report.md（中文，带表格）。

表里的数字全部从 music_src/out/suno/loop_a/check/ 里的 JSON 读出来，不是手抄的。
只有一处例外：盲听 G5 的分数（docs/agent_reports/G5_gemini_loop_test.md 里的记录）不是核对员量的，
这里照抄作对照，凡是用到的地方都写明了出处。

先跑完：grid.py、bars.py、selfsim.py、check_all.py、scan_seam.py、finetune.py、adopted.py、mp3_check.py
用法：python music_src/suno/loop_a/check/report.py
"""
import numpy as np

import candidates as cand
import common as c
import selfsim as ss

G5_FILE = "docs/agent_reports/G5_gemini_loop_test.md"
# 盲听 G5：接缝分（0 = 听不出，5 = 很明显）、当循环用的等级。照抄，不是核对员量的。
G5 = {"R25_b34": (0, "甲等"), "a1_pickup_153": (1, "甲等"), "C66_b7": (2, "乙等"), "a1_downbeat_153": (2, "乙等"),
      "a1_pickup_79": (3, "乙等"), "a2_downbeat_134": (3, "乙等"), "C42_b9": (4, "丙等"), "P50_b9": (4, "丙等"),
      "tag_repeat_72": (5, "丙等")}
G5_CONTROLS = [("没剪：原曲 100.83 前后（B2 收住 → 间奏）", 0), ("没剪：原曲 21.03 前后（前奏 → 笛子弱起 → A1）", 0),
               ("乱剪：130.00 → 49.90（拍子错开半拍）", 4), ("乱剪：127.23 → 31.23（踩在小节线上，两边都在乐句中间）", 5)]

# 段落（核对员照 bars.py 的小节表自己分的；小节从 0 数起，第 k 条小节线在 0.03 + 2.4k 秒）
SECTIONS = [(0, 0, "弱起小节"), (1, 8, "前奏：琵琶独奏，没有低音；第 8 小节第 4 拍笛子弱起"),
            (9, 16, "主题 A1"), (17, 25, "主题 A2"), (26, 33, "主题 B1"), (34, 41, "主题 B2，第 41 小节收住"),
            (42, 50, "间奏"), (51, 58, "再现 B1'"), (59, 65, "再现 B2'，第 65 小节是长音"),
            (66, 67, "琵琶独奏（第一次）"), (68, 70, "尾句"), (71, 72, "琵琶独奏（第二次）"),
            (73, 76, "收尾乐句（像前奏头 4 小节，带低音，渐慢）"), (77, 77, "最后一个音；文件在 186.88 秒就截断了")]

# 最后的排序（文字是核对员的判断；数字在生成时从 seams.json 里取）
RANKED = [
    ("a1_pickup_153", "高",
     "整首主体都在循环里（A1、A2、B、间奏、再现、两次琵琶独奏），一圈 153.6 秒。接点落在第二次琵琶独奏最后一拍，"
     "那里已经很轻，换成前奏里的笛子弱起再进主题，是曲子本来就有的「收住再起」的走法。主会话已经采用，成品和它逐点相同。",
     "接点前后 0.6 秒音量一下子大很多（见下表），是全曲小节线里少见的大台阶；接进来的那一路在接点前已经有琵琶余音在响；"
     "125 Hz 一带的余音被切掉一点；笛子比原来的拍子早到不到 10 毫秒。这几样我没法证明听不出来，盲听给的是 1 分不是 0 分。"),
    ("R25_b34", "高",
     "两处是同一段音乐重新演了一遍，前后各 4 小节都像，接缝的各项数字全部落在原曲普通小节线的范围里，是所有候选里最干净的。",
     "一圈只有 60 秒，而且循环里只有主题 B2、间奏、再现 B1'，主题 A 放过一次以后再也不回来；"
     "接回去以后比原曲接下去的那一小节轻一点、低音少一点。"),
    ("K_C66_b7_db5", "中",
     "和甲的 C66_b7 是同一圈（141.6 秒）：再现段最后的长音 → 前奏最后 2 小节的琵琶 → 笛子弱起 → 主题 A1。"
     "不同的是把接点挪到琵琶重拍之前 5 毫秒、过渡只有 0.02 秒，长音和低音完整放完才换，"
     "正好对着盲听里对 C66_b7 的那句批评（余韵收得偏快）。原曲在这里本来也是「乐队长音 → 琵琶独奏」。",
     "没有人听过。盲听里说的另一半问题（琵琶音色突然更近、更干、更亮）这个切法改不了；"
     "接点离琵琶的起音只有两三毫秒，差 5 毫秒数字就变（往前 5 毫秒多消失变成 0.66，往后 5 毫秒琵琶的头被削掉 0.30），做的时候不能四舍五入。"),
    ("K_a1_pickup_141", "中",
     "和第 1 名落在同一个地方（笛子弱起 → 主题 A1），只是从第一次琵琶独奏的最后一拍就接回去，不放尾句和第二次琵琶独奏，一圈 141.6 秒。"
     "接点处的音量台阶比第 1 名小，余音盖得更住，接回去以后和原曲接下去的音量几乎一样。",
     "没有人听过。放出去那一路在接点处比第 1 名响（琵琶独奏的最后一个音还没落下去就换了）；少了尾句，听起来是「没收完就又开始」还是「更紧凑」，要靠耳朵判断。"),
    ("K_C42_b7_pk", "中",
     "主题 B2 在第 41 小节收住（全曲最轻的一条小节线）→ 前奏最后 2 小节的琵琶 → 笛子弱起 → 主题 A1，一圈 84 秒，"
     "循环里是 A1、A2、B1、B2 加 2 小节琵琶过门。接点两边都很轻，多起音、多消失都量不到。",
     "没有人听过。一圈只有 84 秒，间奏和再现都不在循环里；收住的第二下被琵琶弱起换掉了（想完整保留收住，用 K_C42_b7_db：17.07 → 101.07）；"
     "拍子比原来早到十来毫秒；和 C66 那一圈一样有「琵琶音色突然变干」的可能。"),
]

# 被否掉的候选和理由里的文字部分（数字在生成时取）
REJECT_NOTE = {
    "tag_repeat_72": "和原曲自己在 163.23 的走法几乎一样（后面 1、2 小节都很像），但盲听给了 5 分：从安静的琵琶独奏直接跳进全体合奏的中段。循环里也没有主题 A。",
    "R30_b39": "和 tag_repeat_72 是同一圈音乐（只是接点挪到 2 拍半以后、用 0.1 秒过渡）。接点前后 1 小节很像，但往前、往后看 4 小节就不像了，没有人听过。",
    "R25_b35h": "和 R25_b34 是同一圈，接点挪到乐句中间，各项数字没有更好，没有理由换。",
    "repeat_60": "和 R25_b34 是同一圈，硬切、不微调。多消失和「接进来的起音被削弱」都刚过我定的 0.5 那条线，拍子晚到 9 毫秒左右，不如 R25_b34 干净；没有人听过。不单独排名。",
    "C42_b9": "笛子弱起是在 0.35 秒的过渡里淡进来的，没有头；收住的第二下被删掉。盲听 4 分，说像抢拍。",
    "a1_pickup_79": "贴着弱起硬切，比 C42_b9 干净，但接点前后的音量台阶很大，收住的两下都没了。盲听 3 分。",
    "C66_b7": "盲听 2 分。0.2 秒的过渡开始得太早，长音和低音在小节线之前就淡掉了。同一圈改用 K_C66_b7_db 的切法。",
    "P34_b23h": "接点在乐句中间，接回去以后比原曲接下去的地方轻；没有人听过，数字上也不比 R25_b34 好。",
    "P50_b9": "低音被一刀切掉，高频也少一截。盲听 4 分。",
    "C42_b1": "回到前奏第 1 小节：声场一下子变窄（全曲小节线里最大的一档），拍子早到 20 毫秒左右，循环里每一圈都要重放 8 小节前奏。",
    "dacapo_98": "同 C42_b1，另有接进来那一路的余音没有头。",
    "C67_b8": "琵琶独奏接琵琶独奏，两段的声场宽度差得多，最容易听出是两段不同的录音。",
    "dacapo_173": "琵琶独奏接前奏的琵琶：声场变窄、音色变亮都是全曲小节线里最大的一档，另有没有头的余音和 17 毫秒的拍子跳。想要「整首从头来」的话它是唯一像样的，但我不建议。",
    "a1_downbeat_153": "和第 1 名是同一圈，不带笛子弱起、直接从重拍进：音量台阶更大，声场也跟着变。盲听 2 分，不如带弱起的。",
    "a2_downbeat_134": "直接从 A2 的重拍进，主题 A1 不在循环里。盲听 3 分。",
    "interlude_74": "循环里只有间奏以后的部分，没有主题 A 和 B 的第一遍；接点前后频谱差别是全曲小节线里最大的一档。",
    "W_full": "整首放完再从头来：听得出是「结束了又开始」。原曲文件在混响还没落完的地方就截断了，接回去以后低音和音量都对不上。只能当退路。",
    "whole_song_185": "同 W_full。",
    "prev_84_144": "上一轮选的那一对，和 R25_b34 是同一圈，接点在乐句中间，过渡 0.5 秒里有 1 dB 以上的凹，不如 R25_b34。",
    "K_R33_b29": "核对员自己找的另一处重复（相隔 33 小节，一圈 79.2 秒）：能用，但接回去以后明显变轻，往后 4 小节就不像了，不如 R25_b34。",
    "K_R33_b28h": "同 K_R33_b29。",
    "K_R33_b27": "同 K_R33_b29。",
    "K_C66_b7_cut": "第 3 名同一圈的另一种切法（接点在小节线前 0.25 秒）：长音被提前切断，不如 _db5。",
    "K_C66_b7_pk": "第 3 名同一圈的另一种切法（接点在琵琶弱起之前）：长音少放 0.3 秒，不如 _db5。",
    "K_C66_b7_db": "第 3 名同一圈，接点再早 5 毫秒（琵琶重拍前 10 毫秒）：长音和琵琶之间空出几毫秒，多消失 0.66，不如 _db5。",
    "K_C66_b7_db0": "第 3 名同一圈，接点再晚 5 毫秒（正好在小节线上）：琵琶重拍的头被过渡削掉一点（0.30），不如 _db5。",
    "K_C42_b7_xf": "K_C42_b7_pk 的 0.2 秒过渡版：过渡里两路叠在一起，不如短切。",
    "K_C42_b7_db": "K_C42_b7_pk 的另一种切法（收住完整保留，琵琶从重拍进）：数字上同样干净，作为第 5 名的备选写法。",
}


def F(v, spec: str = ".1f", plus: bool = False) -> str:
    if v is None:
        return "—"
    if isinstance(v, str):
        return v
    return format(v, ("+" if plus else "") + spec)


def table(head: list, rows: list) -> str:
    lines = ["| " + " | ".join(head) + " |", "|" + "|".join(["---"] * len(head)) + "|"]
    for r in rows:
        lines.append("| " + " | ".join(str(x) for x in r) + " |")
    return "\n".join(lines)


def var(seams: dict, cid: str, xf=None) -> dict:
    e = seams[cid]
    key = f"{(e['suggested_xf'] if xf is None else xf):g}"
    return e["variants"][key]


def first_in(r: dict, min_s: float = 0.8):
    """接点之后，接进来那一路第一个够强的起音（离接点几毫秒）"""
    for ms, s in r["in_onsets_near"]:
        if ms >= -3 and s >= min_s:
            return ms
    return None


def sims(f: dict, b0: float, b1: float) -> dict:
    s0 = int(round((b0 - c.BAR0) / ss.SLOT))
    s1 = int(round((b1 - c.BAR0) / ss.SLOT))
    total = len(f["rhythm"])
    out = {}
    for name, nb in (("1", 1), ("4", 4)):
        k = nb * ss.SPB
        out["pre" + name] = ss.window_sim(f, s0 - k, s1 - k, k)["all"] if s0 - k >= 0 else None
        out["post" + name] = ss.window_sim(f, s0, s1, k)["all"] if s1 + k <= total else None
    return out


def pc(r: dict, key: str, pkey: str, spec: str = ".1f") -> str:
    return f"{F(r[key], spec, True)}（{r[pkey]}%）"


def main() -> None:
    seams = c.load_json("seams.json")
    grid = c.load_json("grid.json")
    bars = c.load_json("bars.json")
    selfsim = c.load_json("selfsim.json")
    fine = c.load_json("finetune.json")
    adopted = c.load_json("adopted.json")
    mp3 = c.load_json("mp3_check.json")
    scan = c.load_json("scan_seam.json")
    feats = dict(np.load(c.OUT / "slots.npz"))
    who = {cid: w for cid, w, *_ in cand.ANALYST + cand.PREVIOUS + cand.MINE}
    who_txt = {"f1": "甲", "f2": "乙", "check": "核对员", "上一轮": "上一轮"}
    order = [t[0] for t in cand.ANALYST + cand.PREVIOUS + cand.MINE]
    L = []
    add = L.append

    add("# 营业曲 A 单独循环：核对员的报告\n")
    add("原曲：`music_src/out/suno/biz_a_src.wav`（48 kHz，186.88 秒，100 BPM，一小节 2.4 秒，第 k 条小节线在 0.03 + 2.4k 秒）。"
        "所有时间都是原曲里的秒数。\n")
    add("**先说清楚三件事：**\n")
    add("1. 我听不了声音。下面全部是量出来的数字，「听不听得出」只能靠数字推，推不出来的地方都写了「没法确认」。")
    add(f"2. 盲听分数不是我量的，是另一份记录（`{G5_FILE}`，Gemini 听的，一个听的人、听了一遍）里的，这里只照抄作对照。"
        "我开始核对以后才发现这次盲听已经做完、`edit_plan.json` 里也已经写进了 `biz_a_loop`，所以我把它当成一条独立的证据，和自己的数字放在一起看。")
    add("3. 接缝是照成品脚本 `build_suno.render_loop` 的做法拼的：每个候选、每种过渡长度我都拿自己拼的和它逐点相减，"
        f"最大差是 {max(v['identity_max_diff'] for e in seams.values() for v in e['variants'].values()):.1e}（0 = 一模一样）。\n")

    # ---------- 结论 ----------
    add("## 1. 结论\n")
    add("- 两位分析员的候选里，**接缝最干净的是甲的 R25_b34**（一圈 60 秒），**最适合当「整首单独循环」的是乙的 a1_pickup_153**（一圈 153.6 秒）。"
        "两样证据（我的数字、盲听）指向同一个结果。")
    add(f"- `edit_plan.json` 里已经采用的 `biz_a_loop`（21.638 → 175.238，seam_pad 0.613，过渡 0.02）和乙的 a1_pickup_153 "
        f"**逐点相同**（最大差 {adopted['same_as_a1_pickup_153_max_diff']:.1e}），压成 MP3 以后接缝也没有变坏（第 7 节）。这个选择我没有异议。")
    add("- 我另外找到 3 个两位分析员都没提的接法（K_C66_b7_db5、K_a1_pickup_141、K_C42_b7_pk），接缝上的数字和已采用的在同一档，"
        "但**没有人听过**，所以只排在后面，建议放进下一轮盲听（第 11 节）。")
    add("- 「整首放完再从头来」不值得当正式候选，只能当退路（第 8.2 节）。\n")
    rows = []
    for i, (cid, conf, why, risk) in enumerate(RANKED, 1):
        r = var(seams, cid)
        g = G5.get(cid)
        rows.append([i, f"`{cid}`", who_txt[who[cid]], r["start"], r["t0"], r["t1"], f"{r['bars']:.3f}", f"{r['length']:.3f}", r["xf"],
                     conf, f"{g[0]} 分" if g else "没听过"])
    add(table(["名次", "候选", "谁提的", "文件起点", "循环起点", "循环终点", "小节数", "循环秒数", "过渡", "把握", "盲听 G5 接缝分"], rows))
    add("")
    add("循环起点 / 终点是按成品默认的写法给的（接点在循环点之前 0.25 秒）。第 1 名在 `edit_plan.json` 里用的是等价的另一种写法"
        f"（循环点 21.638 / 175.238，seam_pad 0.613，接点同样在 {adopted['cut'][0]} ↔ {adopted['cut'][1]} 秒）。\n")
    for i, (cid, conf, why, risk) in enumerate(RANKED, 1):
        r = var(seams, cid)
        add(f"**{i}. `{cid}`**（接点 {r['cut_t0_side']} ↔ {r['cut_t1_side']} 秒；前面只放一次的部分 {r['once_only']} 秒；第一次接缝在开始播放后 {r['first_seam_at_play']} 秒）")
        add(f"- 为什么：{why}")
        add(f"- 我量到的：接点前放出去的声音 {r['out_tail_50ms_db']} dBFS，接进来 {r['in_head_50ms_db']} dBFS；"
            f"接点前后 0.6 秒音量差 {pc(r, 'step_cut_06', 'step_cut_06_pct')}，小节线前后各一小节差 {pc(r, 'step_bar_24', 'step_bar_24_pct')}；"
            f"多起音 {r['extra_onset']:.2f}、多消失 {r['extra_offset']:.2f}、接进来的起音被削弱 {r['weakened_in_onset']:.2f}；"
            f"差半音的音 {len(r['semitone_pairs'])} 对；声场宽度 {pc(r, 'width_step_db', 'width_pct')}；拍子跳 {F(r['beat_jump_ms'], '.1f', True)} 毫秒；"
            f"回放差 {F(r['return_diff_db'], '.2f', True)} dB。")
        add(f"- 风险：{risk}\n")

    # ---------- 量法 ----------
    add("## 2. 我是怎么量的\n")
    st = grid["self_test"]
    add("- **起音**：把声音分成 24 个频段，看每个频段每 2 毫秒涨了多少（只算涨的），加起来。精确到毫秒的地方用 256 个采样点的短窗。"
        f"用合成的拨弦声和敲击声自测：量出来的时间比真实的晚 {st['pluck']['raw_bias_ms']} / {st['hit']['raw_bias_ms']} 毫秒"
        f"（散布 {st['pluck']['spread_ms']} / {st['hit']['spread_ms']} 毫秒），已经扣掉。")
    add(f"- **起音强度的单位**：全曲普通起音的强度（= {grid['unit']:.1f}，写在 grid.json 里）。下面的「多起音 / 多消失 / 被削弱 / 被删掉」都是这个单位。"
        "我自己定的线：0.5 以上可能听得见，1 以上很可能听得见。这条线没有听感实验支持，只是和盲听的结果大致对得上（第 5 节）。")
    add("- **多起音 / 多消失**：把接好的声音和两路原声分别比，接缝一带多出来的「突然出现」和「突然消失」。两路原声里本来就有的不算。")
    add("- **百分数**：括号里的百分数 = 这个变化比原曲里百分之多少的普通小节线变化都大。90% 以上我当作「少见」，99～100% 当作「原曲里几乎没有这么大的」。")
    add("- **像不像**：把每小节分成 16 格，每格算音名（占 0.5）、低音（0.15）、频谱形状（0.2）、节奏（0.15），两段逐格比，1 = 完全一样。"
        f"全曲任意两处的基线：1 小节窗 中位 {selfsim['baseline_1bar'][0]:.2f} / 95% {selfsim['baseline_1bar'][1]:.2f} / 99% {selfsim['baseline_1bar'][2]:.2f}；"
        f"4 小节窗 {selfsim['baseline_4bar'][0]:.2f} / {selfsim['baseline_4bar'][1]:.2f} / {selfsim['baseline_4bar'][2]:.2f}。")
    add("- **拍子跳**：接点两边各自的拍子离名义拍点偏多少，加上循环长度离整数小节的差。正数 = 接回去以后拍子晚到，负数 = 早到。")
    add("- **回放差**：接回去以后的那一小节，比原曲本来要接下去的那一小节响多少。重复类里它应该接近 0；"
        "收尾类里它只说明「接下去放的音乐和原曲不一样」，本身不算毛病。")
    add("- 这些量法都是我自己写的（`common.py`、`seamlib.py`），没有调用两位分析员的函数。\n")
    ns = bars["natural_steps"]

    def q(key: str) -> list:
        v = np.abs([x[key] for x in ns])
        return [float(np.percentile(v, 50)), float(np.percentile(v, 90)), float(v.max())]

    add(f"原曲里 {len(ns)} 条普通小节线前后的变化（绝对值），作为「正常范围」：\n")
    add(table(["量的是什么", "一半的小节线不超过", "九成不超过", "最大"],
              [["小节线前后各 2.4 秒的音量差（dB）"] + [f"{x:.2f}" for x in q("step24")],
               ["小节线前后各 0.6 秒的音量差（dB）"] + [f"{x:.2f}" for x in q("step06")],
               ["1/3 倍频程频谱形状的差（dB）"] + [f"{x:.1f}" for x in q("shape")],
               ["低音 40～120 Hz 的差（dB）"] + [f"{x:.1f}" for x in q("sub")],
               ["声场宽度的差（dB）"] + [f"{x:.1f}" for x in q("width")],
               ["亮度（频谱重心）的差（倍频程）"] + [f"{x:.2f}" for x in q("centroid_oct")]]))
    add("")

    # ---------- 拍子和段落 ----------
    add("## 3. 原曲的拍子和段落（我自己量的）\n")
    fit = grid["fit"]
    add(f"- 用 {fit['n_bars_used']} 条小节线上的重拍拟合：一小节 {fit['bar_seconds']:.5f} 秒，第 0 条小节线在 {fit['bar0']:.4f} 秒。"
        "和「2.4 秒、0.03 秒」的说法一致，整首 77 小节累计只差几毫秒。")
    add("- 但各段的重拍并不都踩在名义小节线上（下表「重拍偏差」）：前奏头几小节早 10 毫秒左右，主题 A2 到 B2 晚 5～14 毫秒，间奏到再现基本准。"
        "所以两处「重复」里对应的拍子，实际相隔比整数小节短几毫秒到十几毫秒（R25 那一对我量到 8 毫秒左右，见 4.1 的「拍子跳」和第 6 节）——"
        "甲的微调（-9、-16 毫秒）方向和大小都对得上。\n")
    gb = {b["bar"]: b for b in grid["bars"]}
    bb = {b["bar"]: b for b in bars["bars"]}
    rows = []
    for a, b, name in SECTIONS:
        ks = [k for k in range(a, b + 1) if k in bb]
        devs = [gb[k]["dev_ms"] for k in ks if k in gb and gb[k].get("dev_ms") is not None and k >= 1]
        dev_txt = f"{np.median(devs):+.0f}（{min(devs):+.0f}～{max(devs):+.0f}）" if devs else "—"
        last = bb[ks[-1]]
        rows.append([f"{a}～{b}" if a != b else f"{a}", f"{c.bar_time(a):.2f}～{c.bar_time(b + 1):.2f}", name,
                     f"{np.mean([bb[k]['rms'] for k in ks]):.1f}", f"{np.mean([bb[k]['sub'] for k in ks]):.1f}",
                     dev_txt, f"{last['last100']:.1f}"])
    add(table(["小节", "秒", "段落", "平均音量 dBFS", "低音 40～120 Hz dBFS", "重拍偏差 毫秒：中位（范围）", "这一段最后 100 毫秒 dBFS"], rows))
    add("")
    quiet = sorted([b for b in bars["bars"] if 1 <= b["bar"] <= 76], key=lambda b: b["last100"])[:6]
    add("小节末尾最轻的 6 个小节（最适合「收住再起」的地方）："
        + "；".join(f"第 {b['bar']} 小节（到 {c.bar_time(b['bar'] + 1):.2f} 秒）{b['last100']:.1f} dBFS" for b in quiet) + "。\n")

    # ---------- 逐个核对 ----------
    add("## 4. 逐个核对两位分析员的候选\n")
    add("### 4.1 位置和拍子\n")
    add("核对的办法：循环长度是不是整数小节；硬切的（过渡 0.01～0.03 秒）接点是不是正好落在接进来的起音之前；"
        "用过渡的，两路的拍子对不对得上（拍子跳、起音互相关）。\n")
    rows = []
    for cid in order:
        e = seams[cid]
        r = var(seams, cid)
        off = (r["length"] - round(r["bars"]) * c.BAR) * 1000
        fi = first_in(r)
        rows.append([f"`{cid}`", who_txt[e["from"]], f"{r['t0']} → {r['t1']}", r["xf"], f"{r['cut_t0_side']} ↔ {r['cut_t1_side']}",
                     f"{r['bars']:.3f}", f"{r['length']:.3f}", f"{off:+.0f}", F(fi, "d"),
                     F(r["beat_jump_ms"], ".1f", True), f"{e['align']['best_lag_ms']:+d}（{e['align']['r_best']:.2f}）"])
    add(table(["候选", "谁", "循环点", "过渡", "接点（t0 侧 ↔ t1 侧）", "小节数", "循环秒数", "离整数小节 毫秒",
               "接点后第一个强起音 毫秒", "拍子跳 毫秒", "起音最对齐时 t1 侧要晚 毫秒（相关）"], rows))
    add("")
    add("核对结果：")
    add("- **两位分析员给的 t0 / t1 都和我量的对得上，没有哪一个需要我改成自己的数。** 甲的小节线就是名义小节线（0.03 + 2.4k）；"
        "乙的循环点 = 接点 + 0.25 秒，接点放在名义拍点之前 5 毫秒。")
    add("- 循环长度：甲故意微调了 5 个（R25_b34 -9、R25_b35h -16、R30_b39 -7、P34_b23h -8、P50_b9 +3 毫秒，见上表），其余全部是整数小节。")
    add("- 乙的硬切候选，接点之后 6～22 毫秒就是接进来的第一个强起音（上表第 9 列），没有切进起音里面的。")
    add("- 拍子跳超过 5 毫秒的：见上表。回到前奏头几小节的（dacapo_173、dacapo_98、C42_b1）最大，17～20 毫秒，因为前奏头几小节本身就早 10 毫秒。"
        "已采用的 a1_pickup_153 是 "
        f"{var(seams, 'a1_pickup_153')['beat_jump_ms']:+.1f} 毫秒（笛子早到一点）。这么小的拍子差听不听得出，我没法确认。\n")

    add("### 4.2 音量\n")
    rows = []
    for cid in order:
        r = var(seams, cid)
        dip = "—" if r["xf_dip_db"] is None else f"{r['xf_dip_db']:+.2f} / {r['xf_bump_db']:+.2f}"
        rows.append([f"`{cid}`", r["out_tail_50ms_db"], r["in_ring_before_cut_db"], r["in_head_50ms_db"],
                     pc(r, "step_cut_06", "step_cut_06_pct"), pc(r, "step_bar_24", "step_bar_24_pct"),
                     F(r["orig_step_at_B1_24"], ".1f", True), F(r["return_diff_db"], ".2f", True), dip])
    add(table(["候选", "接点前放出去的最后 50 毫秒 dBFS", "接进来那一路淡入前已经在响 dBFS", "接进来头 50 毫秒 dBFS",
               "接点前后 0.6 秒音量差 dB", "小节线前后 2.4 秒音量差 dB", "原曲自己在循环终点处的 2.4 秒音量差 dB", "回放差 dB",
               "过渡段里 凹 / 鼓 dB"], rows))
    add("")
    add("「接进来那一路淡入前已经在响」比「放出去的最后 50 毫秒」响很多的时候，就是有一个没有头的余音突然冒出来。\n")

    add("### 4.3 音色和接缝上的瑕疵\n")
    rows = []
    for cid in order:
        r = var(seams, cid)
        um = "—" if r["tail_unmasked_db"] is None else f"{r['tail_unmasked_db']:+.1f} @ {r['tail_unmasked_band']} Hz"
        rows.append([f"`{cid}`", f"{r['shape_rms_db']:.1f}（{r['shape_pct']}%）", f"{r['band_step']['sub']:+.1f}（{r['sub_step_pct']}%）",
                     pc(r, "centroid_step_oct", "centroid_pct", ".2f"), pc(r, "width_step_db", "width_pct"),
                     f"{r['extra_onset']:.2f}", f"{r['extra_offset']:.2f}", f"{r['weakened_in_onset']:.2f}", f"{r['lost_out_onset']:.2f}",
                     len(r["semitone_pairs"]), um])
    add(table(["候选", "频谱形状差 dB", "低音差 dB", "亮度差 倍频程", "声场宽度差 dB", "多起音", "多消失", "接进来的起音被削弱",
               "放出去的起音被删", "差半音的音（对）", "余音没盖住 dB @ 频段"], rows))
    add("")
    add("「余音没盖住」= 放出去那一路最后 100 毫秒里，某个频段比接进来的头 100 毫秒响多少（只看 -60 dBFS 以上的）；正数越大，越可能听到余音被切断。"
        "「放出去的起音被删」在收尾类的候选里不一定是坏事（本来就是要换掉那一拍），要看换掉的是什么。\n")

    add("### 4.4 接点前后的音乐像不像\n")
    rows = []
    for cid in order:
        r = var(seams, cid)
        s = sims(feats, r["B0"], r["B1"])
        rows.append([f"`{cid}`", f"{r['B0']} ↔ {r['B1']}", F(s["pre4"], ".2f"), F(s["pre1"], ".2f"), F(s["post1"], ".2f"), F(s["post4"], ".2f")])
    add(table(["候选", "比的两处", "前 4 小节", "前 1 小节", "后 1 小节", "后 4 小节"], rows))
    add("")
    add("「前」像 = 放出去那一路在接点之前，和接进来那一路「本来的前文」像；「后」像 = 接回去以后放的，和原曲本来要接着放的像。"
        "真正的重复两边都像；收尾类只要求接得顺，不要求像。\n")

    add("### 4.5 换几种过渡长度\n")
    rows = []
    for cid in ["R25_b34", "repeat_60", "R30_b39", "a1_pickup_153", "a1_pickup_79", "C42_b9", "C66_b7", "tag_repeat_72",
                "K_C66_b7_db5", "K_a1_pickup_141", "K_C42_b7_pk", "K_C42_b7_db"]:
        e = seams[cid]
        for key, r in sorted(e["variants"].items(), key=lambda kv: float(kv[0])):
            mark = "（建议）" if abs(float(key) - e["suggested_xf"]) < 1e-9 else ""
            dip = "—" if r["xf_dip_db"] is None else f"{r['xf_dip_db']:+.2f} / {r['xf_bump_db']:+.2f}"
            rows.append([f"`{cid}`", f"{key}{mark}", f"{r['extra_onset']:.2f}", f"{r['extra_offset']:.2f}", f"{r['weakened_in_onset']:.2f}",
                         f"{r['lost_out_onset']:.2f}", pc(r, "step_cut_06", "step_cut_06_pct"), dip, len(r["semitone_pairs"])])
    add(table(["候选", "过渡 秒", "多起音", "多消失", "接进来的起音被削弱", "放出去的起音被删", "接点前后 0.6 秒音量差 dB", "凹 / 鼓 dB", "差半音（对）"], rows))
    add("")
    add("看下来：真正的重复（R25_b34）用 0.25 秒最好，再长（0.5 秒）开始有凹；贴着弱起切的收尾类（a1_pickup_153、a1_pickup_79 和我加的几个）都是 0.02 秒最好，"
        "过渡一长，接进来的弱起就没有头了。两位分析员建议的过渡长度大多是我量到的最好或接近最好的一档，两个例外："
        "repeat_60 用 0.06 秒时多消失比 0.02 秒小（但多出 1 对差半音的音）；C42_b9 那个接点位置无论过渡多长都不行"
        "（短了笛子的余音突然冒出来，长了收住的那一下被删掉）。\n")

    # ---------- 和盲听对照 ----------
    add("## 5. 和盲听 G5 对照\n")
    add(f"盲听分数出自 `{G5_FILE}`，不是我量的。把它和我的数字放在一起，看我的量法靠不靠得住：\n")
    rows = []
    for cid, (score, grade) in sorted(G5.items(), key=lambda kv: kv[1][0]):
        r = var(seams, cid)
        rows.append([f"`{cid}`", score, grade, f"{r['extra_onset']:.2f} / {r['extra_offset']:.2f}",
                     f"{r['weakened_in_onset']:.2f} / {r['lost_out_onset']:.2f}",
                     pc(r, "step_cut_06", "step_cut_06_pct"), pc(r, "step_bar_24", "step_bar_24_pct"), pc(r, "width_step_db", "width_pct"),
                     f"{r['band_step']['sub']:+.1f}（{r['sub_step_pct']}%）"])
    add(table(["候选", "盲听接缝分", "盲听等级", "多起音 / 多消失", "被削弱 / 被删", "接点前后 0.6 秒 dB", "小节线前后 2.4 秒 dB", "声场宽度 dB", "低音 dB"], rows))
    add("")
    add("盲听里的对照片段：" + "；".join(f"{name} → {s} 分" for name, s in G5_CONTROLS) + "。\n")
    t72 = var(seams, "tag_repeat_72")
    add("对得上的：R25_b34 各项都在正常范围，0 分；a1_pickup_153 接缝本身干净，1 分；C66_b7 的长音和低音被提前淡掉，听的人说「余韵收得偏快」；"
        "C42_b9 的笛子没有头、收住的一下被删，听的人说「抢拍」；P50_b9 低音被一刀切掉，4 分。")
    add(f"**对不上的一处**：tag_repeat_72 接回去以后放的和原曲本来要放的几乎一样（小节线前后音量差 {t72['step_bar_24']:+.1f} dB，"
        f"原曲自己在那里是 {t72['orig_step_at_B1_24']:+.1f} dB；回放差 {t72['return_diff_db']:+.2f} dB），却得了 5 分。"
        "也就是说，听的人打的分有一部分是「这个地方的音乐本身突不突然」，不全是「有没有剪过」。"
        "下一轮应该把原曲 163.23 前后（没剪）也放进对照里，才知道 5 分里有多少是剪出来的。\n")

    # ---------- 微调 ----------
    add("## 6. 重复类：循环终点挪几毫秒\n")
    add("把循环终点从整数小节的位置往前、往后挪，看两路对得齐不齐（`finetune.py`）。"
        "「波形相关」主要反映低音的相位：负得多的时候两路的低音在过渡里互相抵消（凹）；正得多的时候叠加（鼓）。\n")
    rows = []
    for name, rws in fine.items():
        best = max(rws, key=lambda x: x["onset_corr"])
        zero = [x for x in rws if x["dt_ms"] == 0][0]
        flat = min(rws, key=lambda x: max(abs(x["dip"]), abs(x["bump"])))
        rows.append([name, f"{zero['t1']:.3f}", f"{zero['dip']:+.2f} / {zero['bump']:+.2f}", f"{zero['onset_corr']:.2f}",
                     f"{best['t1']:.3f}（{best['dt_ms']:+d}）", f"{best['onset_corr']:.2f}", f"{best['dip']:+.2f} / {best['bump']:+.2f}",
                     f"{flat['t1']:.3f}（{flat['dt_ms']:+d}）", f"{flat['dip']:+.2f} / {flat['bump']:+.2f}"])
    add(table(["哪一对", "整数小节时的 t1", "凹 / 鼓 dB", "起音相关", "起音最对齐的 t1（挪 毫秒）", "起音相关", "那时的凹 / 鼓 dB",
               "凹和鼓都最小的 t1（挪 毫秒）", "凹 / 鼓 dB"], rows))
    add("")
    r25 = fine[[k for k in fine if k.startswith("R25_b34")][0]]
    at9 = [x for x in r25 if x["dt_ms"] == -9][0]
    at14 = [x for x in r25 if x["dt_ms"] == -14][0]
    add(f"- R25_b34：甲给的 141.621（-9 毫秒）处，凹 / 鼓 {at9['dip']:+.2f} / {at9['bump']:+.2f} dB，波形相关 {at9['wave_corr']:+.2f}，是个不凹也不鼓的位置。"
        f"起音对得最齐的是 -14 毫秒（141.616），但那里两路的低音正好反相（波形相关 {at14['wave_corr']:+.2f}，凹 {at14['dip']:+.2f} dB），反而不好。"
        "所以**甲的 141.621 我不改**。")
    add("- 起音相关最高也只有 0.3～0.5：两处是重新演的一遍，不是同一段录音的拷贝，毫秒级上本来就对不死。")
    add(f"- 乙的 repeat_60（整数小节、硬切）拍子跳 {var(seams, 'repeat_60')['beat_jump_ms']:+.1f} 毫秒，甲的 R25_b34 是 {var(seams, 'R25_b34')['beat_jump_ms']:+.1f} 毫秒。"
        "两个数都小，哪个更好听我没法确认；盲听只听了甲的。\n")

    # ---------- 已采用的方案 ----------
    add("## 7. 已经采用的 `biz_a_loop` 和 MP3\n")
    add(f"- 和乙的 a1_pickup_153 对齐接点后逐点相减：最大差 {adopted['same_as_a1_pickup_153_max_diff']:.1e}。接点在 {adopted['cut'][0]} ↔ {adopted['cut'][1]} 秒，循环 {adopted['bars']} 小节。")
    add(f"- 成品文件里，循环终点前后各 {adopted['identical_zone_s']} 秒和循环起点前后各 {adopted['identical_zone_s']} 秒逐点相同（最大差 {adopted['identical_zone_max_diff']:.1e}）。"
        "所以播放器的时间偏几十毫秒也不会出问题。")
    strongest = max(adopted["onsets_near_21_63"], key=lambda x: x[1])
    lv = {row[0]: row for row in adopted["level_5ms_near_21_63"]}
    add(f"- `edit_plan.json` 的说明里写「主题 A1 第一个重拍实际比小节线晚 21.6 毫秒才响」。我量到的是：150 Hz 以上的起音在 {strongest[0]:.4f} 秒"
        f"（比 21.63 {1000 * (strongest[0] - 21.63):+.1f} 毫秒）；150 Hz 以下的低音在 21.625 秒还是 {lv[21.625][2]} dBFS，21.635 秒 {lv[21.635][2]}，"
        f"21.655 秒 {lv[21.655][2]} dBFS。也就是说「晚 21.6 毫秒」说的是低音，琵琶 / 笛子那一下其实略早于小节线。"
        "因为循环点前后 0.613 秒都相同，这个差别不影响成品，只是说明写得不够准。")
    add("- 压成 MP3（和成品同样的参数）再解码，模拟播放器「放到循环终点、跳回循环起点」，并故意让播放器的时间偏 -50～+50 毫秒：\n")
    rows = []
    for name, v in mp3.items():
        rws = v["rows"] if isinstance(v, dict) else v
        errs = [x["err_vs_lossless_db"] for x in rws]
        rows.append([name, rws[0]["decoder_lag_samples"], f"{rws[0]['codec_err_far_db']:.1f}", f"{min(errs):.1f}～{max(errs):.1f}",
                     f"{max(x['extra_onset'] for x in rws):.2f}", f"{max(x['extra_offset'] for x in rws):.2f}",
                     f"{max(x['jump_step_percentile'] for x in rws):.1f}%"])
    add(table(["方案", "解码后开头偏移 采样点", "离接缝很远处的压缩误差 dB（相对声音）", "接缝处的误差 dB（5 种偏移的范围）", "多起音（最大）",
               "多消失（最大）", "跳的那一下的采样点差，在附近相邻差里排第几（最大）"], rows))
    add("")
    add("接缝处的误差和离接缝很远的地方是一个量级，多起音 / 多消失都很小，跳的那一下也没有比附近的波形更陡。"
        "**结论：压成 MP3 不会把 0.02 秒的短过渡或者循环的那一跳弄坏。**（这是用 ffmpeg 解码模拟的，真手机上的浏览器我没法量。）\n")

    # ---------- 核对员自己加的 ----------
    add("## 8. 两位分析员没提的接法，和「整首从头来」\n")
    add("### 8.1 我加的候选\n")
    rows = []
    for cid in [t[0] for t in cand.MINE]:
        r = var(seams, cid)
        s = sims(feats, r["B0"], r["B1"])
        rows.append([f"`{cid}`", f"{r['t0']} → {r['t1']}", r["xf"], f"{r['cut_t0_side']} ↔ {r['cut_t1_side']}", f"{r['bars']:.2f}", f"{r['length']:.1f}",
                     f"{r['out_tail_50ms_db']} / {r['in_ring_before_cut_db']} / {r['in_head_50ms_db']}",
                     pc(r, "step_cut_06", "step_cut_06_pct"), f"{r['extra_onset']:.2f} / {r['extra_offset']:.2f}",
                     pc(r, "width_step_db", "width_pct"), F(r["beat_jump_ms"], ".1f", True), F(r["return_diff_db"], ".2f", True), F(s["post1"], ".2f")])
    add(table(["候选", "循环点", "过渡", "接点", "小节", "秒", "放出去 / 已在响 / 接进来 dBFS", "接点前后 0.6 秒 dB", "多起音 / 多消失",
               "声场宽度 dB", "拍子跳 毫秒", "回放差 dB", "后 1 小节像不像"], rows))
    add("")
    db_, c66 = var(seams, "K_C66_b7_db5"), var(seams, "C66_b7")
    d10, d0 = var(seams, "K_C66_b7_db"), var(seams, "K_C66_b7_db0")
    add(f"- **K_C66_b7_db5**：甲的 C66_b7 用 0.2 秒过渡、接点在小节线前 0.25 秒，结果再现段最后那个长音的低音在小节线之前就淡没了"
        f"（接点前后 0.15 秒的低音 {c66['sub_015_before_after'][0]} → {c66['sub_015_before_after'][1]} dBFS，原曲那里本来接着是 {c66['sub_orig_out_next_015']} dBFS）。"
        f"我把接点挪到琵琶重拍之前 5 毫秒（{db_['cut_t0_side']} ↔ {db_['cut_t1_side']}）：长音完整放完（接点前 {db_['out_tail_50ms_db']} dBFS），"
        f"琵琶从重拍进（{db_['in_head_50ms_db']} dBFS），余音在每个倍频程都被琵琶盖住（没盖住 {db_['tail_unmasked_db']:+.1f} dB）。"
        "原曲在 158.43 本来就是「乐队长音 → 琵琶独奏」，这里只是把后面的琵琶独奏换成前奏最后 2 小节的琵琶。"
        f"接点的位置很敏感，三档我都量了：重拍前 10 毫秒（_db）多消失 {d10['extra_offset']:.2f} / 被削弱 {d10['weakened_in_onset']:.2f}；"
        f"前 5 毫秒（_db5）{db_['extra_offset']:.2f} / {db_['weakened_in_onset']:.2f}；正好在小节线上（_db0）{d0['extra_offset']:.2f} / {d0['weakened_in_onset']:.2f}。取中间一档。")
    a141, a153 = var(seams, "K_a1_pickup_141"), var(seams, "a1_pickup_153")
    add(f"- **K_a1_pickup_141**：和已采用的方案落点相同，只是早 5 小节接回去（不放尾句和第二次琵琶独奏）。接点前后 0.6 秒音量差 {a141['step_cut_06']:+.1f} dB"
        f"（已采用的是 {a153['step_cut_06']:+.1f} dB），余音没盖住 {a141['tail_unmasked_db']:+.1f} dB（已采用的 {a153['tail_unmasked_db']:+.1f} dB），"
        f"回放差 {a141['return_diff_db']:+.2f} dB。原曲自己在 163.23（琵琶独奏 → 尾句）的台阶也差不多这么大。")
    pk, p79 = var(seams, "K_C42_b7_pk"), var(seams, "a1_pickup_79")
    add(f"- **K_C42_b7_pk / _db**：第 41 小节是全曲收得最轻的地方。乙的 a1_pickup_79 从这里直接接笛子弱起，接点前后 0.6 秒音量差 {p79['step_cut_06']:+.1f} dB；"
        f"我改成先接前奏最后 2 小节的琵琶（盲听里夸过 C66_b7「借两小节琵琶作过门」的那个思路），音量差降到 {pk['step_cut_06']:+.1f} dB，"
        f"多起音 / 多消失 {pk['extra_onset']:.2f} / {pk['extra_offset']:.2f}。")
    add("- **相隔 33 小节的重复（K_R33_*）**：甲、乙都只找了相隔 25、30 小节的。这一处前后 1 小节也很像，但往后 4 小节就不像了，接回去还变轻，不如 R25_b34。")
    add("- 更长的循环我也找过：比 153.6 秒更长的只有「回到前奏第 1 小节」（172.8 秒）和整首，都有下面说的问题。\n")
    add("接点放在哪里（`scan_seam.py`，过渡 0.02 秒时分数最低的 3 个位置；分数 = 多起音 + 多消失 + 0.5 × 被削弱）：\n")
    rows = []
    for key, rws in scan.items():
        b0, b1 = key.split("_")
        best = sorted([x for x in rws if abs(x["xf"] - 0.02) < 1e-9], key=lambda x: x["score"])[:3]
        rows.append([f"{b0} ← {b1}", "；".join(f"{x['d']:+.3f} 秒（分数 {x['score']:.2f}，放出去 {x['out_tail']:.1f}，已在响 {x['in_ring']:.1f}，接进来 {x['in_head']:.1f}）" for x in best)])
    add(table(["接回 ← 放出（小节线）", "接点在小节线前多少秒"], rows))
    add("")
    add("这个扫描有一个已知的毛病：放出去的那一路在接点前后 20 毫秒里正好有起音的时候，分数会偏低（把切断当成了本来就有的起音）。"
        "所以我只拿它确认「弱起之前」和「重拍之前」这两类位置是干净的，不拿它排名次。\n")

    add("### 8.2 「整首放完再从头来」值不值得当候选\n")
    wf, ws, dc = var(seams, "W_full"), var(seams, "whole_song_185"), var(seams, "dacapo_173")
    add(f"- **带着结尾循环**（甲 W_full、乙 whole_song_185）：不值得。多消失 {wf['extra_offset']:.2f} / {ws['extra_offset']:.2f}，"
        f"低音差 {wf['band_step']['sub']:+.1f} / {ws['band_step']['sub']:+.1f} dB。更根本的是原曲文件在 186.88 秒就截断了，最后一个音的混响没放完，"
        "而且曲子最后是渐慢收住的，听的人一定知道「结束了」。这不是接缝的问题，是音乐本身。")
    add(f"- **不放结尾、回到前奏第 1 小节**（乙 dacapo_173，一圈 172.8 秒）：琵琶独奏接琵琶独奏，声场宽度差 {pc(dc, 'width_step_db', 'width_pct')}，"
        f"亮度差 {pc(dc, 'centroid_step_oct', 'centroid_pct', '.2f')}，多起音 {dc['extra_onset']:.2f}，拍子跳 {dc['beat_jump_ms']:+.1f} 毫秒。"
        "同一件乐器在接缝两边换了一个「房间」，这是最容易被听出来的一种。而且每一圈有 10 小节（24 秒）只有琵琶。乙把它排在第 2，我不同意。")
    add("- **退路**：如果以后发现循环版在手机上有问题，最稳的退路不是做一个带结尾的循环文件，而是沿用现在营业曲 A 的「整首放完、隔一小会儿再放」的做法"
        "（那个做法已经上线，也已经听过、认可了）。它不需要任何接缝。\n")

    # ---------- 被否掉的 ----------
    add("## 9. 没进排名的候选和理由\n")
    ranked_ids = {r[0] for r in RANKED}
    rows = []
    for cid in order:
        if cid in ranked_ids:
            continue
        r = var(seams, cid)
        g = G5.get(cid)
        nums = (f"接点前后 0.6 秒 {pc(r, 'step_cut_06', 'step_cut_06_pct')}；小节线前后 {pc(r, 'step_bar_24', 'step_bar_24_pct')}；"
                f"声场 {pc(r, 'width_step_db', 'width_pct')}；多起音 / 多消失 {r['extra_onset']:.2f} / {r['extra_offset']:.2f}；"
                f"被削弱 / 被删 {r['weakened_in_onset']:.2f} / {r['lost_out_onset']:.2f}；拍子跳 {F(r['beat_jump_ms'], '.1f', True)} 毫秒")
        rows.append([f"`{cid}`", who_txt[who[cid]], f"{g[0]} 分" if g else "没听过", REJECT_NOTE.get(cid, ""), nums])
    add(table(["候选", "谁提的", "盲听", "为什么不行", "我量到的"], rows))
    add("")

    # ---------- 分歧 ----------
    add("## 10. 两位分析员说法不一样的地方\n")
    add("1. **接缝怎么做**：甲多用 0.2～0.35 秒的过渡，乙一律贴着起音硬切（0.01～0.03 秒）。我量下来：真正的重复，用过渡的更干净"
        "（R25_b34 用 0.25 秒，四项瑕疵都不超过 0.25；乙硬切的 repeat_60 多消失 0.55、被削弱 0.51）；"
        "收尾类必须短切，过渡一长，接进来的弱起就没有头（C42_b9），或者放出去的长音被提前淡掉（C66_b7）。盲听的结果也是这样。")
    add("2. **重复类要不要微调**：甲把循环终点提前了 9 毫秒，乙坚持整数小节。我量到两处的拍子确实差 8～9 毫秒，甲的微调方向和大小都对（第 6 节）；但差别很小，听不听得出没法确认。")
    add("3. **谁排第一**：按他们交上来的顺序，甲把三个重复类排在最前，收尾类排第 4、5；乙把 a1_pickup_153 排第 1，把同一处重复（repeat_60）排第 6。"
        "两边其实各对了一半：接缝最干净的是重复类，最适合整首循环的是 a1_pickup_153。")
    add("4. **tag_repeat_72**：乙的理由是「原曲本来就是这么走的」。我量到接回去以后确实和原曲几乎一样，但盲听给了 5 分（第 5 节）。")
    add("5. **回到前奏**：乙把 dacapo_173 排第 2，甲把同类的 C42_b1、C67_b8 排在第 8、9。我的数字支持甲：琵琶接琵琶的声场差是全曲最大的一档。")
    add("6. **第 41 小节的收住**：甲（C42_b9）和乙（a1_pickup_79）都从这里直接接笛子弱起，都把收住的最后一下换掉了。我的 K_C42_b7 走的是第三条路：先接 2 小节琵琶。\n")

    # ---------- 盲听建议 ----------
    add("## 11. 给下一轮盲听的建议\n")
    add("- **值得听的**：`K_C66_b7_db5`、`K_a1_pickup_141`、`K_C42_b7_pk`（三个都没人听过），再加两个已经听过的当「尺子」：`a1_pickup_153`（上次 1 分）和 `C66_b7`（上次 2 分）。"
        "如果想顺便定下重复类的写法，加 `R25_b34` 和 `repeat_60`。")
    add("- **没剪过的对照**，要和候选是同一类动作，不然分不清「剪得突然」和「音乐本来就突然」：")
    add("  - 原曲 158.43 前后（乐队长音 → 琵琶独奏）：对应 K_C66_b7_db5；")
    add("  - 原曲 163.23 前后（琵琶独奏 → 全体进尾句）：对应 K_a1_pickup_141 和 a1_pickup_153，也顺便校准上次 tag_repeat_72 的 5 分；")
    add("  - 原曲 21.03 前后（前奏 → 笛子弱起 → A1）和 100.83 前后（B2 收住 → 间奏）：上次都是 0 分，可以留一个。")
    add("- **故意剪坏的对照**，要坏得「像真的会犯的错」：")
    add("  - 错开半拍：130.00 → 49.90（上次 4 分）；")
    add("  - 踩在小节线上但在乐句中间：127.23 → 31.23（上次 5 分）；")
    add("  - 再加一个不那么明显的，看听的人灵不灵：比如 K_C66_b7_db5 同一处但接点提前 0.3 秒（长音被切短，就是表里的 K_C66_b7_pk），或者琵琶接琵琶的 19.23 → 160.83（甲的 C67_b8）。")
    add("- 做片段的时候：接缝前留 13～20 秒、后留 12～16 秒，各片段接缝的位置不要都在同一秒；音量调成一样；文件名打乱；"
        "记住听得见的那个接点在循环点**之前** 0.25 秒（或者 seam_pad 那么多），核对答案的时候按接点算。")
    add("- 上次只有一个听的人、每段只听一遍。分数差 1 分的（比如 1 分和 2 分）不要当成定论，最好让同一段出现两次看前后一不一致。\n")

    # ---------- 没法确认 ----------
    add("## 12. 没法确认的事\n")
    add("- 我听不了。所有「听不听得出」都是从数字推的；我自己加的 3 个候选没有任何人听过。")
    add("- 0.5 / 1 这两条「可能听得见 / 很可能听得见」的线，以及 90% / 99% 这两条「少见」的线，是我自己定的。")
    add("- 10 毫秒以内的拍子跳听不听得出（已采用的方案是 -9 毫秒左右）。")
    add("- 125 Hz 一带被切掉的那点余音（已采用的方案里约 -38 dBFS），在手机喇叭上多半放不出来，在耳机上听不听得见我不知道。")
    add("- 真手机（iPhone 的 Safari）解码 MP3 以后的时间偏移。我只用 ffmpeg 解码、人为偏 ±50 毫秒模拟过。")
    add("- 游戏里每一天开始时音乐是不是从头放。如果是，一关 3 分钟左右，已采用的方案第一次接缝要到开始播放后 174 秒才出现，多数时候根本听不到接缝；R25_b34 则每 60 秒一次。")
    add("- 第 41 小节收住的那两下是什么乐器，我没有去认。")
    add("- 盲听只有一个听的人、一遍，而且它报的接缝时间有的差到 3 秒；分数只能当参考。\n")

    add("## 13. 怎么重新跑\n")
    add("```")
    add("python music_src/suno/loop_a/check/grid.py        # 拍子、起音的单位")
    add("python music_src/suno/loop_a/check/bars.py        # 小节表、普通小节线的变化范围")
    add("python music_src/suno/loop_a/check/selfsim.py     # 哪里和哪里像")
    add("python music_src/suno/loop_a/check/check_all.py   # 每个候选逐个量")
    add("python music_src/suno/loop_a/check/scan_seam.py 16.83 158.43 16.83 100.83 19.23 100.83 21.63 100.83 21.63 163.23 21.63 175.23 2.43 175.23")
    add("python music_src/suno/loop_a/check/finetune.py    # 重复类挪几毫秒")
    add("python music_src/suno/loop_a/check/adopted.py     # 核对 edit_plan.json 里的 biz_a_loop")
    add("python music_src/suno/loop_a/check/mp3_check.py   # 压成 MP3 以后")
    add("python music_src/suno/loop_a/check/report.py      # 生成这份报告")
    add("python music_src/suno/loop_a/check/show.py a1_pickup_153 0.02   # 看某个候选的全部细节")
    add("```")
    add("只用了 Python 3.12、numpy、scipy；MP3 那一步用到 ffmpeg（由 `build_suno.find_ffmpeg()` 找）。没有改动原曲，也没有改动自己文件夹以外的任何文件。")

    path = c.OUT / "report.md"
    path.write_text("\n".join(L) + "\n", encoding="utf-8")
    print(f"写好了：{path.relative_to(c.ROOT)}（{len(L)} 行）")


if __name__ == "__main__":
    main()
