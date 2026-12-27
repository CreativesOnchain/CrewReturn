# Independent invoice check

To recheck the published booking, run this in the project root with Node 24 and the project's dependencies installed.

```sh
node --experimental-vm-modules checks/quittance.mjs
```

This read-only check calls Horizon on Stellar Testnet and fetches seven TypeScript modules from the [Quittance verifier](https://github.com/Quittance-Labs/Quittance0/blob/282c75ad933651a93b89a8412ab649b48714c739/backend/src/services/payment-verification.ts). It verifies all seven SHA-256 digests, strips TypeScript types, and calls the upstream `verifyHorizonPayment` function with the unmodified transaction and its complete operation list. The expected merchant, text memo, amount, issuer and account come from [the saved verdict](./verdict.json). Experimental Node warnings are normal.

CrewReturn separately checks ledger success, the transaction hash on every operation, three distinct contributors, a common paying account, and equality between the sum contributed and the single studio payment. It compares the entire recomputed verdict with the saved result. Any mismatch or unavailable network resource exits non-zero. Testnet resets may remove earlier receipts.

For another transaction, supply the expected invoice fields in advance. The script accepts a different test asset when its code and issuer are supplied explicitly.

```text
node --experimental-vm-modules checks/quittance.mjs HASH MERCHANT_G MEMO AMOUNT CODE ISSUER_G GROUP_G
```

This checks compatibility with published code. It does not submit payments, verify the refund contract, run a hosted checkout, or establish a commercial relationship.
