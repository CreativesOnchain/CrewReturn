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
