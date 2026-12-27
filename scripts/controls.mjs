// Local consent checks on the same Testnet invoice. No transaction is broadcast.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  checkoutOps,
  network,
  NET,
  hex,
  crew,
  S,
  token,
  dues,
  decimal,
  total,
} from '../public/network.mjs';
const { Keypair, Account, TransactionBuilder, Memo, Operation } = S;
const s = JSON.parse(readFileSync('.local/pilot.json'));
const e = s.receipt,
  a = e.accounts;
function draft(dest, text = e.memo) {
  const pieces = checkoutOps(e);
  pieces[3] = Operation.payment({
    source: a.group,
    destination: dest,
    asset: token(e),
    amount: decimal(total(dues(e.plan))),
  });
  const b = new TransactionBuilder(new Account(a.group, '500'), {
    fee: '10000',
    networkPassphrase: NET,
    timebounds: { minTime: 1, maxTime: 500 },
  });
  for (const op of pieces) b.addOperation(op);
  return b.addMemo(Memo.text(text)).build();
}
const signed = draft(a.studio);
const ks = crew.map((m) => Keypair.fromSecret(s.keys[m]));
signed.sign(...ks);
const valid = (tx, n) =>
  ks.slice(0, n).filter((key, i) => key.verify(tx.hash(), signed.signatures[i].signature)).length;
assert.equal(valid(signed, 3), 3);
assert.equal(valid(draft(a.ada), 3), 0);
assert.equal(valid(draft(a.studio, 'OTHER'), 3), 0);
console.log(
  'Control passed. Three original approvals, zero valid after changing the studio or memo. Local test only.',
);
