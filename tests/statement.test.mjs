import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { comparison, signingLink, overtime, statement, studioCsv } from '../public/statement.mjs';
import { linkedPlan, payouts } from '../public/crew-protocol.mjs';
import { initial } from '../public/network.mjs';
import { swapDeposits } from '../public/booking.mjs';
import { lookupReceipt } from '../public/lookup.mjs';

test('the gap follows deposit shares and switches sides after swapping', () => {
  const plan = initial();
  const { byBill, byDeposit, gap, beneficiary } = comparison(plan);
  assert.deepEqual(byBill, [120000000n, 72000000n, 48000000n]);
  assert.deepEqual(byDeposit, [40000000n, 80000000n, 120000000n]);
  assert.equal(gap, 72000000n);
  assert.equal(beneficiary, 2);
  const swapped = comparison(swapDeposits(plan));
  assert.deepEqual(swapped.byDeposit, [120000000n, 80000000n, 40000000n]);
  assert.equal(swapped.beneficiary, 1);
  assert.equal(swapped.gap, 8000000n);
});
test('a shared plan carries only the amounts and the contract payout conserves every unit', () => {
  assert.equal(signingLink(initial()), './crew.html');
  for (let i = 0; i <= 39; i++) {
    const plan = overtime(i);
    plan.names = ['a local alias', 'second', 'third'];
    const { hash } = new URL(signingLink(plan), 'https://example.com/');
    assert.deepEqual(linkedPlan(hash), {
      rent: [6500, 3200, 300],
      deposits: [4000, 7000, 9000],
      refund: 20000 - 500 * i,
    });
    assert.equal(
      payouts(plan).reduce((a, b) => a + b),
      BigInt(plan.refund) * 100000n,
    );
  }
  for (const invalid of [-1, 0.5, 40, NaN]) assert.throws(() => overtime(invalid));
});
const sample = (key) =>
  JSON.parse(readFileSync(new URL('../public/proof/' + key + '.json', import.meta.url)));
test('a studio statement requires a matching verified invoice', () => {
  const e = sample('pilot');
  assert.throws(() => statement(e, { ok: false }), /Verify/);
  assert.throws(() => studioCsv(e, { ok: true, settlement: { invoice: { hash: 'wrong' } } }), /match/);
});
test('the CSV covers the invoice and two returns once each and excludes local names', () => {
  const e = sample('split');
  const row = (id, amount) => ({ ...e.tx.find((t) => t.id === id), amount });
  const verdict = {
    ok: true,
    settlement: {
      invoice: { ...row('booking', 10000), memo: e.memo, from: e.accounts.group, to: e.accounts.studio },
      refunds: [row('refund-1', 900), row('refund-2', 1500)],
    },
  };
  e.plan.names[0] = 'local alias';
  const csv = studioCsv(e, verdict);
  assert.equal(statement(e, verdict).retained, 7600);
  assert(!csv.includes('local alias'));
  const rows = csv
    .trim()
    .split('\r\n')
    .slice(1)
    .map((s) => s.split(','));
  assert.deepEqual(
    rows.map((r) => r[4]),
    ['100.00', '-9.00', '-15.00'],
  );
  assert.deepEqual(
    rows.map((r) => r[6]),
    [e.accounts.studio, e.accounts.group, e.accounts.group],
  );
});
test(
  'read back the hosted group signing case into a studio statement',
  { skip: process.env.CREWRETURN_LIVE !== '1' },
  async () => {
    const e = sample('browser');
    const { receipt, verdict } = await lookupReceipt(e.tx.find((t) => t.id === 'booking').hash);
    assert.equal(verdict.settlement.collector, e.accounts.chi);
    assert.equal(statement(receipt, verdict).retained, 7600);
    assert.equal(studioCsv(receipt, verdict).trim().split('\r\n').length, 3);
  },
);
