# Metabol

[A token with a metabolism](https://cianmanrun.github.io/metabol/)

An interactive, English-language front end for testing how creator fee allocation affects a token's operating reserve. The microscope is a procedural ASCII visualization. Changing the reserve affects the cell's envelope, organelles and speed.

## Run

From this directory run `python -m http.server 8080 --bind 127.0.0.1` and open http://127.0.0.1:8080/. There are no runtime packages, external fonts or build steps. Serve over HTTP because the browser loads ES modules. GitHub Pages serves main at the repository root. Fragment routes work on a subpath.

## Paper interface

The front page pairs a moving microscope plate with an interactive reserve chart. The margin links to source code, navigation, verification, BibTeX, printing and data exports. On small screens the index follows the article. The paper uses Tinos, Arimo and Cousine, served locally.

## Lab

- **Organism** lets you add fee inputs, advance time without income, inspect points on the chart, zoom or pause the microscope and examine reserve thresholds.
- **Metabolism** shows the energy ledger, next fee allocation, event filters, local replay verification, and CSV and JSON exports.
- **Launch** creates a local specimen with artwork, links, initial capital, underlying cost and one of four strategies. An optional mint enables a public DEX Screener lookup. The external pump.fun creation link opens their separate flow.
- **Species** filters reference and personal experiments by name, strategy and source.
- **Ecosystem** aggregates the local population, reserves, costs and stage distribution.
- **Survival** ranks modeled runway, age or reserves and exports rankings.
- **Research** compares a no-income period and a counterfactual replay of the same fee history under four strategies. Import and reset controls live here.

## Scope and provenance

All lab amounts are local simulations. The eight reference specimens use deterministic scenarios from src/model.js. Each starts after 168 modeled hours. No fees are collected and no tokens are minted, traded, burned or transferred by this site. Budget allocations do not attest to execution. There is no official token address configured. Local state is saved in this origin's localStorage. Export the record before clearing storage. Use one tab for edits.

A user-initiated market lookup sends a public mint to [DEX Screener](https://docs.dexscreener.com/api/reference). The most liquid matching base-token pair is displayed separately. Quotes never enter the simulated ledger. No private keys, user accounts, custody or signing are involved.

## Computation

Balances are integers in lamports. Each income is split according to the strategy at the start of the event. The burn budget absorbs division remainders. Time advances only when the user runs a drought. At each hour the reserve covers the smaller of its remaining balance or the stage-dependent budget. Estimated runway includes a final fraction of an hour. Each replay recomputes all event fields and compares the resulting balances. This is an arithmetic check and cannot authenticate the origin of an imported file.

## Tests

Use Node 22 or newer to run `node --test tests/model.test.mjs`. For browser checks, install Python Playwright and Google Chrome, then run `python tests/browser.py http://127.0.0.1:8080/`. The browser test uses an ephemeral profile and local files only. It does not submit transactions.

Fonts are self-hosted with their OFL notices under fonts/. The original art and layout use procedural Canvas, SVG and CSS.
