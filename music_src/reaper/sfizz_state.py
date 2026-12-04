"""
算出 sfizz 插件（VST3 1.2.3）在 REAPER 里的存档，让它一打开就装好指定的 .sfz 文件。

REAPER 给 VST3 插件的存档（vst_chunk）格式：
  int32 组件存档长度 | int32 1 | 组件存档 | int32 控制器存档长度 | ……
sfizz 的组件存档（小端）：
  uint64 版本号 | str8 sfz 文件路径 | float 音量 | int32 复音数 | int32 过采样 | int32 预读大小 | str8 音阶文件 | ……
  str8 = int32 长度（含末尾的 0）+ 文字 + 0

TEMPLATE 是在 REAPER 里新开一个 sfizz、什么都没装时读出来的存档（2026-12-04 用 sfizz_probe.lua 读的）。
"""
from __future__ import annotations

import base64
import struct

TEMPLATE = ("WgAAAAEAAAAFAAAAAAAAAAEAAAAAAAAAAEAAAAAAAAAAACAAAAEAAAAAPAAAAAAA3EMAAAAAAgAAAAEAAAAK"
            "AAAAAwAAAAAA/////wMAAAAHACaTST8KAAAAAD8LAAAAgD8AAAAAAAAAAA==")

_PATH_AT = 16  # sfz 路径 str8 在 vst_chunk 里的位置（前面是 8 字节 REAPER 头 + 8 字节版本号）


def chunk_for(sfz_path: str) -> str:
    raw = base64.b64decode(TEMPLATE)
    comp_len, = struct.unpack_from("<i", raw, 0)
    old_len, = struct.unpack_from("<i", raw, _PATH_AT)
    assert old_len == 1 and raw[_PATH_AT + 4] == 0, "模板里的路径应该是空的"
    path = sfz_path.encode("utf-8") + b"\0"
    new = bytearray(raw[:_PATH_AT]) + struct.pack("<i", len(path)) + path + raw[_PATH_AT + 4 + old_len:]
    struct.pack_into("<i", new, 0, comp_len + len(path) - old_len)
    return base64.b64encode(bytes(new)).decode("ascii")


if __name__ == "__main__":
    import sys
    print(chunk_for(sys.argv[1]))
