// Recover the checkout and its observed returns using a single public hash.
// Horizon only discovers transaction IDs. verify() separately checks every
// envelope, token transfer event, signer set and the live contract balances.
import { S, NET, HZ, USDC, crew, check, json, confirmedReceipt, total, cents } from './network.mjs';
import { verify } from './verify.mjs';
import { share } from './booking.mjs';

const CONTRACT = 'CBEH4C2QXKBOJMJ6CMJYEC6AWKS2LNYVDGHK36X423JSMNSUGXZT5HMW';
const asset = { code: 'USDC', issuer: USDC, contract: new S.Asset('USDC', USDC).contractId(NET) };
const wrong = 'Use the studio payment hash from a completed CrewReturn booking on Stellar Testnet.';
const pending =
  'The return has not fully settled or its records are still being indexed. Try again shortly.';
const memoOf = (tx) => (tx.memo?.type === 'text' ? new TextDecoder().decode(tx.memo.value) : '');
const usdc = (op) => op.type === 'payment' && op.asset?.code === 'USDC' && op.asset.issuer === USDC;

function toCents(n) {
  check(
    typeof n === 'bigint' && n > 0n && n <= cents(100000) && n % cents(1) === 0n,
    'Expected positive, whole-cent Testnet amounts.',
  );
  return Number(n / cents(1));
}
const paidCents = (op) => toCents(BigInt(op.amount.replace('.', '')));

// A dedicated booking account and fresh participants have short histories.
// Stop on overflow rather than returning an incomplete or ambiguous receipt.
async function history(key) {
  let page;
  try {
    page = await json(HZ + '/accounts/' + key + '/transactions?order=asc&limit=50&include_failed=true');
  } catch {
    throw Object.assign(Error('Testnet history unavailable. Check the network and retry.'), {
      unavailable: true,
    });
  }
  const rows = page._embedded.records;
  check(
    rows.length < 50,
    'This account has a longer history than the lookup supports. Use the saved receipt.',
  );
  return rows;
}

function callOf(tx, group) {
  const fn = tx.operations?.[0]?.func?.invokeContract;
  if (
    !fn ||
    tx.operations.length !== 1 ||
    S.Address.fromScAddress(fn.contractAddress).toString() !== CONTRACT ||
    S.scValToNative(fn.args[0]) !== group
  )
    return;
  return { name: fn.functionName.toString(), args: fn.args.map((v) => S.scValToNative(v)) };
}

export function checkoutDetails(tx) {
  const ops = tx.operations,
    group = tx.source,
    memo = memoOf(tx);
  check(ops?.length === 4 && memo === 'CR-' + group.slice(1, 13) && ops.every(usdc), wrong);
  const contributors = ops.slice(0, 3);
  const members = contributors.map((o) => o.source);
  const studio = ops[3].destination;
  check(
    contributors.every((o) => o.destination === group) &&
      (ops[3].source || group) === group &&
      [group, studio, ...members].every(
        (k) => typeof k === 'string' && S.StrKey.isValidEd25519PublicKey(k),
      ) &&
      new Set([...members, studio, group]).size === 5,
    wrong,
  );
  const amounts = contributors.map(paidCents);
  check(total(amounts) === paidCents(ops[3]), wrong);
  return { group, studio, memo, members, amounts };
}

export async function lookupReceipt(hash, progress = () => {}) {
  check(
    typeof hash === 'string' && /^[a-fA-F0-9]{64}$/.test(hash.trim()),
    'Paste a 64-character Stellar transaction hash.',
  );
  hash = hash.trim().toLowerCase();
  const booking = await confirmedReceipt(hash);
  check(booking.status === 'SUCCESS', 'That transaction failed. Use the successful studio payment.');
  const { group, studio, memo, members, amounts } = checkoutDetails(booking.tx);

  // Horizon indexes the group on sweeps and the individual recipients on
  // payouts, even if another participant submitted the contract invocation.
  const rows = new Map();
  const pages = await Promise.all([group, ...members].map(history));
  for (const row of pages.flat()) rows.set(row.hash, row);
  check(rows.has(hash), 'The payment is still being indexed or its history has expired.');
  const events = [...rows.values()]
    .sort((a, b) => Number(BigInt(a.paging_token) - BigInt(b.paging_token)))
    .map((row) => {
      const tx = S.TransactionBuilder.fromXDR(row.envelope_xdr, NET);
      return { row, tx, ops: tx.operations, call: callOf(tx, group) };
    });
  const successes = events.filter((x) => x.row.successful);
  const setup = successes.find(
    (x) => x.ops?.[4]?.type === 'createAccount' && x.ops[4].destination === group,
  );
  const reg = successes.find((x) => x.call?.name === 'register' && x.tx.source === group);
  check(
    reg && setup,
    'No CrewReturn agreement found for this booking. Check the hash and Testnet history.',
  );
  const [, token, addresses, weights, expiry] = reg.call.args;
  check(
    token === asset.contract &&
      addresses?.length === 3 &&
      weights?.length === 3 &&
      members.every((m, i) => addresses[i] === m),
    'The contributions do not match the signed agreement.',
  );
  const deposits = weights.map(toCents);
  const rent = amounts.map((n, i) => n - deposits[i]);
  check(
    rent.every((n) => n >= 0),
    'A deposit exceeds the amount paid.',
  );
  const sponsor = setup.tx.source;
  const funding = successes.find(
    (x) =>
      x.tx.source === sponsor &&
      x.ops?.[0]?.type === 'pathPaymentStrictReceive' &&
      x.ops[1]?.destination === members[0],
  );
  check(funding, 'The test funding record is unavailable.');
  const tx = [];
  function add(id, event) {
    check(event, pending);
    const { hash, ledger, successful } = event.row;
    tx.push({ id, hash, ledger, status: successful ? 'SUCCESS' : 'FAILED' });
  }
  add('setup', setup);
  const combined = funding.ops.length === 5;
  add(combined ? 'funding' : 'seed', funding);
  add('register', reg);
  if (!combined) {
    const short = events.find(
      (x) =>
        !x.row.successful &&
        x.tx.source === group &&
        x.ops?.length === 4 &&
        memoOf(x.tx) === memo &&
        x.row.ledger < booking.ledger &&
        S.xdr.TransactionResult.fromXdr(x.row.result_xdr, 'base64').result.results?.[2]?.tr
          ?.paymentResult?.type === 'paymentUnderfunded',
    );
    if (short) add('short', short);
    add(
      'topup',
      successes.find(
        (x) =>
          x.tx.source === sponsor &&
          x.ops?.length === 1 &&
          usdc(x.ops[0]) &&
          x.ops[0].destination === members[2] &&
          x.ops[0].amount === '0.0100000',
      ),
    );
  }
  add(
    'booking',
    successes.find((x) => x.row.hash === hash),
  );

  const after = successes.slice(successes.findIndex((x) => x.row.hash === hash) + 1);
  const refunds = after.filter(
    (x) =>
      x.tx.source === studio &&
      x.ops?.length === 1 &&
      usdc(x.ops[0]) &&
      x.ops[0].destination === group &&
      memoOf(x.tx) === 'BACK-' + memo,
  );
  check(
    refunds.length,
    'No studio return found yet. Look up the booking after the studio sends the deposit back.',
  );
  check(refunds.length <= 2, 'Use a booking with one or two return installments.');
  let refund = 0,
    paid = [0n, 0n, 0n];
  refunds.forEach((event, i) => {
    const suffix = refunds.length === 1 ? '' : '-' + (i + 1);
    const end = refunds[i + 1] ? after.indexOf(refunds[i + 1]) : after.length;
    const batch = after.slice(after.indexOf(event) + 1, end);
    refund += paidCents(event.ops[0]);
    add('refund' + suffix, event);
    add(
      'sweep' + suffix,
      batch.find((x) => x.call?.name === 'sweep'),
    );
    const due = share(cents(refund), deposits);
    due.forEach((amount, k) => {
      if (amount > paid[k])
        add(
          'pay' + k + suffix,
          batch.find((x) => x.call?.name === 'pay' && x.call.args[1] === k),
        );
    });
    paid = due;
  });
  const accounts = {
    sponsor,
    group,
    studio,
    ...Object.fromEntries(crew.map((role, i) => [role, members[i]])),
  };
  const receipt = {
    version: 1,
    network: 'TESTNET',
    reconstructed: true,
    accounts,
    asset: { ...asset },
    contract: CONTRACT,
    memo,
    expiry,
    plan: { names: ['Ada', 'Ben', 'Chi'], rent, deposits, refund },
    tx,
  };
  const verdict = await verify(receipt, progress);
  if (!verdict.ok)
    throw Object.assign(Error(verdict.checks.at(-1)?.detail || pending), {
      unavailable: verdict.unavailable,
    });
  receipt.complete = true;
  return { receipt, verdict };
}
