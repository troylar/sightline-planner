# See what's happening now, from Dailies

The plan says what should happen. [Dailies](https://github.com/troylar/dailies) knows what people and their assistants
are doing right now. If your team uses both, Sightline can show that work next to the project it's about. The two tools
stay separate: each works without the other, and Sightline never changes anything in Dailies.
[Back to the tour](../README.md#how-it-works).

## What you see

- **On The plan**, a gold dot beside each project someone's working on now. A folded workstream says how many.
- **On a project**, up to four things: what's stuck first, then who's on what, then what's waiting. **Show more** has the
  rest. Under it, what finished since the last working day, with links to merged pull requests.
- **On a board**, a picture called **Happening now**. Add it with **Change this board**, or type "what's happening right
  now" for a new board. Press its title to see all of it, or a project to go in.

Every report says how old it is. The dot and **Right now** are only for a report from the last 15 minutes or so. After that
the project says **Last heard** and when. After two weeks an old report isn't shown. No report means nobody shared
one, not that nobody is working.

Nothing here sets a status, moves a date or counts as progress, and nothing from Dailies is saved in the plan. It isn't shown while you
present, unless you present a board with **Happening now** on it.

## Share your own work

Each person shares from their own computer and picks the projects. Until you name one, nothing is shared. You need Dailies
0.7 or later and Python 3.10 or later.

1. In Sightline, open **More → Settings → What's happening, from Dailies → Share your own work** and choose **Download the
   helper**. Save it on your own computer, not in the shared folder.
2. See your Dailies projects: `python sightline-dailies-sync.py share "path/to/plan.json"`
3. Name the ones to share: `python sightline-dailies-sync.py share "path/to/plan.json" "Search" "API v2"`. This replaces an
   earlier choice. Add `--name "Avery Stone"` if Dailies knows you by another name.
4. Keep it fresh: `python sightline-dailies-sync.py install`. On Windows it then starts when you sign in. Elsewhere it prints
   the `watch` command to run.

It looks at Dailies every five minutes. With nobody working and nothing new, it writes about once an hour, so a synced
folder stays quiet.

To stop: `python sightline-dailies-sync.py stop "path/to/plan.json"`. That takes your file away too.

## Who can read it

The helper writes one small file of yours into a **dailies** folder beside the plan. **Anyone who can open the plan's folder
can read it**, and a synced folder may keep older versions of it.

| Shared, for the projects you named | Stays in Dailies |
| --- | --- |
| Each issue's title and key, and one line on what's happening | Commits, code and file names |
| Who's on it, and which assistant is working for them | Notes, comments and time spent |
| Tasks, steps and pull requests finished since the last working day | Projects you didn't name |

Email addresses are taken out. Your choice of projects is kept in your own settings folder. Nothing in the shared plan can
change it. The helper runs the `dailies` command installed on your computer, and never one it finds in the plan's folder.

## Connect the folder once

Open **More → Settings → What's happening, from Dailies**, choose **Connect the dailies folder** and pick the **dailies**
folder beside the plan. The plan's own folder works too. If you already connected the plan's folder for history, there's
nothing to do. The browser remembers it for this plan and may ask you to allow it again after a restart. It needs Chrome
or Edge. **Disconnect** stops it in your browser only.

## Which project it shows up on

Sightline tries these in order:

1. the issue's Jira key, when the plan has that key on a project or on work inside it;
2. the Dailies project someone picked for the project;
3. the same name, when only one project in the plan has it.

When none fits, open the project on **The plan** and choose **Show its work from Dailies**. That choice is saved in the plan
for everyone. Copies of Sightline from before 1.211.0 open a plan with such a choice to read, not to change. Settings
lists the work that isn't next to a project yet.

**Open in Dailies** shows on a project once you give Sightline the address of your Dailies, under **Your other tools**.
