import { readFileSync, writeFileSync, renameSync, mkdirSync, existsSync } from 'node:fs';
import { createHash, randomBytes } from 'node:crypto';
import {
  S,
  check,
  initial,
  inspect,
  crew,
  participants,
  request,
  hex,
  token,
} from '../public/network.mjs';
import { session, start } from '../public/booking.mjs';
import assert from 'node:assert/strict';
const { xdr } = S;
const mode = process.argv.includes('--split') ? 'split' : 'pilot';
mkdirSync('.local/receipts', { recursive: true });
const file = '.local/' + mode + '.json',
  proof = '.local/receipts/' + mode + '.json';
const json = (v) => JSON.stringify(v, (_, n) => (typeof n === 'bigint' ? n.toString() : n), 2) + '\n';
const save = (s) => {
  writeFileSync(file + '.tmp', json(s), { mode: 0o600 });
  renameSync(file + '.tmp', file);
  writeFileSync(proof, json(s.receipt));
};
const previous =
  mode === 'split'
    ? JSON.parse(
        readFileSync(
          existsSync('.local/receipts/pilot.json')
            ? '.local/receipts/pilot.json'
            : 'public/proof/pilot.json',
        ),
      )
    : null;
const s = existsSync(file) ? JSON.parse(readFileSync(file)) : start(initial(), previous?.contract);
const e = s.receipt;
const flow = session(s, save, (id, result) =>
  console.log(id, result?.hash || '…', result?.status || ''),
);
s.salt ??= randomBytes(32).toString('hex');
save(s);
const path = 'target/wasm32v1-none/release/crewreturn.wasm';
const wasm = readFileSync(process.argv.includes('--compiled') ? path : 'public/proof/crewreturn.wasm'),
  hash = createHash('sha256').update(wasm).digest();
if (e.wasmHash) assert.equal(e.wasmHash, hex(hash));
e.wasmHash = hex(hash);
if (previous) assert.equal(e.wasmHash, previous.wasmHash);
const getBalances = async () => {
  const keys = participants.map((m) =>
    xdr.LedgerKey.trustline(
      new xdr.LedgerKeyTrustLine({
        accountId: S.Keypair.fromPublicKey(e.accounts[m]).xdrPublicKey(),
        asset: token(e).toTrustLineXDRObject(),
      }),
    ).toXdr('base64'),
  );
  const data = await request('getLedgerEntries', { keys });
  return {
    ledger: data.latestLedger,
    units: keys.map((key) =>
      String(
        xdr.LedgerEntryData.fromXdr(data.entries.find((row) => row.key === key).xdr, 'base64').value
          .balance,
      ),
    ),
  };
};
async function snapshot(name, expected) {
  if (e.snapshots?.[name]) return;
  const result = await getBalances();
  console.log(name, result);
  assert.deepEqual(
    result.units,
    expected.map((n) => String(Math.round(n * 1e7))),
  );
  (e.snapshots ??= {})[name] = result;
  save(s);
}
await flow.initialize(previous ? null : { wasm, hash, salt: Buffer.from(s.salt, 'hex') });
await snapshot('initial', [50, 30, 19.99, 0, 0]);
await flow.fail();
await snapshot('rollback', [50, 30, 19.99, 0, 0]);
await flow.topup();
await flow.checkout();
await snapshot('paid', [0, 0, 0, 100, 0]);
console.log('invoice', e.accounts.studio, e.memo, e.accounts.group);
for (const [i, n] of (previous ? [900, 1500] : [2400]).entries()) {
  const part = previous ? '-' + (i + 1) : '';
  await flow.refund(n, part);
  await flow.distribute(part);
  if (previous && i === 0) await snapshot('first', [1.5, 3, 4.5, 91, 0]);
}
await snapshot('final', [4, 8, 12, 76, 0]);
await flow.refusals();
const status = await inspect(e, 'status');
assert.equal(status.received, 240000000n);
assert.deepEqual(status.owed, [0n, 0n, 0n]);
assert.deepEqual(status.paid, [40000000n, 80000000n, 120000000n]);
assert.deepEqual(
  status.members,
  crew.map((m) => e.accounts[m]),
);
assert.equal(status.token, e.asset.contract);
e.final = status;
e.complete = true;
save(s);
console.log('Public receipt saved in', proof);
console.log('PASSED', mode, e.contract);
