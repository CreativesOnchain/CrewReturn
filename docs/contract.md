# What the return contract guarantees

[Contract source](../src/lib.rs) · [Rust tests](../src/test.rs) · [Testnet deployment](https://stellar.expert/explorer/testnet/contract/CBEH4C2QXKBOJMJ6CMJYEC6AWKS2LNYVDGHK36X423JSMNSUGXZT5HMW)

## Who authorizes each step

1. **Setup.** One classic transaction creates a dedicated booking account, adds three equally weighted signers, disables the master key and sets all three thresholds to three. The [verifier](../public/verify.mjs) checks the account and signatures. The contract relies on the group's authorization. It does not inspect the signer set.
2. **Registration.** All three sign for the group. `register` fixes the token, ordered recipients, three positive deposit amounts and expiry once per group. In that same invocation the group grants the contract a spending allowance capped at the sum of deposits. The application pins the Testnet USDC issuer. The contract accepts the token specified at registration.
3. **Checkout.** A separate classic transaction contains three contributions and one payment from the group to the studio with the invoice memo. All four operations succeed together or roll back together. An applied failure still consumes fees and a sequence number.
4. **Return.** The studio voluntarily pays the group. Anyone can submit `sweep(group)` through the expiry ledger, collecting at most the unused cap. Anyone can submit `pay(group, index)` to release that member's outstanding share, even after expiry. The caller cannot supply a replacement destination. A failed transfer leaves that claim retryable. Each payout is a separate transaction.

## Accounting

The contract uses integer base units, ten million per USDC. In member order, divide the remaining cumulative receipts by the remaining deposit weight, multiplying by the current member's weight **before** integer division. The last member receives the remainder. Subtract each member's prior payments to obtain the amount still owed.

For each group, the sum of paid and owed always equals total collected, which cannot exceed the deposit cap. Cumulative allocation makes the result independent of installment size. Order can affect the last base units. Full collection returns each exact deposit.

| Testnet receipt | Observed outcome |
| --- | --- |
| [One return](../public/proof/pilot.json) | A 0.01 shortfall failed at ledger 6462475. After funding, the studio received 100. A return of 24 paid 4, 8 and 12 against deposits of 5, 10 and 15. |
| [Two returns](../public/proof/split.json) | The first 9 paid 1.5, 3 and 4.5. Another 15 produced the same cumulative 4, 8 and 12. Both runs ended with zero owed. |
| [Separate signing states](../public/proof/crew.json) | Nine successful transactions, including collection by Chi. [Signing walkthrough](crew.md) |

The two underfunded checkouts are recorded failures. Repeat collection, duplicate claim and invalid index refusals are simulations. Run `node scripts/verify.mjs pilot split public/proof/crew.json` to recheck available Testnet history and current state.

## Limits

Use each account for one booking. The contract sees its token balance, so unrelated transfers can consume the cap. The verifier separately checks the studio's source, memo, asset and amount. No contract determines damage, resolves disputes or forces a return. Excess or late funds remain under group control and may require all three signers. Storage lifetime and allowance expiry are separate. Missing history, archival, changed balances or a Testnet reset can interrupt verification.
