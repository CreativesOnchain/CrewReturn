import { initial, validate, total, dues, crew, cents, decimal, inspect, check } from './network.mjs';
import { start, session, share, swapDeposits } from './booking.mjs';
const root = document.querySelector('#app'),
  sheet = document.querySelector('#sheet'),
  live = document.querySelector('#announce');
const CONTRACT = 'CBEH4C2QXKBOJMJ6CMJYEC6AWKS2LNYVDGHK36X423JSMNSUGXZT5HMW';
const WASM = 'c1a2d1981ec3d350433c1615acd00708b8062882c116d525f6ba83124248cbfc';
const explorer = 'https://stellar.expert/explorer/testnet/';
document.querySelector('#contract').href = explorer + 'contract/' + CONTRACT;
const $ = (s) => root.querySelector(s);
const esc = (x) =>
  String(x ?? '').replace(
    /[&<>"']/g,
    (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch],
  );
const short = (s) => s?.slice(0, 6) + '…' + s?.slice(-5);
const out = (label, url) =>
  '<a rel="noopener noreferrer" target="_blank" href="' + esc(url) + '">' + esc(label) + ' ↗</a>';
const txurl = (h) => explorer + 'tx/' + h;
const arrow =
  '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 12h17m-7-7 7 7-7 7"/></svg>';
const num = (n) => decimal(n).replace(/\.00$/, '');
function units(v) {
  let n = BigInt(v);
  return (
    String(n / 10000000n) +
    ('.' + String(n % 10000000n).padStart(7, '0')).replace(/0+$/, '').replace(/\.$/, '')
  );
}
const icons = {
  pen: '<path d="m14.5 5.5 4 4M4 20l4.3-.8L20 7.5a2 2 0 0 0 0-2.8l-.7-.7a2 2 0 0 0-2.8 0L4.8 15.7 4 20Z"/>',
  info: '<circle cx="12" cy="12" r="9.5"/><path d="M12 11v5m0-9v.5"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  outside: '<path d="M6 18 18 6M6 6h12v12"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/>',
  upload: '<path d="M12 15V3m-5 5 5-5 5 5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/>',
  receipt: '<path d="M5 21V3l3.5 2L12 3l3.5 2L19 3v18l-3.5-2-3.5 2-3.5-2L5 21Zm4-11h6m-6 4h4"/>',
  return: '<path d="m9 4-6 6 6 6M3 10h11a6 6 0 0 1 6 6v3"/>',
  tick: '<path d="m4.5 12 5 5L20 6.5"/>',
  secure:
    '<path d="M12 2.5 4 6v5c0 4.9 3.5 8.8 8 10.5 4.5-1.7 8-5.6 8-10.5V6l-8-3.5ZM8.5 12l2.3 2.3 4.7-4.9"/>',
  people:
    '<circle cx="9" cy="8" r="3.5"/><path d="M2 20v-.8c0-3.5 2.9-5.4 7-5.4s7 1.9 7 5.4v.8M16 5a3.3 3.3 0 0 1 0 6.5M18 14.5q4 1 4 5.5"/>',
  swap: '<path d="M4 8h16l-4-4m4 12H4l4 4"/>',
  coins: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v12c0 4 16 4 16 0V6M4 12c0 4 16 4 16 0"/>',
  watch: '<circle cx="12" cy="12" r="9.5"/><path d="M12 6.5V12l4 2.5"/>',
  x: '<path d="M6 6l12 12M6 18 18 6"/>',
};
const icon = (id, size = 19) =>
  '<svg aria-hidden="true" width="' +
  size +
  '" height="' +
  size +
  '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round">' +
  icons[id] +
  '</svg>';
function color(i, n) {
  const person = [
    '<path fill="#251b30" d="M6 48c3-8-5-16 2-25C2 6 32 1 38 16c8 0 11 16 7 26l-2 8H10Z"/><circle cx="26" cy="12" r="10" fill="#251b30"/><path fill="#513edb" d="M3 54q0-15 22-16 22 1 22 16"/><path fill="#9b5032" d="M20 31v9q5 9 11 0v-9"/><path fill="#c9744e" d="M13 24q-1-9 13-10l10 2v10c0 7-3 12-10 12-6 0-10-5-10-8-5 0-6-7-3-6Z"/><path fill="#251b30" d="M12 25q3 1 5 4l1-9q8 0 12-7 1 5 8 7l-1-9H15Z"/><circle cx="14" cy="31" r="2.6" fill="none" stroke="#ffca61" stroke-width="1.6"/><path d="M24 31q3 3 6 0" stroke="#521d27" stroke-width="1.35" fill="none" stroke-linecap="round"/>',
    '<path fill="#174639" d="M3 55q0-16 20-17 20-2 23 17"/><path fill="#d47849" d="M19 32v9q6 7 11 0v-9"/><path fill="#f6ae76" d="M13 23q-2-13 13-13t11 17c0 6-4 12-11 12s-9-5-10-9c-6-1-7-8-3-7Z"/><path fill="#34232a" d="M13 24q-4-3-2-9-1-6 5-6 4-6 11-2 12-3 12 8l-3 6-2-6q-6 5-15 3l-2 9-2-3Z"/><g stroke="#241929" fill="none" stroke-width="1.45"><circle cx="22" cy="24" r="5"/><circle cx="34" cy="24" r="5"/><path d="M27 24h2m-16-1 4 1m8 8q3 2 5 0"/></g>',
    '<path fill="#211d30" d="M10 40C5 18 12 8 25 7c17-2 20 20 16 34Z"/><path fill="#f4c15d" d="M3 53q3-15 21-15 19-1 23 15"/><path fill="#934334" d="M20 31v10q6 8 11 0v-9"/><path fill="#ae6046" d="M13 24Q11 11 25 11c13 0 12 6 12 14 0 9-5 13-10 13q-10 0-11-9c-4 0-7-6-3-5Z"/><path fill="#231d30" d="M12 24q5 0 5 3l1-8 6-4 1 4 12 1 1 6 1-10-6-5-17-1Z"/><path fill="#ee6d4f" d="M10 20q0-15 15-15 13-1 16 13-15-5-31 2Z"/><path d="M25 31q2 3 6 0" stroke="#51232b" stroke-width="1.4" stroke-linecap="round" fill="none"/>',
  ];
  if (n !== ['Ada', 'Ben', 'Chi'][i])
    return (
      '<span aria-hidden="true" class="avatar a' +
      i +
      '">' +
      esc([...n.trim()][0]?.toUpperCase()) +
      '</span>'
    );
  return (
    '<span aria-hidden="true" class="avatar a' +
    i +
    '"><svg viewBox="0 0 50 50">' +
    person[i] +
    '<g fill="#201625"><ellipse cx="22" cy="24.5" rx="1.07" ry="1.45"/><ellipse cx="' +
    (i === 1 ? 33 : 32) +
    '" cy="24.5" rx="1.07" ry="1.45"/></g></svg></span>'
  );
}
const price = (p) => total(dues(p));
const amounts = (p) => share(cents(p.refund), p.deposits);
let plan = initial(),
  current = null,
  archive = [],
  active = 'pilot',
  running = false,
  verified = null,
  checking = false,
  fail = '',
  job = '',
  step = '';
const cache = 'cr-testnet-session-v1';
const json = (v) => JSON.stringify(v, (k, n) => (typeof n === 'bigint' ? n.toString() : n), 2);
try {
  current = JSON.parse(sessionStorage.getItem(cache) || 'null');
  archive = JSON.parse(localStorage.getItem('cr-receipts-v1') || '[]');
  if (current) plan = current.receipt.plan;
} catch {
  current = null;
  archive = [];
}
let cases = {},
  loadFailed = false;
let busy = () => running || checking;
function store(s) {
  try {
    sessionStorage.setItem(cache, json(s));
  } catch {}
}
function download(data, filename) {
  const u = URL.createObjectURL(new Blob([json(data)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = u;
  a.download = filename + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 3000);
}
const money = (x) => num(x) + ' <small>USDC</small>';
function memberTable(p) {
  return (
    '<table class="bill" aria-label="Studio bill in USDC"><thead><tr><th>Crew</th><th>Studio time</th><th>Deposit</th><th>Total</th></tr></thead><tbody>' +
    p.names
      .map(
        (n, i) =>
          '<tr><th scope="row"><div class="member">' +
          color(i, n) +
          '<span>' +
          esc(n) +
          '</span></div></th><td>' +
          num(p.rent[i]) +
          '</td><td>' +
          num(p.deposits[i]) +
          '</td><td>' +
          num(dues(p)[i]) +
          '</td></tr>',
      )
      .join('') +
    '</tbody><tfoot><tr><th scope="row">Total</th><td>' +
    num(total(p.rent)) +
    '</td><td>' +
    num(total(p.deposits)) +
    '</td><td>' +
    num(price(p)) +
    '</td></tr></tfoot></table>'
  );
}
function chart(p) {
  const split = amounts(p);
  return (
    '<div class="shares' +
    (split.some((v) => units(v).length > 6) ? ' precise' : '') +
    '">' +
    p.names
      .map(
        (n, i) =>
          '<div class="person">' +
          color(i, n) +
          '<span>' +
          esc(n) +
          '</span><strong class="' +
          (units(split[i]).length > 6 ? 'small' : units(split[i]).length > 5 ? 'smallish' : '') +
          '">' +
          units(split[i]) +
          '</strong></div>',
      )
      .join('') +
    '</div>'
  );
}
function dial() {
  const dep = total(plan.deposits),
    val = num(plan.refund);
  return (
    '<div class="amount ' +
    (val.length > 5 ? 'compact' : val.length > 3 ? 'wide' : '') +
    '"><span>' +
    val +
    '</span> <small>USDC</small></div><div class="deduction">' +
    (dep === plan.refund ? 'Full deposit returned' : num(dep - plan.refund) + ' USDC deducted') +
    '</div>'
  );
}
function desk() {
  const p = plan,
    dep = total(p.deposits);
  return (
    '<div class="board"><section class="intro"><h1>One studio bill.<br><em>Separate refunds.</em></h1>' +
    '<p>Split the cost of a shoot with your crew. If you cover half the deposit, you get half the refund.</p></section>' +
    '<section class="left"><div class="table-head"><h2>Who pays what <small>USDC</small></h2><button class="edit" data-act="edit" ' +
    (current ? 'disabled' : '') +
    '>' +
    icon('pen', 16) +
    ' Edit split</button></div>' +
    memberTable(p) +
    '<button class="show why" data-act="example">' +
    icon('info', 17) +
    ' Why split the refund by deposit?</button></section>' +
    '<section class="paper" aria-label="Refund preview"><div class="panel"><div class="camera" aria-hidden="true"></div><h2>Deposit refund</h2><div id="dial">' +
    dial() +
    '</div>' +
    '<input type="range" id="refund" ' +
    (current ? 'disabled' : '') +
    ' aria-label="Amount of deposit returned by the studio" min="1" max="' +
    dep +
    '" step="1" value="' +
    p.refund +
    '">' +
    '<div class="limits"><span>0.01</span><span>' +
    num(dep) +
    ' USDC</span></div></div>' +
    '<div class="body"><div class="return-title"><h2>Who gets what <small>USDC</small></h2><button class="mobile-edit" data-act="edit" ' +
    (current ? 'disabled' : '') +
    '>' +
    icon('pen', 15) +
    ' Edit split</button></div>' +
    '<div id="chart" aria-live="polite" aria-atomic="true">' +
    chart(p) +
    '</div><button data-act="' +
    (current ? 'resume' : 'launch') +
    '" class="action">' +
    (current ? (running ? 'View progress' : 'Resume booking') : 'Test a booking') +
    arrow +
    '</button>' +
    '<div class="subline">No wallet needed</div></div></section></div>'
  );
}
function updateDial() {
  const r = $('#refund');
  if (!r) return;
  r.style.setProperty('--progress', ((plan.refund - 1) / (total(plan.deposits) - 1)) * 100 + '%');
  r.setAttribute('aria-valuetext', num(plan.refund) + ' USDC');
  $('#dial').innerHTML = dial();
  $('#chart').innerHTML = chart(plan);
}
function dialog(content) {
  sheet.innerHTML = '<button class="close" aria-label="Close" data-act="close">×</button>' + content;
  if (!sheet.open) sheet.showModal();
}
function edit() {
  const p = plan;
  dialog(
    '<h2 id="dialog-title">Edit the split</h2><p>Set each person’s share of the studio time and deposit in test USDC. Use made-up names.</p>' +
      '<form id="editor"><div class="fields"><b>Name</b><b>Studio fee</b><b>Deposit</b>' +
      p.names
        .map(
          (n, i) =>
            '<input required aria-label="Name ' +
            (i + 1) +
            '" maxlength="20" name="n' +
            i +
            '" value="' +
            esc(n) +
            '">' +
            ['rent', 'deposits']
              .map(
                (k) =>
                  '<input aria-label="' +
                  k +
                  ' ' +
                  (i + 1) +
                  '" name="' +
                  k +
                  i +
                  '" required type="number" step="0.01" min="' +
                  (k === 'rent' ? 0 : 0.01) +
                  '" max="1000" value="' +
                  decimal(p[k][i]) +
                  '">',
              )
              .join(''),
        )
        .join('') +
      '</div><label class="refundfield">Refund from studio <input required name="refund" type="number" min="0.01" step="0.01" max="1000" value="' +
      decimal(p.refund) +
      '"></label>' +
      '<p role="alert" class="error"></p><button class="action" type="submit">Update booking ' +
      arrow +
      '</button><button type="button" data-act="reset" class="show">Restore example</button></form>',
  );
}
sheet.addEventListener('submit', (ev) => {
  ev.preventDefault();
  if (ev.target.id === 'receipt-form') {
    checkFile();
    return;
  }
  const d = new FormData(ev.target);
  const get = (k) => Math.round(Number(d.get(k)) * 100);
  try {
    plan = validate({
      names: crew.map((_, i) => d.get('n' + i).trim()),
      rent: crew.map((_, i) => get('rent' + i)),
      deposits: crew.map((_, i) => get('deposits' + i)),
      refund: get('refund'),
    });
    sheet.close();
    render();
  } catch (e) {
    sheet.querySelector('.error').textContent = e.message;
  }
});
function compare() {
  const swapped = current ? null : swapDeposits(plan);
  const fair = amounts(plan),
    flat = share(cents(plan.refund), dues(plan));
  dialog(
    '<h2 id="dialog-title">Why the deposit matters</h2><p>Studio time pays for the space. Only the deposit comes back, so your share of the refund depends on how much of the deposit you covered.</p>' +
      '<div class="breakdown"><b>Crew</b><b>By total bill</b><b>By deposit</b>' +
      plan.names
        .map(
          (n, i) =>
            '<span>' +
            esc(n) +
            '</span><span>' +
            units(flat[i]) +
            '</span><strong>' +
            units(fair[i]) +
            '</strong>',
        )
        .join('') +
      '</div>' +
      '<p>Both columns add up to ' +
      num(plan.refund) +
      ' USDC. We use the deposit split you agreed on before paying.</p>' +
      (swapped
        ? '<p>Swap the first and last deposits without changing anyone’s total. ' +
          esc(plan.names[0]) +
          ' would get ' +
          units(amounts(swapped)[0]) +
          ' and ' +
          esc(plan.names[2]) +
          ' would get ' +
          units(amounts(swapped)[2]) +
          '.</p><button data-act="swap" class="action">Swap their deposits ' +
          arrow +
          '</button><button data-act="close" class="show">Keep current split</button>'
        : '<button data-act="close" class="action">Back to booking ' + arrow + '</button>'),
  );
}
function openFile() {
  dialog(
    '<h2 id="dialog-title">Verify a saved receipt</h2><p>Choose a CrewReturn receipt file. It stays in your browser while we compare the payments with Stellar’s public records.</p>' +
      '<form id="receipt-form"><input aria-label="Receipt file" type="file" id="receipt-source" accept=".json,application/json" required><button type="submit" class="action">Check receipt ' +
      arrow +
      '</button><div aria-live="polite" id="file-result"></div></form>',
  );
}
async function checkFile() {
  const input = sheet.querySelector('#receipt-source'),
    result = sheet.querySelector('#file-result'),
    button = sheet.querySelector('[type="submit"]');
  if (!input?.files[0] || button.disabled) return;
  const file = input.files[0];
  button.disabled = true;
  input.disabled = true;
  result.textContent = 'Reading receipt…';
  try {
    const { verify, readReceiptFile } = await import('./verify.mjs');
    const receipt = await readReceiptFile(file);
    const verdict = await verify(receipt, (n, t) => {
      result.textContent = 'Checking ' + n + ' of ' + t + ' public records…';
    });
    const amountsText = amounts(receipt.plan).map(units).join(' / ');
    const msg = verdict.ok
      ? 'Verified at ledger ' + verdict.ledger.toLocaleString('en-US')
      : verdict.unavailable
        ? 'Live check unavailable'
        : 'Verification failed';
    result.innerHTML =
      '<h3>' +
      msg +
      '</h3>' +
      (verdict.ok
        ? '<p>' +
          esc(receipt.memo) +
          ' · ' +
          num(receipt.plan.refund) +
          ' test USDC returned.<br>Paid in signer order · ' +
          amountsText +
          '</p>'
        : '') +
      verdict.checks
        .map(
          (c) =>
            '<p><strong>' + (c.ok ? '✓ ' : '• ') + esc(c.label) + '</strong> ' + esc(c.detail) + '</p>',
        )
        .join('');
  } catch (e) {
    result.textContent = e instanceof SyntaxError ? 'Choose a CrewReturn JSON receipt.' : cleanError(e);
  } finally {
    button.disabled = false;
    input.disabled = false;
  }
}

function launch() {
  dialog(
    '<h2 id="dialog-title">Try a studio booking</h2><p>This demo uses test USDC on Stellar Testnet. Your browser acts for the three crew members and the studio. No real money moves.</p>' +
      '<div class="slip"><div><span>Studio invoice</span><b>' +
      money(price(plan)) +
      '</b></div><div><span>Refundable deposit</span><b>' +
      money(total(plan.deposits)) +
      '</b></div><div><span>Amount returned</span><b>' +
      money(plan.refund) +
      '</b></div></div>' +
      '<p>First we’ll try paying one cent short to show that nobody gets charged. Then we’ll add the cent, pay the studio and send each person their refund.</p>' +
      '<p class="fine">Keep this tab open for about two minutes. Test account addresses, amounts and the booking reference are public.</p>' +
      '<button class="action" data-act="start">Start test booking ' +
      arrow +
      '</button><a class="show" href="./crew.html">Sign with three devices instead ↗</a>',
  );
}
const labels = {
  fund: 'Getting test funds',
  setup: 'Set up the crew account',
  funding: 'Fund all three accounts',
  seed: 'Distribute test USDC',
  upload: 'Publish the refund rules',
  deploy: 'Activate the refund contract',
  reserve: 'Add funds for network fees',
  register: 'Confirm deposit shares',
  short: 'One cent short · no money moved',
  topup: 'Add the missing cent',
  booking: 'Pay the studio',
  refund: 'Receive the studio refund',
  sweep: 'Divide the refund',
  pay0: 'Send the first share',
  pay1: 'Send the second share',
  pay2: 'Send the third share',
  checks: 'Check for duplicate refunds',
  confirm: 'Confirm all three balances',
};
const steps = [
  [
    'Prepare the booking',
    'Setting up the accounts and recording each person’s deposit.',
    ['fund', 'setup', 'seed', 'register'],
  ],
  [
    'Test a short payment',
    'One person is 0.01 USDC short. Nobody pays until the full amount is ready.',
    ['short'],
  ],
  [
    'Pay the studio',
    'Adding the missing cent and paying the studio in one transaction.',
    ['topup', 'booking'],
  ],
  ['Return the deposit', 'The studio sends back the unused part of the deposit.', ['refund', 'sweep']],
  [
    'Pay each person',
    'Each share goes to the person who put down the deposit.',
    ['pay0', 'pay1', 'pay2'],
  ],
  [
    'Check the totals',
    'Checking the payouts and making sure nobody can collect twice.',
    ['checks', 'confirm'],
  ],
];
const groups = [
  ['Booking setup', ['setup', 'funding', 'seed', 'upload', 'deploy', 'reserve', 'register']],
  ['Payment check', ['short', 'topup']],
  ['Studio payment', ['booking']],
  ['Deposit received', ['refund', 'sweep']],
  ['Crew payouts', ['pay0', 'pay1', 'pay2']],
];
function records(e) {
  if (!e.tx.length) return '';
  return (
    '<details class="technical" data-fold="history"><summary>' +
    icon('receipt') +
    'Transaction details <span>' +
    e.tx.length +
    '</span>' +
    icon('down') +
    '</summary><div class="records">' +
    groups
      .map(([name, ids], idx) => {
        const rows = e.tx.filter((t) => ids.includes(t.id.split('-')[0]));
        if (!rows.length) return '';
        return (
          '<details data-fold="group' +
          idx +
          '"><summary>' +
          name +
          ' <span>' +
          rows.length +
          '</span>' +
          icon('down', 16) +
          '</summary>' +
          rows
            .map((t) => {
              const [id, part] = t.id.split('-');
              const isPayout = id.startsWith('pay');
              const i = Number(id[3]);
              const what = isPayout ? e.plan.names[i] + '’s refund' : labels[id];
              const paid = part && e.snapshots?.first?.units;
              let value = '';
              if (id === 'booking') value = num(price(e.plan));
              else if (isPayout && (!part || paid)) {
                const portion = paid ? BigInt(paid[i]) : 0n;
                value = units(part === '1' ? portion : amounts(e.plan)[i] - portion);
              } else if (id === 'refund' && (!part || paid)) {
                const firstPart = paid ? paid.slice(0, 3).reduce((a, b) => a + BigInt(b), 0n) : 0n;
                value = units(part === '1' ? firstPart : cents(e.plan.refund) - firstPart);
              }
              return (
                '<a class="tx" target="_blank" rel="noopener noreferrer" href="' +
                txurl(esc(t.hash)) +
                '"><div><b>' +
                esc(what) +
                (part ? ' · Part ' + esc(part) : '') +
                '</b>' +
                (t.status === 'FAILED' ? '<em>Expected failure</em>' : '') +
                '<small>Ledger ' +
                Number(t.ledger).toLocaleString('en-US') +
                ' · ' +
                esc(short(t.hash)) +
                '</small></div>' +
                (value ? '<strong>' + value + ' USDC</strong>' : '') +
                icon('outside', 17) +
                '</a>'
              );
            })
            .join('') +
          '</details>'
        );
      })
      .join('') +
    '</div></details>'
  );
}
function progress() {
  if (!current) return guide();
  const e = current.receipt;
  const phase = Math.max(
    0,
    steps.findIndex(([, , ids]) => ids.includes(job || current.pending?.id)),
  );
  return (
    '<section class="progress narrow"><h1>' +
    (fail ? 'Booking paused' : running ? 'Booking in progress' : 'Resume your booking') +
    '</h1>' +
    '<div class="work"><div class="inprogress"><b>' +
    money(price(e.plan)) +
    '</b><span>Step ' +
    (phase + 1) +
    ' of ' +
    steps.length +
    '</span></div>' +
    '<div class="meter" aria-hidden="true"><i style="width:' +
    ((phase + 0.55) / steps.length) * 100 +
    '%"></i></div>' +
    '<ol class="steps">' +
    steps
      .map(
        ([title, sub], i) =>
          '<li class="' +
          (i < phase ? 'past' : i === phase ? 'now' : '') +
          '"><span>' +
          (i < phase ? icon('tick', 17) : i + 1) +
          '</span><div>' +
          title +
          (i === phase ? '<p>' + sub + '</p>' : '') +
          '</div></li>',
      )
      .join('') +
    '</ol>' +
    (fail ? '<p role="alert" class="warning">' + esc(fail) + '</p>' : '') +
    (running
      ? '<p class="running"><i></i> Keep this tab open while the booking finishes.</p>'
      : '<div class="buttons"><button data-act="retry" class="action">Resume booking ' +
        arrow +
        '</button><button class="edit" data-act="discard">Start over</button></div>') +
    '</div>' +
    records(e) +
    '</section>'
  );
}
function cleanError(err) {
  const m = String(err.message || err);
  if (/fetch|timeout|network|connection|abort/i.test(m))
    return 'The network did not respond. Check your connection and resume to look up the same transaction.';
  if (/seed FAILED/.test(m))
    return 'The Testnet exchange could not fill this order. Try again when liquidity is available.';
  if (/friendbot/i.test(m))
    return 'Friendbot is temporarily unavailable. Retry later or view the recorded receipts.';
  return m.slice(0, 220);
}
async function run() {
  if (busy() || !current) return;
  fail = '';
  running = true;
  job = 'fund';
  const s = current,
    e = s.receipt,
    update = (id) => {
      job = id;
      live.textContent = labels[id] || id;
      if (page() === 'run') render();
    };
  const f = session(s, store, update);
  render();
  try {
    await f.initialize();
    await f.fail();
    await f.topup();
    await f.checkout();
    await f.refund(e.plan.refund);
    await f.distribute();
    update('checks');
    await f.refusals();
    update('confirm');
    const state = await inspect(e, 'status');
    check(
      state.received === cents(e.plan.refund) &&
        state.owed.every((x) => x === 0n) &&
        amounts(e.plan).every((x, i) => state.paid[i] === x),
      'Unexpected amounts on Stellar. Inspect your receipts.',
    );
    e.final = JSON.parse(json(state));
    e.complete = true;
    archive = [e, ...archive.filter((other) => other.memo !== e.memo)].slice(0, 8);
    try {
      localStorage.setItem('cr-receipts-v1', json(archive));
    } catch {}
    try {
      sessionStorage.removeItem(cache);
    } catch {}
    active = e.memo;
    verified = null;
    current = null;
    live.textContent = 'Settlement confirmed.';
    if (page() === 'run') go('receipts');
  } catch (error) {
    fail = cleanError(error);
    store(s);
  } finally {
    running = false;
    render();
  }
}
function list() {
  return { ...cases, ...Object.fromEntries(archive.map((e) => [e.memo, e])) };
}
function checks() {
  if (checking)
    return '<p class="running" role="status"><i></i> Checking payment history ' + esc(step) + '</p>';
  if (!verified) return '';
  return (
    '<details class="checklist" data-fold="checks" ' +
    (verified.ok ? '' : 'open') +
    '><summary>' +
    icon(verified.ok ? 'secure' : 'info') +
    (verified.ok
      ? 'All ' + verified.checks.length + ' checks passed'
      : verified.unavailable
        ? 'Live check unavailable'
        : 'Review payment history') +
    icon('down', 17) +
    '</summary>' +
    verified.checks.map((c) => '<p><b>' + esc(c.label) + '</b>' + esc(c.detail) + '</p>').join('') +
    (verified.ok
      ? '<small>Verified at ledger ' + Number(verified.ledger).toLocaleString('en-US') + '</small>'
      : '') +
    '</details>'
  );
}
async function verifyNow() {
  if (checking) return;
  const e = list()[active],
    key = active;
  checking = true;
  step = '';
  render();
  try {
    const { verify } = await import('./verify.mjs');
    const result = await verify(e, (n, t) => {
      step = n + ' / ' + t;
      if ($('#verify')) $('#verify').innerHTML = checks();
    });
    if (key === active) verified = result;
  } catch (error) {
    verified = {
      ok: false,
      unavailable: true,
      checks: [{ ok: false, label: 'Live check unavailable', detail: cleanError(error) }],
    };
  } finally {
    checking = false;
    render();
  }
}
function proof() {
  const choices = list(),
    e = choices[active];
  if (!e)
    return (
      '<p>' +
      (loadFailed
        ? 'Couldn’t load the examples. Try the portable version or start the included server.'
        : 'Loading receipts…') +
      '</p>'
    );
  const p = e.plan,
    deposit = total(p.deposits),
    deducted = deposit - p.refund;
  const opts = { pilot: 'Single refund', split: 'Two installments', crew: 'Separate signatures' };
  const names = Object.keys(choices)
    .map(
      (k) =>
        '<option value="' +
        esc(k) +
        '" ' +
        (k === active ? 'selected' : '') +
        '>' +
        esc(opts[k] || 'Your refund · ' + num(choices[k].plan.refund) + ' USDC · ' + k.slice(-4)) +
        '</option>',
    )
    .join('');
  const returns = amounts(p);
  const shortfall = e.tx.some((t) => t.id === 'short');
  const billing =
    active === 'split'
      ? 'The studio sent 9 USDC, then 15 USDC. Each person got the same total as they would from one refund.'
      : active === 'crew'
        ? 'Chi released all three payouts without another signature from the host. This example used three separate test keys.'
        : active === 'pilot'
          ? 'Chi covered half the deposit and received half the refund, even though she paid the smallest bill.'
          : 'Each person received a share of the refund based on their deposit.';
  const status = archive.includes(e) ? 'Your test booking' : 'Example booking';
  return (
    '<section class="receipts"><div class="proof-head"><h1>Booking receipt</h1><label class="choose"><select id="pick" aria-label="Choose a receipt" ' +
    (checking ? 'disabled' : '') +
    '>' +
    names +
    '</select>' +
    icon('down', 16) +
    '</label></div>' +
    '<div class="receipt-grid"><div class="summary-card"><div class="back-total"><div>' +
    icon('return', 21) +
    'Refund paid</div><strong>' +
    money(p.refund) +
    '</strong></div>' +
    '<div class="payouts">' +
    p.names
      .map(
        (n, i) =>
          '<div class="payout">' +
          color(i, n) +
          '<div><b>' +
          esc(n) +
          '</b><small>Deposited ' +
          num(p.deposits[i]) +
          ' USDC</small></div><strong>' +
          units(e.final?.paid?.[i] ?? returns[i]) +
          ' <small>USDC</small></strong></div>',
      )
      .join('') +
    '</div>' +
    '<p class="note">' +
    billing +
    '</p><div class="buttons"><button class="action" data-act="verify" ' +
    (checking ? 'disabled' : '') +
    '>' +
    icon('secure') +
    (checking ? 'Checking…' : verified?.ok ? 'Check again' : 'Verify on Stellar') +
    '</button><button class="edit" data-act="download">' +
    icon('download', 17) +
    ' Save receipt</button></div><div id="verify" aria-live="polite">' +
    checks() +
    '</div></div>' +
    '<aside><h2>Where the money went</h2><div class="slip">' +
    [
      ['Studio time', total(p.rent)],
      ['Refundable deposit', deposit],
      ['Original bill', price(p)],
    ]
      .map(([n, x]) => '<div><span>' + n + '</span><b>' + money(x) + '</b></div>')
      .join('') +
    '</div><div class="math"><b>' +
    num(deposit) +
    ' USDC deposit</b><p>' +
    (deducted
      ? 'The studio deducted ' + num(deducted) + ' USDC and sent back ' + num(p.refund) + ' USDC.'
      : 'The studio returned the full deposit.') +
    ' The studio kept ' +
    num(price(p) - p.refund) +
    ' USDC including the rental fee.</p></div>' +
    '<h2 class="history-title">Payment history</h2>' +
    (shortfall
      ? '<p class="note">The crew paid one invoice. An earlier attempt stopped because one person was a cent short.</p>'
      : '') +
    records(e) +
    '<details class="technical" data-fold="proof"><summary>' +
    icon('info') +
    'Booking details' +
    icon('down') +
    '</summary><div class="more"><p>' +
    status +
    ' · ' +
    esc(e.memo) +
    '</p><p>This booking used disposable accounts and a simulated studio. The payments were made with test USDC. A network reset may make live checks unavailable.</p>' +
    (active === 'pilot'
      ? '<p>' +
        out('Quittance’s invoice verifier', invoice.verifier) +
        ' accepted the payment in a local compatibility test.</p>'
      : '') +
    (e.simulations
      ? '<p>Simulations rejected a second collection, a duplicate payout and an unknown recipient. Network fees still apply to failed transactions.</p>'
      : '') +
    '<p class="links">' +
    out('Contract', explorer + 'contract/' + e.contract) +
    out('Booking account', explorer + 'account/' + e.accounts.group) +
    out('Studio payment', txurl(e.tx.find((t) => t.id === 'booking').hash)) +
    '</p></div></details>' +
    '<button class="show file-button" data-act="open-file">' +
    icon('upload', 17) +
    ' Verify a saved receipt</button></aside></div></section>'
  );
}
function guide() {
  const articles = [
    [
      'people',
      'Agree on the split',
      'Each person chooses how much to pay for studio time and how much to put down as a deposit. Those two amounts can be different.',
    ],
    [
      'receipt',
      'Pay one invoice',
      'Everyone signs the same payment. The studio gets one transfer. If someone is short, the booking payment stops for everyone.',
    ],
    [
      'return',
      'Get the deposit back',
      'The studio returns the unused deposit to the booking account. Any crew member can send the payouts without asking everyone to sign again. The original agreement fixes who gets paid.',
    ],
  ];
  return (
    '<section class="guide"><h1>How it works</h1><div class="guide-grid"><div class="story">' +
    articles
      .map(
        ([id, t, s]) =>
          '<article><span>' +
          icon(id, 23) +
          '</span><div><h2>' +
          t +
          '</h2><p>' +
          s +
          '</p></div></article>',
      )
      .join('') +
    '</div>' +
    '<aside class="example"><div class="people">' +
    ['Ada', 'Ben', 'Chi'].map((n, i) => color(i, n)).join('') +
    '</div><h2>Why does Chi get the most back?</h2><p>Chi paid 20 of a 100 USDC bill, but covered 15 of the 30 USDC deposit. That’s half the deposit.</p><p>When the studio returns 24 USDC, Chi gets half of it.</p><div class="equation">24 × ½ = <strong>12 <small>USDC</small></strong></div><a class="action" href="#booking">Try the example ' +
    arrow +
    '</a></aside></div>' +
    '<div class="answers"><h2>Common questions</h2>' +
    '<details><summary>Can I use this for a real booking?' +
    icon('down') +
    '</summary><p>CrewReturn currently uses test USDC on Stellar Testnet. The solo demo creates temporary accounts for the three contributors, studio and sponsor. For separate approvals, ' +
    out('sign as a crew', './crew.html') +
    ' with three browser profiles or devices.</p></details>' +
    '<details><summary>What if the studio keeps some of the deposit?' +
    icon('down') +
    '</summary><p>Everyone shares the deduction in proportion to their deposit. If the refund arrives in parts, the same rule applies to the total. CrewReturn can’t compel the studio to pay or decide who caused the damage.</p></details>' +
    '<details><summary>Who can release the refund?' +
    icon('down') +
    '</summary><p>Anyone can submit the payout once the money comes back. A Stellar smart contract limits what it can collect and sends only to the agreed accounts. It reads the account balance. An unrelated transfer could use up part of the limit. The receipt verifier checks the studio payment separately.</p><p>The collection window lasts 110,000 ledgers. Late or excess funds can require all three keys. Each recipient needs an open USDC trustline.</p></details>' +
    '<details><summary>What gets saved?' +
    icon('down') +
    '</summary><p>Use fictional names. The network records test amounts, account addresses and a booking reference. Names stay in the local receipt. The solo demo saves up to eight receipts on this device. Temporary keys stay in the tab until completion. The separate signing flow keeps its keys in each browser until reset.</p></details>' +
    '<details><summary>Where do studios use deposits?' +
    icon('down') +
    '</summary><p>' +
    out('SkyLight Studio', 'https://slstudio.ae/blog/shared-studio-booking-split-cost-dubai/') +
    ' describes shared rentals billed to one person. ' +
    out('Èka Studios', 'https://www.ekastudios.cc/faq.php') +
    ' explains how a caution fee can cover damage or overtime. Neither studio participated in this demo.</p></details></div></section>'
  );
}
const page = () => location.hash.slice(1) || 'booking';
function go(name) {
  location.hash = name;
  render();
}
function render() {
  const which = page();
  const opened = [...root.querySelectorAll('details[open][data-fold]')].map((node) => node.dataset.fold);
  const same = root.dataset.page === which + active;
  root.dataset.page = which + active;
  document.querySelectorAll('nav a').forEach((n) => {
    if (n.hash === '#' + (which === 'run' ? 'booking' : which)) n.setAttribute('aria-current', 'page');
    else n.removeAttribute('aria-current');
  });
  const content =
    which === 'receipts'
      ? proof()
      : which === 'guide'
        ? guide()
        : which === 'run' && current
          ? progress()
          : desk();
  const banner =
    current && which !== 'run'
      ? '<a class="banner" href="#run">' +
        (running ? 'Booking in progress' : 'Booking paused') +
        ' · View booking →</a>'
      : '';
  root.innerHTML = banner + content;
  if (same)
    root.querySelectorAll('details[data-fold]').forEach((node) => {
      if (opened.includes(node.dataset.fold)) node.open = true;
    });
  document.title =
    ({ receipts: 'Booking receipt', guide: 'How it works', run: 'Your booking' }[which] ||
      'Split a studio bill') + ' · CrewReturn';
  updateDial();
}
function clear() {
  current = null;
  plan = initial();
  fail = '';
  try {
    sessionStorage.removeItem(cache);
  } catch {}
  go('booking');
}
document.addEventListener('click', (ev) => {
  const act = ev.target.closest('[data-act]')?.dataset.act;
  if (!act) return;
  switch (act) {
    case 'edit':
      if (!current) edit();
      break;
    case 'reset':
      plan = initial();
      sheet.close();
      render();
      break;
    case 'close':
      sheet.close();
      break;
    case 'example':
      compare();
      break;
    case 'swap':
      if (!current) plan = swapDeposits(plan) ?? plan;
      sheet.close();
      render();
      live.textContent = 'The deposits changed. Everyone’s total stayed the same.';
      break;
    case 'open-file':
      openFile();
      break;
    case 'launch':
      launch();
      break;
    case 'resume':
      go('run');
      break;
    case 'start':
      if (busy() || current) return;
      sheet.close();
      current = start(structuredClone(plan), CONTRACT);
      current.receipt.wasmHash = WASM;
      store(current);
      go('run');
      run();
      break;
    case 'retry':
      run();
      break;
    case 'verify':
      verifyNow();
      break;
    case 'download': {
      const e = list()[active];
      download(e, 'CrewReturn-' + e.memo);
      break;
    }
    case 'discard':
      if (!busy())
        dialog(
          '<h2 id="dialog-title">Leave this booking?</h2><p>This clears the test keys and local progress. Confirmed Testnet history will remain public. Only disposable test funds are involved.</p><button class="action" data-act="clear">Clear booking</button><button class="show" data-act="close">Keep booking</button>',
        );
      break;
    case 'clear':
      sheet.close();
      clear();
      break;
  }
});
root.addEventListener('input', (ev) => {
  if (!current && ev.target.id === 'refund') {
    plan.refund = Number(ev.target.value);
    updateDial();
  }
});
root.addEventListener('change', (ev) => {
  if (ev.target.id === 'pick') {
    active = ev.target.value;
    verified = null;
    render();
  }
});
window.addEventListener('hashchange', () => {
  sheet.close();
  render();
  window.scrollTo(0, 0);
  root.focus({ preventScroll: true });
});
let invoice;
const getFile = async (key) =>
  globalThis.CR_ARCHIVE?.[key] || (await (await fetch('./proof/' + key + '.json')).json());
render();
try {
  const [one, two, three, info] = await Promise.all(['pilot', 'split', 'crew', 'invoice'].map(getFile));
  invoice = info;
  cases = { pilot: one, split: two, crew: three };
  if (page() === 'receipts') render();
} catch {
  loadFailed = true;
  if (page() === 'receipts') render();
}
