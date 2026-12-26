# Pulse — service overview

Run **`npm start`** (or `node server.mjs`) with Node.js 22 and open [localhost:3187](http://127.0.0.1:3187). No install, build, or account required. Run **`npm test`** for the checks.

## Project structure

| Path | Responsibility |
| --- | --- |
| `frontend/` | Dashboard HTML, CSS, chart rendering and filters |
| `backend/` | HTTP server, API filtering and static file routes |
| `shared/` | Cleanup, aggregation and trend functions used by Node and the browser |
| `data/` | Unmodified input JSON |
| `tests/` | Data handling and HTTP integration tests |
| `server.mjs` | Local startup script |
| `index.html` | Redirect from the public GitHub Pages link to the frontend |

## Morning review

Start with **search**. Its error rate rose from 0.84% on Oct 17–23 to 2.70% on Oct 24–30. Its Oct 30 p95 was 1,389 ms. Select View search and compare daily error rate with traffic before checking logs and deployments around Oct 21. The dataset alone cannot establish the cause.

The three cards show recorded demand, the share of requests that failed, and verified positive spend. Filter by service or dates to update the whole page. Search narrows the table only. Hover over the chart for daily readings.

## How it works

- `backend/server.mjs` serves the page and `GET /api/usage?service=search&from=2026-10-21&to=2026-10-30`. All parameters are optional. Dates are inclusive ISO dates. The response contains filtered rows and full-dataset notes.
- `shared/usage.mjs` cleans and summarizes the [original dataset](https://hiring.id8devhub.com/datasets/service-usage.json). The browser filters the small result locally. On GitHub Pages, the same cleaning code reads the JSON directly because Pages serves static files.
- `frontend/app.mjs` renders the table and SVG charts for this October snapshot. Rates use total errors divided by total requests. The table shows the last selected day's reported p95, since averaging percentiles would be misleading.
- Compare the last seven days with the preceding seven. Short ranges use two equal windows ending on the final day, dropping the oldest day if necessary. Flag a rise of at least 0.5 percentage points, a provisional review threshold. Skip incomplete comparisons.

## Data decisions

The 241 source rows yield 239 usable records. Assume one report per date, normalized service and region, keeping the first occurrence.

- Oct 12 repeats the payments record exactly. Count it once.
- Oct 19 has a second, conflicting Payments-API record and no web-gateway record. Keep the first payments row and quarantine the second without assigning it to another service. Recorded volume is incomplete that day.
- Oct 9 search cost is −$130.28. Exclude it until someone confirms whether it represents a credit. Keep traffic and errors.
- Oct 5 media-resize and Oct 15 auth-api have no p95. Keep those values missing.

**With more time** I would calibrate the alert against each service's reliability target and historical traffic. A single cutoff can miss meaningful changes in low-error services.
