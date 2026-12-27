import {
  S,
  NET,
  USDC,
  participants,
  crew,
  check,
  fund,
  network,
  hex,
  build,
  broadcast,
  call,
  addr,
  u32,
  prepare,
  request,
  registerOp,
  checkoutOps,
  inspect,
  simulate,
  validate,
  dues,
  total,
  decimal,
  token,
  returnOf,
} from './network.mjs';
const { Keypair, Operation: Op, Asset, Address, xdr } = S;
const roles = ['sponsor', ...participants];
export const share = (value, [a, b, c]) => {
  const first = (value * BigInt(a)) / BigInt(a + b + c);
  const second = ((value - first) * BigInt(b)) / BigInt(b + c);
  return [first, second, value - first - second];
};
// Trade the first and third members' deposit shares, preserving each
// person's bill as well as the studio fee and the total deposit.
export function swapDeposits(plan) {
  const deposits = [...plan.deposits].reverse();
  const rent = dues(plan).map((v, i) => v - deposits[i]);
  if (deposits[0] === deposits[2] || rent.some((v) => v < 0)) return null;
  return validate({ ...plan, deposits, rent });
}
export function start(plan, contract) {
  validate(plan);
  const keys = Object.fromEntries(roles.map((r) => [r, Keypair.random()]));
  const accounts = Object.fromEntries(roles.map((r) => [r, keys[r].publicKey()]));
  const asset = { code: 'USDC', issuer: USDC, contract: new Asset('USDC', USDC).contractId(NET) };
  return {
    keys: Object.fromEntries(roles.map((r) => [r, keys[r].secret()])),
    receipt: {
      network: 'TESTNET',
      version: 1,
      plan,
      accounts,
      asset,
      contract,
      memo: 'CR-' + accounts.group.slice(1, 13),
      tx: [],
    },
  };
}
export function setupOps(e) {
  const a = e.accounts,
    asset = token(e);
  // The booking account never exists with an unlocked master key in a closed ledger.
  return [
    // Registration reserves contract storage. Leave room above the 3 XLM group minimum.
    ...participants.map((r) =>
      Op.createAccount({ destination: a[r], startingBalance: r === 'group' ? '200' : '20' }),
    ),
    ...roles.map((r) => Op.changeTrust({ source: a[r], asset })),
    ...crew.map((r) =>
      Op.setOptions({ source: a.group, signer: { ed25519PublicKey: a[r], weight: 1 } }),
    ),
    Op.setOptions({
      source: a.group,
      masterWeight: 0,
      lowThreshold: 3,
      medThreshold: 3,
      highThreshold: 3,
    }),
  ];
}
export function seedOps(e) {
  const a = e.accounts,
    asset = token(e),
    parts = dues(e.plan);
  return [
    Op.pathPaymentStrictReceive({
      sendAsset: Asset.native(),
      sendMax: '4000',
      destination: a.sponsor,
      destAsset: asset,
      destAmount: decimal(total(parts)),
      path: [],
    }),
    ...crew.map((r, i) =>
      Op.payment({ destination: a[r], amount: decimal(parts[i] - (i === 2 ? 1 : 0)), asset }),
    ),
  ];
}
export function session(state, save, notify = () => {}) {
  const e = state.receipt,
    a = e.accounts,
    g = a.group;
  const keys = Object.fromEntries(roles.map((r) => [r, Keypair.fromSecret(state.keys[r])]));
  const done = (id) => e.tx.find((x) => x.id === id);
  async function commit(id, role, ops, signers = [role], memo, expected = 'SUCCESS') {
    if (done(id)) return done(id);
    notify(id);
    if (!state.pending) {
      let tx = Array.isArray(ops) ? await build(a[role], ops, memo) : await prepare(a[role], ops);
      tx.sign(...signers.map((r) => keys[r]));
      state.pending = { id, xdr: tx.toXDR() };
      save(state);
    }
    check(state.pending.id === id, 'Resume ' + state.pending.id + ' first');
    let result;
    try {
      result = await broadcast(state.pending.xdr);
    } catch (err) {
      if (err.rejected) {
        delete state.pending;
        save(state);
      }
      throw err;
    }
    const { resultMetaXdr, ...record } = result;
    if (id === 'deploy' && result.status === 'SUCCESS') e.contract = returnOf(result);
    delete state.pending;
    if (id === 'short' && result.status === 'FAILED') {
      const failure = xdr.TransactionResult.fromXdr(result.resultXdr, 'base64').result;
      if (
        failure.type !== 'txFailed' ||
        failure.results[2]?.tr?.paymentResult?.type !== 'paymentUnderfunded'
      ) {
        (e.attempts ??= []).push({ id, ...record });
        save(state);
        throw Error(
          'The third payment did not fail for the expected reason. Check your test accounts before resuming.',
        );
      }
    }
    if (result.status !== expected) {
      (e.attempts ??= []).push({ id, ...record });
      save(state);
      throw Error(id + ' ' + result.status + ' ' + result.resultXdr);
    }
    e.tx.push({ id, ...record });
    save(state);
    notify(id, record);
    return record;
  }
  async function initialize(deployment) {
    await network();
    if (!done('setup')) {
      notify('fund');
      await fund(a.sponsor);
    }
    await commit('setup', 'sponsor', setupOps(e), roles);
    await commit('seed', 'sponsor', seedOps(e));
    if (deployment) {
      const { wasm, hash, salt } = deployment;
      await commit('upload', 'sponsor', Op.uploadContractWasm({ wasm }));
      await commit(
        'deploy',
        'sponsor',
        Op.createCustomContract({
          address: new Address(a.sponsor),
          salt,
          wasmHash: hash,
          constructorArgs: [],
        }),
      );
    }
    check(e.contract, 'Missing contract deployment');
    if (!e.expiry) {
      e.expiry = Number((await request('getLatestLedger')).sequence) + 110000;
      save(state);
    }
    await commit('register', 'group', registerOp(e), crew);
  }
  async function fail() {
    return commit('short', 'group', checkoutOps(e), crew, e.memo, 'FAILED');
  }
  async function topup() {
    await commit('topup', 'sponsor', [
      Op.payment({ destination: a.chi, amount: '0.01', asset: token(e) }),
    ]);
  }
  async function checkout() {
    return commit('booking', 'group', checkoutOps(e), crew, e.memo);
  }
  async function refund(n, part = '') {
    check(done('booking'), 'Pay the invoice before returning the deposit.');
    check(Number.isSafeInteger(n) && n > 0 && n <= total(e.plan.deposits), 'Return outside deposit.');
    return commit(
      'refund' + part,
      'studio',
      [Op.payment({ destination: g, asset: token(e), amount: decimal(n) })],
      ['studio'],
      'BACK-' + e.memo,
    );
  }
  async function sweep(part = '') {
    return commit('sweep' + part, 'sponsor', call(e.contract, 'sweep', addr(g)));
  }
  async function pay(i, part = '') {
    return commit('pay' + i + part, 'sponsor', call(e.contract, 'pay', addr(g), u32(i)));
  }
  async function distribute(part = '') {
    await sweep(part);
    const status = await inspect(e, 'status');
    for (let i = 0; i < 3; i++)
      if (status.owed[i] > 0n || state.pending?.id === 'pay' + i + part) await pay(i, part);
  }
  async function refusals() {
    for (const [name, op] of [
      ['repeatSweep', call(e.contract, 'sweep', addr(g))],
      ['repeatClaim', call(e.contract, 'pay', addr(g), u32(0))],
      ['unknownIndex', call(e.contract, 'pay', addr(g), u32(3))],
    ]) {
      const sim = await simulate(await build(a.sponsor, [op]));
      const code = refusalCode(name, e.plan);
      check(
        sim.error?.includes('Error(Contract, #' + code + ')'),
        name + ' did not return the expected contract refusal.',
      );
      (e.simulations ??= {})[name] = {
        ledger: sim.latestLedger,
        error: sim.error.split('\n')[0].slice(0, 180),
      };
    }
    save(state);
  }
  return { initialize, commit, done, fail, topup, checkout, refund, sweep, pay, distribute, refusals };
}
// At a complete refund the cap check precedes the empty-balance check.
export function refusalCode(name, plan) {
  return { repeatSweep: plan.refund === total(plan.deposits) ? 8 : 5, repeatClaim: 7, unknownIndex: 6 }[
    name
  ];
}
