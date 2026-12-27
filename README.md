# CrewReturn

[Open the live booking](https://creativesonchain.github.io/CrewReturn/) · [Verify a receipt](https://creativesonchain.github.io/CrewReturn/#receipts) · [Sign as a crew](https://creativesonchain.github.io/CrewReturn/crew.html) · [Judge walkthrough](docs/judge.md)

**One studio invoice. Three contributors. Each gets their own deposit back.**

Chi paid 20 of a 100 USDC bill but supplied half of the deposit. When the studio returns 24, Chi should receive 12. Dividing by the bill gives Chi only 4.80. CrewReturn records the agreement before checkout, so the person who booked the studio can go offline after the shoot.

## Try it in two minutes

Open [CrewReturn](https://creativesonchain.github.io/CrewReturn/) in a browser. No installation, wallet, seed phrase or real money is required. A fresh run uses a simulated studio and public Stellar Testnet transactions. Keep the tab open until you see the receipt. To review a completed payment immediately, open [Receipts](https://creativesonchain.github.io/CrewReturn/#receipts) and choose **Verify on Stellar**.

For local use, run `node server.mjs` from this directory with Node 24 and open [the local booking desk](http://127.0.0.1:4187/). The static app includes its SDK, fonts, demo receipts and artwork. Live checks and fresh bookings need internet access.

1. Open **Why split the refund by deposit?** and swap Ada's and Chi's deposits. Their total bills stay at 50 and 20 while their returns exchange places. Swap back or open **Edit split → Restore example**.
2. Select **Test a booking → Start test booking**. One browser plays all six roles using disposable Testnet accounts. The third contribution is deliberately one cent short. The four booking transfers roll back together. After a one-cent top-up they settle together.
3. The simulated studio returns 24. A sponsor calls the contract. Confirm **4, 8, 12** and select **Verify on Stellar**. Save the JSON receipt. Another person can open **Receipts → Verify a saved receipt** to check it independently.
4. For instant review, **Receipts** includes a single return, two installments and a separate signing run. Choose a case and follow its transaction links. If live history disappears after a Testnet reset, the saved data remains readable.
5. For a group trial, use **Sign as a crew**. Follow [the two signing rounds](docs/crew.md). All three people must sign the booking. A guest can finish distribution once the simulated studio has paid. The group exercise uses fixed amounts and separate browser profiles. Share public packets as text or files.

## What actually settled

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

The default JavaScript suite skips two live integration tests. Set `CREW_LIVE=yes` for a fresh signing exercise as described in [the signing guide](docs/crew.md) and `CREW_FILE_LIVE=yes` for a read-only receipt check. The verifier exits with 0 for a match, 1 for a mismatch and 2 when live evidence is unavailable. You can also pass a path to a saved receipt. To refresh the pinned browser dependencies or produce the standalone HTML, run `node scripts/vendor.mjs` and `node scripts/package.mjs`. The resulting `public/CrewReturn.html` includes both pages and third-party license texts.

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

The scripts checkpoint under `.local/` and resume when rerun. Keep that directory private. Only its `receipts/` subfolder contains shareable JSON. Fresh runs leave the three published examples intact. Serve only `public/` with JavaScript MIME support for .mjs. After a Testnet reset a fresh deployment needs its contract ID updated in the solo and separate-signer modules, a regenerated portable file and new evidence.

## Scope and tradeoffs

* Three classic contributors, one short-lived booking account, one Testnet asset. The booking transaction is atomic. Setup, registration, return, collection and payouts are separate transactions. Fees and sequence changes survive a failed booking.
* A studio must accept a classic payment within a multi-operation transaction and voluntarily return funds to the payer. An open trustline is needed at payout. The contract sees the balance and cannot establish why tokens arrived. An unrelated transfer can consume the cap. Receipt verification separately checks the sender and return memo.
* Normal collection lasts 110,000 ledgers from the selected starting ledger. Late or excess funds may require all three keys, which the solo demo discards at completion. A person or service must submit settlement. Testnet resets, unavailable liquidity, account changes, storage archival, expired allowances and missing transaction metadata can interrupt checks.
* Use fictional names. Solo keys stay in tab storage while active. Independent keys stay in the relevant profile until reset. The app keeps up to eight recent solo receipts locally. The names in exported files are labels supplied by the user. This prototype is unaudited and unsuitable for real funds.
* [Market evidence and trial worksheet](docs/field-trial.md) distinguishes published booking policies, technical compatibility and actual adoption. [Judge walkthrough](docs/judge.md) covers the fastest way to inspect the result.

MIT license for CrewReturn. Bundled SDK and typefaces retain their respective notices under [vendor](public/vendor).
