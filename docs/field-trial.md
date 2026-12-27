# Would a crew use this on its next rental?

## Evidence so far

[SkyLight Studio](https://slstudio.ae/blog/shared-studio-booking-split-cost-dubai/) describes shared sessions billed to one person with the participants settling privately. [Èka Studios](https://www.ekastudios.cc/faq.php) describes a caution fee, including deductions for overtime or damage. [Dream Scenes Studio, section 8](https://dreamscenesstudio.com/en/equipment-rental-terms/) describes returning the balance via the original payment method. These are examples of the workflow. No named studio has confirmed adopting CrewReturn or accepting Stellar USDC.

[SnapSplit](https://github.com/0xaasis/snapsplit) and [OrbitTab](https://github.com/gevakenzie7/orbittab) address group spending. CrewReturn focuses on what happens when a later return must follow a second set of contribution weights. The [invoice result](../checks/verdict.json) establishes that one published receiver implementation recognizes the actual payment. It says nothing about a specific seller's willingness to take stablecoins.

## Which parts are documented?

| Question | Published evidence | Limit |
| --- | --- | --- |
| Can one payment cover an invoice and a returnable deposit? | [Camcorder Weddings](https://camcorderweddings.com/en/how-to-faq-english/) requests a transfer covering the rental and a €350 refundable deposit. | This is a bank transfer for an equipment booking. It does not establish Stellar acceptance. |
| Can overtime reduce a deposit? | [Allure’s Manhattan Studio](https://www.allure-studios.ca/manhattan-studio/) publishes a $100 one-hour rate, a separate $200 deposit and a $5 per minute overtime charge that can come out of the deposit. | Allure collects its deposit separately. The demo combines the payments and uses fictional amounts in test USDC. It makes no currency conversion. |
| Do creative spaces accept USDC? | [The Freeme Space, Lagos, sections 2 and 5](https://www.thefreemespace.com/terms) lists USDC and a refundable caution fee subject to deductions. | Its listed networks are Solana and Ethereum. Its cancellation provisions specify bank refunds for crypto payments. It is **outside our current segment**. |
| Can a deposit be too slow to return? | [Phanda Studios](https://www.phandastudios.com/rental-terms/) publishes camera deposits, late charges and a hold of up to seven business days after return and inspection. | Do not promise a fit unless the operator's entire refund cycle fits the remaining 110,000-ledger collection window. |

[Try the overtime booking](https://creativesonchain.github.io/CrewReturn/#payment/2e6d851ea9ad662196ff34fc298c105c3db675aede81a9360bbe1ff88020702d). The illustrative invoice is 300. Rent shares of 65, 32 and 3 plus deposits of 40, 70 and 90 produce bills of 105, 102 and 93. Eight minutes of overtime costs 40. The crew receives 32, 56 and 72. Allocating by the invoice instead would give Chi only 49.60. These splits are invented for the demonstration. The example shows what the agreement changes.

## Five-minute receiver check

Give the operator only the [studio payment hash](https://stellar.expert/explorer/testnet/tx/2e6d851ea9ad662196ff34fc298c105c3db675aede81a9360bbe1ff88020702d). Have them open [Receipts](https://creativesonchain.github.io/CrewReturn/#receipts), choose **Find by payment**, paste the hash and open the studio statement. Ask them to reconcile the CSV against the transaction. Log whether they can identify the 300 payment, 160 refund and 140 net amount without counting the three incoming crew contributions. Ask where their own software would send the return and why.

A prospective receiver needs all of the following.

- Their checkout accepts Stellar USDC and one classic payment inside a four-operation transaction with a text memo.
- Their studio can send the refund to the originating booking account using the required return memo before the collection deadline.
- The crew already uses compatible accounts and expressly agrees to allocate deductions in proportion to deposits.

The unresolved question is whether actual crews already meet those conditions and value separate deposit weights enough to sign twice. A successful protocol test cannot answer that question.

## Proposed trial

**Status · No external trial has been recorded.** The initial segment is three-person crews already comfortable with Stellar USDC and a seller able to refund the originating account. A fiat-only studio is outside this first segment.

Invite two unrelated crews that recently rented space and one studio or payment operator willing to inspect a Testnet invoice. Obtain permission before recording or quoting anyone. Keep private invoices, contacts, real addresses and wallet secrets out of the exercise. Use a fictional example on Testnet.

1. Before opening the app, ask who fronted the last deposit, who received it, how deductions were decided, how many transfers were necessary, and how long the last person waited. Ask whether the fee and deposit were funded in different proportions. Record when this has never been a problem.
2. Ask the participants to work out the 100 / 30 / 24 example by hand. Record each prediction before showing CrewReturn. Have them explain which agreement should govern deductions. If they assign liability differently, capture the reason.
3. Have them complete the [three-person exercise](crew.md) on independent profiles. Time from setup to payment. After submitting the studio return, have the host leave. Count every handoff, error, request for help and minute to final payout. Ask the guest to export a receipt and a different person to verify it.
4. Show the operator the [actual transaction operations](https://horizon-testnet.stellar.org/transactions/76e6fe3161a44d1b1e2f0a30625ab769ac6bb9a2159dc0e67500c4f592f688c7/operations). Ask which payment they would post, where they would return funds, whether their software accepts the memo, the maximum return delay and whether they can repeat the test with their own receiver. Record exact objections.
5. Ask each party what they would choose for the next booking, what the alternative costs and whether they will schedule a repeat test. Distinguish stated preference from an observed repeat booking.

| Measure | Crew A | Crew B | Studio or processor |
| --- | --- | --- | --- |
| Trial date and consent scope | — | — | — |
| Actual last-booking difficulty | — | — | — |
| Fee and deposit funded differently | — | — | — |
| Minutes, handoffs and assistance | — | — | — |
| Correct payout with host absent | — | — | — |
| Invoice and return route accepted | — | — | — |
| Public Testnet proof if consented | — | — | — |
| Objections and next action | — | — | — |

A useful early signal would be two unassisted completions and a receiver willing to repeat the checkout. Reconsider the segment if nobody splits the deposit separately, ordinary reimbursement wins on time and trust, or the seller cannot accept the asset and return to this account within the allowance window. Publish negative findings alongside successes.
