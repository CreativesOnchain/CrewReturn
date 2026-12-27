import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readReceiptFile, verify } from '../public/verify.mjs';

const file = (raw) => new File([raw], 'receipt.json', { type: 'application/json' });
const saved = (key) => file(readFileSync(new URL('../public/proof/' + key + '.json', import.meta.url)));

test('receipt picker accepts all five public receipt files', async () => {
  for (const [key, n] of [
    ['pilot', 14],
    ['split', 16],
    ['crew', 9],
    ['browser', 9],
    ['overtime', 9],
  ]) {
    assert.equal((await readReceiptFile(saved(key))).tx.length, n);
  }
});
test('invalid files are rejected before network checks', async () => {
  await assert.rejects(readReceiptFile(file('x'.repeat(131073))), /128 KB/);
  await assert.rejects(readReceiptFile(file('not a receipt')), SyntaxError);
  await assert.rejects(readReceiptFile(file(JSON.stringify({ network: 'MAINNET' }))), /Testnet/);
});
test(
  'saved independent signer receipt passes the live read-only file check',
  { skip: process.env.CREW_FILE_LIVE !== 'yes', timeout: 150000 },
  async () => {
    const receipt = await readReceiptFile(saved('crew'));
    const result = await verify(receipt);
    assert(result.ok, JSON.stringify(result));
    assert.equal(result.checks.length, 7);
    console.log('All seven saved-file checks passed at ledger', result.ledger);
  },
);
