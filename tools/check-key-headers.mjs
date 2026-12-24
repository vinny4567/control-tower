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
const line = (from) => { const i = src.indexOf(from); return i < 0 ? '' : src.slice(i, src.indexOf('\n', i)); };
const hdr = (o, n) => (o && o.headers ? new Headers(o.headers).get(n) : null);
const BASE = 'https://jv.test';
// a fetch that records what it was asked and answers like the server would; like a browser's fetch, it THROWS a TypeError
// for a header it can't send (a value outside Latin-1), before anything is sent. `tried` counts every call, sent or not.
const recorder = (answer = {}) => { const rec = [], tried = []; const f = async (u, o) => { tried.push(String(u)); if (o && o.headers) new Headers(o.headers); rec.push({ u: String(u), o: o || {} }); return { ok: true, status: 200, json: async () => ({}), ...answer }; }; return { rec, tried, f }; };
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
      "let liveOrders=null, liveOrdersAt=null, ordersSnapshot=null; const saveOrdersSnapshot=()=>{}, snapshotFresh=()=>false, liveOrdersHTML=()=>'', document={getElementById:()=>null}, noteOrdersFeed=()=>{}, ordersUnreached=()=>{}, ordersBadge=()=>'';\n" +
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

console.log('\nC. a saved orders key that can\'t go in a header is never sent, and Online Orders says why (Jarvis 12/23, as in the Watch Tower)');
{
  const AK = line('function ctAsciiKey(k){'), OK = line('function ordersKey(){'), OR = line('function ordersKeyRefused(){'), LH = brace('function liveOrdersHTML(){'),
    PC = brace('function pushCmd(action,args,target){'), RC = brace('async function refreshCmdConsole(){'), LL = brace('async function loadLiveOrders(){'), SB = brace('function setBusy(level){');
  ok('(ctAsciiKey, ordersKey, ordersKeyRefused and the Online Orders card are where this check expects them)', !!AK && !!OK && !!OR && !!LH && !!PC && !!RC && !!LL && !!SB);
  // the orders key saved on its own, the other keys on this origin opposite, so a helper that read the wrong key can't pass
  const store = {}, sets = []; const ls = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => sets.push([k, String(v)]) };
  const save = (v, others) => { for (const k of Object.keys(store)) delete store[k]; if (v !== null) store.ct_orders_key = v; for (const k of ['ct_sched_key', 'ct_mail_key', 'ct_kv_key']) store[k] = others; };
  const G = new Function('localStorage', AK + '\n' + OK + '\n' + OR + '\nreturn { ordersKey, refused: typeof ordersKeyRefused === "function" ? ordersKeyRefused : () => "missing" };')(ls);
  const KEYS = [['a real key', 'ct-Ab3_x-9.Q', 'good'], ['iOS "…"', 'ct-Ab3…', 'refused'], ['a curly quote', 'ct-\u201cAb3\u201d', 'refused'], ['an en dash', 'ct\u2013Ab3', 'refused'],
    ['a Latin-1 letter', 'ct-Ab3\u00e9', 'refused'], ['a space inside', 'ct-Ab 3', 'refused'], ['a newline', 'ct-Ab3\n', 'refused'], ['nothing saved', null, 'none'], ['an empty string', '', 'none']];
  for (const [label, v, kind] of KEYS) {
    save(v, kind === 'refused' ? 'ct-Ab3_x-9.Q' : 'ct-Ab3…');
    const k = G.ordersKey(), rf = G.refused();
    ok((kind === 'refused' ? '⭐ ' : '') + 'ordersKey with ' + label + ': ' + (kind === 'good' ? 'the key' : 'no key') + ', and ordersKeyRefused ' + (kind === 'refused'), k === (kind === 'good' ? v : '') && rf === (kind === 'refused'), { k, rf });
  }
  save('ct-Ab3…', 'ct-Ab3_x-9.Q');
  { const R = recorder(), alerts = [];
    const r = await run(() => new Function('ordersKey', 'CMD_API', 'fetch', 'setTimeout', 'refreshCmdConsole', 'alert', PC + '\nreturn pushCmd;')(G.ordersKey, BASE + '/cmd', R.f, () => {}, () => {}, (m) => alerts.push(m))('availability', { item: 'Calamari', state: 'off' }, '/menus'));
    ok('⭐ an Online tab command with a "…" key saved: nothing is attempted (it asks for the token instead)', !r.err && R.tried.length === 0 && alerts.length === 1, { err: r.err, tried: R.tried, alerts }); }
  { const R = recorder();
    const r = await run(() => new Function('ordersKey', 'CMD_API', 'fetch', 'renderCmdConsole', RC + '\nreturn refreshCmdConsole;')(G.ordersKey, BASE + '/cmd', R.f, () => {})());
    ok('⭐ the command list with a "…" key saved: nothing is attempted', !r.err && R.tried.length === 0, { err: r.err, tried: R.tried }); }
  { const R = recorder(); sets.length = 0;
    const r = await run(() => new Function('ordersKey', 'BUSY_API', 'fetch', 'localStorage', 'renderBusy', 'let busyLevel=0;\n' + SB + '\nreturn setBusy;')(G.ordersKey, BASE + '/busy/set', R.f, ls, () => {})(2));
    ok('⭐ the busy level with a "…" key saved: nothing is attempted, and the level is still kept on this device, as before', !r.err && R.tried.length === 0 && JSON.stringify(sets) === JSON.stringify([['ct_busy', '2']]), { err: r.err, tried: R.tried, sets }); }
  for (const [label, v] of [['iOS "…"', 'ct-Ab3…'], ['a Latin-1 letter', 'ct-Ab3\u00e9']]) {
    save(v, 'ct-Ab3_x-9.Q');
    const el = { innerHTML: '' }, R = recorder({ json: async () => ({ orders: [], updatedAt: '2026-12-23T12:00:00Z' }) }), logged = [];
    const L = new Function('ORDERS_API', 'localStorage', 'fetch', 'console', 'document',
      "let liveOrders=null, liveOrdersAt=null, ordersSnapshot=null; const saveOrdersSnapshot=()=>{}, snapshotFresh=()=>false;\n" +
      AK + '\n' + OK + '\n' + OR + '\n' + LH + '\n' + LL + '\nreturn { load: loadLiveOrders, state: () => liveOrders };')(BASE + '/orders', ls, R.f, { error: (...a) => logged.push(a.map(String).join(' ')) }, { getElementById: (id) => (id === 'live-orders-list' ? el : null) });
    const r = await run(() => L.load());
    ok('⭐ live orders, the saved key with ' + label + ': nothing attempted, nothing logged, and the card says the saved key can’t be sent (never showing it)',
      !r.err && R.tried.length === 0 && !logged.length && L.state() === 'nokey' && /The orders key saved on this device has a character that can’t be sent/.test(el.innerHTML) && !el.innerHTML.includes('Ab3'),
      { err: r.err, tried: R.tried.length, logged, state: L.state(), html: el.innerHTML.slice(0, 160) });
  }
  const card = (state) => { try { return new Function('localStorage', 'liveOrders', AK + '\n' + OK + '\n' + OR + '\n' + LH + '\nreturn liveOrdersHTML();')(ls, state); } catch (e) { return 'THREW ' + e.message; } };
  for (const [label, v] of [['a curly quote', 'ct-\u201cAb3\u201d'], ['a space inside', 'ct-Ab 3'], ['a newline', 'ct-Ab3\n']]) {
    save(v, 'ct-Ab3_x-9.Q'); const h = card('nokey');
    ok('⭐ a saved key with ' + label + ': the card says it can’t be sent and offers "re-enter key", not "Not connected" — never showing the key',
      /The orders key saved on this device has a character that can’t be sent/.test(h) && /<a href="#" onclick="setOrdersKey\(\);return false"[^>]*>re-enter key<\/a>/.test(h) && !/Not connected/.test(h) && !h.includes(v) && !h.includes('Ab3'), h.slice(0, 300));
  }
  for (const [label, v] of [['nothing saved', null], ['an empty string', ''], ['a real key saved after the card was drawn', 'ct-Ab3_x-9.Q']]) {
    save(v, 'ct-Ab3…'); const h = card('nokey');
    ok('…' + label + ' (the other keys refused): "Not connected — connect the orders feed", as before', /Not connected — <a href="#" onclick="setOrdersKey\(\);return false"[^>]*>connect the orders feed<\/a>/.test(h) && !/can’t be sent/.test(h), h.slice(0, 200));
  }
  save('ct-Ab3_x-9.Q', 'ct-Ab3…'); const bk = card('badkey'), ld = card(null);
  ok('…a real key the server refused: "Access key rejected — re-enter key", as before', /Access key rejected — <a[^>]*>re-enter key<\/a>/.test(bk) && !/can’t be sent/.test(bk), bk.slice(0, 200));
  ok('…while orders load: the loading line, as before', /Loading orders…/.test(ld) && !/can’t be sent/.test(ld), ld.slice(0, 200));
  { const R = recorder(); const r = await run(() => new Function('ordersKey', 'CMD_API', 'fetch', 'renderCmdConsole', RC + '\nreturn refreshCmdConsole;')(G.ordersKey, BASE + '/cmd', R.f, () => {})());
    ok('a real key saved: it still goes as x-orders-token, as before', !r.err && R.rec.length === 1 && hdr(R.rec[0].o, 'x-orders-token') === 'ct-Ab3_x-9.Q', { err: r.err, sent: R.rec.length }); }
}

console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
