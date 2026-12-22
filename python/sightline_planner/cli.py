"""The `sightline` command, for people who install with pip. It does what bin/sightline.js does for npm.

Installs trusted package files only. An existing, different file is never replaced.
"""
from __future__ import annotations

import os
from pathlib import Path
import sys

ASSETS = Path(__file__).resolve().parent / "assets"

HELP = """Sightline {version}: your team's work, in plain sight.

  sightline install [folder]     Install the HTML app and planning skill
  sightline skills --to <folder> Install only the planning skill
  sightline helpers              Print the trusted Python helper directory
  sightline --version            Show the package version

Install defaults to ./sightline. Existing different files are never overwritten.
Use a new folder for an update, then open your existing plan from the new app.
Docs: https://github.com/troylar/sightline-planner#readme"""


class Refused(Exception):
    pass


def version() -> str:
    return (ASSETS / "VERSION").read_text(encoding="utf-8").strip()


def files_under(folder: Path) -> list[Path]:
    return sorted(p.relative_to(folder) for p in folder.rglob("*") if p.is_file())


def is_link(path: Path) -> bool:
    return path.is_symlink() or getattr(os.path, "isjunction", lambda _: False)(path)   # junctions: Windows, Python 3.12+


def check_path(target: Path) -> None:
    for at in [*reversed(target.parents), target]:
        if is_link(at):
            raise Refused("Choose a destination without symbolic links.")
        if at != target and at.exists() and not at.is_dir():
            raise Refused("A destination parent is a file. Your files were kept.")


def install(target: str, skills_only: bool) -> None:
    dest = Path(os.path.abspath(target))      # not resolve(): that would follow a link before check_path can refuse it
    skills = dest if skills_only else dest / ".sightline" / "skills"
    copies = [(ASSETS / "skills" / rel, skills / rel) for rel in files_under(ASSETS / "skills")]
    if not skills_only:
        copies.insert(0, (ASSETS / "sightline.html", dest / "sightline.html"))
        copies += [(ASSETS / "example" / rel, dest / "example" / rel) for rel in files_under(ASSETS / "example")]
    # Check the whole batch before writing, including existing links and edited skills.
    for source, to in copies:
        check_path(to)
        if to.exists() and (not to.is_file() or to.read_bytes() != source.read_bytes()):
            raise Refused("A destination file already differs. Your files were kept. Install into a new folder to update.")
    written = 0
    for source, to in copies:
        if to.exists():
            continue
        to.parent.mkdir(parents=True, exist_ok=True)
        with to.open("xb") as f:              # exclusive: also refuses a file that appeared after the checks above
            f.write(source.read_bytes())
        written += 1
    print(f"Skills ready in {dest}" if skills_only else f"Open {dest / 'sightline.html'} in Chrome or Edge.")
    print(f"{written} files installed. Existing identical files were kept.")
    if not skills_only:
        print("Planning skill: .sightline/skills. Try the invented plan in example/plan.json. Your own plans are kept separate.")


def run(args: list[str]) -> None:
    if not args or args[0] in ("--help", "-h", "help"):
        print(HELP.format(version=version()))
    elif args == ["--version"]:
        print(version())
    elif args == ["helpers"]:
        print(ASSETS / "helpers")             # the helpers stamped with this app's version
    elif args[0] == "install" and len(args) <= 2 and not (args[1:] and args[1].startswith("-")):
        install(args[1] if args[1:] else "sightline", False)
    elif args[0] == "skills" and len(args) == 3 and args[1] == "--to" and not args[2].startswith("-"):
        install(args[2], True)
    else:
        raise Refused("Unknown command or argument. Run sightline --help.")


def main() -> int:
    try:
        run(sys.argv[1:])
    except (Refused, OSError) as e:
        print(f"Sightline: {e}", file=sys.stderr)
        return 1
    return 0
