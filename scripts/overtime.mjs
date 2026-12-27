// Opt-in Testnet run. Only the public receipt survives process exit.
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import {
  makeKey,
  publicOf,
  create,
  issue,
  approve,
  collect,
  submit,
  refund,
  distribute,
  linkedPlan,
  receiptFor,
} from '../public/crew-protocol.mjs';
import { overtime, signingLink, statement, studioCsv } from '../public/statement.mjs';
import { lookupReceipt } from '../public/lookup.mjs';
import { readReceiptFile } from '../public/verify.mjs';

const plan = overtime(8);
const keys = [makeKey(), makeKey()];
const guest = [];
const host = create(
  ...keys.map(publicOf),
  linkedPlan(new URL(signingLink(plan), 'https://example.org/').hash),
);
const progress = (stage) => console.log(stage);
for (const round of [1, 2]) {
  const request = await issue(host);
  for (const i of [0, 1]) {
    guest[i] = await approve(request, keys[i], guest[i]);
    assert.deepEqual(guest[i].e.plan, plan);
    collect(host, guest[i].reply);
  }
  await submit(host, () => {}, progress);
}
console.log('Checkout', host.proof.checkout.hash);
await refund(host, () => {}, progress);
const final = await distribute(guest[1], keys[1], () => {}, progress);
assert.deepEqual(final.paid, [320000000n, 560000000n, 720000000n]);
assert.deepEqual(final.owed, [0n, 0n, 0n]);
const { receipt } = await receiptFor(guest[1].e);
const payment = receipt.tx.find((t) => t.id === 'booking');
const recovered = await lookupReceipt(payment.hash);
assert.deepEqual(recovered.receipt.plan, plan);
assert.deepEqual(
  recovered.receipt.tx.map((t) => t.hash),
  receipt.tx.map((t) => t.hash),
);
const { verdict } = recovered;
assert.equal(verdict.settlement.collector, receipt.accounts.chi);
assert.deepEqual(verdict.settlement.payoutSources, Array(3).fill(receipt.accounts.chi));
assert.equal(statement(receipt, verdict).retained, 14000);
assert.equal(studioCsv(receipt, verdict).trim().split('\n').length, 3);
const data = JSON.stringify(receipt, null, 2) + '\n';
await readReceiptFile(new File([data], 'overtime.json'));
await mkdir('.local/receipts', { recursive: true });
const path = '.local/receipts/' + receipt.memo + '.json';
await writeFile(path, data, { flag: 'wx' });
console.log('Passed', verdict.checks.length, 'checks at ledger', verdict.ledger, path);
