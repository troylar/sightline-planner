#!/usr/bin/env python3
"""The pip package installs what the npm package installs, and never replaces a file. Uses disposable folders only.

  python3 test_python_package.py              stage the package from this checkout and run it from there (no network)
  python3 test_python_package.py --installed  check the copy pip installed into this Python (CI, on each system)
"""
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parent.parent
INSTALLED = "--installed" in sys.argv
RELEASE = json.loads((ROOT / "src/releases.json").read_text(encoding="utf-8"))[0]["version"]
passed = failed = 0


def ok(name, cond, extra=""):
    global passed, failed
    if cond:
        passed += 1
    else:
        failed += 1
        print("  FAIL", name, extra)


def tree(folder):
    return {p.relative_to(folder).as_posix(): p.read_bytes() for p in Path(folder).rglob("*") if p.is_file()}


def text(path):
    return path.read_text(encoding="utf-8").replace("\r\n", "\n")


with tempfile.TemporaryDirectory() as t:
    temp = Path(os.path.realpath(t))
    env = {k: v for k, v in os.environ.items() if k != "PYTHONPATH"}
    env["PYTHONDONTWRITEBYTECODE"] = "1"
    if not INSTALLED:
        stage = subprocess.run([sys.executable, ROOT / "tools/build-python-package.py", "--stage", temp / "stage"], capture_output=True, text=True)
        ok("the package stages from a built checkout", stage.returncode == 0, stage.stderr)
        env["PYTHONPATH"] = str(temp / "stage")
    work = temp / "work"
    work.mkdir()

    def run(*args):
        return subprocess.run([sys.executable, "-m", "sightline_planner", *map(str, args)], capture_output=True, text=True, cwd=work, env=env)

    ok("reports the newest release's version", run("--version").stdout.strip() == RELEASE, run("--version").stderr)
    ok("help describes file preservation", "never overwritten" in run("--help").stdout)
    for bad in (["install", "--force"], ["install", "a", "b"], ["skills"], ["skills", "--to"], ["nope"], ["--version", "x"]):
        r = run(*bad)
        ok(f"refuses {' '.join(bad)}", r.returncode == 1 and r.stderr.startswith("Sightline: ") and not any(work.iterdir()), r.stderr)

    dest = work / "team"
    r = run("install", dest)
    ok("install succeeds in a new destination", r.returncode == 0, r.stderr)
    got = tree(dest)
    ok("installs the app, the skill and the example, and nothing else",
       "sightline.html" in got and ".sightline/skills/sightline-plan/SKILL.md" in got and "example/plan.json" in got and "example/jira/status.json" in got
       and all(f == "sightline.html" or f.startswith((".sightline/skills/", "example/")) for f in got), sorted(got))
    ok("the app carries the release's version", f'<meta name="sightline-version" content="{RELEASE}">'.encode() in got.get("sightline.html", b""))
    again = run("install", dest)
    ok("an identical install is idempotent", again.returncode == 0 and again.stdout.splitlines()[1].startswith("0 files"), again.stdout)
    ok("the default folder is ./sightline", run("install").returncode == 0 and tree(work / "sightline") == got)
    only = work / "assistant skills"
    ok("installs only the skills, into a folder with a space", run("skills", "--to", only).returncode == 0
       and {f".sightline/skills/{k}": v for k, v in tree(only).items()} == {k: v for k, v in got.items() if k.startswith(".sightline/skills/")})

    helpers = Path(run("helpers").stdout.strip())
    names = ["sightline-app.py", "sightline-assistant.py", "sightline-dailies-sync.py", "sightline-jira-sync.py"]
    ok("helpers prints the folder with the four helpers", sorted(p.name for p in helpers.glob("*.py")) == names, helpers)
    ok("the app and both sync helpers are stamped with the release", all(f'\nPAGE_VERSION = "{RELEASE}"\n' in text(helpers / n) for n in (names[0], names[2], names[3])))
    for n in names:
        r = subprocess.run([sys.executable, helpers / n, "--help"], capture_output=True, text=True, env={**env, "PYTHONIOENCODING": "utf-8"})
        ok(f"{n} runs from there", r.returncode == 0, r.stderr[-300:])

    skill = dest / ".sightline/skills/sightline-plan/SKILL.md"
    (dest / "sightline.html").write_text("MY EXISTING APP")
    ok("a different existing app refuses the install", run("install", dest).returncode == 1)
    ok("and is kept", (dest / "sightline.html").read_text() == "MY EXISTING APP")
    (dest / "sightline.html").unlink()
    skill.write_text("MY TEAM SKILL")
    ok("an edited skill refuses before the app is written", run("install", dest).returncode == 1 and not (dest / "sightline.html").exists())
    ok("and is kept", skill.read_text() == "MY TEAM SKILL")
    (work / "file").write_text("x")
    ok("a parent that is a file is refused", run("install", work / "file" / "sub").returncode == 1 and (work / "file").read_text() == "x")
    outside = work / "outside"
    outside.mkdir()
    try:
        (work / "linked").symlink_to(outside, target_is_directory=True)
        (work / "dangling").symlink_to(work / "missing", target_is_directory=True)
        ok("a linked destination is refused without writes", run("install", work / "linked").returncode == 1 and not any(outside.iterdir()))
        ok("a folder inside a link is refused without writes", run("install", work / "linked" / "in").returncode == 1 and not any(outside.iterdir()))
        ok("a dangling link is refused", run("install", work / "dangling").returncode == 1 and not (work / "missing").exists())
    except OSError:
        print("  note: links can't be made here, so the link checks didn't run")

    if not INSTALLED:                          # the checkout is built and Node is here: hold it to the npm package
        npm = subprocess.run(["node", ROOT / "bin/sightline.js", "install", work / "npm"], capture_output=True, text=True)
        ok("pip and npm install the same files, byte for byte", npm.returncode == 0 and tree(work / "npm") == got, npm.stderr)
        ok("pip and npm ship the same helpers", all((helpers / n).read_bytes() == (ROOT / "dist" / n).read_bytes() for n in names))
        ok("the package holds the license and notices", all((temp / "stage" / n).read_bytes() == (ROOT / n).read_bytes() for n in ("LICENSE", "THIRD-PARTY-NOTICES.md")))
        project = (ROOT / "python/pyproject.toml").read_text(encoding="utf-8")
        ok("it needs no other packages", "\ndependencies = []\n" in project)
        ok("PyPI won't refuse the upload", "Do Not Upload" not in project and '\nname = "sightline-planner"\n' in project)
        flows = {p.name: p.read_text(encoding="utf-8") for p in (ROOT / ".github/workflows").glob("*.yml")}
        ok("only the workflow a person starts can publish", [n for n, y in flows.items() if "id-token: write" in y or "pypi-publish@" in y] == ["publish-python.yml"]
           and re.search(r"^on:\n  workflow_dispatch:\n(    .*\n)+permissions:", flows["publish-python.yml"], re.M) is not None)
        old = shutil.copytree(ROOT / "python", temp / "old/python").parent
        (old / "src").mkdir(), (old / "dist").mkdir(), (old / "tools").mkdir()
        shutil.copy(ROOT / "tools/build-python-package.py", old / "tools")
        (old / "src/releases.json").write_text(json.dumps([{"version": "999.0.0"}]))
        shutil.copy(ROOT / "dist/sightline.html", old / "dist")
        r = subprocess.run([sys.executable, old / "tools/build-python-package.py", "--stage", temp / "stale"], capture_output=True, text=True)
        ok("a build of another version is refused", r.returncode != 0 and "Run ./build.sh first" in r.stderr and not (temp / "stale").exists(), r.stderr)

print(f"{passed}/{passed + failed} passed")
sys.exit(1 if failed else 0)
