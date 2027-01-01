# FPL League Stats

A static page showing statistics for our Fantasy Premier League seasons. No build step and no dependencies.

## Files

| Path | Purpose |
|---|---|
| `index.html`, `styles.css` | The page and its look |
| `js/stats.js` | Reads the CSV files and calculates the statistics |
| `js/app.js` | Draws tables and charts |
| `data/` | One CSV per season, plus `seasons.json` listing them |

## Add a season

1. Put the file in `data/`, for example `data/2026-27.csv`. Avoid spaces in the name.
2. Add it to `data/seasons.json` (note the commas between entries):

```json
[
  { "label": "2026/27", "file": "2026-27.csv" },
  { "label": "2025/26", "file": "2025-26.csv" }
]
```

3. Commit and push.

Required columns: `Gameweek, Player, Overall Rank, Total Points, Gameweek Rank, Gameweek Points`.
Spell each manager's name the same way in every season, or they are treated as different people.

## Weekly update

Add the new rows to the current season's CSV (row order does not matter), then commit and push.

## Preview on your computer

Browsers block data loading from a file opened directly, so run this in the project folder:

    python -m http.server 8000

Then open http://localhost:8000 (on macOS or Linux the command may be `python3`).

## Publish with GitHub Pages

1. Create a repository at https://github.com/new, for example `fpl-stats`. Choose **Public**
   (Pages on private repositories needs a paid GitHub plan). Do not add a README there.
2. In the project folder:

       git init
       git add .
       git commit -m "Add FPL stats page"
       git branch -M main
       git remote add origin https://github.com/YOUR-USERNAME/fpl-stats.git
       git push -u origin main

3. In the repository: **Settings → Pages**. Under **Build and deployment**, set Source to
   **Deploy from a branch**, Branch `main`, folder `/ (root)`, then **Save**.
4. After a minute or two the site is at `https://YOUR-USERNAME.github.io/fpl-stats/`.

Anyone with the link can see the site and the data, including managers' names.
Use nicknames in the CSV files if someone would rather not be named.
