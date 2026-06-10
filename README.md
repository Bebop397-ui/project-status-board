# Project Status Board

A dashboard for construction project managers. Point it at your projects
folder and it reads your **quote logs, submittal logs, and RFI logs**
(Excel or CSV) in place, then shows you exactly where every project
stands — open items, overdue items, ball-in-court, and what needs
attention first.

Everything runs in your browser. **No server, no install, and your files
never leave your computer.**

## Quick start

1. Open `index.html` in Chrome or Edge (or visit your GitHub Pages URL).
2. Click **Load sample data** to see the dashboard working immediately, or
3. Click **Connect projects folder** and choose the folder that contains
   your project folders. Grant read permission when the browser asks.

On your next visit, the board remembers your folder — one click on
**Reconnect & scan** refreshes everything.

> Chrome and Edge give the best experience (live folder access with
> rescan). Firefox and Safari work through a one-time folder picker
> instead.

## How it finds your data

```
Projects/                        <- the folder you connect
├── Riverside Medical Office/    <- each subfolder = one project
│   ├── RFI Log.xlsx
│   ├── Submittal Log.xlsx
│   └── Quote Log.xlsx
├── Oak Street Apartments/
│   └── ...
└── Hangar 7 Renovation/
    └── ...
```

- **Each top-level subfolder is treated as a project.** Log files can sit
  anywhere inside it (up to a few levels deep).
- Files are matched **by filename**: anything containing "RFI" is an RFI
  log, "submittal" a submittal log, "quote"/"bid"/"pricing" a quote log.
- Inside each file, the parser **auto-detects the header row** (title
  rows above it are fine) and maps columns by common names: it
  understands "Due Date", "Response Due", "Required By", "Ball in
  Court", "Date Returned", and dozens of other variants.
- A `samples/` folder with realistic example projects is included —
  connect the board to it to test with real files.

## Status logic

- An item is **closed** when its status says so (Approved, Answered,
  Closed, Awarded, No Exceptions Taken, ...) or a closed/returned date
  is filled in.
- **Revise & Resubmit / Rejected** items stay open and are flagged for
  attention.
- An open item is **overdue** when its due date has passed. If a log has
  no due-date column, a due date is assumed (10 days for RFIs, 21 for
  submittals, 14 for quotes — configurable) and marked with `*`.

## Matching your company's templates

Open `config.js` — everything lives there:

- `filePatterns` — add your company's file naming conventions.
- `columnAliases` — add the exact column headers from your templates.
- `closedStatuses` / `reviseStatuses` — add the status words your logs use.
- `defaultDueDays` — change the assumed turnaround times.

If a file scans but shows odd results, check the **Scan notes** box at
the bottom of the dashboard — it tells you which files couldn't be read
and why.

## Deploying to GitHub Pages

1. Create a new repository on GitHub and push these files to it.
2. In the repo: **Settings → Pages → Source: Deploy from a branch**,
   pick `main` and the root folder (`/`), and save.
3. Your board is live at `https://<username>.github.io/<repo>/` in about
   a minute.

Bookmark the URL — opening it and clicking **Reconnect & scan** is your
whole morning routine. (Folder access requires HTTPS or localhost;
GitHub Pages is HTTPS, so it just works.)

> **Privacy note:** GitHub Pages only hosts the app's code. Your
> spreadsheets are read locally by your browser and are never uploaded.
> If the repo is public, anyone can see the *code*, never your data.

## Files

| File | Purpose |
|---|---|
| `index.html` | Page structure |
| `styles.css` | Visual design |
| `app.js` | Folder scanning, spreadsheet parsing, dashboard rendering |
| `config.js` | **Edit this** to match your company templates |
| `sample-data.js` | Built-in demo data for the "Load sample data" button |
| `samples/` | Example project folders with real .xlsx/.csv logs for testing |

## Ideas for later

- A "ball-in-court" view grouped by who you're waiting on
- Email/print a weekly status summary
- Track change orders and procurement lead times the same way
- A desktop version (via Claude Code) that watches folders and
  refreshes automatically
