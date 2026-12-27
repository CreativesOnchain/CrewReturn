import test from 'node:test';
import assert from 'node:assert/strict';
import pilot from '../public/proof/pilot.json' with { type: 'json' };
import split from '../public/proof/split.json' with { type: 'json' };
import { verify, verifySigners, verifyState, validateReceipt, crewReceipt } from '../public/verify.mjs';
import {
  S,
  NET,
  RPC,
  HZ,
  confirmedReceipt,
  checkoutOps,
  registerOp,
  token,
  cents,
  crew,
  call,
  addr,
  amount,
  u32,
  hex,
  decimal,
} from '../public/network.mjs';
import { start, setupOps, seedOps, share } from '../public/booking.mjs';
import { setupMemo } from '../public/crew-protocol.mjs';

const copy = () => structuredClone(pilot);

test('both committed receipts have a complete, ordered sequence', () => {
  assert.deepEqual(validateReceipt(pilot), ['']);
  assert.deepEqual(validateReceipt(split), ['-1', '-2']);
});

test('payouts may be retried in any order inside their own sweep', () => {
  const p = structuredClone(split);
  const row = (key) => p.tx.find((t) => t.id === key);
  const first = row('pay0-1'),
    last = row('pay2-1');
  [first.id, last.id] = [last.id, first.id];
  assert.deepEqual(validateReceipt(p), ['-1', '-2']);
  [first.ledger, last.ledger] = [last.ledger, first.ledger];
  assert.deepEqual(validateReceipt(p), ['-1', '-2']);
  first.ledger = row('refund-2').ledger + 1;
  assert.throws(() => validateReceipt(p), /sequence/);
  first.ledger = row('sweep-1').ledger - 1;
  assert.throws(() => validateReceipt(p), /sequence/);
  first.id = 'pay1-1';
  assert.throws(() => validateReceipt(p), /Repeated/);
});

test('a payout from a different sweep cannot replace an earlier claim', () => {
  const p = structuredClone(split);
  const a = p.tx.find((t) => t.id === 'pay1-1'),
    b = p.tx.find((t) => t.id === 'pay1-2');
  [a.id, b.id] = [b.id, a.id];
  assert.throws(() => validateReceipt(p), /reordered/);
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
    assert(!('settlement' in result));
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

// These envelopes have expired time bounds and never leave the test process.
function fixtureTx(source, ops, memo, sequence = 100) {
  const builder = new S.TransactionBuilder(new S.Account(source, String(sequence)), {
    fee: '10000',
    networkPassphrase: NET,
  }).setTimebounds(1, 2);
  for (const op of ops) builder.addOperation(op);
  if (memo) builder.addMemo(typeof memo === 'string' ? S.Memo.text(memo) : memo);
  return builder.build();
}
const response = (body) => ({ ok: true, json: async () => body });

test('pruned RPC history uses only matching Testnet envelopes from Horizon', async (t) => {
  const tx = fixtureTx(pilot.accounts.group, checkoutOps(pilot), pilot.memo);
  const hash = hex(tx.hash());
  const row = {
    hash,
    successful: true,
    ledger: 101,
    envelope_xdr: tx.toXDR(),
    created_at: '2026-01-01T00:00:00Z',
    result_xdr: 'result',
    result_meta_xdr: 'meta',
  };
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    if (url === RPC) {
      assert.equal(JSON.parse(opts.body).method, 'getTransaction');
      return response({ result: { status: 'NOT_FOUND' } });
    }
    assert.equal(url, HZ + '/transactions/' + hash);
    return response(row);
  });
  const r = await confirmedReceipt(hash);
  assert.equal(r.status, 'SUCCESS');
  assert.equal(r.ledger, 101);
  assert.equal(r.tx.source, pilot.accounts.group);
  assert.equal(r.resultMetaXdr, 'meta');
  assert.equal(r.createdAt, Date.parse(row.created_at) / 1000);
  row.successful = false;
  assert.equal((await confirmedReceipt(hash)).status, 'FAILED');
  row.envelope_xdr = fixtureTx(pilot.accounts.group, checkoutOps(pilot), 'other').toXDR();
  await assert.rejects(confirmedReceipt(hash), /envelope hash mismatch/);
});

test('a history outage is unavailable, never a failed payment or a settlement', async (t) => {
  t.mock.method(globalThis, 'setTimeout', (callback) => queueMicrotask(callback));
  const fetch = t.mock.method(globalThis, 'fetch', async (url) => {
    if (url !== RPC) throw Error('Offline');
    return response({ result: { status: 'NOT_FOUND' } });
  });
  await assert.rejects(confirmedReceipt(pilot.tx[0].hash), { unavailable: true });
  fetch.mock.mockImplementation(async () => response({ error: 'Offline' }));
  const result = await verify(copy());
  assert.equal(result.ok, false);
  assert.equal(result.unavailable, true);
  assert(!('settlement' in result));
});

// Exercise the entire verifier offline with signed SDK envelopes. Ledger data,
// event metadata and the contract response are simulated locally.
function offlineBooking(t, parts, agreedRefund = 17) {
  const plan = {
    names: pilot.plan.names,
    rent: [2800, 700, 203],
    deposits: [10, 20, 30],
    refund: 17,
  };
  const { receipt: e, keys } = start(plan, pilot.contract);
  e.expiry = 120000;
  const a = e.accounts,
    members = crew.map((m) => a[m]);
  const history = new Map(),
    metadata = new Map();
  function add(id, source, ops, memo) {
    const ledger = 1000 + e.tx.length;
    const tx = fixtureTx(source, ops, memo, ledger);
    if (source === a.group) tx.sign(...crew.map((m) => S.Keypair.fromSecret(keys[m])));
    const hash = hex(tx.hash()),
      status = 'SUCCESS';
    e.tx.push({ id, hash, ledger, status });
    history.set(hash, { status, txHash: hash, ledger, envelopeXdr: tx.toXDR(), resultMetaXdr: id });
  }
  function event(id, from, to, value) {
    const approve = id === 'register';
    const entry = {
      contractId: { value: S.StrKey.decodeContract(e.asset.contract) },
      body: {
        v0: {
          topics: [S.xdr.ScVal.scvSymbol(approve ? 'approve' : 'transfer'), addr(from), addr(to)],
          data: approve ? S.xdr.ScVal.scvVec([amount(value), u32(e.expiry)]) : amount(value),
        },
      },
    };
    metadata.set(id, {
      value: {
        operations: [{ events: [entry] }],
        sorobanMeta: { returnValue: amount(value) },
      },
    });
  }
  const pay = (destination, n) =>
    S.Operation.payment({ destination, asset: token(e), amount: decimal(n) });
  add('setup', a.sponsor, setupOps(e), setupMemo({ ...plan, refund: agreedRefund }));
  add('funding', a.sponsor, [...seedOps(e), pay(a.chi, 1)]);
  add('register', a.group, [registerOp(e)]);
  event('register', a.group, e.contract, cents(60));
  add('booking', a.group, checkoutOps(e), e.memo);
  let paid = [0n, 0n, 0n],
    received = 0n;
  for (const [j, n] of parts.entries()) {
    const suffix = parts.length === 1 ? '' : '-' + (j + 1);
    add('refund' + suffix, a.studio, [pay(a.group, n)], 'BACK-' + e.memo);
    add('sweep' + suffix, members[j], [call(e.contract, 'sweep', addr(a.group))]);
    event('sweep' + suffix, a.group, e.contract, cents(n));
    received += cents(n);
    const due = share(received, plan.deposits);
    for (const i of [2, 0, 1]) {
      const id = 'pay' + i + suffix;
      add(id, members[i], [call(e.contract, 'pay', addr(a.group), u32(i))]);
      event(id, e.contract, members[i], due[i] - paid[i]);
    }
    paid = due;
  }
  const state = S.nativeToScVal({
    members,
    token: e.asset.contract,
    deposits: plan.deposits.map(cents),
    expiry: e.expiry,
    received,
    paid,
    owed: [0n, 0n, 0n],
  });
  const balances = [...paid, cents(3746), 0n];
  t.mock.method(S.xdr.TransactionMeta, 'fromXdr', (id) => metadata.get(id));
  t.mock.method(S.xdr.LedgerEntryData, 'fromXdr', (i) => {
    if (i === 'account') return { value: { seqNum: 1 } };
    if (i < 5) return { value: { balance: balances[i] } };
    const wasmHash = { value: Buffer.from(pilot.wasmHash, 'hex') };
    return { value: { val: { instance: { executable: { wasmHash } } } } };
  });
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    if (url === HZ + '/accounts/' + a.group)
      return response({
        id: a.group,
        signers: members.map((key) => ({ key, weight: 1 })),
        thresholds: { low_threshold: 3, med_threshold: 3, high_threshold: 3 },
      });
    assert.equal(url, RPC);
    const { method, params } = JSON.parse(opts.body);
    const rpc = (result) => response({ result });
    if (method === 'getNetwork') return rpc({ passphrase: NET });
    if (method === 'getTransaction') return rpc(history.get(params.hash));
    if (method === 'simulateTransaction') return rpc({ results: [{ xdr: state.toXdr('base64') }] });
    assert.equal(method, 'getLedgerEntries');
    const entries = params.keys.map((key, i) => ({
      key,
      xdr: params.keys.length === 1 ? 'account' : i,
    }));
    return rpc({ entries, latestLedger: 1234 });
  });
  return { e, metadata, balances };
}

test('custom multi-device receipts must match the first signing round', async (t) => {
  const { e } = offlineBooking(t, [17], 12);
  const mismatch = await verify(e);
  assert.match(mismatch.checks.at(-1).detail, /setup agreement/);
  assert(!('settlement' in mismatch));
});

for (const parts of [[17], [9, 8]]) {
  test('verified settlement from custom amounts and ' + parts.length + ' collector(s)', async (t) => {
    const { e, metadata, balances } = offlineBooking(t, parts);
    const result = await verify(e);
    assert(result.ok, JSON.stringify(result));
    const a = e.accounts;
    const payment = (row, amount) => ({ hash: row.hash, ledger: row.ledger, amount });
    assert.deepEqual(result.settlement, {
      invoice: { ...payment(e.tx[3], 3763), memo: e.memo, from: a.group, to: a.studio },
      refunds: e.tx.filter((r) => r.id.startsWith('refund')).map((r, i) => payment(r, parts[i])),
      collector: parts.length === 1 ? a.ada : null,
      payoutSources: parts.flatMap(() => [a.chi, a.ada, a.ben]),
    });
    balances[0] += 1n;
    const mismatch = await verify(e);
    assert.equal(mismatch.ok, false);
    assert(!('settlement' in mismatch));
    balances[0] -= 1n;
    metadata.get(e.tx.at(-1).id).value.operations[0].events = [];
    const missing = await verify(e);
    assert.match(missing.checks.at(-1).detail, /USDC transfer event/);
    assert(!('settlement' in missing));
  });
}
