# EnzymeMM ($ENZYMEMM)

[Home](https://cianmanrun.github.io/metabol/) · [Market](https://cianmanrun.github.io/metabol/#/market) · [Launch](https://cianmanrun.github.io/metabol/#/launch)

EnzymeMM is a wallet-operated market-making interface for Solana token creators. It connects to Solana mainnet. Each write requires a signature. Web operations require wallet approval. The optional [self-hosted liquidity runner](AUTOMATION.md) uses an operator-controlled signer for a specific budget and token.

## Workflow

1. **Launch.** Use a desktop Solana wallet or a wallet browser with Wallet Standard support. Supply an HTTPS JSON URL with CORS and matching name, uppercase symbol and image or sign two ANS-104 messages to publish a resized image and JSON through ArDrive Turbo. The storage service can reject an upload, impose size limits or require credits. Uploaded data may persist permanently, even if the mint is canceled.
2. **Review.** The official Pump SDK builds a SOL-quoted create_v2 with the connected wallet as fee payer and creator. A new mint key signs the creation in memory. The creation has no initial purchase, no EnzymeMM transfer and no platform fee. The wallet pays network fees and rent. The client checks a mainnet preflight before requesting a transaction signature, verifies the returned message and signatures, then sends the transaction and checks confirmation. Do not retry an ambiguous submission until you check its signature in Activity.
3. **Market.** The same transaction includes an SPL Noop instruction with the read-only public index address and a budget choice. Each page reads 12 recent index references. The reader checks for successful execution, a single Pump create_v2, creator and mint signers, matching creator and a valid budget marker. New launches use the EnzymeMM:v1 tag. The reader also accepts the previous Metabol:v1 format on the same index to preserve historical receipts. The tag format is public and anyone can use it. It proves that a transaction follows this convention, not that it was submitted from this particular domain. Search and sorting apply to loaded records. Receipt availability depends on RPC history. Submitted signatures are also kept locally for convenience.
4. **Creator fees.** Read the direct creator SOL vault and PumpSwap creator WSOL fees, then review a claim to the connected creator wallet. These balances are wallet-wide and exclude split arrangements and unrelated quote currencies. Budgets suggest a reserve, liquidity and burn allocation without automatically directing the proceeds. Adaptive uses 85 / 10 / 5 if available SOL is below 72 hours of the supplied hourly expenses.
5. **Liquidity.** After graduation, check the canonical PumpSwap pool. Supply both assets or redeem LP for both assets using the Pump AMM SDK with 0.5% slippage tolerance. The SDK may unwrap WSOL. Review wallet changes and the precise mint before signing. LP deposits can lose value. A separate Burn action permanently destroys the specified tokens from the connected wallet's associated account. No scheduled trading, buybacks, automatic burning or custody.

6. **Automation.** [Inspect a mint](https://cianmanrun.github.io/metabol/#/automation), review the recipient and export a limited plan. Direct SOL wallets can hold rewards from multiple mints. A verified Pump configuration with one 100% wallet recipient can be distributed per mint. The browser can review a manual claim for that recipient. A separate local runner can collect fees and supply liquidity after graduation. Never put a signing key on GitHub Pages.

## Data sources

Solana RPC reads use PublicNode. Public endpoints can throttle or truncate history. For high traffic provision a production RPC gateway and set rpcUrl in src/records.js before rebuilding. Never put secret keys in the static bundle. Market data comes from DEX Screener. Charts use GeckoTerminal dollar closes. Before an official mint is configured the home page compares four fee budgets and reads only the EnzymeMM launch index. Once the mint is published, the home page automatically shows its market and offers a switch back to the budget comparison. If an official pair is missing there is no substitute asset. The cell reflects the reserve percentage in budget view and observed turnover in price view. No price history is generated. Clients refresh the visible chart every minute. A listed token can lack a DEX pair until providers index its market.

## Home area chart

The Reserve runway view compares fixed spending against the same reduced-cost schedule as Research, with no future income. Blank inputs use a clearly labeled example in hours of full-cost coverage (120h or 48h). Enter a reserve and an hourly cost to calculate your own projection in SOL. The sidebar shows fixed-cost coverage. The Launches view counts distinct confirmed mints with timestamps in the loaded index, accumulated in hourly intervals ending at the latest read. Select 1, 3, 7 or 14 days, then drag or use the arrow keys to inspect a point. Neither view creates market records.

## Analytics and coverage

The Analytics report counts wallets, launches, plans and projects launched within the last 24 hours among loaded records. Load earlier records for wider coverage. Rankings use the highest-liquidity indexed pair per mint, not unrelated benchmark markets. A missing quote does not contribute to the totals. Age is measured from the launch timestamp.

The home coverage tool divides the SOL amount set aside by an hourly operating cost entered by the user. This calculation runs locally. It does not assume the entire wallet balance belongs to a token. Its five bands are descriptive. Only the 72-hour threshold affects the suggested adaptive split.

## Reports and experiments

- [Ecosystem](https://cianmanrun.github.io/metabol/#/ecosystem) groups confirmed launches by plan. [Analytics](https://cianmanrun.github.io/metabol/#/analytics) ranks the loaded markets.
- [Survival](https://cianmanrun.github.io/metabol/#/survival) lets you compare the runway of saved reserve readings. These figures depend on your inputs and stay in this browser.
- [Research](https://cianmanrun.github.io/metabol/#/research) compares four budgets with the same starting reserve, costs and fee events. Advance time without new fees, review individual steps, then export and reload the study as JSON. Studies are local calculations. They cannot publish tokens, change the public market or initiate transactions.
- [Fee history](https://cianmanrun.github.io/metabol/#/metabolism) reads changes in a creator's direct SOL vault. A net balance change alone does not establish the lifetime revenue of an individual token. Follow the transaction links to inspect each change.

## Build and check

Use Node 24, npm, Chrome and Python with Playwright. The public directory contains prebuilt lazy-loaded modules for GitHub Pages. Serve the repository root, including index.html, public, fonts and style.css. Push the source and rebuilt output to main together. No credentials are required to run the site.

~~~sh
npm ci
npm run build
npm test
python -m http.server 18539 --bind 127.0.0.1
# In another shell
python -m pip install playwright
python tests/browser.py http://127.0.0.1:18539/
~~~

The browser test uses an isolated profile, intercepts the settings feed for a hot-refresh assertion and rejects signing with a test provider. It blocks transaction submission. The unit suite builds SDK instructions, signs local messages with disposable keys and checks parsing and tamper detection. Mainnet reads, local execution and a confirmed mainnet spend are different tests. These checks do not verify a funded public launch, an Arweave upload or a mainnet position change.

## Public settings

The settings branch contains public.json. Repository writers update via their own authenticated GitHub CLI. This changes no site code. The active page checks every two seconds while visible. Actual latency includes GitHub CDN caching and network time. The client has read access only.

~~~sh
node tools/settings.mjs
node tools/settings.mjs mint PUBLIC_MINT
node tools/settings.mjs x ACCOUNT_HANDLE
node tools/settings.mjs mint --clear
~~~

The helper checks initialized SPL mints, uses the previous file SHA to avoid lost writes, and verifies the raw feed. The mark links to the project. The X icon stays unlinked until a handle is configured. Source links are in the footer and margin. Fonts have OFL notices in fonts.
