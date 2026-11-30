# Changelog

Notable changes to Neopian HQ, newest first. Versions follow [Semantic Versioning](https://semver.org/).
Finding IDs such as B1 refer to `docs/audit-2026-11-30.pdf`.

## 2.0.0 - 2026-11-30

A restructuring of the whole project following the audit, plus fixes for every finding in it.
What the page does and how it looks are unchanged except where listed under Fixed and Changed.
Saved data from 1.x loads without any action by the visitor.

### Changed

- **The single hand-minified `index.html` is now separate, readable files** under `public/`:
  markup, a stylesheet, and JavaScript modules split into pure logic (`js/core/`) and one module
  per card (`js/ui/`). The CSS and markup were verified equivalent to the originals before any
  edits were made. (A1)
- Rules and constants that were repeated are defined once: buy and sell signals in `classify()`
  (A3), limits and schedules in `config.js` (A4). The clock no longer rebuilds its formatter every
  second (A5).
- **Netlify now publishes `public/`** instead of the repository root, so `README.md`,
  `package.json` and other project files are no longer served to the public. (O1)
- **The page must be served over HTTP.** It can no longer be opened as a local file, because
  browsers do not load JavaScript modules from disk. Use `npm run dev` for a local preview.
- The stock buy range has a **settable minimum** as well as a maximum (default 15 NP), for players
  whose boon lets them buy from 10 NP. (B8)
- "Manual price overrides" is now labelled **"Manual prices (used until the next successful live
  refresh)"**, which is what it has always done. (B5)
- Refresh times ("checked 10:13 PM NST") are shown in **NST and labelled**, instead of unlabelled
  local time next to an NST clock. (U1)
- The Snowager card is as tall as its content instead of being stretched to match Tarla's. (U2)
- The Food Club round number is fetched from `cdn.neofood.club` only; the fallback proxy is gone. (D2)
- Live data refreshes as soon as a hidden tab becomes visible again, if it is more than five
  minutes old, instead of waiting for the next timer.
- README rewritten; the old one described features that no longer existed. (O2)

### Fixed

- **NEODAQ can be tracked.** Six-letter tickers are accepted when adding a holding and when
  entering manual prices; one shared pattern is used everywhere. (B1)
- **Tarla's "next visit" countdown is correct in summer.** It assumed UTC-8 all year and ran an
  hour long during daylight time. (B2)
- **New visitors no longer start with an expired forecast.** The forecast for 5-12 November 2026
  that was built into the code is gone, and is removed from browsers that still hold it. A
  forecast the visitor imported themselves is kept. (B3)
- **What the visitor saw outranks the forecast.** Selecting "At the prize warehouse" is no longer
  overridden by a "No Tarla" forecast. (B4)
- The Snowager "visited" tick is disabled while he is awake, when it used to save a meaningless
  value. (B6)
- Saved data no longer grows forever: Snowager ticks from earlier days and Food Club ticks older
  than 14 rounds are pruned at the daily reset. (B7)
- The forecast parser reads the prize name correctly when it is followed by other lines, when the
  name comes before an icon link, and when a link points somewhere other than Jellyneo. A typo in
  the original pattern meant plain-text entries were never split at the end of the line.
- Removing a custom daily also removes its tick.

### Security

- **Imported backups and saved data are validated field by field.** Everything read from
  `localStorage` or a backup file passes through `normalizeState()`, which drops unknown fields
  and replaces bad values with defaults. Custom tasks can no longer carry a link, and source links
  that are not `https:` are blanked. (S1)

### Removed

- `netlify/functions/foodclub.mjs`, the petpage scraper. Nothing called it and Neopets answered it
  with HTTP 403. With it went `cheerio`, the project's only dependency, so deploys need no install
  step. (D1)
- `netlify/functions/foodclub-round.mjs`, a fallback that was never used. (D2)
- The `[[headers]]` block in `netlify.toml`, which had no effect on function responses. (D3)
- Five unused CSS classes, the unused `fcNotes` field, and an unreachable link branch for custom
  tasks. (D4, D5)

### Added

- A test suite: 74 tests run with `npm test`, covering time and daylight-saving maths, the
  Snowager and Tarla schedules, forecast parsing, stock rules, Food Club link checks, saved-data
  validation and migration, the stocks function, and consistency between markup, scripts and styles. (A2)
- `npm run dev`, a dependency-free local preview server that also runs the stocks function.
- `AGENTS.md`, the maintenance guide, and this changelog.
- A favicon and a `.gitignore`. (O3)

## 1.x - 2026-11-05 to 2026-11-06

Reconstructed from the commit history; these releases were not individually versioned
(`package.json` read 1.1.0 at the end).

- **6 Nov** Food Club V2: a home link plus two editable source links, one pasted NeoFoodClub link
  with a round-mismatch warning, per-round "bets placed" and "winnings collected" ticks, and a live
  round number with a Netlify fallback function. Stocks gained a settable maximum buy price.
- **5 Nov** Wireframe layout: full-width three-column dailies that fold away when complete,
  Snowager and Tarla side by side, full-width Food Club, NeoStocks and settings. NeoStocks got a
  two-column ticker grid, and holdings and manual prices became collapsible.
- **5 Nov** Live NeoStocks prices through `netlify/functions/stocks.mjs`.
- **5 Nov** First version: the dashboard page and a serverless Food Club petpage importer.
