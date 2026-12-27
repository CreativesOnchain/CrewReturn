# CrewReturn

[Try the booking](https://creativesonchain.github.io/CrewReturn/) · [Recover a payment from Stellar](https://creativesonchain.github.io/CrewReturn/#payment/2e6d851ea9ad662196ff34fc298c105c3db675aede81a9360bbe1ff88020702d) · [Sign as a crew](https://creativesonchain.github.io/CrewReturn/crew.html) · [45-second video](https://creativesonchain.github.io/CrewReturn/walkthrough.mp4) · [Judge guide](docs/judge.md)

**Chi paid the least. She gets the biggest refund.** Three creators split a studio invoice of 100 test USDC. Chi paid 20 yet covered half the 30 deposit. When the studio returns 24, splitting by the full bill would give her 4.80. Her agreed share is **12**.

CrewReturn lets the crew pay one invoice and fixes the deposit split before checkout. When the studio returns the money, any member can finish the payouts even if the organizer goes offline. A studio can check its payment and returns from one transaction hash.

This is for three-person crews already using Stellar USDC with a studio that can accept the combined payment and refund the originating account. It runs on **Stellar Testnet** with disposable accounts. The studio is simulated. No external customer trial has been recorded. [Published rental policies and open adoption questions](docs/field-trial.md).

## How to run

Clone this repository and run one command from the root with Node.js 24.

```sh
node server.mjs
```

Open [http://127.0.0.1:4187/](http://127.0.0.1:4187/) or the [public app](https://creativesonchain.github.io/CrewReturn/). No install, keys, wallet, database or environment variables are needed for the demo. The browser uses the bundled SDK and connects to Stellar Testnet, Friendbot and Horizon. Fresh transactions require network access and Testnet liquidity.

1. **See the difference.** Click **Compare refund splits → Swap their deposits**. Bills stay at 50, 30 and 20. Ada’s and Chi’s refunds trade places. Choose **Undo swap**.
2. **Run a booking.** Select **Test a booking → Start test booking**. One browser acts for every role. A deliberate one-cent shortfall causes all four payment operations to roll back. Network fees still apply. After a top-up the studio receives a single transfer. Check the 4, 8 and 12 payouts with **Verify on Stellar**.
3. **Act as the studio.** Open [the overtime payment](https://creativesonchain.github.io/CrewReturn/#payment/2e6d851ea9ad662196ff34fc298c105c3db675aede81a9360bbe1ff88020702d). This link contains only the studio payment hash. CrewReturn reconstructs the booking and compares it with live ledger data. Open **View studio statement** and download the CSV. The studio received 300, returned 160 and kept 140. Internal crew transfers never count as additional studio revenue.
4. **Use separate signers.** Choose **Try an overtime charge → Use this split → Sign as a crew**. Use [three devices or profiles](docs/crew.md) and exchange the two requests and replies. The selected amounts carry over. Labels use Ada, Ben and Chi in order. The crew signs the agreed amounts, and the studio return is a test scenario.
5. **Check independent evidence.** [Receipts](https://creativesonchain.github.io/CrewReturn/#receipts) offers four recorded examples. **Find by payment** accepts a completed CrewReturn checkout hash. **Verify a saved receipt** checks a local JSON file without uploading it. A [three-session browser test](https://creativesonchain.github.io/CrewReturn/#payment/9f000d11173d710fe40f2d2b78053d200e80b2a30b93f3fa28f44195a9d22d9b) shows a guest finishing settlement with the host tab closed.

## What actually settled

[![CrewReturn shows each contributor’s studio fee, deposit, total bill and share of the refund](docs/booking.jpg)](https://creativesonchain.github.io/CrewReturn/walkthrough.mp4)

[Watch the narrated walkthrough](https://creativesonchain.github.io/CrewReturn/walkthrough.mp4) or [check the solo booking from the video on Stellar](https://creativesonchain.github.io/CrewReturn/#payment/34d015e1f0d3bc3e525286ae9242702d17a73235d6e8c2edf8a15d7debd3f67d). The video includes English narration and on-screen captions from two Testnet bookings. Its final example uses three separate signing sessions.

[See the live deployment test](docs/judge.md#live-deployment-test) or [open the public group receipt](docs/browser-crew.json). The host closed the booking tab after the studio returned the deposit. Chi finished all three payouts.

| Contributor | Studio fee | Deposit | Paid | Return by whole bill | Return by deposit |
| --- | ---: | ---: | ---: | ---: | ---: |
| Ada | 45 | 5 | 50 | 12.00 | **4.00** |
| Ben | 20 | 10 | 30 | 7.20 | **8.00** |
| Chi | 5 | 15 | 20 | 4.80 | **12.00** |

Both methods sum to 24. The group agreed to divide any deduction in proportion to the deposit. The studio kept 70 for time and 6 for overtime. The labels and overtime are fictional. All amounts are valueless Testnet USDC.

| Saved run | Evidence | Outcome |
| --- | --- | --- |
| [Single refund](public/proof/pilot.json) | [One cent short](https://stellar.expert/explorer/testnet/tx/d1ba73bab8688e36b87e61813cb00e35eb24c9a114691b849814535cf1aaf712) · [Checkout](https://stellar.expert/explorer/testnet/tx/76e6fe3161a44d1b1e2f0a30625ab769ac6bb9a2159dc0e67500c4f592f688c7) · [Return](https://stellar.expert/explorer/testnet/tx/8868113cc0f123fa75162382842f6a5f6adfff40ce741b6ce4caeeb990c8139c) | All five USDC balances held through the failure. One 100 payment then settled. The seller returned 24. |
| [Two installments](public/proof/split.json) | 16 transaction references, two collections and six separate payouts | 9 then 15 produced the same cumulative 4, 8 and 12 as one return of 24. |
| [Independent signers](public/proof/crew.json) | [Checkout](https://stellar.expert/explorer/testnet/tx/dde4757171e5ad3372afa069166dbb0aaf9506794c5220b4f3e606787385a095) · [Guest collection](https://stellar.expert/explorer/testnet/tx/bcbb8417f167e72129fc01f737e73752ef57066c2bec49c1c970d96c623606d8) | Three isolated signer states in a Node test. Chi finished without the organizer's key. |

On 27 December 2026 UTC the public verifier checked all 39 referenced transactions, including two intentional failures. The initial deployment run needed a separate XLM reserve top-up. New bookings provision the group with 200 test XLM at setup. The observed Testnet costs do not establish production pricing.

Two additional browser runs covered a [102.50 invoice with a 21 refund](https://stellar.expert/explorer/testnet/tx/2cc69c4d9ba43340783047cc242159482a9cea5eadcff4f517ed0646c8db3887) and a [100 invoice](https://stellar.expert/explorer/testnet/tx/304bf848a4e1359a7514651ca1de786b670d3410c6090bf92e264f6287070a71) with a [full 30 return](https://stellar.expert/explorer/testnet/tx/ee46d2028b40c2e33e4cadac0e0922855625572bc7a2fec1252df6f50b123e4b). The first paid 3.50, 7 and 10.50. The second returned 5, 10 and 15. The repeated collection, repeated claim and invalid recipient checks use Soroban simulations.

## Can the studio reconcile a booking?

The studio receives the last of four classic payments. The transaction memo identifies the booking. [Payment lookup](public/lookup.mjs) reads the group and recipient histories, reconstructs the rent and deposit amounts and invokes the same verifier as a saved receipt. [The studio statement](public/statement.mjs) uses only verified incoming and outgoing studio transfers. A share link exposes the public payment hash. The names on a recovered receipt are placeholders.

Lookup covers this deployment’s short-lived accounts with fewer than 50 transactions per queried account and one or two fully distributed returns. It cannot predict a future installment. Incomplete payouts, missing history or changed balances prevent a successful check. Keep the original JSON to preserve the local labels, simulations and setup details.

## Why Stellar

* One [classic transaction](https://developers.stellar.org/docs/learn/fundamentals/transactions/operations-and-transactions) links three operation sources to a single studio payment with one invoice memo. The group account has a disabled master key and three required signatures. A sponsor uses a [strict-receive path payment](https://developers.stellar.org/docs/build/guides/transactions/path-payments) to acquire Testnet USDC before checkout.
* [The Soroban contract](https://stellar.expert/explorer/testnet/contract/CBEH4C2QXKBOJMJ6CMJYEC6AWKS2LNYVDGHK36X423JSMNSUGXZT5HMW) collects funds under a capped, expiring allowance from the booking account. The contract fixes the destinations, keeps track of amounts already paid and lets any submitter retry a single outstanding share. [Read the accounting and authorization details](docs/contract.md).
* The [read-only verifier](public/verify.mjs) independently checks transaction envelopes, signatures, memo, asset issuer, token events, contract state, deployed Wasm and five live balances. The [unmodified Quittance verifier](checks/README.md) also accepted the studio invoice against live Horizon data in a local compatibility test. No hosted merchant system or external studio participated.

The Testnet USDC issuer is `GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5`. The [included Wasm](public/proof/crewreturn.wasm) has SHA-256 `c1a2d1981ec3d350433c1615acd00708b8062882c116d525f6ba83124248cbfc`.

## Reproduce the checks

Use Node 24 and pnpm 11.25.0 for development. Run the following from the repository root.

```sh
pnpm install --frozen-lockfile --ignore-scripts
node --test tests/*.test.mjs
node scripts/verify.mjs
node --experimental-vm-modules checks/quittance.mjs
```

The default JavaScript suite runs offline. Set `CREWRETURN_LIVE=1` to also run public lookup tests, including a wrong transfer and a failed checkout. The verifier checks five files, including both the original Node signing exercise and the browser signing run. `node scripts/overtime.mjs` runs a new custom three-signer Testnet exercise and writes a public receipt under `.local/receipts/`. Set `CREW_LIVE=yes` for a fresh signing exercise as described in [the signing guide](docs/crew.md) and `CREW_FILE_LIVE=yes` for a read-only receipt check. The verifier exits with 0 for a match, 1 for a mismatch and 2 when live evidence is unavailable. You can also pass a path to a saved receipt. To refresh the pinned browser dependencies or produce the standalone HTML, run `node scripts/vendor.mjs` and `node scripts/package.mjs`. The resulting `public/CrewReturn.html` includes both pages and third-party license texts.

The contract was built with Rust 1.89.0 and Soroban SDK 25.3.0. Use a Rust toolchain with the Wasm target installed.

```sh
rustup target add wasm32v1-none
cargo test --locked -j 1
cargo build --locked --release --target wasm32v1-none
```

For a new Testnet deployment and both refund schedules, run these commands in a fresh project copy. The first runner deploys the included Wasm. Pass `--compiled` to use your release build. The public verifier pins the published Wasm hash, so a different compiler output fails the match.

```sh
node scripts/pilot.mjs
node scripts/controls.mjs
node scripts/pilot.mjs --split
node scripts/verify.mjs .local/receipts/pilot.json .local/receipts/split.json
```

The scripts checkpoint under `.local/` and resume when rerun. Keep that directory private. Only its `receipts/` subfolder contains shareable JSON. Fresh runs leave the published examples intact. Serve only `public/` with JavaScript MIME support for .mjs. After a Testnet reset a fresh deployment needs its contract ID updated in the solo, separate-signer and payment lookup modules, a regenerated portable file and new evidence.

## Scope and tradeoffs

* Three classic contributors, one short-lived booking account, one Testnet asset. The booking transaction is atomic. Setup, registration, return, collection and payouts are separate transactions. Fees and sequence changes survive a failed booking.
* A studio must accept a classic payment within a multi-operation transaction and voluntarily return funds to the payer. An open trustline is needed at payout. The contract sees the balance and cannot establish why tokens arrived. An unrelated transfer can consume the cap. Receipt verification separately checks the sender and return memo.
* Normal collection lasts 110,000 ledgers from the selected starting ledger. Late or excess funds may require all three keys, which the solo demo discards at completion. A person or service must submit settlement. Testnet resets, unavailable liquidity, account changes, storage archival, expired allowances and missing transaction metadata can interrupt checks.
* Use fictional names. Solo keys stay in tab storage while active. Independent keys stay in the relevant profile until reset. The app keeps up to eight recent solo receipts locally. The names in exported files are labels supplied by the user. This prototype is unaudited and unsuitable for real funds.
* [Market evidence and trial worksheet](docs/field-trial.md) distinguishes published booking policies, technical compatibility and actual adoption. [Judge walkthrough](docs/judge.md) covers the fastest way to inspect the result.

MIT license for CrewReturn. Bundled SDK and typefaces retain their respective notices under [vendor](public/vendor).
