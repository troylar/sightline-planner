#!/usr/bin/env python3
"""Sightline and Dailies: share what's happening now beside a plan.

Runs your own `dailies` command for the projects you choose, and writes one small file of your own into a dailies
folder beside the plan. Sightline reads that folder and shows the work next to each project. Nothing goes into the plan,
and nothing in Dailies is changed.

You choose what's shared, on this computer. With no projects chosen, nothing is written. Anyone who can open the plan's
folder can read what you share: the issue's title, one line on what's happening, who's on it, and what finished since
the last working day. Commits, notes, code and files stay in Dailies.

    python sightline-dailies-sync.py share PLAN.json                      # list your Dailies projects
    python sightline-dailies-sync.py share PLAN.json "Search" "API v2"    # share exactly these, and write the file now
    python sightline-dailies-sync.py watch                                # keep it fresh, every 5 minutes
    python sightline-dailies-sync.py install                              # your own copy, started when you sign in
    python sightline-dailies-sync.py stop PLAN.json                       # stop sharing, and take your file away

Standard library only, Python 3.9+. Needs Dailies 0.7 or later on this computer. No network, no sign-in, no token.

Security decisions:
- The choice of projects comes from this person's own settings, never from the plan or the shared folder.
- The command is the `dailies` on this person's PATH, started without a shell, and never one inside the plan's folder.
- What Dailies answers is treated as untrusted: every field is type-checked, trimmed and capped, and email addresses
  are taken out. Sightline checks it all again and draws it as text.
- The file is written whole, then renamed into place, so nobody reads half of one.
"""
from __future__ import annotations

import argparse
import datetime as _dt
import json
import os
import re
import secrets
import shutil
import subprocess
import sys
import tempfile
import time

CONFIG_DIR = os.path.join(os.environ.get("APPDATA") or os.path.expanduser("~/.config"), "Sightline")
CONFIG_PATH = os.path.join(CONFIG_DIR, "dailies.json")         # which projects each plan gets, on this computer only
# The Sightline page this copy matches. build.sh stamps it; None means this runs from source.
PAGE_VERSION = None
FORMAT = 1                                                     # the page refuses a file newer than it knows (a test checks)
SCHEMA = "dailies.now.v1"                                      # what `dailies now --json` answers with
FOLDER = "dailies"
EVERY = 5                                                      # minutes between looks at Dailies
IDLE_WRITE = 60                                                # minutes: how often an unchanged file with nobody working is rewritten
TIMEOUT = 60                                                   # seconds for one `dailies` command
MAX_PROJECTS = 40
NOW_ITEMS, DONE_ITEMS = 12, 10                                 # per project; the rest are counted
STATES = ("stuck", "working", "waiting")
DONE = {"merged": "merged", "task": "tasks", "stage": "steps"}  # commits and status changes stay in Dailies
EMAIL_RE = re.compile(r"[^\s@<>\"']+@[^\s@<>\"']+\.[A-Za-z]{2,}")
KEY_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._#/-]{0,59}$")


def clean(v, n: int = 160) -> str:
    """One trimmed line of plain text, with email addresses taken out."""
    s = re.sub(r"[\x00-\x1f\x7f-\x9f\u2028\u2029]+", " ", v) if isinstance(v, str) else ""
    return EMAIL_RE.sub("(email)", re.sub(r"\s+", " ", s)).strip()[:n]


def count(v) -> int:
    return v if isinstance(v, int) and not isinstance(v, bool) and 0 <= v < 100000 else 0


def when(v) -> str:
    """Unix seconds as UTC text, or nothing."""
    try:
        return _dt.datetime.fromtimestamp(float(v), _dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    except (TypeError, ValueError, OverflowError, OSError):
        return ""


def link(v) -> str:
    return v if isinstance(v, str) and len(v) <= 300 and re.match(r"^https://[^\s@\\\"'<>?#]+$", v) else ""


# ---------------------------------------------------------------- this person's settings
def load_config() -> dict:
    try:
        with open(CONFIG_PATH, encoding="utf-8") as f:
            cfg = json.load(f)
    except (OSError, ValueError):
        cfg = {}
    cfg = cfg if isinstance(cfg, dict) else {}
    cfg["plans"] = {k: v for k, v in cfg["plans"].items() if isinstance(v, dict)} if isinstance(cfg.get("plans"), dict) else {}
    return cfg


def save_config(cfg: dict) -> None:
    os.makedirs(CONFIG_DIR, exist_ok=True)
    write_atomic(CONFIG_PATH, cfg)


def plan_key(plan: str) -> str:
    return os.path.normcase(os.path.abspath(plan))


def write_atomic(path: str, data: dict) -> None:
    fd, tmp = tempfile.mkstemp(prefix=".sightline-", suffix=".tmp", dir=os.path.dirname(os.path.abspath(path)))
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            json.dump(data, f, indent=1, ensure_ascii=False)
            f.write("\n")
        os.replace(tmp, path)
    except BaseException:
        try:
            os.unlink(tmp)
        except OSError:
            pass
        raise


# ---------------------------------------------------------------- Dailies
def dailies_command(plan: str) -> str:
    """The person's own `dailies`. One inside the plan's folder is refused: anyone sharing the folder could have put it there."""
    found = shutil.which("dailies")
    if not found:
        raise SystemExit("Can't find Dailies on this computer. Install it (pip install dailies-tracker), open a new terminal and try again.")
    found, here = os.path.realpath(found), os.path.realpath(os.path.dirname(os.path.abspath(plan)))
    try:
        inside = os.path.normcase(os.path.commonpath([found, here])) == os.path.normcase(here)
    except ValueError:                                         # another drive on Windows
        inside = False
    if inside:
        raise SystemExit(f"The dailies command found is inside the plan's own folder ({found}). It isn't run, because anyone who shares that folder could have changed it.")
    return found


def ask(command: str, *args: str) -> dict:
    """Run `dailies now ... --json` and return its answer."""
    try:
        r = subprocess.run([command, "now", *args, "--json"], capture_output=True, text=True, encoding="utf-8", errors="replace",
                           timeout=TIMEOUT, cwd=os.path.expanduser("~"), stdin=subprocess.DEVNULL)
    except subprocess.TimeoutExpired:
        raise RuntimeError(f"Dailies took longer than {TIMEOUT} seconds") from None
    except OSError as e:
        raise RuntimeError(f"Dailies didn't start: {e}") from None
    if r.returncode:
        said = [x for x in (r.stderr or r.stdout).splitlines() if x.strip()]
        raise RuntimeError(clean(said[-1], 300) if said else "Dailies stopped without saying why")
    try:
        o = json.loads(r.stdout)
    except ValueError:
        o = None
    if not isinstance(o, dict) or o.get("schema") != SCHEMA:
        raise RuntimeError("this Dailies answers in a way this helper doesn't know. Get the latest Dailies and Sightline")
    return o


def since_day(today: _dt.date) -> _dt.date:
    """The working day before this one, so Monday still shows what finished on Friday."""
    d = today - _dt.timedelta(days=1)
    while d.weekday() > 4:
        d -= _dt.timedelta(days=1)
    return d


def names(who, me: str, person: str) -> list[dict]:
    """Who's on it: a person, the assistant working for them, or both."""
    out = []
    for w in who if isinstance(who, list) else []:
        w = w if isinstance(w, dict) else {}
        user, actor = clean(w.get("user"), 60), clean(w.get("actor"), 60)
        user = person if user and user.casefold() == me.casefold() else user
        x = {"name": user or actor}
        if user and actor and actor.casefold() not in (user.casefold(), me.casefold()):
            x["with"] = actor
        if x["name"] and x not in out:
            out.append(x)
    return out[:4]


def shape_now(row, state: str, me: str, person: str, text: str = "") -> dict | None:
    if not isinstance(row, dict):
        return None
    title, said, key = clean(row.get("title"), 120), text or clean(row.get("text")), row.get("key")
    if not (title or said):
        return None
    out = {"state": state, "title": title, "text": "" if said == title else said, "at": when(row.get("at"))}
    if isinstance(key, str) and KEY_RE.match(key):
        out["key"] = key
    who = names(row.get("who"), me, person) if state != "waiting" else []
    return {**out, "who": who} if who else out


def shape_project(o: dict, name: str, person: str) -> dict:
    """The few things Sightline shows for one project, from one `dailies now --project` answer."""
    me, now, done = clean(o.get("viewer"), 60), o.get("now"), o.get("done")
    now, done = now if isinstance(now, dict) else {}, done if isinstance(done, dict) else {}
    counts = now.get("counts") if isinstance(now.get("counts"), dict) else {}
    rows = [shape_now(x, x["state"], me, person) for x in now.get("items") or [] if isinstance(x, dict) and x.get("state") in STATES]
    # A question for this person is, to everyone else, work that waits for them.
    rows += [shape_now(x, "waiting", me, person, clean(f"Waiting for {person}: {clean(x.get('question') or x.get('text'))}")) for x in now.get("needs_you") or [] if isinstance(x, dict)]
    rows = sorted((x for x in rows if x), key=lambda x: STATES.index(x["state"]))
    total = max(len(rows), sum(count(counts.get(k)) for k in (*STATES, "needs_you")))
    fin, tally = [], dict.fromkeys(DONE.values(), 0)
    for issue in done.get("issues") or []:
        for x in (issue.get("items") or []) if isinstance(issue, dict) else []:
            text = clean(x.get("text")) if isinstance(x, dict) and x.get("kind") in DONE else ""
            if text:
                key, url = issue.get("key"), link(x.get("url"))
                fin.append({"kind": x["kind"], "text": text, "at": when(x.get("at")), **({"key": key} if isinstance(key, str) and KEY_RE.match(key) else {}), **({"url": url} if url else {})})
    for k in tally:
        tally[k] = count((done.get("counts") or {}).get("stages" if k == "steps" else k)) if isinstance(done.get("counts"), dict) else 0
    fin.sort(key=lambda x: x["at"], reverse=True)              # newest first, and merged pull requests before the rest
    fin = ([x for x in fin if x["kind"] == "merged"] + [x for x in fin if x["kind"] != "merged"])[:DONE_ITEMS]
    return {"name": clean(name, 120), "now": rows[:NOW_ITEMS], "more": max(0, total - NOW_ITEMS), "done": fin, "finished": tally}


# ---------------------------------------------------------------- one person's file
def out_path(cfg: dict, plan: str) -> str:
    return os.path.join(os.path.dirname(os.path.abspath(plan)), FOLDER, f"{cfg['id']}.json")


def build(cfg: dict, plan: str, now: _dt.datetime | None = None, runner=None) -> tuple[dict, list[str]]:
    """This person's file for one plan, and what couldn't be read. Every project failing is an error, so an old file is
    kept rather than replaced by an empty one."""
    job = cfg["plans"][plan_key(plan)]
    now = now or _dt.datetime.now().astimezone()
    since = since_day(now.date())
    run = runner or (lambda *a, c=dailies_command(plan): ask(c, *a))
    person, projects, problems = clean(cfg.get("name"), 60), [], []
    for name in job["projects"]:
        try:
            o = run("--project", name, "--since", f"{since.isoformat()}T00:00:00")
            person = person or clean(o.get("viewer"), 60) or "Someone"
            projects.append(shape_project(o, name, person))
        except RuntimeError as e:
            problems.append(f"{name}: {e}")
    if not projects:
        raise RuntimeError("; ".join(problems) or "no projects chosen")
    return {"kind": "sightline-dailies", "version": FORMAT, "id": cfg["id"], "person": person or "Someone", "at": when(now.timestamp()),
            "every": job.get("every") or EVERY, "since": since.isoformat(), "projects": projects}, problems


def worth_writing(new: dict, path: str) -> bool:
    """Skip a write that would only move the clock when nobody is working, so a synced folder stays quiet."""
    try:
        with open(path, encoding="utf-8") as f:
            old = json.load(f)
        age = (_dt.datetime.fromisoformat(new["at"].replace("Z", "+00:00")) - _dt.datetime.fromisoformat(old["at"].replace("Z", "+00:00"))).total_seconds()
    except (OSError, ValueError, KeyError, TypeError, AttributeError):
        return True
    same = {k: v for k, v in old.items() if k != "at"} == {k: v for k, v in new.items() if k != "at"}
    return not same or age < 0 or age >= IDLE_WRITE * 60 or any(x["state"] == "working" for p in new["projects"] for x in p["now"])


def publish(cfg: dict, plan: str, force: bool = False, **kw) -> tuple[str, dict, list[str], bool]:
    data, problems = build(cfg, plan, **kw)
    path = out_path(cfg, plan)
    write = force or worth_writing(data, path)
    if write:
        os.makedirs(os.path.dirname(path), exist_ok=True)
        write_atomic(path, data)
    return path, data, problems, write


# ---------------------------------------------------------------- commands
def and_list(xs: list[str]) -> str:
    return xs[0] if len(xs) == 1 else f"{', '.join(xs[:-1])} and {xs[-1]}"


def cmd_share(args) -> None:
    plan = os.path.abspath(args.plan)
    if not os.path.isfile(plan):
        raise SystemExit(f"Can't find the plan file {args.plan}. Check the name and folder.")
    cfg = load_config()
    try:
        known = [p for p in ask(dailies_command(plan)).get("projects") or [] if isinstance(p, str)]
    except RuntimeError as e:
        raise SystemExit(f"Couldn't ask Dailies: {e}.")
    job = cfg["plans"].get(plan_key(plan)) or {}
    if not args.projects:
        on = [p for p in job.get("projects") or [] if isinstance(p, str)]
        if not known:
            raise SystemExit("Dailies has no projects yet. Start one there, then share it here.")
        print("Your Dailies projects:")
        for p in known:
            print(f"  {'shared' if p in on else '      '}  {p}")
        print(f"\nChoose the ones people who can open {os.path.dirname(plan)} may see:")
        print(f'  share "{args.plan}" "{known[0]}"')
        return
    by = {p.casefold(): p for p in known}
    lost = [p for p in args.projects if p.casefold() not in by]
    if lost:
        raise SystemExit(f"Dailies has no project called {and_list(lost)}. It has: {', '.join(known[:20]) or 'none yet'}.")
    chosen = list(dict.fromkeys(by[p.casefold()] for p in args.projects))
    if len(chosen) > MAX_PROJECTS:
        raise SystemExit(f"Choose at most {MAX_PROJECTS} projects.")
    if args.name is not None:
        cfg["name"] = clean(args.name, 60)
    if not re.match(r"^[0-9a-f]{16}$", str(cfg.get("id") or "")):
        cfg["id"] = secrets.token_hex(8)
    cfg["plans"][plan_key(plan)] = {"projects": chosen, "every": max(2, min(60, args.every or job.get("every") or EVERY))}
    try:
        path, data, problems, _ = publish(cfg, plan, force=True)
    except RuntimeError as e:
        raise SystemExit(f"Nothing was shared. {e}.")
    save_config(cfg)
    print(f"Sharing {and_list(chosen)} as {data['person']}. Anyone who can open {os.path.dirname(path)} can read it.")
    for p in problems:
        print(f"Couldn't read {p}.")
    print("In Sightline, open More, then Settings, then What's happening, from Dailies, and connect that folder once.")
    print("Keep it fresh with: watch (or install, to start it when you sign in). Stop with: stop.")


def cmd_stop(args) -> None:
    cfg, plan = load_config(), os.path.abspath(args.plan)
    had = cfg["plans"].pop(plan_key(plan), None)
    path = out_path(cfg, plan) if cfg.get("id") else ""
    if path and os.path.exists(path):
        os.remove(path)
    if had:
        save_config(cfg)
    print("Stopped sharing, and took your file away." if had else "You weren't sharing anything with this plan.")


def tick(cfg: dict, state: dict, now: float, **kw) -> list[str]:
    """One pass over the shared plans: what happened, a line each. One plan's trouble never stops the others."""
    done = []
    for plan, job in cfg["plans"].items():
        every = max(2, job.get("every") or EVERY) * 60
        if now - state.get(plan, 0) < every:
            continue
        state[plan] = now
        if not os.path.isfile(plan):
            done.append(f"{plan} isn't there any more; nothing was written.")
            state[plan] = now + 3600 - every                   # look again in an hour
            continue
        try:
            path, _, problems, wrote = publish(cfg, plan, **kw)
            done += [f"Couldn't read {p}." for p in problems]
            if wrote:
                done.append(f"Wrote {path}")
        except (RuntimeError, SystemExit, OSError) as e:
            done.append(f"{os.path.basename(plan)}: {str(e).rstrip('.')}. The last file stays, and Sightline says how old it is.")
    return done


def own_copy() -> str:
    return os.path.join(CONFIG_DIR, "bin", "sightline-dailies-sync.py")


def cmd_watch(args) -> None:
    if not load_config()["plans"]:
        raise SystemExit('Nothing is shared yet. Choose a plan and a project first: share "path/to/plan.json" "Project"')
    if os.path.normcase(os.path.abspath(__file__)) != os.path.normcase(own_copy()):
        print(f"Note: this runs from {os.path.dirname(os.path.abspath(__file__))}. If others can change that folder, run `install` to use your own copy.", file=sys.stderr)
    state: dict = {}
    print("Sharing what's happening now. Ctrl+C stops.")
    while True:
        for line in tick(load_config(), state, time.time()):
            print(f"{time.strftime('%H:%M')}  {line}", flush=True)
        if args.once:
            return
        time.sleep(20)


def startup_file() -> str | None:
    if sys.platform != "win32" or not os.environ.get("APPDATA"):
        return None
    return os.path.join(os.environ["APPDATA"], "Microsoft", "Windows", "Start Menu", "Programs", "Startup", "Sightline and Dailies.cmd")


def launcher_text(python: str, script: str) -> str:
    q = lambda v: '"' + v.replace("%", "%%").replace('"', "") + '"'          # a .cmd file expands %VAR%; paths can't hold quotes
    return f'@echo off\r\nrem Shares what is happening in Dailies beside your Sightline plans. Remove this file to stop it starting.\r\nstart "Sightline and Dailies" /min {q(python)} {q(script)} watch\r\n'


def cmd_install(_args) -> None:
    dest = own_copy()
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    if os.path.normcase(os.path.abspath(__file__)) != os.path.normcase(dest):
        shutil.copyfile(os.path.abspath(__file__), dest)
    print(f"Your own copy: {dest}")
    at = startup_file()
    if at:
        os.makedirs(os.path.dirname(at), exist_ok=True)
        with open(at, "w", encoding="utf-8", newline="") as f:
            f.write(launcher_text(sys.executable, dest))
        print(f"It starts when you sign in: {at}\nDelete that file to stop it starting.")
    else:
        print(f'Keep it running with: "{sys.executable}" "{dest}" watch')


def main(argv=None) -> None:
    ap = argparse.ArgumentParser(description="Share what's happening in Dailies beside a Sightline plan. You choose the projects.")
    ap.add_argument("--version", action="version", version=f"sightline-dailies-sync.py for Sightline {PAGE_VERSION}" if PAGE_VERSION else "sightline-dailies-sync.py (source copy, not stamped with a page version)")
    sub = ap.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("share", help="choose which Dailies projects this plan's folder gets; with none named, list them")
    s.add_argument("plan", help="the Sightline plan file")
    s.add_argument("projects", nargs="*", help="exactly these are shared, replacing an earlier choice")
    s.add_argument("--name", help="the name people see, if the one in Dailies isn't it")
    s.add_argument("--every", type=int, metavar="MINUTES", help=f"minutes between looks at Dailies, 2 to 60 (default {EVERY})")
    s.set_defaults(fn=cmd_share)
    w = sub.add_parser("watch", help="keep every shared plan fresh")
    w.add_argument("--once", action="store_true", help="write each file once and stop, for a scheduler of your own")
    w.set_defaults(fn=cmd_watch)
    sub.add_parser("install", help="use your own copy of this helper, started when you sign in").set_defaults(fn=cmd_install)
    x = sub.add_parser("stop", help="stop sharing with a plan, and take your file away")
    x.add_argument("plan", help="the Sightline plan file")
    x.set_defaults(fn=cmd_stop)
    args = ap.parse_args(argv)
    try:
        args.fn(args)
    except KeyboardInterrupt:
        print("\nStopped.")


if __name__ == "__main__":
    main()
