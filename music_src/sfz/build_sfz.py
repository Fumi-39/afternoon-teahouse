"""
生成《午后茶馆》用的 SFZ 音色映射文件（告诉 sfizz 播放器：哪个琴键、多大力度，放哪条录音）。

录音都在 F:\\teahouse-tools\\samples\\ 里（不进仓库）；生成的 .sfz 也写在那里，路径一律用相对路径。
音准校正读 pitch_table.json（先跑 pitch_check.py）。

用法：python music_src/sfz/build_sfz.py
"""
from __future__ import annotations

import json
import re
from collections import defaultdict
from pathlib import Path

SAMPLES = Path(r"F:\teahouse-tools\samples")
HERE = Path(__file__).resolve().parent
PITCH = json.loads((HERE / "pitch_table.json").read_text(encoding="utf-8"))

NOTE = {"C": 0, "C#": 1, "D": 2, "D#": 3, "E": 4, "F": 5, "F#": 6, "G": 7, "G#": 8, "A": 9, "A#": 10, "B": 11}


def midi_of(name: str, octave: str | int) -> int:
    return 12 * (int(octave) + 1) + NOTE[name[0].upper() + name[1:]]


def key_ranges(centers: list[int], lo_limit: int, hi_limit: int) -> dict[int, tuple[int, int]]:
    """每条录音负责离它最近的那些琴键（两条录音的中点分界）。"""
    cs = sorted(set(centers))
    out = {}
    for i, c in enumerate(cs):
        lo = lo_limit if i == 0 else (cs[i - 1] + c) // 2 + 1
        hi = hi_limit if i == len(cs) - 1 else (c + cs[i + 1]) // 2
        out[c] = (lo, hi)
    return out


def header(title: str, source: str, license_: str) -> list[str]:
    return [
        f"// {title}",
        f"// 录音来源：{source}",
        f"// 许可：{license_}",
        "// 映射文件由 afternoon-teahouse/music_src/sfz/build_sfz.py 生成，不要手改",
        "",
    ]


def region(sample: str, lokey: int, hikey: int, center: int, extra: str = "") -> list[str]:
    # sample= 放在最后一行：路径里有空格，单独一行最稳
    lines = ["<region>", f"lokey={lokey} hikey={hikey} pitch_keycenter={center} {extra}".rstrip()]
    lines.append(f"sample={sample}")
    return lines


def write(name: str, lines: list[str]) -> None:
    p = SAMPLES / f"teahouse_{name}.sfz"
    p.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("写好", p.name, f"（{sum(1 for l in lines if l == '<region>')} 段）")


def tune_of(table: str, fname: str) -> float:
    row = PITCH.get(table, {}).get(fname)
    if row and row["cents"] is not None:
        return -row["cents"]
    # 测不到的：用同一个音其它力度的平均值
    if row:
        same = [r["cents"] for r in PITCH[table].values() if r["note"] == row["note"] and r["cents"] is not None]
        if same:
            return -sum(same) / len(same)
    return 0.0


# ---------------------------------------------------------------- 筝（越南筝 Dan Tranh，五声定弦）
def zheng() -> None:
    folder = "VCSL/Chordophones/Zithers/Dan Tranh"
    lic = "CC0 1.0（VCSL，Versilian Studios）"
    src = "VCSL「Dan Tranh」越南筝，和古筝同一家族，五声音阶定弦（B C# D# F# G#）"

    # 普通弹奏：mf / f / ff 三层力度
    layers = {"mf": (1, 79), "f": (80, 109), "ff": (110, 127)}
    files = defaultdict(dict)
    for wav in sorted((SAMPLES / folder / "Normal").glob("*.wav")):
        m = re.match(r"^([A-Ga-g]#?)(\d)_(mf|f|ff)_", wav.name)
        if m:
            files[m.group(3)][midi_of(m.group(1), m.group(2))] = wav.name
    lines = header("筝 · 普通弹奏", src, lic)
    lines += ["<control>", f"default_path={folder}/Normal/", "",
              "<global>", "loop_mode=one_shot ampeg_release=1.5 amp_veltrack=70", ""]
    for layer, (lv, hv) in layers.items():
        rng = key_ranges(list(files[layer]), 36, 84)
        lines += [f"<group> lovel={lv} hivel={hv}"]
        for c, fname in sorted(files[layer].items()):
            lo, hi = rng[c]
            lines += region(fname, lo, hi, c, f"tune={tune_of('dantranh_normal', fname):.0f}")
        lines.append("")
    write("zheng", lines)

    # 摇指（Tremolo）：长音用
    lines = header("筝 · 摇指（连续快速弹同一根弦）", src, lic)
    lines += ["<control>", f"default_path={folder}/Tremolo/", "",
              "<global>", "ampeg_attack=0.02 ampeg_release=0.5 amp_veltrack=60", "", "<group>"]
    notes = {}
    for wav in sorted((SAMPLES / folder / "Tremolo").glob("*.wav")):
        m = re.match(r"^([A-Ga-g]#?)(\d)_", wav.name)
        if m:
            notes[midi_of(m.group(1), m.group(2))] = wav.name
    rng = key_ranges(list(notes), 36, 84)
    for c, fname in sorted(notes.items()):
        lines += region(fname, *rng[c], c, f"tune={tune_of('dantranh_trem', fname):.0f}")
    write("zheng_trem", lines)

    # 揉弦（Vibrato）
    lines = header("筝 · 揉弦（按弦颤音）", src, lic)
    lines += ["<control>", f"default_path={folder}/Vibrato/", "",
              "<global>", "loop_mode=one_shot ampeg_release=1.2 amp_veltrack=70", ""]
    files = defaultdict(dict)
    for wav in sorted((SAMPLES / folder / "Vibrato").glob("*.wav")):
        m = re.match(r"^([A-Ga-g]#?)(\d)_vib_(mf|ff)_", wav.name)
        if m:
            files[m.group(3)][midi_of(m.group(1), m.group(2))] = wav.name
    for layer, (lv, hv) in {"mf": (1, 100), "ff": (101, 127)}.items():
        rng = key_ranges(list(files[layer]), 36, 84)
        lines += [f"<group> lovel={lv} hivel={hv}"]
        for c, fname in sorted(files[layer].items()):
            t = max(-40.0, min(40.0, tune_of("dantranh_vib", fname)))  # 揉弦本来就会把音往上推，只校一部分
            lines += region(fname, *rng[c], c, f"tune={t:.0f}")
        lines.append("")
    write("zheng_vib", lines)

    # 刮奏：每条录音放在一个琴键上（C2 起），不变调
    lines = header("筝 · 刮奏（C2 起每个键一条，不变调）", src, lic)
    lines += ["<control>", f"default_path={folder}/Gliss/", "",
              "<global>", "loop_mode=one_shot pitch_keytrack=0 amp_veltrack=60", "", "<group>"]
    for i, wav in enumerate(sorted((SAMPLES / folder / "Gliss").glob("*.wav"))):
        k = 36 + i
        lines += region(wav.name, k, k, k)
        lines.append(f"// 键 {k}：{wav.stem}")
    write("zheng_gliss", lines)


# ---------------------------------------------------------------- 竹笛（MDM Dizi）
def dizi() -> None:
    folder = "MDM_Dizi/MDM Dizi v1.1/samples"
    lines = header(
        "竹笛",
        "Pianobook「MDM Dizi v1.1」，Mića de Mijatović y Senić 自己做的笛子、自己录的音",
        "Pianobook EULA：只能用在自己创作的曲子里，不能单独分发录音或拿去当音效",
    )
    lines += ["<control>", f"default_path={folder}/", "",
              "<global>", "ampeg_attack=0.03 ampeg_release=0.35 amp_veltrack=55", "", "<group>"]
    notes = {}
    for wav in sorted((SAMPLES / folder).glob("*.wav")):
        m = re.match(r"^\[Pitch ([A-G]#?)(\d)\]", wav.name)
        if m:
            notes[midi_of(m.group(1), m.group(2))] = wav.name
    # 最低的 E4 往下补到 C#4（最多降 3 个半音），最高的 A5 往上补到 B5
    rng = key_ranges(list(notes), 61, 83)
    # pitch_check 量的是起音后 0.15~0.65 秒，笛子在那里稍微偏高；
    # 2026-12-04 在 REAPER 成品里量整句的音，整体还低约 5 音分，所以再往上补 5 音分，和大提琴对齐
    trim = 5
    for c, fname in sorted(notes.items()):
        lines += region(fname, *rng[c], c, f"tune={tune_of('dizi', fname) + trim:.0f}")
    write("dizi", lines)


# ---------------------------------------------------------------- VSCO 2 CE：弦乐、拨弦、竖琴、钢琴
VSCO_LIC = "CC0 1.0（VSCO 2 Community Edition，Versilian Studios）"


def simple_multi(name: str, title: str, folder: str, pattern: str, layers: dict[str, tuple[int, int]],
                 global_line: str, key_lo: int, key_hi: int, rr: bool = False) -> None:
    """通用：文件名里有音名和力度层（可选轮换 RR）的音色。"""
    groups: dict[str, dict[int, dict[int, str]]] = defaultdict(lambda: defaultdict(dict))
    for wav in sorted((SAMPLES / folder).glob("*.wav")):
        m = re.match(pattern, wav.name)
        if not m:
            continue
        note = midi_of(m.group("n"), m.group("o"))
        layer = m.group("v") if "v" in m.groupdict() and m.group("v") else "all"
        rrn = int(m.group("rr")) if rr and m.group("rr") else 1
        groups[layer][note][rrn] = wav.name
    lines = header(title, f"VSCO 2 CE「{folder}」", VSCO_LIC)
    lines += ["<control>", f"default_path={folder}/", "", "<global>", global_line, ""]
    for layer, (lv, hv) in layers.items():
        if layer not in groups:
            continue
        rng = key_ranges(list(groups[layer]), key_lo, key_hi)
        for c, takes in sorted(groups[layer].items()):
            lo, hi = rng[c]
            if rr and len(takes) > 1:
                for pos, (n, fname) in enumerate(sorted(takes.items()), start=1):
                    lines += [f"<group> lovel={lv} hivel={hv} seq_length={len(takes)} seq_position={pos}"]
                    lines += region(fname, lo, hi, c)
            else:
                lines += [f"<group> lovel={lv} hivel={hv}"]
                lines += region(next(iter(takes.values())), lo, hi, c)
        lines.append("")
    write(name, lines)


def vsco() -> None:
    simple_multi("cello", "大提琴组 · 长音（带揉弦）", "VSCO-2-CE/Strings/Cello Section/susvib",
                 r"^susvib_(?P<n>[A-G]#?)(?P<o>\d)_(?P<v>v\d)_1", {"v1": (1, 90), "v3": (91, 127)},
                 "ampeg_attack=0.25 ampeg_release=0.9 amp_veltrack=40", 24, 67)
    simple_multi("viola", "中提琴组 · 长音（带揉弦）", "VSCO-2-CE/Strings/Viola Section/susvib",
                 r"^ViolaEns_susvib_(?P<n>[A-G]#?)(?P<o>\d)_(?P<v>v\d)_1", {"v1": (1, 90), "v2": (91, 127)},
                 "ampeg_attack=0.25 ampeg_release=0.9 amp_veltrack=40", 48, 81)
    simple_multi("pizz", "大提琴组 · 拨弦", "VSCO-2-CE/Strings/Cello Section/pizzT",
                 r"^pizzT_(?P<n>[A-G]#?)(?P<o>\d)_(?P<v>v\d)_RR(?P<rr>\d)", {"v1": (1, 90), "v2": (91, 127)},
                 "loop_mode=one_shot amp_veltrack=60", 24, 69, rr=True)
    simple_multi("harp", "竖琴", "VSCO-2-CE/Strings/Harp",
                 # 竖琴每个音只录了一种力度（多数 mf，个别 f/mp），所以不分层，全部放进一组
                 r"^KSHarp_(?P<n>[A-G]#?)(?P<o>\d)_\w+?\.wav", {"all": (1, 127)},
                 "loop_mode=one_shot amp_veltrack=70 tune=11", 24, 103)  # 这套竖琴录得整体偏低约 11 音分
    simple_multi("piano", "立式钢琴", "VSCO-2-CE/Keys/Upright Nr1",
                 r"^UR1_(?P<n>[A-G]#?)(?P<o>\d)_(?P<v>pp|mf|f)_RR(?P<rr>\d)", {"pp": (1, 50), "mf": (51, 95), "f": (96, 127)},
                 "ampeg_release=0.6 amp_veltrack=60", 21, 108, rr=True)


# ---------------------------------------------------------------- 手铃（有音高）
def chimes() -> None:
    folder = "VCSL/Idiophones/Struck Idiophones/Hand Chimes"
    notes = {}
    for wav in sorted((SAMPLES / folder).glob("*.wav")):
        m = re.match(r"^sus_([A-G]#?)(\d)_", wav.name)
        if m:
            notes[midi_of(m.group(1), m.group(2))] = wav.name
    lines = header("手铃", "VCSL「Hand Chimes」", "CC0 1.0（VCSL，Versilian Studios）")
    lines += ["<control>", f"default_path={folder}/", "", "<global>", "loop_mode=one_shot amp_veltrack=60", "", "<group>"]
    rng = key_ranges(list(notes), 48, 96)
    for c, fname in sorted(notes.items()):
        lines += region(fname, *rng[c], c)
    write("chimes", lines)


# ---------------------------------------------------------------- 打击乐（固定键位，不变调）
PERC_MAP = {
    # 键: (文件夹, [(文件, 力度下限, 力度上限, 轮换序号)], 说明)
    60: ("VCSL/Idiophones/Struck Idiophones/Woodblock",
         [("wood_click_pp_rr1.wav", 1, 50, 1), ("wood_click_pp_rr2.wav", 1, 50, 2),
          ("wood_click_mp.wav", 51, 85, 1), ("wood_click2_mp.wav", 51, 85, 2),
          ("wood_click_f_rr1.wav", 86, 115, 1), ("wood_click_f_rr2.wav", 86, 115, 2),
          ("wood_click_ff.wav", 116, 127, 1), ("wood_click_ff.wav", 116, 127, 2)], "C4 木鱼（木块）"),
    62: ("VCSL/Idiophones/Struck Idiophones/Finger Cymbals", [("Fing_Cymb.wav", 1, 127, 0)], "D4 碰铃"),
    64: ("VCSL/Membranophones/Struck Membranophones/Frame Drum",
         [("HDrumL_Hit_v2_rr1_Sum.wav", 1, 90, 1), ("HDrumL_Hit_v2_rr2_Sum.wav", 1, 90, 2),
          ("HDrumL_Hit_v3_rr1_Sum.wav", 91, 127, 1), ("HDrumL_Hit_v3_rr2_Sum.wav", 91, 127, 2)], "E4 手鼓（大）"),
    65: ("VCSL/Membranophones/Struck Membranophones/Frame Drum",
         [("HDrumL_HitMuted_v2_rr1_Sum.wav", 1, 90, 1), ("HDrumL_HitMuted_v2_rr2_Sum.wav", 1, 90, 2),
          ("HDrumL_HitMuted_v3_rr1_Sum.wav", 91, 127, 1), ("HDrumL_HitMuted_v3_rr2_Sum.wav", 91, 127, 2)], "F4 手鼓（大，闷音）"),
    67: ("VCSL/Membranophones/Struck Membranophones/Frame Drum",
         [("HDrumS_Hit_v2_rr1_Sum.wav", 1, 90, 1), ("HDrumS_Hit_v2_rr2_Sum.wav", 1, 90, 2),
          ("HDrumS_Hit_v3_rr1_Sum.wav", 91, 127, 1), ("HDrumS_Hit_v3_rr2_Sum.wav", 91, 127, 2)], "G4 手鼓（小）"),
    69: ("VCSL/Idiophones/Struck Idiophones/Gong 1",
         [("gong_p.wav", 1, 60, 0), ("gong_mf.wav", 61, 100, 0), ("gong_f.wav", 101, 127, 0)], "A4 锣"),
}


def perc() -> None:
    lines = header("打击乐（木鱼、碰铃、手鼓、锣）", "VCSL（Woodblock、Finger Cymbals、Frame Drum、Gong 1）",
                   "CC0 1.0（VCSL，Versilian Studios）")
    lines += ["<global>", "loop_mode=one_shot pitch_keytrack=0 amp_veltrack=80", ""]
    for key, (folder, takes, note) in PERC_MAP.items():
        lines.append(f"// {note}")
        for fname, lv, hv, rr in takes:
            seq = f" seq_length=2 seq_position={rr}" if rr else ""
            lines += [f"<group> lovel={lv} hivel={hv}{seq}", "<region>", f"key={key}", f"sample={folder}/{fname}"]
        lines.append("")
    write("perc", lines)


if __name__ == "__main__":
    zheng()
    dizi()
    vsco()
    chimes()
    perc()
