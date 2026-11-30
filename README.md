# Neopian HQ

A personal daily dashboard for [Neopets](https://www.neopets.com/) players: a checklist of dailies,
Snowager and Tarla timers, a Food Club helper and a NeoStocks watchlist.

It is a static website. It never logs in to Neopets and never performs a game action; it only keeps
lists, shows timers and opens links. Everything a visitor enters is saved in their own browser
(`localStorage`), so each visitor has their own private copy.

Live site: <https://rocket-squid.netlify.app>

## Run it

Requires Node 20 or newer. There is nothing to install.

```sh
npm run dev    # preview at http://localhost:8888 (PORT=3000 npm run dev for another port)
npm test       # run the test suite
```

The page uses JavaScript modules, so it must be opened through a web server. Opening
`public/index.html` directly from disk will show the page but none of it will work.

## Layout

```
public/                 everything Netlify serves
  index.html            markup only
  styles.css
  js/
    main.js             entry point: wires the cards together, owns the timers
    config.js           every tunable value (dailies list, schedules, limits, URLs)
    store.js            the saved state and localStorage
    dom.js              $(), el(), toast()
    core/               pure logic, no DOM, no network; covered by tests
    ui/                 one module per card on the page
netlify/functions/
  stocks.mjs            read-only proxy for NeoStocks prices, cached 5 minutes
tests/                  node --test suites
scripts/dev-server.mjs  the local preview server
docs/                   the audit that led to version 2.0
```

`AGENTS.md` explains the rules for changing the code. `CHANGELOG.md` records what changed and why.

## Deploy

The Netlify site is linked to this GitHub repository and deploys the branch configured there.
`netlify.toml` publishes `public/` and bundles the function; there is no build command. Run
`npm test` before pushing to that branch.

## Outside services

| Service | Used for | How |
|---|---|---|
| `neostocks.info` | Stock prices | Through `netlify/functions/stocks.mjs`, because the service does not allow browsers to call it directly |
| `cdn.neofood.club` | Current Food Club round number | Directly from the browser |

Both are volunteer-run. The dashboard asks each at most once every five minutes, and only while the
tab is visible.

## Saved data

All state lives under the `localStorage` key `neopian-hq-v1`. It belongs to one browser on one site
address; **Export backup** and **Import backup** on the page move it between browsers. The key and
the field names are a compatibility contract with every existing visitor; see `AGENTS.md` before
changing either.

Not affiliated with Neopets, Jellyneo, NeoStocks or NeoFoodClub.
