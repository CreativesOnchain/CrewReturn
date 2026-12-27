// Read-only verifier. Only public receipt fields are used. All lookups are
// against fixed Stellar Testnet endpoints, never URLs from imported records.
import {
  S,
  NET,
  USDC,
  HZ,
  participants,
  crew,
  network,
  inspect,
  request,
  confirmedReceipt,
  hex,
  json,
  check,
  cents,
  validate,
  total,
  dues,
  token,
  returnOf,
} from './network.mjs';
import { share } from './booking.mjs';

const WASM = 'c1a2d1981ec3d350433c1615acd00708b8062882c116d525f6ba83124248cbfc';
const { xdr, StrKey, scValToNative } = S;
const equal = (actual, expected, reason) => check(String(actual) === String(expected), reason);
const members = (e) => crew.map((r) => e.accounts[r]);
const plain = (n) => String(n / 10000000n) + '.' + String(n % 10000000n).padStart(7, '0');
const sum = (ns) => ns.reduce((a, b) => a + b, 0n);
const zeros = [0n, 0n, 0n];
const unavailable = (reason) => Object.assign(new Error(reason), { unavailable: true });
// Multi-device sessions keep signatures on their owners' devices. This input
// adapter reads only the public booking and the merged transaction index.
export function crewReceipt({ e, proof }) {
  const stages = [
    'setup',
    'funding',
    'register',
    'checkout',
    'refund',
    'collect',
    'pay0',
    'pay1',
    'pay2',
  ];
  const alias = { checkout: 'booking', collect: 'sweep' };
  const tx = stages.map((stage) => {
    const row = proof[stage];
    check(row, 'Missing ' + stage + ' receipt from the other device');
    return { id: alias[stage] || stage, hash: row.hash, ledger: row.ledger, status: 'SUCCESS' };
  });
  return { version: 1, network: 'TESTNET', ...e, tx };
}
async function read(promise) {
  try {
    return await promise;
  } catch (error) {
    throw unavailable('Testnet lookup unavailable. ' + error.message.slice(0, 140));
  }
}

// Shared by the portable and hosted receipt readers. Never post the file.
export async function readReceiptFile(file) {
  check(file && file.size <= 128 * 1024, 'Choose a public JSON receipt under 128 KB.');
  const text = await file.text();
  check(!/\bS[A-Z2-7]{55}\b/.test(text), 'Only public receipts are supported.');
  const receipt = JSON.parse(text);
  validateReceipt(receipt);
  return receipt;
}

export function validateReceipt(e) {
  check(e.network === 'TESTNET' && e.version === 1, 'Expected a Testnet receipt');
  validate(e.plan);
  const keys = ['sponsor', ...participants].map((role) => e.accounts[role]);
  check(
    keys.every((k) => StrKey.isValidEd25519PublicKey(k)) && new Set(keys).size === 6,
    'Account roles are invalid or repeated',
  );
  check(
    e.asset.code === 'USDC' && e.asset.issuer === USDC && e.asset.contract === token(e).contractId(NET),
    'Wrong Testnet USDC issuer or asset contract',
  );
  check(
    StrKey.isValidContract(e.contract) && (!e.wasmHash || e.wasmHash === WASM),
    'Unexpected contract or Wasm',
  );
  check(e.memo === 'CR-' + e.accounts.group.slice(1, 13), 'Incorrect booking reference');
  check(Number.isSafeInteger(e.expiry) && e.expiry > 0, 'Missing allowance deadline');
  check(Array.isArray(e.tx) && e.tx.length <= 24, 'Invalid transaction list');
  const ids = e.tx.map((t) => t.id);
  check(
    new Set(ids).size === ids.length && new Set(e.tx.map((t) => t.hash)).size === ids.length,
    'Repeated transaction or stage',
  );
  for (const t of e.tx) {
    check(
      /^[a-f0-9]{64}$/.test(t.hash) && Number.isSafeInteger(t.ledger) && t.ledger > 0,
      'Invalid transaction hash or ledger',
    );
    check(t.status === (t.id === 'short' ? 'FAILED' : 'SUCCESS'), 'Incorrect stage result');
  }
  const combined = ids.includes('funding');
  const required = ['setup', combined ? 'funding' : 'seed'];
  if (ids.includes('upload') || ids.includes('deploy')) required.push('upload', 'deploy');
  if (ids.includes('reserve')) required.push('reserve');
  required.push('register');
  if (!combined) {
    if (ids.includes('short')) required.push('short');
    required.push('topup');
  }
  required.push('booking');
  const parts = ids.includes('refund-1') ? ['-1', '-2'] : [''];
  for (const part of parts) {
    required.push('refund' + part, 'sweep' + part);
    // A recipient may retry after the others. Preserve the supplied order
    // within each sweep. checkReturns checks every recipient and amount.
    const payouts = [0, 1, 2].map((i) => 'pay' + i + part);
    required.push(...ids.filter((id) => payouts.includes(id)));
  }
  check(
    ids.length === required.length && required.every((id, i) => ids[i] === id),
    'Incomplete or reordered payment history',
  );
  // Each declared ledger is matched to the live envelope before we accept
  // the receipt. Payouts can share a ledger or arrive in any index order.
  let latest = 0,
    swept = 0;
  for (const { id, ledger } of e.tx) {
    check(ledger >= (id.startsWith('pay') ? swept : latest), 'Transactions out of sequence');
    if (id.startsWith('sweep')) swept = ledger;
    latest = Math.max(latest, ledger);
  }
  return parts;
}

export function verifySigners(e, account) {
  const { signers, thresholds: t } = account;
  const active = signers.filter((s) => s.weight !== 0);
  check(
    account.id === e.accounts.group &&
      t.low_threshold === 3 &&
      t.med_threshold === 3 &&
      t.high_threshold === 3,
    'Group thresholds differ',
  );
  check(
    active.length === 3 && members(e).every((k) => active.some((s) => s.key === k && s.weight === 1)),
    'The active signer set has changed',
  );
}

export function verifyState(e, state) {
  const d = e.plan.deposits;
  const expected = {
    members: members(e),
    token: e.asset.contract,
    deposits: d.map(cents),
    expiry: e.expiry,
    received: cents(e.plan.refund),
    paid: share(cents(e.plan.refund), d),
    owed: zeros,
  };
  for (const key of Object.keys(expected)) {
    const v = expected[key];
    if (Array.isArray(v)) check(Array.isArray(state[key]) && state[key].length === 3, 'Missing ' + key);
    equal(state[key], v, 'Contract record mismatch for ' + key);
  }
}

async function envelope(t) {
  const { tx, ...r } = await confirmedReceipt(t.hash);
  check(r.status === t.status && r.ledger === t.ledger, t.id + ' ledger or result differs');
  if (t.resultXdr) equal(r.resultXdr, t.resultXdr, t.id + ' result XDR differs');
  if (t.at) equal(new Date(r.createdAt * 1000).toISOString(), t.at, t.id + ' ledger time differs');
  return { tx, r };
}

function tokenEvent(e, r, kind, from, to, value) {
  if (!r.resultMetaXdr) throw unavailable('Transfer event metadata is no longer available');
  const events = xdr.TransactionMeta.fromXdr(r.resultMetaXdr, 'base64').value.operations[0].events;
  const matches = events.filter((event) => {
    if (!event.contractId || StrKey.encodeContract(event.contractId.value) !== e.asset.contract)
      return false;
    const body = event.body.v0;
    const [name, a, b] = body.topics.map((v) => scValToNative(v));
    return name === kind && a === from && b === to && String(scValToNative(body.data)) === String(value);
  });
  check(matches.length === 1, 'Expected exactly one USDC ' + kind + ' event');
}
function invocation(e, tx, name, args) {
  const fn = tx.operations[0].func?.invokeContract;
  check(
    tx.operations.length === 1 &&
      fn &&
      S.Address.fromScAddress(fn.contractAddress).toString() === e.contract &&
      fn.functionName.toString() === name,
    'Wrong contract invocation for ' + name,
  );
  check(fn.args.length === args.length, 'Wrong argument count');
  args.forEach((arg, i) => equal(scValToNative(fn.args[i]), arg, name + ' argument ' + i + ' differs'));
}
function usdc(asset) {
  check(asset.code === 'USDC' && asset.issuer === USDC, 'Unexpected payment asset');
}
function payment(tx, op, from, to, n) {
  check(
    op.type === 'payment' && (op.source || tx.source) === from && op.destination === to,
    'Unexpected payment route',
  );
  usdc(op.asset);
  equal(op.amount, plain(n), 'Unexpected payment amount');
}
function signed(e, tx) {
  check(
    tx.signatures.length === 3 &&
      members(e).every((k) =>
        tx.signatures.some((sig) => S.Keypair.fromPublicKey(k).verify(tx.hash(), sig.signature.value)),
      ),
    'Missing crew signature',
  );
}
function memo(tx, text) {
  check(
    tx.memo.type === 'text' && new TextDecoder().decode(tx.memo.value) === text,
    'Wrong invoice memo',
  );
}

function checkInvoice(e, records) {
  const a = e.accounts,
    amount = dues(e.plan).map(cents);
  const setup = records.setup.tx.operations;
  check(
    setup.length === 15 && setup[4].destination === a.group && setup[4].type === 'createAccount',
    'Booking account was not created in the setup',
  );
  members(e).forEach((m, i) => {
    const op = setup[11 + i];
    check(
      op.source === a.group && op.signer.ed25519PublicKey === m && op.signer.weight === 1,
      'Unexpected group key',
    );
  });
  const lock = setup[14];
  check(
    lock.source === a.group &&
      lock.masterWeight === 0 &&
      lock.lowThreshold === 3 &&
      lock.medThreshold === 3 &&
      lock.highThreshold === 3,
    'Incorrect group lock',
  );
  if (records.reserve) {
    const ops = records.reserve.tx.operations;
    check(
      ops.length === 1 && ops[0].destination === a.group && ops[0].asset.isNative(),
      'Unexpected reserve recipient',
    );
  }
  const seed = (records.seed || records.funding).tx;
  check(
    seed.operations.length === (records.funding ? 5 : 4) &&
      seed.operations[0].destination === a.sponsor &&
      seed.operations[0].type === 'pathPaymentStrictReceive',
    'Incorrect test funding',
  );
  usdc(seed.operations[0].destAsset);
  equal(seed.operations[0].destAmount, plain(sum(amount)), 'Incorrect funding amount');
  amount.forEach((n, i) =>
    payment(seed, seed.operations[i + 1], a.sponsor, members(e)[i], n - (i === 2 ? cents(1) : 0n)),
  );
  const top = (records.topup || records.funding).tx;
  if (records.topup) check(top.operations.length === 1, 'Unexpected top-up operations');
  payment(top, top.operations.at(-1), a.sponsor, a.chi, cents(1));
  // Snapshots are secondary evidence. The signed envelopes, transaction
  // result and transfer events above/below establish the payment history.
  const seeded = [...amount, 0n, 0n];
  if (!records.funding) seeded[2] -= cents(1);
  for (const name of ['initial', 'rollback']) {
    if (e.snapshots?.[name])
      equal(e.snapshots[name].units, seeded, 'Inconsistent ' + name + ' snapshot');
  }
  if (e.snapshots?.paid)
    equal(e.snapshots.paid.units, [...zeros, sum(amount), 0n], 'Inconsistent payment snapshot');
  for (const id of records.short ? ['short', 'booking'] : ['booking']) {
    const { tx, r } = records[id];
    signed(e, tx);
    memo(tx, e.memo);
    check(tx.operations.length === 4, 'Not a four-operation booking');
    amount.forEach((n, i) => payment(tx, tx.operations[i], members(e)[i], a.group, n));
    payment(tx, tx.operations[3], a.group, a.studio, sum(amount));
    if (id === 'short') {
      const failure = xdr.TransactionResult.fromXdr(r.resultXdr, 'base64').result;
      check(
        failure.type === 'txFailed' && failure.results[2].tr.paymentResult.type === 'paymentUnderfunded',
        'Expected the third contribution to fail for insufficient funds',
      );
    }
  }
}

function checkReturns(e, records, parts) {
  const a = e.accounts,
    d = e.plan.deposits;
  const reg = records.register;
  signed(e, reg.tx);
  invocation(e, reg.tx, 'register', [a.group, e.asset.contract, members(e), d.map(cents), e.expiry]);
  tokenEvent(e, reg.r, 'approve', a.group, e.contract, [cents(total(d)), e.expiry]);
  let received = 0n,
    paid = zeros;
  for (const part of parts) {
    const { tx } = records['refund' + part];
    memo(tx, 'BACK-' + e.memo);
    check(tx.operations.length === 1, 'Expected one studio refund');
    const n = BigInt(tx.operations[0].amount.replace('.', ''));
    payment(tx, tx.operations[0], a.studio, a.group, n);
    const sweep = records['sweep' + part];
    check(sweep.r.ledger <= e.expiry, 'Sweep is past the approval window');
    invocation(e, sweep.tx, 'sweep', [a.group]);
    tokenEvent(e, sweep.r, 'transfer', a.group, e.contract, n);
    equal(returnOf(sweep.r), n, 'Incorrect collection');
    received += n;
    const due = share(received, d);
    if (part === '-1' && e.snapshots?.first) {
      equal(
        e.snapshots.first.units,
        [...due, cents(total(dues(e.plan))) - received, 0n],
        'Incorrect first installment',
      );
    }
    due.forEach((v, i) => {
      const payout = records['pay' + i + part],
        delta = v - paid[i];
      if (delta === 0n && !payout) return;
      check(payout && delta > 0n, 'Missing or extra claim');
      invocation(e, payout.tx, 'pay', [a.group, i]);
      tokenEvent(e, payout.r, 'transfer', e.contract, members(e)[i], delta);
      equal(returnOf(payout.r), delta, 'Wrong claim amount');
    });
    paid = due;
  }
  equal(received, cents(e.plan.refund), 'Refund total differs');
}

async function balances(e) {
  const keys = participants.map((m) =>
    xdr.LedgerKey.trustline(
      new xdr.LedgerKeyTrustLine({
        accountId: S.Keypair.fromPublicKey(e.accounts[m]).xdrPublicKey(),
        asset: token(e).toTrustLineXDRObject(),
      }),
    ).toXdr('base64'),
  );
  const contract = new S.Contract(e.contract).getFootprint().toXdr('base64');
  const data = await read(request('getLedgerEntries', { keys: [...keys, contract] }));
  const entry = (key) => {
    const row = data.entries.find((row) => row.key === key);
    if (!row) throw unavailable('A trustline or contract entry is missing or archived');
    return xdr.LedgerEntryData.fromXdr(row.xdr, 'base64').value;
  };
  equal(hex(entry(contract).val.instance.executable.wasmHash.value), WASM, 'Wrong deployed Wasm');
  const expected = [
    ...share(cents(e.plan.refund), e.plan.deposits),
    cents(total(dues(e.plan)) - e.plan.refund),
    0n,
  ];
  keys.forEach((k, i) =>
    equal(entry(k).balance, expected[i], participants[i] + ' current balance changed'),
  );
  if (e.snapshots?.final) equal(e.snapshots.final.units, expected, 'Recorded final balances differ');
  return data.latestLedger;
}

// Read the amounts and fee payers from the checked envelopes. RPC replies
// finish concurrently, so use receipt order rather than object insertion order.
function settlement(stages, records) {
  const transfer = ({ tx, r }, i) => {
    const units = BigInt(tx.operations[i].amount.replace('.', ''));
    check(units % cents(1) === 0n, 'Expected a whole-cent studio payment');
    return { amount: Number(units / cents(1)), hash: r.txHash, ledger: r.ledger };
  };
  const booking = records.booking.tx;
  const payment = booking.operations[3];
  const invoice = {
    ...transfer(records.booking, 3),
    memo: new TextDecoder().decode(booking.memo.value),
    from: payment.source || booking.source,
    to: payment.destination,
  };
  const collectors = new Set(),
    payoutSources = [],
    refunds = [];
  for (const { id } of stages) {
    const entry = records[id];
    if (id.startsWith('sweep')) collectors.add(entry.tx.source);
    if (id.startsWith('pay')) payoutSources.push(entry.tx.source);
    if (id.startsWith('refund')) refunds.push(transfer(entry, 0));
  }
  return {
    collector: collectors.size === 1 ? [...collectors][0] : null,
    payoutSources,
    invoice,
    refunds,
  };
}

export async function verify(e, progress = () => {}) {
  const checks = [];
  let ledger = 0,
    label = 'Receipt';
  const pass = (detail) => checks.push({ label, ok: true, detail });
  try {
    if (e?.e && e.proof) e = crewReceipt(e);
    const parts = validateReceipt(e);
    pass('Three distinct contributors and a Testnet USDC invoice');
    label = 'Network and transaction history';
    await read(network());
    const records = {};
    let index = 0,
      done = 0;
    async function worker() {
      while (index < e.tx.length) {
        const t = e.tx[index++];
        records[t.id] = await envelope(t);
        progress(++done, e.tx.length);
      }
    }
    await Promise.all(Array.from({ length: 4 }, worker));
    for (const t of e.tx) {
      const { tx } = records[t.id];
      const role = ['register', 'booking', 'short'].includes(t.id)
        ? 'group'
        : t.id.startsWith('refund')
          ? 'studio'
          : 'sponsor';
      // Any fee payer can invoke these two methods. Actual recipients are
      // checked against the USDC transfer events and immutable registration.
      if (!/^(pay|sweep)/.test(t.id)) equal(tx.source, e.accounts[role], t.id + ' source differs');
    }
    if (records.deploy) {
      if (!records.deploy.r.resultMetaXdr || !records.upload.r.resultMetaXdr)
        throw unavailable('Deployment metadata expired');
      equal(returnOf(records.deploy.r), e.contract, 'Deployment ID differs');
      equal(hex(returnOf(records.upload.r)), WASM, 'Uploaded Wasm differs');
    }
    pass(done + ' transaction hashes, sources and results verified');
    label = 'Three signatures and one studio payment';
    if (records.funding) {
      // Separate-device bookings commit a custom split in round one. The
      // original default agreement predates that memo and remains readable.
      const { setupMemo } = await import('./crew-protocol.mjs');
      const expected = setupMemo(e.plan);
      const actual = records.setup.tx.memo;
      check(
        expected
          ? actual.type === 'hash' && hex(actual.value) === hex(expected.value)
          : actual.type === 'none',
        'The setup agreement differs from the crew split',
      );
    }
    checkInvoice(e, records);
    pass(
      records.short
        ? 'Underfunded checkout failed. The funded invoice settled once.'
        : 'One complete four-operation payment',
    );
    label = 'Deposit returns';
    checkReturns(e, records, parts);
    const verified = settlement(e.tx, records);
    pass(
      parts.length === 1
        ? 'One return and all individual USDC transfers matched'
        : 'Two installments and all individual USDC transfers matched',
    );
    label = 'Group control';
    verifySigners(e, await read(json(HZ + '/accounts/' + e.accounts.group)));
    pass('All three crew signatures required. Master key disabled.');
    label = 'Contract and remaining claims';
    if (e.final) verifyState(e, e.final);
    verifyState(e, await read(inspect(e, 'status')));
    pass('Original deposit weights and recipients matched. Nothing outstanding.');
    label = 'Live balances and contract code';
    ledger = await balances(e);
    pass('Five USDC balances and the deployed Wasm match');
    return { ok: true, checks, ledger, unavailable: false, settlement: verified };
  } catch (error) {
    checks.push({ label, ok: false, detail: error.message });
    return { ok: false, checks, ledger, unavailable: !!error.unavailable };
  }
}
