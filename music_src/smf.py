"""
最简单的 MIDI 文件写入器（不用装任何包）。
用法：
  song = Song(bpm=100)
  t = song.track("笛", channel=0, program=73, volume=100, pan=70, reverb=60)
  t.note(start_beat, length_beats, pitch, velocity)
  song.save("x.mid")
"""
from __future__ import annotations

import struct
from dataclasses import dataclass, field

PPQ = 480  # 每拍的刻度数


def _vlq(n: int) -> bytes:
    out = [n & 0x7F]
    n >>= 7
    while n:
        out.append((n & 0x7F) | 0x80)
        n >>= 7
    return bytes(reversed(out))


@dataclass
class Track:
    name: str
    channel: int
    events: list[tuple[int, int, bytes]] = field(default_factory=list)  # (刻度, 排序用, 数据)

    def _at(self, beat: float) -> int:
        return max(0, round(beat * PPQ))

    def cc(self, beat: float, ctrl: int, value: int) -> None:
        self.events.append((self._at(beat), 0, bytes([0xB0 | self.channel, ctrl, max(0, min(127, value))])))

    def program(self, beat: float, prog: int) -> None:
        self.events.append((self._at(beat), 0, bytes([0xC0 | self.channel, prog])))

    def note(self, beat: float, length: float, pitch: int, vel: int = 80) -> None:
        on = self._at(beat)
        off = max(on + 1, self._at(beat + length))
        self.events.append((on, 2, bytes([0x90 | self.channel, pitch, max(1, min(127, vel))])))
        self.events.append((off, 1, bytes([0x80 | self.channel, pitch, 0])))

    def bend(self, beat: float, value: int) -> None:
        """弯音：value 从 -8192 到 8191，0 是不弯"""
        v = max(0, min(16383, value + 8192))
        self.events.append((self._at(beat), 0, bytes([0xE0 | self.channel, v & 0x7F, v >> 7])))

    def chunk(self) -> bytes:
        data = b"\x00\xff\x03" + _vlq(len(self.name.encode("utf-8"))) + self.name.encode("utf-8")
        last = 0
        for tick, _, ev in sorted(self.events, key=lambda e: (e[0], e[1])):
            data += _vlq(tick - last) + ev
            last = tick
        data += b"\x00\xff\x2f\x00"
        return b"MTrk" + struct.pack(">I", len(data)) + data


class Song:
    def __init__(self, bpm: float):
        self.bpm = bpm
        self.tracks: list[Track] = []

    def track(self, name: str, channel: int, program: int | None = None, volume=100, pan=64, reverb=40, chorus=0) -> Track:
        t = Track(name, channel)
        if program is not None:
            t.program(0, program)
        t.cc(0, 7, volume)
        t.cc(0, 10, pan)
        t.cc(0, 91, reverb)
        t.cc(0, 93, chorus)
        self.tracks.append(t)
        return t

    def save(self, path: str) -> None:
        tempo = round(60_000_000 / self.bpm)
        head = b"\x00\xff\x51\x03" + tempo.to_bytes(3, "big") + b"\x00\xff\x58\x04\x04\x02\x18\x08" + b"\x00\xff\x2f\x00"
        tempo_track = b"MTrk" + struct.pack(">I", len(head)) + head
        with open(path, "wb") as f:
            f.write(b"MThd" + struct.pack(">IHHH", 6, 1, len(self.tracks) + 1, PPQ))
            f.write(tempo_track)
            for t in self.tracks:
                f.write(t.chunk())
