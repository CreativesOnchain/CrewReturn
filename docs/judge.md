# CrewReturn in 90 seconds

[Watch the 45-second demo](https://creativesonchain.github.io/CrewReturn/walkthrough.mp4) · [Open CrewReturn](https://creativesonchain.github.io/CrewReturn/) · [Verify the overtime booking](https://creativesonchain.github.io/CrewReturn/#payment/2e6d851ea9ad662196ff34fc298c105c3db675aede81a9360bbe1ff88020702d) · [Try separate signatures](https://creativesonchain.github.io/CrewReturn/crew.html)

**Start with Chi.** She paid 20 of the 100 bill and funded 15 of the 30 deposit. She gets half the return. A full-bill split would leave her short by 7.20.

| Time | Action | What to check |
| --- | --- | --- |
| 0–15 s | Click **Compare refund splits → Swap their deposits**. | Bills remain 50, 30 and 20. The payouts change from 4, 8 and 12 to 12, 8 and 4. Choose **Undo swap**. |
| 15–35 s | Choose **See a completed booking → Verify on Stellar**. Expand the seven checks. | The studio received one payment. Chi’s account submitted collection and all three payouts. Three separately stored keys approved the bill. |
| 35–55 s | Open [the studio payment](https://creativesonchain.github.io/CrewReturn/#payment/2e6d851ea9ad662196ff34fc298c105c3db675aede81a9360bbe1ff88020702d) in another browser. | Only a transaction hash crosses over. The app recovers an invoice of 300, a deposit of 200 and a refund of 160. |
| 55–75 s | Choose **View studio statement → Download statement CSV**. | One incoming payment and one refund leave the studio 140. The three returned amounts are 32, 56 and 72. |
| 75–90 s | Choose **Two installments** and verify it. Expand **Transaction details → Crew payouts**. | Two returns of 9 and 15 lead to the same cumulative amounts as one return of 24. |

**Run it yourself.** Open Booking, select **Edit split → Restore example**, then **Test a booking → Start test booking**. A fresh solo run usually takes one to two minutes. The intentional one-cent shortfall stops the entire invoice. Fees still apply. Keep the tab open. A paused run can resume. To check a saved file, open **Receipts → Verify a saved receipt** and choose [browser.json](../public/proof/browser.json). The command line equivalent is `node scripts/verify.mjs browser` after installing the development dependencies.

## Overtime case

The crew selected eight extra minutes at 5 test USDC per minute. Three isolated signer states in the [integration runner](../scripts/overtime.mjs) approved the custom split. Chi submitted the payouts and the studio statement was verified from the hash alone. [Studio payment](https://stellar.expert/explorer/testnet/tx/2e6d851ea9ad662196ff34fc298c105c3db675aede81a9360bbe1ff88020702d) · [Studio refund](https://stellar.expert/explorer/testnet/tx/c62cbfa0d76aa17919f2c2627defa2e7e328443e73347d0a57afdc33acab0b36) · [Public receipt](../public/proof/overtime.json).

The studio account is simulated in each exercise. A seller chooses how much to return. The [contract](contract.md) fixes the recipients and amounts when the funds arrive. The [compatibility check](../checks/README.md) ran upstream invoice verification code locally. [Rental terms](field-trial.md) informed the scenarios. No outside customer or studio has completed this trial.

## Live deployment test

**[Watch the 45-second walkthrough](https://creativesonchain.github.io/CrewReturn/walkthrough.mp4)** · [Rebuild the receipt](https://creativesonchain.github.io/CrewReturn/#payment/34d015e1f0d3bc3e525286ae9242702d17a73235d6e8c2edf8a15d7debd3f67d) · [Inspect the release](https://github.com/CreativesOnchain/CrewReturn/commit/b7a3add91fe8ab8013fddbcd2d355a5238c2b6f1)

On 27 December 2026 UTC a fresh solo booking `CR-AWLTB4L4MHXI` ran on GitHub Pages. One browser played the studio and three contributors. The initial underpayment stopped checkout. After the top-up, the studio received [100 test USDC](https://stellar.expert/explorer/testnet/tx/34d015e1f0d3bc3e525286ae9242702d17a73235d6e8c2edf8a15d7debd3f67d) and [returned 24](https://stellar.expert/explorer/testnet/tx/f07b2b622f70d494c6255deb0e776639048a8854c1d23a2ed2924553cbd6c06a). A separate tab opened the payment hash. It recovered payouts of 4, 8 and 12, passed seven checks covering 11 transactions at ledger 6,472,175 and downloaded the studio statement. The studio kept 76.

The walkthrough uses captioned screenshots from this test. Its last ten seconds show a second booking with three browser sessions, described below. The Testnet examples use disposable accounts. No real money moved. If older transactions are no longer available, run a new booking.

### Earlier browser tests

On 27 December 2026 UTC we tested the [deployed build](https://github.com/CreativesOnchain/CrewReturn/commit/a66f82372f93cfe9c62001d9532ca5084278918c) with disposable Stellar Testnet accounts and a simulated studio. One automated tester operated all three roles. No real money moved.

**Solo booking `CR-AUS4KFZWCN4M`** passed all seven checks in the public app. The one-cent shortfall stopped checkout. After the top-up the studio received [one payment of 100 test USDC](https://stellar.expert/explorer/testnet/tx/ac7916516da5b832586cf466747a9cb1708068ae3bc69717ab94c84956e461e6). The crew received [4](https://stellar.expert/explorer/testnet/tx/ec9823ef261b0bdfed7570d48da6c79937559001c4326b19b7830e7c54285821), [8](https://stellar.expert/explorer/testnet/tx/d322185666130b0e35b2c2a0399c3ac161b3a969160a4e3f9bd179cec233a9f9) and [12](https://stellar.expert/explorer/testnet/tx/01c4537100d05064635ee5f3aa5d77c80ae63a233a1a1c2efcad01b923a7f43c).

**Group booking `CR-CWW6JAOSM77I`** used the public site for Ada and two local copies of the same build for Ben and Chi. Each session had separate browser storage. All three reviewed the same addresses and transaction hashes in both signing rounds.

1. The studio received [one payment of 100 test USDC](https://stellar.expert/explorer/testnet/tx/9f000d11173d710fe40f2d2b78053d200e80b2a30b93f3fa28f44195a9d22d9b) and [returned 24](https://stellar.expert/explorer/testnet/tx/f1d3b3b2cfcc4057ab2e8dde46a51fc2a4aa8390ff5f410e05821b7505d9e20e). We closed Ada’s booking tab.
2. Chi [collected the return](https://stellar.expert/explorer/testnet/tx/c5d18fa2ae7c49401f89568006929ae6f18b2e17ccb3ca3745a2e9254d0201e5) and triggered the payouts to [Ada](https://stellar.expert/explorer/testnet/tx/e9ea3818fbb780faff5418ef0184ca096de4fd36edbde42b01e1be6274faf8bc), [Ben](https://stellar.expert/explorer/testnet/tx/546e37e74bf0548fcdad95468e3146acdb614e0b3d4a0836d21aa808e8cc0282) and [Chi](https://stellar.expert/explorer/testnet/tx/fb2d010243814280a77369b22f0ffa7fca531bcb3950f3633370e29e31b69b2b). The contract reported zero owed to each person.
3. Chi verified all nine transactions. We reopened Ada’s tab, selected **Check & distribute** and verified the same nine transactions there. No second payout was needed.

To repeat the check, save the [public group receipt](browser-crew.json) with GitHub’s **Download raw file** button. Open [Receipts](https://creativesonchain.github.io/CrewReturn/#receipts) and choose **Verify a saved receipt**. From a checkout with dependencies installed, run `node scripts/verify.mjs docs/browser-crew.json`. A Testnet reset can clear the underlying history.
