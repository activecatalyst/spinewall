# Spine Wall

A Criterion Collection spine visualizer. Vanilla HTML/CSS/JS, no build step, no dependencies. Your whole collection as a wall of numbered light — dense from a distance, tappable up close.

## Files

- `index.html` — the entire app (UI, styling, logic)
- `manifest.webmanifest` — PWA install manifest
- `sw.js` — service worker for offline caching
- `icon.svg` — app icon

All data lives in your browser's `localStorage`. Nothing is sent anywhere.

## Run locally

Just open `index.html` in a browser, or serve the folder so the service worker and manifest work correctly:

```
python3 -m http.server 8000
```

then visit `http://localhost:8000`.

## Deploy to GitHub Pages

1. Push these four files to a repo (root, or a `/docs` folder).
2. Repo Settings → Pages → set source to that branch/folder.
3. Visit the published URL. On mobile, use "Add to Home Screen" for the full-screen installed app.

## Using it

- **Tap any square** to open its detail drawer — title, year, director, Owned/Watched/Wishlist toggles, a 5-star rating, and a note.
- **Import CSV**: Settings → Import CSV, pick your spreadsheet, map your columns (spine number is required; title/year/director/owned/watched/wishlist are optional), preview, then import. Re-importing merges by spine number and won't wipe ratings/notes you've already added.
- **Filters** (top right dropdown): All, Owned only, Watched only, Wishlist heatmap, Decade lens.
- **Stats drawer**: completion percentages, counts by state, a by-decade stacked-bar breakdown, your longest consecutive watched run, and the biggest unwatched gaps in the numbering.
- **Settings**: change the max spine number, columns per row, and accent color (six presets or any custom color). Export/import a full JSON backup here too.
- **Zoom slider** under the wall for precise tapping on mobile; there's also a "jump to #" box in the header.

## Notes

- The accent color defaults to Criterion orange (`#F26419`) but is fully customizable from Settings.
- Backups are plain JSON — safe to keep in version control or cloud storage alongside the app.
