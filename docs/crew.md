# Sign from three browsers

[Open the three-device booking](https://creativesonchain.github.io/CrewReturn/crew.html) or start the [local version](http://127.0.0.1:4187/crew.html). Use three separate browser profiles or devices. Ordinary tabs in one profile share local storage and cannot represent independent people. The site has no signing backend or automated message delivery. Copy each public packet or download its text file and pass it to the other participants.

All assets are valueless Stellar Testnet assets. To apply custom amounts, open [the main booking](https://creativesonchain.github.io/CrewReturn/), edit the split and select **Sign as a crew**. The link includes only rent, deposits and the simulated return. Other people with the link can see these amounts. Ada, Ben and Chi identify the three positions regardless of any local names. Confirm the amounts before signing. Share the same link with both guests. For a custom split the setup transaction includes a hash of the monetary terms, and the second request must preserve them. These steps use the default numbers. No wallet connection or existing seed phrase is needed. The host operates Ada's role, funds the demo via Friendbot and simulates the studio.

## The two requests

If someone else finishes the payouts while your tab is closed, reopen the page on the same device and choose **Check & distribute**. It checks what is still owed. You can then verify and download the receipt. [See the group test on the deployed site](judge.md#live-deployment-test).

1. **Start with three browsers.** Ada selects **Start booking**. Ben and Chi each choose **Join booking** and share just their generated public address. Ada pastes the two addresses into the corresponding fields and prepares the booking.
2. **Set up the accounts.** Both guests receive the same round-one packet. Each reviews the booking details, confirms the public addresses independently with Ada, signs, and returns their own reply. Ada imports both replies separately and selects **Sign & fund test accounts**. A single setup transaction activates the group with its master weight disabled and thresholds of three. A second transaction sources 100 test USDC through Stellar's exchange and funds the participants.
3. **Approve one bill.** Ada prepares round two. Each guest imports this request in the same browser as before, reviews the terms, and signs the return mandate and payment envelopes. Ada collects both replies and signs. The booking account pays the studio in a single four-operation transaction. The studio receives a single 100 USDC payment.
4. **Return the deposit.** Ada selects **Send studio refund**. When this 24 USDC transfer confirms, Ada may close the tab. Chi selects **Check & distribute**. Chi pays only network fees in test XLM. The contract delivers 4 to Ada, 8 to Ben and 12 to Chi. Any member can complete the normal payout.
5. **Keep the proof.** Select **Verify & download receipt** after settlement. The browser reconstructs the nine transactions from public Testnet history and verifies them against the contract, signer set and balances. The exported JSON contains public receipt information only.

Each request lasts one hour. Replies cover exact transaction hashes and can be submitted only for the approved Testnet envelopes. Replacing a request requires new guest replies. A lost signing profile, changed sequence or expired partially completed round may require a new demonstration. Never clear local storage mid-booking. The **Reset this device** control deletes this page's disposable local state. It cannot reverse an on-chain payment.

## Evidence and repeatability

The [browser trial](judge.md#live-deployment-test) used a hosted organizer and two guest sessions with isolated browser storage. The [custom overtime payment](https://creativesonchain.github.io/CrewReturn/#payment/2e6d851ea9ad662196ff34fc298c105c3db675aede81a9360bbe1ff88020702d) used three separate signer states in Node. To repeat it, install the development dependencies and run `node scripts/overtime.mjs`. It uses fresh Testnet accounts, compares the downloaded receipt data with an independent lookup by hash and checks the studio's net amount.

The [recorded receipt](../public/proof/crew.json) comes from a Node integration test with separate in-memory participant states and actual Stellar Testnet transactions. It demonstrates signature separation without claiming a study with external participants. The test used no shared participant key and exercised the same protocol as the browser.

| Result | Public transaction |
| --- | --- |
| Three contributors and one studio payment | [Ledger 6462540](https://stellar.expert/explorer/testnet/tx/dde4757171e5ad3372afa069166dbb0aaf9506794c5220b4f3e606787385a095) |
| Studio sends 24 USDC to the group | [Ledger 6462541](https://stellar.expert/explorer/testnet/tx/5ef9a56abd7ca60768c99d1cd1ac1b5d9af82e34b5f79492f03ec45228fbabab) |
| Chi invokes collection without Ada | [Ledger 6462542](https://stellar.expert/explorer/testnet/tx/bcbb8417f167e72129fc01f737e73752ef57066c2bec49c1c970d96c623606d8) |
| Final individual payout | [Ledger 6462545](https://stellar.expert/explorer/testnet/tx/5300be64549d6509f88742ffb79a0a8d2591c24307bf57ffd573f593dc75ee9b) |

Run the public check without creating accounts.

```sh
node scripts/verify.mjs public/proof/crew.json
```

Run the offline packet tests. The live case is opt-in and generates fresh Testnet accounts.

```sh
node --test tests/crew-sign.test.mjs
CREW_LIVE=yes node --test tests/crew-sign.test.mjs
```

On PowerShell, use `$env:CREW_LIVE='yes'` before running the same Node command.

## Limits

The signing packets contain public information and detached signatures. Disposable keys remain in plaintext local browser storage and are unsuitable for real assets. The site must be trusted. Participants should compare displayed public identities through their usual communication channel. The temporary accounts use Testnet reserves and no cleanup service. The studio must refund voluntarily. The browser checks its payment and the fixed return memo before collection, while the contract observes the booking account's balance and enforces the deposit cap. It cannot determine why tokens arrived. A reset, expired allowance, changed account, lack of path liquidity or missing indexer data can interrupt a run or make old receipts unverifiable. Keep all experiments on Testnet.
