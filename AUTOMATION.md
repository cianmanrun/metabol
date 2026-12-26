# EnzymeMM liquidity runner

The web page is a read-only monitor and plan editor. Selecting **Review mint fee claim** separately opens a manual wallet review. Watching, connecting a wallet, downloading a plan and checking a plan cannot turn on automatic signing.

The optional Node.js runner is a separate operator process. It only collects eligible fees and deposits paired assets into one canonical PumpSwap SOL pool. It does not trade against the pool, purchase missing inventory, withdraw LP, burn tokens or send funds to another wallet. The LP tokens go to the signing wallet. Market making exposes both assets to loss.

## Requirements

- Use Node.js 24 and a single trusted machine with persistent storage. Clone the repository and run `npm ci` including development dependencies. The runner builds its local SDK adapter using the pinned esbuild package.
- Use an independently controlled dedicated operator wallet. Keep a secure, recoverable backup. An ordinary wallet connection on Pages never authorizes the runner. If your wallet only signs interactively, use the manual controls. Do not export a primary wallet for this purpose.
- For claims the signer must be the direct creator or the unique 100% wallet recipient in a verified Pump fee configuration. The direct path collects all eligible direct SOL creator fees of the wallet, possibly from other projects. The sole recipient path distributes only the selected mint. Multiple beneficiaries and program-owned beneficiaries are unsupported.
- The automated path requires a graduated pool, matching tokens and fee-paying SOL. It stops for an existing associated WSOL account to prevent the SDK closing it. Keep other processes away from this wallet. A manual claim while the runner is waiting changes the available budget.
- A public mainnet RPC is used by default. For production, set ENZYMEMM_RPC to a trusted HTTPS mainnet RPC with transaction history. Keep provider tokens out of the browser, logs and Git. The runner verifies the network genesis hash.
- Never place a keypair, private environment file, plan or state database in the published project. GitHub Pages serves repository content. Keep the plan in a private directory outside the checkout.

## Manual funding from a separate wallet

When the creator claims rewards elsewhere, choose **SOL transferred to a separate wallet**. Supply the operator public key and signature of one finalized direct System Program SOL transfer. The sender must sign, the recipient must not sign, and the full net increase must equal that transfer. This proves receipt of SOL only. The operator does not have to be the creator. There is no fee claim in this mode.

Only the selected transfer's liquidity share can fund one deposit, bounded by the plan, available SOL above the reserve and a 0.005 SOL cushion for costs. Matching tokens must already be in the operator's associated token account. The signing wallet owns the LP. Re-exporting the same receipt does not reset its usage. A submission reserves the receipt in the same SQLite transaction as the signature journal, even if broadcasting fails. Do not discard the journal or operate from multiple hosts.

Run `node tools/watch.mjs PUBLIC_OPERATOR_ADDRESS PRIVATE_STATE_DIRECTORY` to monitor the public CA setting, finalized native SOL receipts and pool readiness without a key. Use an absolute state path outside the published checkout. Add `--once` to exit after one check. Verify the timestamp and any errors in status.json. The monitor polls every 20 seconds after each check and catches up from its local cursor. It never creates, authorizes or signs a plan. A change to public.json cannot retarget an approved plan.

The optional Windows desktop integration uses a private parent/child pipe for one deposit. The desktop checks the plan hash and decodes the message before requesting confirmation. No web page can activate this mode. Do not set ENZYMEMM_REVIEW in a standalone shell. The desktop wallet and its encrypted files are local to the operator, outside this repository.

## Review before activation

Open [Liquidity automation](https://cianmanrun.github.io/metabol/#/automation), enter the mint, inspect the fee source and fill in all limits. The file includes public addresses, timing and budgets. Move it to a private operator directory. Example commands use a path relative to the repository.

~~~sh
node tools/runner.mjs check ../operator/enzymemm-plan.json
node tools/runner.mjs status ../operator/enzymemm-plan.json
~~~

Check prints a plan ID, persistent counters and the next decision. It never loads a signer or broadcasts. Inspect the full mint and creator, the type of fees, all limits and expiry, even if the plan came from your browser. A waiting condition does not prove that the next transaction will succeed. Keep the exact file, since regenerating it sets a new expiry and a new budget.

## Live operation

Only the operator should start this step. Use an owner-only Solana CLI JSON keypair file outside the repository on an isolated host. On Unix the file must have no group or other permissions. On Windows restrict the file ACL to the operator. Set ENZYMEMM_KEYPAIR to its absolute path in the runner service environment. Never send the file to the website or paste its contents in a terminal or chat.

The next command authorizes spending **real mainnet funds**. Replace REVIEWED_PLAN_HASH with the exact full ID from the independent check. This hash binds the supplied settings. It is not a signature, password or on-chain restriction. Anyone controlling the signing host or key can move assets outside these rules. Use only a dedicated wallet holding the intended inventory.

~~~sh
node tools/runner.mjs run ../operator/enzymemm-plan.json REVIEWED_PLAN_HASH
~~~

Keep one instance running per wallet. The process reads every minute when idle and checks pending signatures every 15 seconds. Start it under an operator-managed service account for unattended operation. Never run independent copies on different machines. Do not reset the local ledger or regenerate plans to recover from an unknown transaction.

## Limits and accounting

- Scope is bound to the reviewed mint, recipient, fee source, budget and expiration. The browser offers 1, 7 and 30 days from export. A new plan resets its own counters. A plan ends after at most 1,000 deposits.
- The reserve floor has a 0.01 SOL minimum and the fee trigger has a 0.001 SOL minimum. A deposit cannot use a liquidity allocation below 10,000 lamports. Caps cover the maximum SOL and matching token amounts in the signed pool instructions, including 0.5% slippage. Rent and network fees are separate. Each network fee is capped at 50,000 lamports and preflight rejects unexpected debits. Balance checks use preflight and cannot prevent unrelated concurrent wallet spending.
- Before claiming, the runner checks inventory and the pool quote. After a finalized successful claim it allocates the chosen share of the fee payer’s **actual net increase**. Adaptive uses 10% for liquidity when pre-claim SOL covers less than 72 hours at the stated cost, otherwise 30%. Other shares are shown in the editor. Any unused allocation remains in the wallet. The runner never treats ordinary incoming transfers as new fee claims.
- A second fresh quote and simulation precede each deposit. It uses the lower of the realized liquidity allocation, the per-deposit cap and remaining total budget. Insufficient tokens, quote changes beyond limits and RPC failure can prevent execution. SOL left for reserves and the optional burn budget stays under the wallet owner’s control.

## Pause, inspect and recover

~~~sh
node tools/runner.mjs pause ../operator/enzymemm-plan.json
node tools/runner.mjs status ../operator/enzymemm-plan.json
node tools/runner.mjs resume ../operator/enzymemm-plan.json REVIEWED_PLAN_HASH
~~~

Pause prevents new submissions after the persisted pause. Transactions already committed to the submission journal may still settle. Resume clears the pause flag. Restart the run command if the process stopped. Expiration prevents new submissions. The runner still attempts to reconcile an existing pending receipt.

The SQLite database under the operator home directory at `.enzymemm/ledger.sqlite` contains counters, pending signatures and the journal. Status displays the most recent 100 entries. Inspect a signature at https://solscan.io/tx/SIGNATURE. A signature is journaled before broadcast, even if RPC delivery later fails. Missing confirmation never triggers another send. A failed finalized receipt pauses the plan. An expired, unavailable or ambiguous signature stays locked. Check an archival RPC and reconcile independently before any further action. Preserve the original ledger and plan in backups.

## Verification boundary

Run `npm test` for policy, transaction, pause, restart and replay tests. The state-machine tests use isolated temporary databases and injected transactions. Mainnet inspection and unsigned simulations do not establish that a funded live cycle has completed. No executor runs on GitHub Pages.
