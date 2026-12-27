# CrewReturn in 90 seconds

[Open CrewReturn](https://creativesonchain.github.io/CrewReturn/) · [Jump to recorded payments](https://creativesonchain.github.io/CrewReturn/#receipts) · [Try separate signatures](https://creativesonchain.github.io/CrewReturn/crew.html)

**A crew paid one invoice together. The person who paid least is owed the most.** Chi contributed 20 to the 100 booking, including half the refundable deposit. A 24 return entitles Chi to 12. Refunding by the original bill would leave Chi short by 7.20.

| Time | Action | What to look for |
| --- | --- | --- |
| 0–15 s | Open Booking. Move the return slider between 24 and 30. | Only the refundable part is shared. A full return restores 5, 10 and 15. |
| 15–30 s | At 24, choose **Why split the refund by deposit?** and select **Swap their deposits**. | The invoice stays 100. Each bill stays 50, 30 or 20. The first and third payouts switch because the deposits changed. |
| 30–50 s | Choose **Receipts → Single refund**. Click **Verify on Stellar**. | The third payment failed one cent short. Fees still applied. After the top-up, one transaction paid the studio exactly once. |
| 50–70 s | Select **Two installments**. Open **Transaction details** and expand **Crew payouts**. | Two real transfers of 9 and 15, two collections and six individual payouts. Same final amounts. |
| 70–90 s | Select **Separate signatures**. Verify it. | A guest submitted the settlement. No further host signature, no outstanding claim. The public verifier checks the actual asset events and contract state. |

**Run it yourself.** Open Booking, choose **Edit split → Restore example** and then **Test a booking**. A fresh solo run needs network access and usually takes about a minute or two. Stay in the same tab. A paused run can reuse the pending transaction. To inspect a saved file, open **Receipts → Verify a saved receipt** and choose [crew.json](../public/proof/crew.json). The command line equivalent is `node scripts/verify.mjs crew` after installing the development dependencies.

**What the evidence covers.** The solo browser generates disposable keys for all roles. The independent test exercised three separate signing states. The [three-browser flow](crew.md) is available for a live group exercise. The [compatibility check](../checks/README.md) ran upstream invoice verification code locally. The studio account is simulated. The seller chooses whether and how much to return. [The contract](contract.md) determines who can be paid once money arrives.

## Live deployment test

On 27 December 2026 UTC we tested the [deployed build](https://github.com/CreativesOnchain/CrewReturn/commit/a66f82372f93cfe9c62001d9532ca5084278918c) with disposable Stellar Testnet accounts and a simulated studio. One automated tester operated all three roles. No real money moved.

**Solo booking `CR-AUS4KFZWCN4M`** passed all seven checks in the public app. The one-cent shortfall stopped checkout. After the top-up the studio received [one payment of 100 test USDC](https://stellar.expert/explorer/testnet/tx/ac7916516da5b832586cf466747a9cb1708068ae3bc69717ab94c84956e461e6). The crew received [4](https://stellar.expert/explorer/testnet/tx/ec9823ef261b0bdfed7570d48da6c79937559001c4326b19b7830e7c54285821), [8](https://stellar.expert/explorer/testnet/tx/d322185666130b0e35b2c2a0399c3ac161b3a969160a4e3f9bd179cec233a9f9) and [12](https://stellar.expert/explorer/testnet/tx/01c4537100d05064635ee5f3aa5d77c80ae63a233a1a1c2efcad01b923a7f43c).

**Group booking `CR-CWW6JAOSM77I`** used the public site for Ada and two local copies of the same build for Ben and Chi. Each session had separate browser storage. All three reviewed the same addresses and transaction hashes in both signing rounds.

1. The studio received [one payment of 100 test USDC](https://stellar.expert/explorer/testnet/tx/9f000d11173d710fe40f2d2b78053d200e80b2a30b93f3fa28f44195a9d22d9b) and [returned 24](https://stellar.expert/explorer/testnet/tx/f1d3b3b2cfcc4057ab2e8dde46a51fc2a4aa8390ff5f410e05821b7505d9e20e). We closed Ada’s booking tab.
2. Chi [collected the return](https://stellar.expert/explorer/testnet/tx/c5d18fa2ae7c49401f89568006929ae6f18b2e17ccb3ca3745a2e9254d0201e5) and triggered the payouts to [Ada](https://stellar.expert/explorer/testnet/tx/e9ea3818fbb780faff5418ef0184ca096de4fd36edbde42b01e1be6274faf8bc), [Ben](https://stellar.expert/explorer/testnet/tx/546e37e74bf0548fcdad95468e3146acdb614e0b3d4a0836d21aa808e8cc0282) and [Chi](https://stellar.expert/explorer/testnet/tx/fb2d010243814280a77369b22f0ffa7fca531bcb3950f3633370e29e31b69b2b). The contract reported zero owed to each person.
3. Chi verified all nine transactions. We reopened Ada’s tab, selected **Check & distribute** and verified the same nine transactions there. No second payout was needed.

To repeat the check, save the [public group receipt](browser-crew.json) with GitHub’s **Download raw file** button. Open [Receipts](https://creativesonchain.github.io/CrewReturn/#receipts) and choose **Verify a saved receipt**. From a checkout with dependencies installed, run `node scripts/verify.mjs docs/browser-crew.json`. A Testnet reset can clear the underlying history.
