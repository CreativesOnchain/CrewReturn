/**
 * Recheck an actual Testnet invoice with Quittance's public, pinned verifier.
 * No keys, signatures or submissions. The independent code checks receipt data.
 * It does not run Quittance's website or represent a merchant's endorsement.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { stripTypeScriptTypes } from 'node:module';
import { posix } from 'node:path';
import vm from 'node:vm';
import { MuxedAccount, StrKey } from '@stellar/stellar-sdk';

const revision = '282c75ad933651a93b89a8412ab649b48714c739';
const entry = 'backend/src/services/payment-verification.ts';
const github = 'https://github.com/Quittance-Labs/Quittance0/blob/' + revision + '/' + entry;
const source = 'https://raw.githubusercontent.com/Quittance-Labs/Quittance0/' + revision + '/';
const sha256 = {
  'backend/src/utils/asset-helpers.ts':
    '4110861225cdc95e2572a04b9538d8db832b38fa850f732e4d1318cfaf2c4ca5',
  'backend/src/utils/safe-amount-compare.ts':
    'fd2a196a827b9008c7326613b9f362da1dc9dab1e2cb503eb3f46ea32e8e8c24',
  'backend/src/domain/invoice-settlement.ts':
    'a11de87b96c0faf708aef9f19c2f9172efed76ec24cca6cf30703cf71e626b97',
  'shared/verification.ts': '8f496c02691f5fc3e4a280c479db96dfe0fbc56b4ebc750133bd24e9979e6c3c',
  'backend/src/services/payment-verification.ts':
    'b9e52e69a9aaf7a54846abca0aba14666d9e14bcb0027685163cbd99f5f46220',
  'backend/src/utils/verify-amount-tolerance.ts':
    'e66636036b863f0808df6321abd3200f98bd7b4cc2ab18690796b69f13cc1da6',
  'shared/assets.ts': '8c8b532bc51f1f9c2789672d280dbf54e58828558adebec7331c875126c5f82a',
};
const horizon = 'https://horizon-testnet.stellar.org/transactions/';
const verdict = new URL('./verdict.json', import.meta.url);

async function get(url) {
  for (let attempt = 0; ; ++attempt) {
    try {
      const result = await fetch(url, { signal: AbortSignal.timeout(18000), redirect: 'error' });
      if (!result.ok) throw new Error('HTTP ' + result.status);
      return await result.text();
    } catch (e) {
      if (attempt >= 2) throw new Error(url + ' ' + (e.cause?.message || e.message));
      await new Promise((resolve) => setTimeout(resolve, 750 * (attempt + 1)));
    }
  }
}

async function loadVerifier() {
  assert(vm.SourceTextModule, 'Use node --experimental-vm-modules checks/quittance.mjs');
  // Check the reviewed module graph before compiling. Do not discover or
  // download other dependencies at runtime. Node strips TypeScript types only.
  const sources = await Promise.all(
    Object.entries(sha256).map(async ([id, expected]) => {
      const text = await get(source + id);
      assert.equal(createHash('sha256').update(text).digest('hex'), expected, id + ' content changed');
      return [id, text];
    }),
  );
  const context = vm.createContext({}, { codeGeneration: { strings: false, wasm: false } });
  const modules = new Map(
    sources.map(([identifier, text]) => [
      identifier,
      new vm.SourceTextModule(stripTypeScriptTypes(text), { context, identifier }),
    ]),
  );
  const sdk = new vm.SyntheticModule(
    ['StrKey', 'MuxedAccount'],
    function () {
      this.setExport('StrKey', StrKey);
      this.setExport('MuxedAccount', MuxedAccount);
    },
    { context },
  );
  const root = modules.get(entry);
  await root.link((spec, parent) => {
    if (spec === '@stellar/stellar-sdk') return sdk;
    const id = posix.join(posix.dirname(parent.identifier), spec) + '.ts';
    assert(modules.has(id), 'Unpinned import ' + id);
    return modules.get(id);
  });
  await root.evaluate({ timeout: 3000 });
  return root.namespace.verifyHorizonPayment;
}

async function check({ txHash, expected, group }) {
  assert(/^[0-9a-f]{64}$/.test(txHash), 'Expected a transaction hash');
  assert(expected.network === 'TESTNET' && expected.memo, 'Expected a Testnet invoice with text memo');
  for (const addr of [expected.destination, group, expected.assetIssuer]) {
    assert(StrKey.isValidEd25519PublicKey(addr), 'Expected classic Stellar addresses');
  }
  const url = horizon + txHash;
  const [verify, transaction, page] = await Promise.all([
    loadVerifier(),
    get(url).then(JSON.parse),
    get(url + '/operations?limit=100&order=asc').then(JSON.parse),
  ]);
  const operations = page._embedded.records;
  assert(transaction.hash === txHash && transaction.successful, 'Missing or failed transaction');
  assert.equal(operations.length, transaction.operation_count, 'Incomplete operation data');
  assert(operations.every((op) => op.transaction_successful && op.transaction_hash === txHash));
  const result = verify({ txHash, expected, transaction, operations, network: 'TESTNET' });
  assert(result.ok, 'Quittance rejected this invoice: ' + result.code);
  assert.equal(result.value.from, group, 'Wrong paying account for returns');
  assert.equal(operations.length, 4, 'Expected three contributions and one studio payment');
  assert(
    operations.every(
      (op) =>
        op.type === 'payment' &&
        op.asset_code === expected.assetCode &&
        op.asset_issuer === expected.assetIssuer,
    ),
    'Unexpected operation or asset',
  );
  const incoming = operations.slice(0, 3);
  const outgoing = operations[3];
  assert.equal(new Set(incoming.map((op) => op.from)).size, 3, 'Expected three distinct contributors');
  assert(
    incoming.every((op) => op.to === group && op.from !== group && op.from !== expected.destination),
  );
  assert(outgoing.from === group && outgoing.to === expected.destination);
  const units = (op) => {
    assert(/^\d+\.\d{7}$/.test(op.amount), 'Expected a Horizon amount');
    return BigInt(op.amount.replace('.', ''));
  };
  assert.equal(
    incoming.reduce((sum, op) => sum + units(op), 0n),
    units(outgoing),
  );
  return {
    scope:
      'Testnet Horizon data checked locally by the pinned Quittance verifier. No merchant integration or endorsement.',
    verifier: github,
    txHash,
    expected,
    group,
    ledger: transaction.ledger,
    settledAt: transaction.created_at,
    operations: url + '/operations',
    contributions: incoming.map((op) => op.amount),
    singleStudioPayment: result.value.amount,
    invoiceAcceptedByVerifier: true,
  };
}

async function main() {
  const args = process.argv.slice(2);
  const save = args.at(-1) === '--record';
  if (save) args.pop();
  let request;
  if (args.length === 0) {
    request = JSON.parse(await readFile(verdict, 'utf8'));
  } else {
    assert.equal(args.length, 7, 'Provide HASH MERCHANT_G MEMO AMOUNT CODE ISSUER_G GROUP_G [--record]');
    const [txHash, destination, memo, amount, assetCode, assetIssuer, group] = args;
    request = {
      txHash,
      expected: { destination, memo, amount, assetCode, assetIssuer, network: 'TESTNET' },
      group,
    };
  }
  const checked = await check(request);
  if (args.length === 0) assert.deepEqual(checked, request, 'Recorded receipt differs from Horizon');
  const json = JSON.stringify(checked, null, 2);
  if (save) await writeFile(verdict, json + '\n');
  console.log(json);
}

main().catch((error) => {
  console.error('Receipt check failed: ' + error.message);
  process.exitCode = 1;
});
