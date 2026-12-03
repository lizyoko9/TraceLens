#!/usr/bin/env python3
"""Build a self-contained static bundle for GitHub Pages / Cloudflare Pages."""

from __future__ import annotations

import argparse
import json
import os
import shutil
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

from parsers import trajectory_to_session_meta  # noqa: E402
from samples import get_builtin_demos  # noqa: E402


def build_static(out_dir: str) -> None:
    if os.path.exists(out_dir):
        shutil.rmtree(out_dir)
    os.makedirs(out_dir, exist_ok=True)

    static_dir = os.path.join(ROOT, "static")
    for name in os.listdir(static_dir):
        src = os.path.join(static_dir, name)
        dst = os.path.join(out_dir, name)
        if os.path.isdir(src):
            shutil.copytree(src, dst)
        else:
            shutil.copy2(src, dst)

    for py_file in ("parsers.py", "samples.py"):
        shutil.copy2(os.path.join(ROOT, py_file), os.path.join(out_dir, py_file))

    demos = get_builtin_demos()
    sessions = [
        trajectory_to_session_meta(traj, is_demo=True, mtime_ms=0)
        for traj in demos.values()
    ]
    with open(os.path.join(out_dir, "demos.json"), "w", encoding="utf-8") as f:
        json.dump({"demos": demos, "sessions": sessions}, f, ensure_ascii=False)

    # Prevent GitHub Pages Jekyll processing
    with open(os.path.join(out_dir, ".nojekyll"), "w", encoding="utf-8") as f:
        f.write("")


def main() -> None:
    parser = argparse.ArgumentParser(description="Build static TraceLens bundle")
    parser.add_argument("--out", default=os.path.join(ROOT, "dist"))
    args = parser.parse_args()
    out_dir = os.path.abspath(args.out)
    build_static(out_dir)
    print(f"Built static TraceLens bundle in {out_dir}")


if __name__ == "__main__":
    main()
