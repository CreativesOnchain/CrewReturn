import { initial, validate, total, dues, crew, cents, decimal, inspect, check } from './network.mjs';
import { start, session, share, swapDeposits } from './booking.mjs';
import { comparison, signingLink, statement, studioCsv, overtime } from './statement.mjs';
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
  loadFailed = false,
  loaded = false,
  undo = null,
  found = null,
  findError = '',
  finding = false;
const published = 'https://creativesonchain.github.io/CrewReturn/';
const paymentHash = (e) => e.tx.find((t) => t.id === 'booking').hash;
const paymentURL = (e) => published + '#payment/' + paymentHash(e);
const shortAmount = (v) => {
  const value = units(v);
  return value.includes('.') && value.split('.')[1].length === 1 ? value + '0' : value;
};
const busy = () => running;
function store(s) {
  try {
    sessionStorage.setItem(cache, json(s));
  } catch {}
}
function download(data, filename, csv = false) {
  const u = URL.createObjectURL(
    new Blob([csv ? data : json(data)], { type: csv ? 'text/csv;charset=utf-8' : 'application/json' }),
  );
  const a = document.createElement('a');
  a.href = u;
  a.download = filename + (csv ? '.csv' : '.json');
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
function gapNote(p) {
  const { byDeposit, byBill, beneficiary: i, gap } = comparison(p);
  if (gap === 0n) return 'Both splits give the same refund. <b>Compare</b>';
  return (
    esc(p.names[i]) +
    ' gets <strong>' +
    shortAmount(byDeposit[i]) +
    '</strong> instead of ' +
    shortAmount(byBill[i]) +
    '. <b>Why?</b>'
  );
}
function desk() {
  const p = plan,
    dep = total(p.deposits);
  return (
    '<div class="board"><section class="intro"><h1>One studio bill.<br><em>Separate refunds.</em></h1>' +
    '<p>Pay for a shoot together. Each person gets their share of the deposit back, even if the organizer goes offline.</p></section>' +
    '<section class="left"><div class="table-head"><h2>Who pays what <small>USDC</small></h2><button class="edit" data-act="edit" ' +
    (current ? 'disabled' : '') +
    '>' +
    icon('pen', 16) +
    ' Edit split</button></div>' +
    memberTable(p) +
    '<div class="desk-tools">' +
    (current
      ? ''
      : '<button class="show" data-act="overtime">' +
        icon('receipt', 17) +
        ' Try an overtime charge</button>') +
    '<button class="show" data-act="example">Compare refund splits</button></div></section>' +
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
    '<div class="limits"><span>0.01</span><button data-act="reset" id="restore" ' +
    (current ? 'disabled' : '') +
    '>Restore example</button><span>' +
    num(dep) +
    ' USDC</span></div></div>' +
    '<div class="body"><div class="return-title"><h2>Who gets what <small>USDC</small></h2><button class="mobile-edit" data-act="edit" ' +
    (current ? 'disabled' : '') +
    '>' +
    icon('pen', 15) +
    ' Edit split</button></div>' +
    '<div id="chart" aria-live="polite" aria-atomic="true">' +
    chart(p) +
    '</div><div class="tip"><button data-act="example" id="difference">' +
    gapNote(p) +
    '</button>' +
    (undo && !current ? '<button class="show" data-act="undo">Undo swap</button>' : '') +
    '</div><button data-act="' +
    (current ? 'resume' : 'launch') +
    '" class="action">' +
    (current ? (running ? 'View progress' : 'Resume booking') : 'Test a booking') +
    arrow +
    '</button>' +
    '<div class="subline">No wallet needed <span>·</span> <a data-act="sample" href="#receipts">See a completed booking</a></div></div></section></div>'
  );
}
function updateDial() {
  document.querySelector('.invite').href = signingLink(plan);
  const r = $('#refund');
  if (!r) return;
  r.style.setProperty('--progress', ((plan.refund - 1) / (total(plan.deposits) - 1)) * 100 + '%');
  r.setAttribute('aria-valuetext', num(plan.refund) + ' USDC');
  $('#dial').innerHTML = dial();
  $('#chart').innerHTML = chart(plan);
  $('#difference').innerHTML = gapNote(plan);
  $('#restore').style.visibility =
    current || JSON.stringify(plan) === JSON.stringify(initial()) ? 'hidden' : 'visible';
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
  if (ev.target.id === 'find-form') {
    const input = sheet.querySelector('#payment-id');
    const hash = input.value.trim().toLowerCase();
    if (!/^[0-9a-f]{64}$/.test(hash)) {
      sheet.querySelector('.error').textContent = 'Enter the 64-character hash of the studio payment.';
      return;
    }
    sheet.close();
    if (location.hash === '#payment/' + hash) findPayment(hash);
    else location.hash = 'payment/' + hash;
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
    undo = null;
    sheet.close();
    render();
  } catch (e) {
    sheet.querySelector('.error').textContent = e.message;
  }
});
function overtimeExample() {
  if (current) return;
  dialog(`<h2 id="dialog-title">The shoot ran over</h2>
  <p>Try a one-hour shoot with a 100 USDC fee and a 200 USDC deposit. The crew agreed to share overtime costs in proportion to their deposits.</p>
  <label class="refundfield">Extra minutes <input id="minutes" value="8" type="number" min="0" max="39" step="1" required></label>
  <div class="slip" id="overtime-totals" aria-live="polite"></div>
  <p class="fine">Modeled on <a class="inklink" href="https://www.allure-studios.ca/manhattan-studio/" target="_blank" rel="noopener noreferrer">Allure’s published rates ↗</a>. This example uses test USDC, a fictional crew and one invoice. Allure collects the deposit separately and has no affiliation with CrewReturn.</p>
  <button class="action" data-act="apply-overtime">Use this split ${arrow}</button><button class="show" data-act="close">Keep current booking</button>`);
  const input = sheet.querySelector('#minutes');
  const preview = () => {
    const ok = input.validity.valid;
    sheet.querySelector('[data-act="apply-overtime"]').disabled = !ok;
    const mins = Number(input.value);
    sheet.querySelector('#overtime-totals').innerHTML = ok
      ? '<div><span>' +
        mins +
        ' min × 5 USDC</span><b>' +
        num(mins * 500) +
        ' USDC</b></div><div><span>Deposit returned</span><b>' +
        money(overtime(mins).refund) +
        '</b></div>'
      : 'Enter 0 to 39 whole minutes to leave a positive return.';
  };
  input.addEventListener('input', preview);
  preview();
}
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
      ' USDC. You agree on the deposit split before paying. The last person gets any rounding remainder.</p>' +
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
      '<p>We’ll try paying one cent short. No USDC moves on that attempt, though a network fee applies. Then we’ll add the cent, pay the studio and return each share.</p>' +
      '<p class="fine">Keep this tab open for about two minutes. Test account addresses, amounts and the booking reference are public.</p>' +
      '<button class="action" data-act="start">Start test booking ' +
      arrow +
      '</button><a class="show" href="' +
      signingLink(plan) +
      '">Sign this split with three devices ↗</a>' +
      (plan.names.join() === initial().names.join()
        ? ''
        : '<p class="fine">The signing page uses Ada, Ben and Chi in this order. Only the amounts carry over.</p>'),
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
  short: 'One cent short · no USDC moved',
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
    'One person is 0.01 USDC short. The invoice fails without moving any USDC.',
    ['short'],
  ],
  [
    'Pay the studio',
    'We add the missing cent first. Then all four payments settle together.',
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
      ? '<p class="running" role="status"><i></i> ' +
        esc(labels[job] || 'Waiting for Stellar') +
        '…</p><p class="fine">Keep this tab open. You can check a <a class="inklink" data-act="sample" href="#receipts">completed example</a> while you wait.</p>'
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
    if (page() === 'run' || !location.hash.startsWith('#payment/')) {
      active = e.memo;
      verified = null;
    }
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
  return {
    ...cases,
    ...Object.fromEntries(archive.map((e) => [e.memo, e])),
    ...(found ? { found } : {}),
  };
}
function verifiedCollector(receipt, report) {
  if (!report?.ok || !report.settlement?.collector) return '';
  const { collector, payoutSources } = report.settlement;
  const index = crew.findIndex((k) => receipt.accounts[k] === collector);
  if (index < 0 || payoutSources.length !== 3 || !payoutSources.every((k) => k === collector)) return '';
  return (
    '<p><b>Who released the refund?</b>' +
    esc(receipt.plan.names[index]) +
    '’s account submitted collection and all three payouts. ' +
    out('View account', explorer + 'account/' + collector) +
    '</p>'
  );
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
    verifiedCollector(list()[active], verified) +
    (verified.ok
      ? '<small>Verified at ledger ' + Number(verified.ledger).toLocaleString('en-US') + '</small>'
      : '') +
    '</details>' +
    (verified.ok && verified.settlement
      ? '<button class="studio-action" data-act="studio">' +
        icon('receipt', 18) +
        ' View studio statement ' +
        arrow +
        '</button>'
      : '')
  );
}
async function verifyNow() {
  if (checking || finding) return;
  const e = list()[active],
    key = active,
    pass = lookupVersion;
  checking = true;
  step = '';
  render();
  try {
    const { verify } = await import('./verify.mjs');
    const result = await verify(e, (n, t) => {
      step = n + ' / ' + t;
      if ($('#verify')) $('#verify').innerHTML = checks();
    });
    if (key === active && pass === lookupVersion) verified = result;
  } catch (error) {
    if (key !== active || pass !== lookupVersion) return;
    verified = {
      ok: false,
      unavailable: true,
      checks: [{ ok: false, label: 'Live check unavailable', detail: cleanError(error) }],
    };
  } finally {
    checking = false;
    if (page() === 'receipts') render();
  }
}
function showSearch() {
  const sample = cases.crew
    ? paymentHash(cases.crew)
    : '9f000d11173d710fe40f2d2b78053d200e80b2a30b93f3fa28f44195a9d22d9b';
  dialog(`<h2 id="dialog-title">Find a booking</h2>
    <p>Enter the transaction hash of the payment the studio received. We’ll rebuild the split from Stellar and check the payouts. No receipt file or organizer needed.</p>
    <form id="find-form"><label class="box">Studio payment hash<input id="payment-id" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="64 characters" required></label>
    <p role="alert" class="error"></p>
    <button class="action" type="submit">Find and verify ${arrow}</button>
    <button type="button" class="show" data-act="example-lookup" data-id="${esc(sample)}">Use a completed group payment</button></form>
    <p class="fine">Only settled CrewReturn bookings on Stellar Testnet with accessible history are supported.</p>`);
}
let lookupVersion = 0;
async function findPayment(hash) {
  const version = ++lookupVersion;
  finding = true;
  findError = '';
  verified = null;
  render();
  try {
    if (!/^[a-f0-9]{64}$/.test(hash)) throw Error('Use the 64-character hash of the studio payment.');
    const { lookupReceipt } = await import('./lookup.mjs');
    const { receipt, verdict } = await lookupReceipt(hash);
    if (version !== lookupVersion) return;
    if (!verdict.ok) throw Error('This booking did not pass all the checks.');
    found = receipt;
    active = 'found';
    verified = verdict;
  } catch (error) {
    if (version === lookupVersion)
      findError = error.unavailable
        ? 'Payment history is unavailable. Try again later or open an example.'
        : String(error.message).slice(0, 200);
  } finally {
    if (version === lookupVersion) {
      finding = false;
      render();
    }
  }
}
function shareReceipt(e) {
  const url = paymentURL(e);
  dialog(`<h2 id="dialog-title">Share this receipt</h2>
 <p>Anyone with this link can check the booking on Stellar Testnet. It contains only the public studio payment hash. Each device looks up the amounts again.</p>
 <label class="box">Receipt link<input readonly id="share-url" value="${esc(url)}"></label>
 <button class="action" data-act="copy-url">Copy link</button>
 <a class="show" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Open receipt in a new tab ↗</a>
 <p class="fine">The link needs live transaction history. Save the receipt file to keep a copy.</p>`);
}
function studio(e) {
  const report = verified;
  const { invoice, refunds, returned, retained } = statement(e, report);
  const posted = (label, entry, sign = '') =>
    '<div><span class="inklink">' +
    out(label, txurl(entry.hash)) +
    '</span><b>' +
    sign +
    money(entry.amount) +
    '</b></div>';
  dialog(`<h2 id="dialog-title">Studio statement</h2>
 <p>One invoice, paid in full. The three contributions went to the booking account. Only its final transfer went to the studio.</p>
 <div class="slip"><div><span>Invoice memo</span><b>${esc(invoice.memo)}</b></div>
 ${posted('Studio payment', invoice)}
 ${refunds.map((t, i) => posted(refunds.length > 1 ? 'Refund ' + (i + 1) : 'Refund', t, '−')).join('')}
 <div><span>Net received</span><b>${money(retained)}</b></div></div>
 <p>The studio returned ${num(returned)} USDC to the original booking account. The crew received all of that return.</p>
 <p class="fine">Booking account · ${out(short(invoice.from), explorer + 'account/' + invoice.from)}<br>Studio account · ${out(short(invoice.to), explorer + 'account/' + invoice.to)}<br>Testnet activity checked at ledger ${Number(verified.ledger).toLocaleString('en-US')}.</p>
 <button class="action" data-act="csv">${icon('download', 18)} Download statement CSV</button><button class="show" data-act="share">Share receipt link</button>`);
  sheet.querySelector('[data-act="csv"]').onclick = () =>
    download(studioCsv(e, report), 'Studio-' + e.memo, true);
}
function proof() {
  const choices = list(),
    e = choices[active];
  const retry = loadFailed
    ? '<p class="note">Some examples are unavailable. <button class="show" data-act="reload">Try again</button></p>'
    : '';
  if (finding || findError || !e)
    return (
      '<section class="receipts narrow"><h1>Booking receipt</h1><div class="work">' +
      (finding
        ? '<p class="running" role="status"><i></i> Looking up the payment on Stellar…</p>'
        : findError
          ? '<p class="warning" role="alert">' +
            esc(findError) +
            '</p><button class="show" data-act="lookup">Try another payment</button>'
          : !loaded
            ? '<p>Loading receipts…</p>'
            : retry) +
      '<div class="desk-tools"><button class="show" data-act="sample">Browse examples</button><button class="show" data-act="open-file">Verify a saved receipt</button></div></div></section>'
    );
  const p = e.plan,
    deposit = total(p.deposits),
    deducted = deposit - p.refund;
  const opts = {
    pilot: 'Single refund',
    split: 'Two installments',
    crew: 'Separate signatures',
    overtime: 'Eight minutes overtime',
    found: 'From Stellar · ' + (found?.memo?.slice(-4) || ''),
  };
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
    active === 'found'
      ? 'These are the returns recorded so far. Ada, Ben and Chi stand for the three accounts in payment order. Names aren’t stored on Stellar.'
      : active === 'split'
        ? 'The studio sent 9 USDC, then 15 USDC. Each person got the same total as they would from one refund.'
        : active === 'overtime'
          ? 'Eight extra minutes cost 40 USDC. Three separate signers approved the split in an automated Testnet trial. Chi released all three shares.'
          : active === 'crew'
            ? 'The host closed the booking after the refund. Chi then released all three shares. One tester used three separate browser sessions.'
            : active === 'pilot'
              ? 'Chi covered half the deposit and received half the refund, even though she paid the smallest bill.'
              : 'Each person received a share of the refund based on their deposit.';
  const status = archive.includes(e)
    ? 'Your test booking'
    : active === 'found'
      ? 'From Stellar'
      : 'Example booking';
  return (
    '<section class="receipts"><div class="proof-head"><h1>Booking receipt</h1><div class="receipt-tools"><button class="show" data-act="lookup">Find by payment</button><label class="choose"><select id="pick" aria-label="Choose a receipt" ' +
    (checking ? 'disabled' : '') +
    '>' +
    names +
    '</select>' +
    icon('down', 16) +
    '</label></div></div>' +
    retry +
    '<div class="receipt-grid"><div class="summary-card"><div class="back-total"><div>' +
    icon('return', 21) +
    (active === 'found' ? 'Refunds so far' : 'Refund paid') +
    '</div><strong>' +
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
    (active === 'found'
      ? 'The studio returned ' + num(p.refund) + ' USDC as of this check.'
      : deducted
        ? 'The studio deducted ' + num(deducted) + ' USDC and sent back ' + num(p.refund) + ' USDC.'
        : 'The studio returned the full deposit.') +
    (active === 'found' ? ' The studio balance was ' : ' The studio kept ') +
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
    (active === 'pilot' && invoice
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
    '<div class="receipt-links"><button class="show file-button" data-act="share">Share receipt link</button><button class="show file-button" data-act="open-file">' +
    icon('upload', 17) +
    ' Verify a saved receipt</button></div></aside></div></section>'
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
    '<details><summary>Can the studio check a payment without the organizer?' +
    icon('down') +
    '</summary><p>Open Receipts and choose Find by payment. Paste the hash of the studio payment after the refund has settled. CrewReturn reconstructs the booking from Stellar and checks the transfers and remaining claims. The studio can download a CSV of its own incoming payment and outgoing returns. This requires available transaction history.</p></details>' +
    '<details><summary>What gets saved?' +
    icon('down') +
    '</summary><p>Use fictional names. The network records test amounts, account addresses and a booking reference. Names stay in the local receipt. The solo demo saves up to eight receipts on this device. Temporary keys stay in the tab until completion. The separate signing flow keeps its keys in each browser until reset.</p></details>' +
    '<details><summary>Where do studios use deposits?' +
    icon('down') +
    '</summary><p>' +
    out('SkyLight Studio', 'https://slstudio.ae/blog/shared-studio-booking-split-cost-dubai/') +
    ' describes shared rentals billed to one person. ' +
    out('Èka Studios', 'https://www.ekastudios.cc/faq.php') +
    ' explains how a caution fee can cover damage or overtime. Neither studio participated in this demo.</p></details>' +
    '<details><summary>Would this work for my studio?' +
    icon('down') +
    '</summary><p>The studio would need to accept Stellar USDC, recognize a payment inside a four-operation transaction and return funds to the original booking account before the allowance expires. A card-only or bank-only refund requires a different route. Try the ' +
    out('studio trial', 'https://github.com/CreativesOnchain/CrewReturn/blob/main/docs/field-trial.md') +
    ' with fictional details.</p></details></div></section>'
  );
}
const page = () =>
  location.hash.startsWith('#payment/') ? 'receipts' : location.hash.slice(1) || 'booking';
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
    case 'sample':
      ev.preventDefault();
      active = cases.crew ? 'crew' : Object.keys(list())[0] || 'pilot';
      findError = '';
      verified = null;
      if (!list()[active] && loaded) loadSamples();
      go('receipts');
      break;
    case 'overtime':
      overtimeExample();
      break;
    case 'apply-overtime':
      plan = overtime(Number(sheet.querySelector('#minutes').value));
      undo = null;
      sheet.close();
      render();
      $('#difference')?.focus({ preventScroll: true });
      break;
    case 'reload':
      loadSamples();
      break;
    case 'lookup':
      showSearch();
      break;
    case 'example-lookup': {
      const field = sheet.querySelector('#payment-id');
      field.value = ev.target.closest('[data-id]').dataset.id;
      field.focus();
      field.select();
      break;
    }
    case 'studio':
      if (verified?.ok) studio(list()[active]);
      break;
    case 'share':
      shareReceipt(list()[active]);
      break;
    case 'copy-url': {
      const field = sheet.querySelector('#share-url'),
        button = ev.target.closest('button');
      field.select();
      navigator.clipboard?.writeText(field.value).then(
        () => (button.textContent = 'Link copied'),
        () => (button.textContent = 'Select and copy the link above'),
      );
      break;
    }
    case 'undo':
      if (undo && !current) {
        plan = { ...undo, refund: plan.refund };
        undo = null;
        render();
        $('#difference').focus();
      }
      break;
    case 'edit':
      if (!current) edit();
      break;
    case 'reset':
      if (current) return;
      undo = null;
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
      if (!current) {
        undo = plan;
        plan = swapDeposits(plan) ?? plan;
      }
      sheet.close();
      render();
      $('#difference')?.focus();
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
      undo = null;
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
    if (location.hash.startsWith('#payment/') && active !== 'found') location.hash = 'receipts';
    render();
  }
});
function route() {
  sheet.close();
  if (location.hash.startsWith('#payment/')) findPayment(location.hash.slice(9));
  else {
    if (finding) lookupVersion++;
    finding = false;
    findError = '';
    render();
  }
  window.scrollTo(0, 0);
  root.focus({ preventScroll: true });
}
window.addEventListener('hashchange', route);
let invoice;
async function getFile(key) {
  if (globalThis.CR_ARCHIVE?.[key]) return globalThis.CR_ARCHIVE[key];
  const res = await fetch('./proof/' + key + '.json', { signal: AbortSignal.timeout(12000) });
  if (!res.ok) throw Error('Example unavailable');
  return res.json();
}
async function loadSamples() {
  loaded = false;
  const samples = ['pilot', 'split', 'browser', 'overtime', 'invoice'];
  const results = await Promise.allSettled(samples.map(getFile));
  for (const [i, r] of results.entries()) {
    if (r.status !== 'fulfilled') continue;
    if (samples[i] === 'invoice') {
      invoice = r.value;
      continue;
    }
    const e = r.value;
    try {
      validate(e.plan);
      if (e.network === 'TESTNET' && /^[0-9a-f]{64}$/.test(paymentHash(e)))
        cases[i === 2 ? 'crew' : samples[i]] = e;
    } catch {
      /* Keep other receipts usable when an example is missing. */
    }
  }
  loaded = true;
  loadFailed = Object.keys(cases).length < 4;
  if (!list()[active]) active = Object.keys(list())[0] || 'pilot';
  if (page() === 'receipts') render();
}
route();
loadSamples();
