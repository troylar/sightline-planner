#!/usr/bin/env python3
"""Build the Python package from a built checkout. Run ./build.sh first. Never uploads anything.

  python3 tools/build-python-package.py [folder]           stage, then build the wheel into folder (default: dist/python)
  python3 tools/build-python-package.py --stage <folder>   only stage the package source, in a new folder

The wheel holds the same built app, skill, example and helpers as the npm package, and takes its version from
src/releases.json. Building the wheel needs pip, which fetches setuptools; staging needs only the standard library.
"""
from __future__ import annotations

import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parent.parent
HELPERS = ("sightline-app.py", "sightline-jira-sync.py", "sightline-dailies-sync.py", "sightline-assistant.py")


def stage(to: Path) -> str:
    """Copy the package source and the built files into a new folder, and return the version."""
    version = json.loads((ROOT / "src/releases.json").read_text(encoding="utf-8"))[0]["version"]
    page = ROOT / "dist/sightline.html"
    if not page.is_file() or f'<meta name="sightline-version" content="{version}">' not in page.read_text(encoding="utf-8"):
        raise SystemExit(f"dist/ doesn't hold a build of {version}. Run ./build.sh first.")
    shutil.copytree(ROOT / "python", to, ignore=shutil.ignore_patterns("__pycache__", "*.egg-info", "build"))
    for name in ("LICENSE", "THIRD-PARTY-NOTICES.md"):
        shutil.copy(ROOT / name, to / name)
    assets = to / "sightline_planner/assets"
    (assets / "helpers").mkdir(parents=True)
    shutil.copy(page, assets / "sightline.html")
    for name in HELPERS:
        shutil.copy(ROOT / "dist" / name, assets / "helpers" / name)
    shutil.copytree(ROOT / "skills", assets / "skills")
    shutil.copytree(ROOT / "examples/northstar", assets / "example")
    for at in (to, assets):
        (at / "VERSION").write_text(version + "\n", encoding="utf-8")
    return version


def main(args: list[str]) -> int:
    if len(args) == 2 and args[0] == "--stage":
        print(f"staged {stage(Path(args[1]))} in {args[1]}")
        return 0
    if len(args) > 1 or (args and args[0].startswith("-")):
        print(__doc__)
        return 2
    out = Path(args[0]) if args else ROOT / "dist/python"
    with tempfile.TemporaryDirectory() as temp:
        source = Path(temp) / "package"
        stage(source)
        return subprocess.run([sys.executable, "-m", "pip", "wheel", "--no-deps", "--wheel-dir", str(out), str(source)]).returncode


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
