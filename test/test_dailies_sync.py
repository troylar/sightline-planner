#!/usr/bin/env python3
"""sightline-dailies-sync.py: shares only what the person chose, writes only their own file, and never makes things up.
A pretend `dailies` stands in for the real one. Every name and project here is invented."""
import contextlib
import datetime as dt
import importlib.util
import io
import json
import os
import pathlib
import re
import stat
import sys
import tempfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
passed = failed = 0


def ok(name, condition, detail=""):
    global passed, failed
    if condition:
        passed += 1
    else:
        failed += 1
        print(f"  FAIL {name}: {str(detail)[:400]}")


def load(home):
    os.environ.update(HOME=str(home), APPDATA=str(home / "config"))
    spec = importlib.util.spec_from_file_location("dailies_sync", ROOT / "tools" / "sightline-dailies-sync.py")
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


def said(m, *args):
    """What one command printed, and why it stopped, if it did."""
    out = io.StringIO()
    try:
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(out):
            m.main([str(a) for a in args])
    except SystemExit as e:
        return out.getvalue(), str(e)
    return out.getvalue(), ""


NOW = 1790000000
ANSWER = {
    "schema": "dailies.now.v1", "viewer": "avery", "project": "Search", "projects": ["Search", "Billing", "Private notes"],
    "now": {"counts": {"stuck": 1, "working": 2, "waiting": 1, "needs_you": 1}, "items": [
        {"key": "ABC-12", "title": "Search box", "state": "working", "text": "Writing the tests, ask avery@example.com", "at": NOW, "who": [{"actor": "Claude", "user": "avery"}, {"actor": "Blake", "user": "Blake"}], "commits": ["abc"], "notes": "private"},
        {"key": "ABC-13", "title": "Index", "state": "stuck", "text": "The import stops\nat row 9", "at": NOW, "who": [{"actor": "avery", "user": "avery"}]},
        {"key": "ABC-14", "title": "Sort", "state": "waiting", "text": "Waiting for review", "at": NOW, "who": [{"actor": "avery", "user": "avery"}]},
        {"key": "ABC-15", "title": "Quiet one", "state": "quiet", "text": "", "at": NOW}],
        "needs_you": [{"key": "ABC-16", "title": "Colors", "question": "Which green?", "at": NOW}]},
    "done": {"counts": {"tasks": 3, "commits": 40, "merged": 1, "stages": 1, "moved": 2}, "issues": [{"key": "ABC-9", "title": "Old", "items": [
        {"kind": "commit", "text": "secret commit subject", "at": NOW - 5}, {"kind": "task", "text": "Wrote the help page", "at": NOW - 10},
        {"kind": "merged", "text": "Faster search", "at": NOW - 99, "url": "https://git.example.com/pull/4"}, {"kind": "stage", "text": "Review", "at": NOW - 50}]}]}}

with tempfile.TemporaryDirectory() as t:
    t = pathlib.Path(t)
    m = load(t)
    shared = t / "shared"
    shared.mkdir()
    plan = shared / "plan.json"
    plan.write_text('{"meta":{}}')
    was = plan.read_bytes()
    calls, answers = [], {}

    def ask(command, *args):
        calls.append(args)
        name = args[1] if args else ""
        got = answers.get(name, ANSWER)
        if isinstance(got, Exception):
            raise got
        return got

    real_ask, real_command = m.ask, m.dailies_command
    m.ask, m.dailies_command = ask, lambda plan: "dailies"

    # ---- choosing
    out, why = said(m, "share", plan)
    ok("with no projects named it lists them and writes nothing", "Private notes" in out and not (shared / "dailies").exists() and not why, out + why)
    out, why = said(m, "share", plan, "Serch")
    ok("a project Dailies doesn't have is refused, with what it has", "no project called Serch" in why and "Billing" in why and not (shared / "dailies").exists(), why)
    ok("a missing plan is refused", "Can't find the plan file" in said(m, "share", shared / "nope.json", "Search")[1])
    out, why = said(m, "share", plan, "search", "--name", "Avery Stone")
    files = list((shared / "dailies").iterdir())
    ok("sharing writes one file, under a random name", len(files) == 1 and re.fullmatch(r"[0-9a-f]{16}\.json", files[0].name), files)
    ok("and says who can read it", "Anyone who can open" in out and "as Avery Stone" in out, out)
    got = json.loads(files[0].read_text(encoding="utf-8"))
    ok("only the chosen project was asked for and written", [p["name"] for p in got["projects"]] == ["Search"] and all(a[:2] == ("--project", "Search") for a in calls if a), calls)
    ok("the choice is kept on this computer, not in the shared folder", json.loads((t / "config" / "Sightline" / "dailies.json").read_text())["plans"][m.plan_key(str(plan))]["projects"] == ["Search"] and sorted(x.name for x in shared.iterdir()) == ["dailies", "plan.json"])
    ok("the plan isn't touched", plan.read_bytes() == was)

    # ---- what's in it
    p = got["projects"][0]
    ok("stuck comes first, then working, then waiting", [x["state"] for x in p["now"]] == ["stuck", "working", "waiting", "waiting"], p["now"])
    w = p["now"][1]
    ok("each has its title, key, words and time", (w["title"], w["key"], w["at"]) == ("Search box", "ABC-12", "2026-09-21T14:13:20Z"), w)
    ok("the person's own name is the one they chose, with the assistant working for them", w["who"] == [{"name": "Avery Stone", "with": "Claude"}, {"name": "Blake"}], w)
    ok("an email address is taken out", "@" not in files[0].read_text(encoding="utf-8") and "(email)" in w["text"], w)
    ok("text is one line", p["now"][0]["text"] == "The import stops at row 9")
    ok("nobody is named on work that waits", "who" not in p["now"][2])
    ok("a question for this person is work that waits for them", p["now"][3]["text"] == "Waiting for Avery Stone: Which green?", p["now"][3])
    ok("quiet work isn't shared", "Quiet one" not in json.dumps(p) and p["more"] == 0)
    ok("finished work: merged first, then tasks and steps, each with its issue", [(x["kind"], x["text"], x.get("key")) for x in p["done"]] == [("merged", "Faster search", "ABC-9"), ("task", "Wrote the help page", "ABC-9"), ("stage", "Review", "ABC-9")], p["done"])
    ok("and counted", p["finished"] == {"merged": 1, "tasks": 3, "steps": 1})
    ok("commits, notes and anything unknown stay in Dailies", not re.search(r"commit|secret|private|moved", files[0].read_text(encoding="utf-8")))

    # ---- odd answers
    long = {**ANSWER, "now": {"counts": {"working": 50}, "items": [{"title": "T" * 900, "state": "working", "text": "x" * 900, "at": "soon", "key": "../../etc", "who": "me"}] * 30}, "done": {"issues": [None, {"items": [{"kind": "merged", "text": "a", "url": "javascript:alert(1)"}, {"kind": "merged", "text": "b", "url": "https://me@evil.example/x"}, 7]}]}}
    s = m.shape_project(long, "Search", "Avery")
    ok("long lists and long words are cut, and the rest is counted", len(s["now"]) == 12 and s["more"] == 38 and len(s["now"][0]["title"]) == 120 and len(s["now"][0]["text"]) == 160, (len(s["now"]), s["more"]))
    ok("a bad time, key or person is left out", s["now"][0]["at"] == "" and "key" not in s["now"][0] and "who" not in s["now"][0], s["now"][0])
    ok("only plain https links are kept", [x.get("url") for x in s["done"]] == [None, None], s["done"])
    for junk in ({}, {"now": 5, "done": []}, {"now": {"items": [1, None, {"state": "working"}]}, "done": {"counts": {"tasks": True, "merged": -4}, "issues": []}}):
        s = m.shape_project(junk, "Search", "Avery")
        ok("an answer with nothing usable gives an empty project, not an error", s["now"] == [] and s["done"] == [] and s["finished"] == {"merged": 0, "tasks": 0, "steps": 0}, s)
    ok("Monday looks back to Friday, and Sunday too", str(m.since_day(dt.date(2026, 10, 12))) == "2026-10-09" == str(m.since_day(dt.date(2026, 10, 11))) and str(m.since_day(dt.date(2026, 10, 14))) == "2026-10-13")

    # ---- keeping it fresh
    path = files[0]
    before = path.read_bytes()
    answers["Search"] = RuntimeError("the database is busy")
    out, why = said(m, "watch", "--once")
    ok("when Dailies can't answer, the last file stays and it says so", path.read_bytes() == before and "database is busy" in out and not why, out + why)
    answers.clear()
    said(m, "share", plan, "Search", "Billing")
    answers["Billing"] = RuntimeError("no such project")
    out, _ = said(m, "watch", "--once")
    ok("one project's trouble doesn't hide the others", [p["name"] for p in json.loads(path.read_text(encoding="utf-8"))["projects"]] == ["Search"] and "Billing: no such project" in out, out)
    answers.clear()
    quiet = {**ANSWER, "now": {"counts": {}, "items": []}}
    answers.update(Search=quiet, Billing=quiet)
    cfg, at = m.load_config(), dt.datetime(2026, 10, 14, 9, tzinfo=dt.timezone.utc)
    m.publish(cfg, str(plan), now=at)
    wrote = [m.publish(cfg, str(plan), now=at + dt.timedelta(minutes=n))[3] for n in (5, 30, 61)]
    ok("with nobody working and nothing new, a synced folder stays quiet, and is refreshed each hour", wrote == [False, False, True], wrote)
    answers.clear()
    m.publish(cfg, str(plan), now=at)
    ok("while someone is working it's written each time, so it never looks old", m.publish(cfg, str(plan), now=at + dt.timedelta(minutes=5))[3])
    state, clock = {}, 1000.0
    m.tick(cfg, state, clock)
    n = len(calls)
    m.tick(cfg, state, clock + 60)
    ok("it asks Dailies once per 5 minutes, not each look", len(calls) == n)
    m.tick(cfg, state, clock + 301)
    ok("and asks again after that", len(calls) > n)
    plan.rename(shared / "moved.json")
    out = m.tick(m.load_config(), {}, clock)
    ok("a plan that's gone is said, and nothing is written", any("isn't there any more" in x for x in out), out)
    (shared / "moved.json").rename(plan)
    ok("no half-written files are left", [x.name for x in (shared / "dailies").iterdir()] == [path.name])

    # ---- stopping
    other = shared / "dailies" / "0123456789abcdef.json"
    other.write_text("{}")
    out, _ = said(m, "stop", plan)
    ok("stop takes your file away, and leaves everyone else's", not path.exists() and other.exists() and "took your file away" in out, out)
    ok("and forgets the choice", not m.load_config()["plans"] and "Nothing is shared yet" in said(m, "watch", "--once")[1])
    ok("stopping twice is fine", "weren't sharing" in said(m, "stop", plan)[0])
    (t / "config" / "Sightline" / "dailies.json").write_text('{"plans": [1], "id": "../../x"}')
    said(m, "share", plan, "Search")
    ok("a damaged settings file can't choose where the file goes", re.fullmatch(r"[0-9a-f]{16}", m.load_config()["id"]) and len(list((shared / "dailies").iterdir())) == 2)

    # ---- which `dailies` it runs
    m.ask, m.dailies_command = real_ask, real_command
    if os.name != "nt":
        def fake(folder, text):
            folder.mkdir(exist_ok=True)
            f = folder / "dailies"
            f.write_text(f"#!/bin/sh\n{text}\n")
            f.chmod(f.stat().st_mode | stat.S_IXUSR)
            return folder
        path_was = os.environ["PATH"]
        os.environ["PATH"] = f"{fake(shared / 'bin', 'echo ran >> ' + str(t / 'ran'))}"
        _, why = said(m, "share", plan, "Search")
        ok("a dailies command inside the plan's own folder is never run", "inside the plan's own folder" in why and not (t / "ran").exists(), why)
        (t / "answer.json").write_text(json.dumps(ANSWER))
        os.environ["PATH"] = f"{fake(t / 'mine', 'echo "$@" > ' + str(t / 'args') + '; /bin/cat ' + str(t / 'answer.json'))}"
        _, why = said(m, "share", plan, "Search")
        ok("your own is, with plain arguments", not why and re.fullmatch(r"now --project Search --since \d{4}-\d\d-\d\dT00:00:00 --json\n", (t / "args").read_text()), why)
        fake(t / "mine", 'echo "{}"')
        ok("an answer in a shape it doesn't know is refused", "doesn't know" in said(m, "share", plan, "Search")[1])
        fake(t / "mine", 'echo "Something broke" >&2; exit 3')
        ok("Dailies' own words are passed on when it fails", "Something broke" in said(m, "share", plan, "Search")[1])
        os.environ["PATH"] = str(t / "nowhere")
        ok("no Dailies says how to get it", "pip install dailies-tracker" in said(m, "share", plan)[1])
        os.environ["PATH"] = path_was
    page = (ROOT / "src" / "sightline.template.html").read_text(encoding="utf-8")
    ok("the page reads the format this writes", re.search(r"DA_FORMAT = (\d+)", page).group(1) == str(m.FORMAT))
    ok("a % in a path survives the Windows launcher", '"C:\\a%%b\\x.py" watch' in m.launcher_text("py.exe", "C:\\a%b\\x.py"))

print(f"{passed}/{passed + failed} passed")
sys.exit(1 if failed else 0)
