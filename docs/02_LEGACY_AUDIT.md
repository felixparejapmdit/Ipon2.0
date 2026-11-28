# 02 Legacy Audit

## Preliminary source inspection
Uploaded index.html (260,094 bytes) contains inline HTML/CSS/JS, SheetJS 0.18.5 CDN, Archivo and IBM Plex Mono fonts. Folder screenshot shows .agents, icons, index.html, manifest.json, sw.js. Manifest, service worker and live deployment are not verified here. Audit actual checkout before changes.
| Source location | Observation | Action |
|---|---|---|
| 2427–2465 | pse-v3 storage; pse-apikey separate; save/load swallow errors | Preserve records; surface failures; exclude secrets |
| 2477–2526 | weighted average, sell quantity capped, gross proceeds, missing price defaults to cost, BUY/DON'T BUY | Validate and reconcile; objective metrics |
| 2543 | Phisix API 2/3 | Verify commercial rights |
| 3655–3658 | PSE EDGE via public CORS proxies | Replace with permitted reliable provider or disable |
| 4527–4679 | Google Sheets GViz/CSV | Preserve supported imports; avoid publicizing private sheets |
| 4729–4737 | Browser Anthropic request | Remove client secret dependency; secure server integration if approved |
## Parity inventory
Overview, holdings, trade entry/history, dividends/calendar, radar/analysis, portfolio insights, rebalance, net worth snapshots, cash/expenses/income, annual reports, setup/import/export, settings, themes, PWA and stock details. Verify every control, export format, keyboard interaction and formula against actual code. Capture fictional baseline fixtures and screenshots; record missing or broken features. Do not assert full parity until tested.
