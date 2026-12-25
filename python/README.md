# Sightline

Sightline is a shared planning workspace for teams managing a large, changing roadmap. It's one HTML file you open in
Chrome or Edge, with your plan in a separate file. There's no server and no account.

This package installs the same files as the npm package, without Node.js. You need Python 3.10 or later.

```sh
sightline install my-sightline
```

Open **my-sightline/sightline.html** in Chrome or Edge, then choose **File → Open shared plan…** and pick
**example/plan.json** to look around. If the `sightline` command isn't found, use `python -m sightline_planner` instead.

| Command | What it does |
| --- | --- |
| `sightline install [folder]` | Copies the app, the planning skill for your AI assistant, and an invented example plan. |
| `sightline skills --to <folder>` | Copies only the planning skill. |
| `sightline helpers` | Prints the folder that holds the Python helpers (the read-only Jira sync, the Dailies helper and the assistant tools). |
| `sightline --version` | Shows the version. |

Install never replaces a different file that's already there. To update, upgrade the package, install into a new folder,
and open your existing plan from the new app.

[Documentation and source](https://github.com/troylar/sightline-planner)
