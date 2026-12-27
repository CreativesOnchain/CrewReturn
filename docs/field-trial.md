# Would a crew use this on its next rental?

## Evidence so far

[SkyLight Studio](https://slstudio.ae/blog/shared-studio-booking-split-cost-dubai/) describes shared sessions billed to one person with the participants settling privately. [Èka Studios](https://www.ekastudios.cc/faq.php) describes a caution fee, including deductions for overtime or damage. [Dream Scenes Studio, section 8](https://dreamscenesstudio.com/en/equipment-rental-terms/) describes returning the balance via the original payment method. These are examples of the workflow. No named studio has confirmed adopting CrewReturn or accepting Stellar USDC.

[SnapSplit](https://github.com/0xaasis/snapsplit) and [OrbitTab](https://github.com/gevakenzie7/orbittab) address group spending. CrewReturn focuses on what happens when a later return must follow a second set of contribution weights. The [invoice result](../checks/verdict.json) establishes that one published receiver implementation recognizes the actual payment. It says nothing about a specific seller's willingness to take stablecoins.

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
