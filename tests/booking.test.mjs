import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { S, NET, initial, cents, validate, dues, checkoutOps, crew, USDC } from '../public/network.mjs';
import { share, refusalCode, start, seedOps, setupOps, swapDeposits } from '../public/booking.mjs';
const read = (file) => readFileSync(new URL('../public/proof/' + file, import.meta.url));
const sample = JSON.parse(read('pilot.json'));
const booking = () => start(initial(), sample.contract);
const decode = (ops, source) =>
  new S.TransactionBuilder(new S.Account(source, '10'), { fee: '10000', networkPassphrase: NET })
    .setTimeout(60)
    .addOperation(ops[0]);
function unpack(ops, source) {
  const tx = decode(ops, source);
  for (const op of ops.slice(1)) tx.addOperation(op);
  return tx.build().operations;
}
test('the smaller bill can have the largest return', () => {
  const p = initial();
  assert.deepEqual(dues(p), [5000, 3000, 2000]);
  assert.deepEqual(share(cents(2400), p.deposits), [400, 800, 1200].map(cents));
  assert.deepEqual(share(cents(2400), dues(p)), [1200, 720, 480].map(cents));
  const first = share(cents(900), p.deposits);
  assert.deepEqual(first, [150, 300, 450].map(cents));
  assert.deepEqual(
    share(cents(2400), p.deposits).map((v, i) => v - first[i]),
    [250, 500, 750].map(cents),
  );
});
test('cumulative shares conserve every unit, never decrease and end exactly at the cap', () => {
  for (const weights of [
    [1, 1, 1],
    [1, 3, 7],
    [10, 1, 4],
    [11, 377, 43],
    [4, 12, 3000],
  ]) {
    const limit = weights.reduce((a, b) => a + b, 0);
    let prev = [0n, 0n, 0n];
    for (let n = 0n; n <= BigInt(limit); n++) {
      const allocated = share(n, weights);
      assert.equal(
        allocated.reduce((a, b) => a + b),
        n,
      );
      assert(allocated.every((x, i) => x >= prev[i]));
      prev = allocated;
    }
    assert.deepEqual(prev, weights.map(BigInt));
  }
});
test('validation prevents invalid or zero-sized funding operations', () => {
  for (const change of [
    { names: ['a', 'b'] },
    { names: ['a', '', 'b'] },
    { deposits: [0, 100, 100] },
    { rent: [1, 1, 0], deposits: [1, 1, 1], refund: 2 },
    { rent: [1.1, 2, 3] },
    { rent: [99999, 0, 0] },
    { refund: 0 },
    { refund: 3001 },
  ])
    assert.throws(() => validate({ ...initial(), ...change }));
  assert.equal(validate({ ...initial(), refund: 3000 }).refund, 3000);
});
test('a different deposit agreement leaves the four checkout amounts unchanged', () => {
  const p = initial();
  const q = swapDeposits(p);
  assert.deepEqual(dues(q), dues(p));
  assert.deepEqual(q.rent, [3500, 2000, 1500]);
  assert.deepEqual(share(cents(q.refund), q.deposits), [1200, 800, 400].map(cents));
  assert.deepEqual(swapDeposits(q), p);
  assert.equal(swapDeposits({ ...p, rent: [0, 0, 2000] }), null);
});
test('simulate the correct refusal at the deposit ceiling', () => {
  assert.equal(refusalCode('repeatSweep', initial()), 5);
  assert.equal(refusalCode('repeatSweep', { ...initial(), refund: 3000 }), 8);
  assert.equal(refusalCode('repeatClaim', initial()), 7);
  assert.equal(refusalCode('unknownIndex', initial()), 6);
});
test('setup gives only the three members weight and disables the group master', () => {
  const { receipt: e, keys } = booking();
  assert.equal(new Set(Object.values(e.accounts)).size, 6);
  for (const secret of Object.values(keys)) assert(!JSON.stringify(e).includes(secret));
  const ops = unpack(setupOps(e), e.accounts.sponsor);
  assert.equal(ops[4].destination, e.accounts.group);
  assert.equal(ops[4].startingBalance, '200.0000000');
  assert.deepEqual(
    ops.slice(-4, -1).map((op) => op.signer.ed25519PublicKey),
    crew.map((w) => e.accounts[w]),
  );
  const lock = ops.at(-1);
  assert.deepEqual(
    [lock.masterWeight, lock.lowThreshold, lock.medThreshold, lock.highThreshold],
    [0, 3, 3, 3],
  );
});
test('seed is a cent short and the four payments match one invoice in test USDC', () => {
  const { receipt: e } = booking(),
    a = e.accounts;
  const funding = unpack(seedOps(e), a.sponsor);
  assert.equal(funding.at(-1).amount, '19.9900000');
  const ops = unpack(checkoutOps(e), a.group);
  assert.deepEqual(
    ops.map((op) => op.amount),
    ['50.0000000', '30.0000000', '20.0000000', '100.0000000'],
  );
  assert.deepEqual(
    ops.map((op) => op.source),
    [a.ada, a.ben, a.chi, a.group],
  );
  assert.deepEqual(
    ops.map((op) => op.destination),
    [a.group, a.group, a.group, a.studio],
  );
  assert(ops.every((op) => op.asset.issuer === USDC && op.asset.code === 'USDC'));
});
test('original proof, participant envelopes and contract are tied to the same published run', () => {
  assert.equal(createHash('sha256').update(read('crewreturn.wasm')).digest('hex'), sample.wasmHash);
  assert.equal(JSON.parse(read('invoice.json')).txHash, sample.tx.find((t) => t.id === 'booking').hash);
  for (const key of ['pilot', 'split', 'crew']) {
    const e = JSON.parse(read(key + '.json'));
    assert.equal(e.contract, sample.contract);
    const failed = e.tx.find((t) => t.id === 'short');
    if (!failed) {
      assert.equal(key, 'crew');
      continue;
    }
    assert.deepEqual(e.snapshots.initial.units, e.snapshots.rollback.units);
    const result = S.xdr.TransactionResult.fromXdr(failed.resultXdr, 'base64').result;
    assert.equal(result.results[2].tr.paymentResult.type, 'paymentUnderfunded');
  }
});
