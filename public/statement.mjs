// Only amounts cross from the booking editor to a separate signer.
// Party names and temporary keys never travel in a link.
import { check, validate, initial, decimal, total, dues, cents } from './network.mjs';
import { share } from './booking.mjs';

export function signingLink(plan) {
  const { rent, deposits, refund } = validate(plan);
  const standard = initial();
  const amounts = (x) => JSON.stringify([x.rent, x.deposits, x.refund]);
  if (amounts(plan) === amounts(standard)) return './crew.html';
  return (
    './crew.html#plan=' +
    btoa(JSON.stringify({ rent, deposits, refund }))
      .replaceAll('+', '-')
      .replaceAll('/', '_')
      .replace(/=+$/, '')
  );
}

// Illustrative numbers modeled on an hourly rental and a separate caution fee.
// Values are test units. No conversion between the studio's currency and USDC.
export function overtime(minutes = 8) {
  check(Number.isInteger(minutes) && minutes >= 0 && minutes <= 39, 'Use 0–39 minutes.');
  return validate({
    names: initial().names,
    rent: [6500, 3200, 300],
    deposits: [4000, 7000, 9000],
    refund: 20000 - minutes * 500,
  });
}

export function comparison(plan) {
  const value = cents(plan.refund);
  const byDeposit = share(value, plan.deposits);
  const byBill = share(value, dues(plan));
  // Surface the largest shortfall caused by using invoice weights.
  const gaps = byDeposit.map((v, i) => v - byBill[i]);
  const beneficiary = gaps.reduce((best, x, i) => (x > gaps[best] ? i : best), 0);
  return { byDeposit, byBill, beneficiary, gap: gaps[beneficiary] };
}

// Keep unrelated free text (including local contact labels) out of the studio file.
export function statement(e, verdict) {
  check(verdict?.ok && verdict.settlement, 'Verify this booking first.');
  const { invoice, refunds } = verdict.settlement;
  const paid = e.tx.find((t) => t.id === 'booking');
  check(
    invoice.hash === paid.hash &&
      invoice.memo === e.memo &&
      invoice.from === e.accounts.group &&
      invoice.to === e.accounts.studio &&
      invoice.amount === total(dues(e.plan)),
    'The verified invoice does not match this receipt.',
  );
  const returned = total(refunds.map((r) => r.amount));
  check(returned === e.plan.refund, 'The verified refund total differs.');
  return { invoice, refunds, returned, retained: invoice.amount - returned };
}

export function studioCsv(e, verdict) {
  const { invoice, refunds } = statement(e, verdict);
  const fields = [
    'network',
    'booking_reference',
    'type',
    'currency',
    'change',
    'from_account',
    'to_account',
    'ledger',
    'transaction_hash',
  ];
  const row = (t, incoming) => [
    'TESTNET',
    invoice.memo,
    incoming ? 'invoice' : 'refund',
    'USDC',
    (incoming ? '' : '-') + decimal(t.amount),
    incoming ? invoice.from : invoice.to,
    incoming ? invoice.to : invoice.from,
    t.ledger,
    t.hash,
  ];
  return (
    [fields, row(invoice, true), ...refunds.map((r) => row(r, false))]
      .map((a) => a.join(','))
      .join('\r\n') + '\r\n'
  );
}
