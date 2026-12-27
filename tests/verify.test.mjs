import test from 'node:test';
import assert from 'node:assert/strict';
import pilot from '../public/proof/pilot.json' with { type: 'json' };
import split from '../public/proof/split.json' with { type: 'json' };
import { verify, verifySigners, verifyState, validateReceipt, crewReceipt } from '../public/verify.mjs';

const copy = () => structuredClone(pilot);

test('both committed receipts have a complete, ordered sequence', () => {
  assert.deepEqual(validateReceipt(pilot), ['']);
  assert.deepEqual(validateReceipt(split), ['-1', '-2']);
});

test('fresh sessions may omit deployment, extra funding and deliberate failure', () => {
  const p = copy();
  p.tx = p.tx.filter((t) => !['upload', 'deploy', 'reserve', 'short'].includes(t.id));
  delete p.wasmHash;
  delete p.snapshots;
  delete p.simulations;
  delete p.final;
  assert.deepEqual(validateReceipt(p), ['']);
});

test('multi-device evidence requires both sets of receipts and omits device state', () => {
  const { accounts, plan, asset, contract, memo, expiry } = copy();
  const e = { accounts, plan, asset, contract, memo, expiry };
  const proof = {};
  // Exercise the index format only. No fixture is broadcast or compared to RPC.
  for (const [i, key] of [
    'setup',
    'funding',
    'register',
    'checkout',
    'refund',
    'collect',
    'pay0',
    'pay1',
    'pay2',
  ].entries()) {
    proof[key] = { hash: String(i).padStart(64, '0'), ledger: 100 + i };
  }
  const receipt = crewReceipt({ e, proof, otherDeviceState: 'private' });
  assert.deepEqual(validateReceipt(receipt), ['']);
  assert(!('otherDeviceState' in receipt));
  delete proof.collect;
  assert.throws(() => crewReceipt({ e, proof }), /Missing collect/);
});

for (const [name, mutate] of Object.entries({
  'wrong network': (p) => (p.network = 'PUBLIC'),
  'substituted asset': (p) => (p.asset.issuer = p.accounts.studio),
  'substituted asset contract': (p) => (p.asset.contract = p.contract),
  'repeated role': (p) => (p.accounts.group = p.accounts.ada),
  'substituted memo': (p) => (p.memo += '-X'),
  'duplicate hash': (p) => (p.tx[1].hash = p.tx[0].hash),
  'missing studio refund': (p) => (p.tx = p.tx.filter((t) => t.id !== 'refund')),
  'fictional success': (p) => (p.tx.find((t) => t.id === 'short').status = 'SUCCESS'),
  'reordered checkout': (p) => p.tx.reverse(),
  'wrong Wasm': (p) => (p.wasmHash = 'f'.repeat(64)),
  'over-refund': (p) => (p.plan.refund = 3001),
})) {
  test('rejects ' + name + ' before live queries', async () => {
    const receipt = copy();
    mutate(receipt);
    const result = await verify(receipt);
    assert.equal(result.ok, false);
    assert.equal(result.unavailable, false);
    assert.equal(result.checks.length, 1);
  });
}

test('live contract state must include all three paid amounts and no remaining claims', () => {
  const p = copy();
  verifyState(p, p.final);
  for (const key of ['members', 'deposits', 'paid', 'owed']) {
    const state = structuredClone(p.final);
    state[key][1] = '999';
    assert.throws(() => verifyState(p, state), /mismatch/);
  }
  const reverse = structuredClone(p.final);
  reverse.paid.reverse();
  assert.throws(() => verifyState(p, reverse), /paid/);
});

test('an additional active key or reduced threshold is a mismatch', () => {
  const p = copy();
  const account = {
    id: p.accounts.group,
    signers: p.final.members.map((key) => ({ key, weight: 1 })),
    thresholds: { low_threshold: 3, med_threshold: 3, high_threshold: 3 },
  };
  verifySigners(p, account);
  account.signers.push({ key: p.accounts.group, weight: 1 });
  assert.throws(() => verifySigners(p, account), /signer/);
  account.signers.pop();
  account.thresholds.med_threshold = 2;
  assert.throws(() => verifySigners(p, account), /threshold/);
});
