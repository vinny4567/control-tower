// ⛔ The Control Tower never puts a key in an address it sends to our backend (jarvis-voice) — board
// wt-jarvis-voice-lockdown, 12/23. An address is kept in browser history and in the server's request logs. The Online tab's
// commands, live orders and the busy level now send the Control Tower token as an x-orders-token header. RUNS each real
// function out of index.html with a recording fetch, then a scan of the whole page backs it up. (The Watch Tower has the
// same check, with its Email tab, in control-tower-2.)
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let bad = 0;
const ok = (t, c, x) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || x === undefined ? '' : '  → ' + JSON.stringify(x).slice(0, 500))); };
const brace = (from) => { const i = src.indexOf(from); if (i < 0) return ''; let d = 0; for (let k = src.indexOf('{', i); k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}') { d--; if (!d) return src.slice(i, k + 1); } } return ''; };
const hdr = (o, n) => (o && o.headers ? new Headers(o.headers).get(n) : null);
const BASE = 'https://jv.test';
// a fetch that records what it was asked and answers like the server would
const recorder = (answer = {}) => { const rec = []; const f = async (u, o) => { rec.push({ u: String(u), o: o || {} }); return { ok: true, status: 200, json: async () => ({}), ...answer }; }; return { rec, f }; };
const run = async (fn) => { try { return { v: await fn() }; } catch (e) { return { err: String((e && e.message) || e) }; } };

console.log('A. the Control Tower token goes as x-orders-token: Online tab commands, live orders, the busy level');
{
  const PC = brace('function pushCmd(action,args,target){'), RC = brace('async function refreshCmdConsole(){'),
    LL = brace('async function loadLiveOrders(){'), SB = brace('function setBusy(level){');
  ok('(pushCmd, refreshCmdConsole, loadLiveOrders and setBusy are where this check expects them)', !!PC && !!RC && !!LL && !!SB);
  const key = () => 'K-orders';
  if (PC) {
    const R = recorder();
    const r = await run(() => new Function('ordersKey', 'CMD_API', 'fetch', 'setTimeout', 'refreshCmdConsole', 'alert', PC + '\nreturn pushCmd;')(key, BASE + '/cmd', R.f, () => {}, () => {}, () => {})('availability', { item: 'Calamari', state: 'off' }, '/menus'));
    const g = R.rec[0] || {};
    ok('an Online tab command keeps its action, item and page in the address, with no key there', !r.err && g.u === BASE + '/cmd/push?action=availability&args=' +
      encodeURIComponent(JSON.stringify({ item: 'Calamari', state: 'off' })) + '&target=' + encodeURIComponent('/menus'), { err: r.err, url: g.u });
    ok('…and the token as x-orders-token', hdr(g.o, 'x-orders-token') === 'K-orders', hdr(g.o, 'x-orders-token'));
  }
  if (RC) {
    const R = recorder();
    const r = await run(() => new Function('ordersKey', 'CMD_API', 'fetch', 'renderCmdConsole', RC + '\nreturn refreshCmdConsole;')(key, BASE + '/cmd', R.f, () => {})());
    const g = R.rec[0] || {};
    ok('the command list: exactly /cmd/list, token as x-orders-token', !r.err && g.u === BASE + '/cmd/list' && hdr(g.o, 'x-orders-token') === 'K-orders', { err: r.err, url: g.u });
  }
  if (LL) {
    const R = recorder({ json: async () => ({ orders: [], updatedAt: '2026-12-23T12:00:00Z' }) });
    const logged = [];
    const r = await run(() => new Function('ordersKey', 'ORDERS_API', 'fetch', 'console',
      "let liveOrders=null, liveOrdersAt=null, ordersSnapshot=null; const saveOrdersSnapshot=()=>{}, snapshotFresh=()=>false, liveOrdersHTML=()=>'', document={getElementById:()=>null};\n" +
      LL + '\nreturn loadLiveOrders;')(key, BASE + '/orders', R.f, { error: (...a) => logged.push(a.map(String).join(' ')) })());
    const g = R.rec[0] || {};
    ok('live orders: exactly /orders, token as x-orders-token, and the answer read without a hitch', !r.err && !logged.length && g.u === BASE + '/orders' && hdr(g.o, 'x-orders-token') === 'K-orders', { err: r.err, logged, url: g.u });
  }
  if (SB) {
    const R = recorder();
    const r = await run(() => new Function('ordersKey', 'BUSY_API', 'fetch', 'localStorage', 'renderBusy', 'let busyLevel=0;\n' + SB + '\nreturn setBusy;')(key, BASE + '/busy/set', R.f, { setItem() {} }, () => {})(2));
    const g = R.rec[0] || {};
    ok('the busy level: /busy/set?level=2, token as x-orders-token', !r.err && g.u === BASE + '/busy/set?level=2' && hdr(g.o, 'x-orders-token') === 'K-orders', { err: r.err, url: g.u });
  }
}

console.log('\nB. nowhere on the page does an address to our backend carry a key');
{
  const code = src.split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
  // every expression that starts from one of our backend's addresses, to the end of its statement
  const uses = [...code.matchAll(/\b(CMD_API|ORDERS_API|BUSY_API|ASK_API)\b[^;\n]*/g)].map((m) => m[0]);
  ok('(the scan finds our backend\'s addresses: ' + uses.length + ')', uses.length >= 8, uses.length);
  const keyed = uses.filter((u) => /key=/.test(u));
  ok('⛔ none of them puts key= in the address', keyed.length === 0, keyed.map((u) => u.slice(0, 120)));
  const built = [...code.matchAll(/\bu\+='[^']*key=/g)].map((m) => m[0]);
  ok('⛔ no address is extended with key= afterwards (u+=\'&key=…\')', built.length === 0, built);
}

console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
