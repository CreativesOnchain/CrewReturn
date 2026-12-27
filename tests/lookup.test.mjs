import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  S,
  NET,
  hex,
  crew,
  checkoutOps,
  registerOp,
  token,
  call,
  addr,
  u32,
} from '../public/network.mjs';
import { setupOps, seedOps } from '../public/booking.mjs';
import { checkoutDetails, lookupReceipt } from '../public/lookup.mjs';
import pilot from '../public/proof/pilot.json' with { type: 'json' };

// These offline fixtures exercise parsing and rejection only. A real success
// must come from live verification, covered by the opt-in Testnet cases below.
function fixture(source, operations, memo) {
  const builder = new S.TransactionBuilder(new S.Account(source, '0'), {
    fee: '10000',
    networkPassphrase: NET,
  });
  for (const op of operations) builder.addOperation(op);
  if (memo) builder.addMemo(S.Memo.text(memo));
  return builder.setTimeout(0).build();
}
const a = pilot.accounts;
const checkout = () => fixture(a.group, checkoutOps(pilot), pilot.memo);

test('reject malformed references before making any ledger requests', async (t) => {
  const request = t.mock.method(globalThis, 'fetch', () => {
    throw Error('Unexpected network request');
  });
  for (const bad of [
    null,
    {},
    'a'.repeat(63),
    '!'.repeat(64),
    'a'.repeat(65),
    a.ada,
    'https://example.org',
  ]) {
    await assert.rejects(lookupReceipt(bad), /64-character/);
  }
  assert.equal(request.mock.callCount(), 0);
});

test('recover custom contributions from a four-operation envelope without rounding', () => {
  const e = structuredClone(pilot);
  e.plan.rent = [3, 400, 0];
  e.plan.deposits = [1001, 1505, 2];
  const tx = fixture(a.group, checkoutOps(e), e.memo);
  const decoded = S.TransactionBuilder.fromXDR(tx.toXDR(), NET);
  assert.deepEqual(checkoutDetails(decoded), {
    group: a.group,
    studio: a.studio,
    memo: e.memo,
    members: crew.map((k) => a[k]),
    amounts: [1004, 1905, 2],
  });
});

test('reject an unrelated text memo', () => {
  const tx = fixture(a.group, checkoutOps(pilot), 'OTHER');
  assert.throws(() => checkoutDetails(tx), /studio payment/);
});
for (const [name, change] of Object.entries({
  'wrong asset issuer': (tx) => {
    tx.operations[0].asset = new S.Asset('USDC', a.studio);
  },
  'repeated contributor': (tx) => {
    tx.operations[1].source = a.ada;
  },
  'repeated studio address': (tx) => {
    tx.operations[3].destination = a.ben;
  },
  'missing studio payment': (tx) => {
    tx.operations.pop();
  },
  'wrong studio total': (tx) => {
    tx.operations[3].amount = '99.9900000';
  },
  'sub-cent contribution': (tx) => {
    tx.operations[0].amount = '50.0000001';
  },
})) {
  test('reject ' + name, () => {
    const tx = checkout();
    change(tx);
    assert.throws(() => checkoutDetails(tx), /studio payment|whole-cent/);
  });
}

function mockHistory(
  t,
  { wrongContract = false, failed = false, noRefund = false, noPayout = false } = {},
) {
  const booking = checkout(),
    hash = hex(booking.hash());
  const plan = wrongContract ? { ...pilot, contract: pilot.asset.contract } : pilot;
  const pmt = (destination, amount) => S.Operation.payment({ asset: token(pilot), destination, amount });
  const txs = [
    fixture(a.sponsor, setupOps(pilot)),
    fixture(a.sponsor, seedOps(pilot)),
    fixture(a.group, [registerOp(plan)]),
    fixture(a.sponsor, [pmt(a.chi, '0.01')]),
    booking,
  ];
  if (!noRefund) {
    txs.push(fixture(a.studio, [pmt(a.group, '24')], 'BACK-' + pilot.memo));
    txs.push(fixture(a.sponsor, [call(pilot.contract, 'sweep', addr(a.group))]));
    for (let i = 0; i < (noPayout ? 2 : 3); i++) {
      txs.push(fixture(a.sponsor, [call(pilot.contract, 'pay', addr(a.group), u32(i))]));
    }
  }
  const records = txs.map((tx, i) => ({
    ledger: i + 1,
    hash: hex(tx.hash()),
    successful: true,
    envelope_xdr: tx.toXDR(),
    paging_token: String(i + 1),
  }));
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (options.body) {
      const { method } = JSON.parse(options.body);
      if (method === 'getNetwork')
        return Response.json({ result: { passphrase: 'unverified network' } });
      assert.equal(method, 'getTransaction');
      return Response.json({
        result: {
          txHash: hash,
          ledger: 5,
          envelopeXdr: booking.toXDR(),
          status: failed ? 'FAILED' : 'SUCCESS',
        },
      });
    }
    return Response.json({ _embedded: { records } });
  });
  return ' ' + hash.toUpperCase() + ' ';
}

for (const [flag, reason] of [
  ['failed', /transaction failed/],
  ['noRefund', /No studio return/],
  ['wrongContract', /No CrewReturn agreement/],
  ['noPayout', /not fully settled/],
]) {
  test('do not issue a receipt for ' + flag, async (t) => {
    const hash = mockHistory(t, { [flag]: true });
    await assert.rejects(lookupReceipt(hash), reason);
  });
}

test('a complete discovery index cannot bypass the independent live verifier', async (t) => {
  const hash = mockHistory(t);
  await assert.rejects(
    lookupReceipt(hash),
    (err) => err.unavailable === true && /Testnet required/.test(err.message),
  );
});

// Set CREWRETURN_LIVE=1 for a read-only lookup against all five public examples.
if (process.env.CREWRETURN_LIVE === '1') {
  test('reject a failed checkout and a successful studio return used as a booking hash', async () => {
    const id = (stage) => pilot.tx.find((row) => row.id === stage).hash;
    await assert.rejects(lookupReceipt(id('short')), /transaction failed/);
    await assert.rejects(lookupReceipt(id('refund')), /studio payment hash/);
  });
  for (const path of [
    'public/proof/pilot',
    'public/proof/split',
    'public/proof/crew',
    'docs/browser-crew',
    'public/proof/overtime',
  ]) {
    test('recover a real booking by hash only — ' + path, async () => {
      const file = new URL('../' + path + '.json', import.meta.url);
      const example = JSON.parse(await readFile(file, 'utf8'));
      const reference = example.tx.find((t) => t.id === 'booking').hash;
      const { receipt, verdict } = await lookupReceipt(reference);
      assert.equal(verdict.ok, true);
      assert.equal(receipt.reconstructed, true);
      assert.deepEqual(receipt.plan, example.plan);
      assert.deepEqual(receipt.accounts, example.accounts);
      const ids = (rows) => rows.map((t) => [t.id, t.hash]);
      assert.deepEqual(
        ids(receipt.tx),
        ids(example.tx.filter((t) => !['reserve', 'upload', 'deploy'].includes(t.id))),
      );
    });
  }
}
