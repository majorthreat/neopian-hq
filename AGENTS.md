# Maintaining Neopian HQ

A guide for whoever changes this code next, human or coding agent. Read it before editing.

## Handoff: what changed on 2026-11-30

Version 2.0.0 restructured the project. If you worked on it before, three things are different:

1. **There is no root `index.html` any more.** The site lives in `public/`, split into markup,
   a stylesheet and JavaScript modules. Do not recreate a single-file page and do not minify source.
2. **Work from this repository, not from an older ZIP or copy.** Earlier versions were delivered as
   whole-file ZIP uploads. Anything built on a pre-2.0 `index.html` will silently undo the fixes
   listed in `CHANGELOG.md`. Make small edits to the existing files instead of replacing them.
3. **There are tests.** `npm test` must pass before a change is finished, and a change to logic
   needs a test that would have failed without it.

The reasons are in `docs/audit-2026-11-30.pdf`; the full list of changes is in `CHANGELOG.md`.

## Commands

```sh
npm test       # all tests; needs Node 20+, nothing to install
npm run dev    # http://localhost:8888, serves public/ and runs the stocks function
```

There is no build step, no bundler and no dependency. Keep it that way unless there is a strong
reason; if you add a dependency, commit a lockfile with it.

## Where things go

| You want to… | Edit |
|---|---|
| Add, remove or rename a built-in daily; change a schedule, limit or URL | `public/js/config.js` |
| Change a rule or a calculation (time, Tarla, Snowager, stocks, Food Club links) | `public/js/core/` + its test |
| Change what a card shows or how it reacts to clicks | `public/js/ui/<card>.js` |
| Add or change a saved field | `public/js/core/state.js` + `tests/state.test.js` |
| Change markup or styling | `public/index.html`, `public/styles.css` |
| Change the price proxy | `netlify/functions/stocks.mjs` + `tests/stocks-function.test.js` |

## Rules

These are enforced by `tests/structure.test.js` where marked (T).

- **`core/` is pure.** No `document`, `window`, `localStorage`, `fetch` or timers. Functions take
  values and return values, so they can be tested in Node. (T)
- **`ui/` modules render from state and handle events.** They contain no rules. If you are writing
  an `if` about game logic in `ui/`, it belongs in `core/`.
- **Never build HTML from strings.** No `innerHTML`. Use `el()` from `dom.js`, which sets text with
  `textContent`. Feed data and imported backups are untrusted. (T)
- **Only `store.js` touches `localStorage`.** Other modules mutate `state` and call `save()`.
- **Every URL that becomes a link is checked first**: `safeHttps()` or `neofoodUrl()` in
  `core/foodclub.js`, or `JELLYNEO_ITEM_URL` in `config.js`.
- **Every id a script looks up must exist in `index.html`**, and ids must be unique. (T)
- **One rule, one place.** Buy and sell signals come only from `classify()` in `core/stocks.js`;
  the ticker pattern, price limits and schedules come only from `config.js`.
- **All game times are NST.** Use `nstParts()` and the helpers in `core/time.js`. Never hard-code a
  UTC offset: NST is UTC-8 in winter and UTC-7 in summer. Show times to the visitor in NST,
  labelled.

## Saved data is a contract

Every existing visitor has data under the `localStorage` key `neopian-hq-v1`.

- Do not rename the key or an existing field.
- `normalizeState()` in `core/state.js` defines the whole shape. It runs on every page load and on
  every imported backup, fills in defaults, and drops anything it does not recognise. A new field
  therefore needs three things: a line in `normalizeState()`, a default, and a test. A field that
  is not listed there will be deleted on the next load.
- Built-in dailies are saved by position (`s0`, `s1`, …). Only append to `STANDARD_DAILIES`;
  reordering or deleting an entry moves visitors' ticks onto the wrong task for the rest of that day.
- `tests/state.test.js` holds a realistic version 1.1 save. It must keep loading.

## Being a good guest

The dashboard reads two volunteer-run services and must stay polite to them:

- Poll no more often than `POLL_MS` (five minutes), and only while the tab is visible.
- Keep the five-minute CDN cache on the stocks function.
- Never add anything that logs in to Neopets, submits a game action, or scrapes neopets.com.
  Neopets blocks server-side requests (the old scraper got HTTP 403), and the page promises its
  visitors that it does none of these things.

## Before you finish a change

1. `npm test` passes.
2. `npm run dev`, load the page, and check the browser console is clean.
3. Click through whatever you changed. Tests cover the logic, not the page.
4. Add an entry to `CHANGELOG.md` under a new version heading and bump `version` in `package.json`.
5. Keep `README.md` and this file true.

## Deploying

Pushing to the branch Netlify watches deploys the site; there is no staging site. `netlify.toml`
publishes `public/`. Visitors' saved data survives a deploy because the site address does not change.

**Version 2.0.0 has not been deployed.** It was proposed as a pull request from the branch
`refactor/modular`. The first deploy changes the publish directory from the repository root to
`public/`; after it, check that the page loads, that `/.netlify/functions/stocks` returns prices,
and that `/README.md` now returns 404.

## Known gaps

Verified on 2026-11-30: 74 tests pass; the page was exercised in Chrome against the local preview
server with live data, including a version 1.1 save, a hostile backup import, and widths down to
500 px. Not verified, and worth checking when you can:

- **The real NeoBot `!tarla` message format.** No genuine sample was available. The parser is
  tested against plausible shapes (one per line, run together, Markdown links, name followed by an
  icon link). If a real paste fails, add it to `tests/tarla.test.js` first, then fix the parser.
- **Tarla's exact block times** in `TARLA_BLOCKS` and **whether all 12 built-in dailies still exist
  at their links.** Jellyneo, the usual reference, refuses automated access.
- **The 10 NP stock boon** ("Cheaper by the Dozen") is community-reported, not confirmed from an
  official source. The settable buy minimum exists for it.
- **Phones narrower than 500 px**, and **browsers other than Chrome.**
- **The Netlify deploy itself**, as described above.

## Ideas that were considered and left out

- A framework or bundler: the app is about 1,600 lines of JavaScript; native modules are enough.
- Storing manual prices separately from live ones so they survive a refresh: nobody has asked for
  it, and the label now says what happens.
- A staging site or CI: worth adding if more than one person starts deploying. A single
  `npm test` step is all CI would need.
