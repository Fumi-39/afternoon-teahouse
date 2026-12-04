"""把一张任务卡交给 Gemini（Antigravity CLI 的无界面模式），回答存进 gemini_out/。

用法：
    python tools/gemini_ask.py gemini_out/G1_card.md
    python tools/gemini_ask.py gemini_out/G1_card.md --model gemini-4-neon-high

规矩（TEAM.md 第 7 节）：
- Gemini 只交文字草稿：在单独的空文件夹 gemini-work 里运行，并打开终端沙箱，碰不到游戏文件。
- 回答原样存成 <卡名>_draft.md，另存一份 <卡名>_meta.json（模型、用时、用量），方便写 AGENT_LOG.md。
- 登录由 Fumi 在交互界面里做一次；这里只用缓存的登录信息，不处理任何密码或密钥。
"""
import argparse
import json
import os
import subprocess
import sys
from datetime import datetime
from pathlib import Path

# agy 装在 F 盘（见 TOOLS.md）；换了位置可以用环境变量 AGY_EXE 指过去
AGY = os.environ.get("AGY_EXE", r"F:\teahouse-tools\agy\bin\agy.exe")
WORKSPACE = os.environ.get("AGY_WORKSPACE", r"F:\teahouse-tools\gemini-work")
# Fumi 的订阅里最强的 Gemini：Gemini 4 Neon，思考强度最高档 XHigh（2026-12-05 用 agy models 确认）
DEFAULT_MODEL = "gemini-4-neon-xhigh"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("card", help="任务卡文件（UTF-8 文本）")
    ap.add_argument("--model", default=DEFAULT_MODEL)
    ap.add_argument("--timeout", default="20m", help="最长等多久，例如 20m")
    args = ap.parse_args()

    card = Path(args.card)
    prompt = card.read_text(encoding="utf-8")
    out_dir = Path(__file__).resolve().parent.parent / "gemini_out"
    out_dir.mkdir(exist_ok=True)
    stem = card.stem.removesuffix("_card")

    cmd = [AGY, "-p", prompt, "--model", args.model, "--sandbox",
           "--output-format", "json", "--print-timeout", args.timeout]
    started = datetime.now()
    proc = subprocess.run(cmd, cwd=WORKSPACE, capture_output=True)
    stderr = proc.stderr.decode("utf-8", "replace")
    try:
        env = json.loads(proc.stdout.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError):
        print("agy 没有返回 JSON。退出码", proc.returncode, file=sys.stderr)
        print(stderr[-2000:], file=sys.stderr)
        return 1

    meta = {
        "card": str(card),
        "model": args.model,
        "started": started.isoformat(timespec="seconds"),
        "status": env.get("status"),
        "error": env.get("error"),
        "duration_seconds": env.get("duration_seconds"),
        "usage": env.get("usage"),
        "conversation_id": env.get("conversation_id"),
        "stderr_tail": stderr[-1000:],
    }
    (out_dir / f"{stem}_meta.json").write_text(
        json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    if env.get("status") != "SUCCESS":
        print("Gemini 没有完成：", env.get("status"), env.get("error"), file=sys.stderr)
        return 1
    draft = out_dir / f"{stem}_draft.md"
    draft.write_text(env.get("response", ""), encoding="utf-8", newline="\n")
    print("ok", draft, f"{env.get('duration_seconds', 0):.0f}s", env.get("usage"))
    return 0


if __name__ == "__main__":
    sys.exit(main())
