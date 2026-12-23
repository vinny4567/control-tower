// ⛔ H7 step 1 (Jarvis 12/23): the Control Tower never puts the Schedule key in an address it sends to the staff
// scheduler. It goes as the x-api-key header (schedFetch, the same code as in the Watch Tower), because an address is
// kept in browser history and in the server's request logs. The scheduler takes both forms until the drain step. Until
// the contract step, a read whose header form is refused (401) or can't be sent (a TypeError) is asked ONCE more the
// old way, and a red line says so.
//   A. schedFetch itself, RUN out of index.html with a recording fetch;
//   B. the Gmail token refresh, RUN whole in its new form, beside its old call (kept below exactly as it was at
//      95bcaa2), with a made-up key: the same address minus key=, and as x-api-key exactly what ?key= carried;
//   C. a scan of the whole page backs it up.
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let bad = 0;
const ok = (t, c, x) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || x === undefined ? '' : '  → ' + JSON.stringify(x).slice(0, 500))); };
const brace = (from) => { const i = src.indexOf(from); if (i < 0) return ''; let d = 0; for (let k = src.indexOf('{', i); k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}') { d--; if (!d) return src.slice(i, k + 1); } } return ''; };
const line = (from) => { const i = src.indexOf(from); return i < 0 ? '' : src.slice(i, src.indexOf('\n', i)); };
const hdr = (o, n) => (o && o.headers ? new Headers(o.headers).get(n) : null);
const run = async (fn) => { try { return { v: await fn() }; } catch (e) { return { err: String((e && e.message) || e), name: e && e.name }; } };
const SCHED = 'https://restaurant-scheduler-hh5e.onrender.com';
const KEY = 'ctsched-Made_Up.Key-42';   // made up; never a real key
const recorder = (...answers) => { const rec = []; const f = async (u, o) => { if (o && o.headers) new Headers(o.headers); rec.push({ u: String(u), o: o || {} }); const a = answers.length ? answers.shift() : { status: 200 }; if (a === 'throw') throw new TypeError('Failed to fetch'); const status = a.status ?? 200; return { ok: status >= 200 && status < 300, status, json: async () => a.body || {}, tag: a.tag }; }; return { rec, f }; };
const page = (stored) => {
  const store = { ...stored }, logged = [], body = [], els = {};
  const document = {
    getElementById: (id) => els[id] || null,
    createElement: () => ({ style: {}, set id(v) { this._id = v; els[v] = this; }, get id() { return this._id; }, remove() { delete els[this._id]; } }),
    body: { appendChild: (el) => { body.push(el); els[el.id] = el; } },
  };
  return { localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } },
    console: { warn: (...a) => logged.push(a.map(String).join(' ')), error() {} }, document, logged, body, els, store };
};
const AK = line('function ctAsciiKey(k){'), SF = brace('async function schedFetch(url,opts){'), SW = brace('function schedKeyWarn(');
const make = (pg, f) => new Function('localStorage', 'fetch', 'console', 'document', 'Headers', 'URL', AK + '\n' + SF + '\n' + SW + '\nreturn schedFetch;')(pg.localStorage, f, pg.console, pg.document, Headers, URL);

console.log('A. schedFetch: the Schedule key in x-api-key, never in the address');
ok('(ctAsciiKey, schedFetch and schedKeyWarn are where this check expects them)', !!AK && !!SF && !!SW);
if (AK && SF && SW) {
  const U = SCHED + '/api/gmail/token?_=1798050000000';
  { const pg = page({ ct_sched_key: KEY }), R = recorder(); const r = await run(() => make(pg, R.f)(U, { cache: 'no-store' }));
    ok('a read goes to exactly the address it was given, once, with the key as x-api-key and its own options kept', !r.err && R.rec.length === 1 && R.rec[0].u === U && hdr(R.rec[0].o, 'x-api-key') === KEY && R.rec[0].o.cache === 'no-store' && !pg.els['sched-key-warn'], { err: r.err, sent: R.rec.map((x) => x.u) }); }
  { const pg = page({ ct_sched_key: KEY }), R = recorder(); await run(() => make(pg, R.f)(U));
    ok('⭐ a read with no options of its own is asked no-store: no answer the browser kept for one key can answer for another', R.rec.length === 1 && R.rec[0].o.cache === 'no-store' && hdr(R.rec[0].o, 'x-api-key') === KEY, R.rec[0] && R.rec[0].o.cache); }
  { const pg = page({ ct_sched_key: KEY }), R = recorder(); await run(() => make(pg, R.f)(U, { cache: 'reload' }));
    ok('a caller\'s own cache choice wins over the no-store default', R.rec.length === 1 && R.rec[0].o.cache === 'reload', R.rec[0] && R.rec[0].o.cache); }
  { const pg = page({ ct_sched_key: KEY }), R = recorder({ status: 401 }, { status: 200 }); await run(() => make(pg, R.f)(U));
    ok('the old-way fallback of a read with no options is no-store too', R.rec.length === 2 && R.rec[1].o.cache === 'no-store', R.rec.map((x) => x.o.cache)); }
  { const pg = page({}), R = recorder({ status: 401 }); const r = await run(() => make(pg, R.f)(U));
    ok('no key saved: nothing goes as a key and nothing is asked twice, and no red line', !r.err && r.v.status === 401 && R.rec.length === 1 && hdr(R.rec[0].o, 'x-api-key') === null && !pg.els['sched-key-warn'], { n: R.rec.length, line: !!pg.els['sched-key-warn'] }); }
  for (const [label, v] of [['iOS "…"', 'ctsched-Ab3…'], ['a space inside', 'ctsched-Ab 3'], ['a newline', 'ctsched-Ab3\n'], ['a Latin-1 letter', 'ctsched-Ab3\u00e9']]) {
    const pg = page({ ct_sched_key: v }), R = recorder({ status: 401 }); const r = await run(() => make(pg, R.f)(U));
    ok('a saved key with ' + label + ' goes as NO key: no TypeError, one ask, the 401 back', !r.err && r.v.status === 401 && R.rec.length === 1 && hdr(R.rec[0].o, 'x-api-key') === null, { err: r.err, n: R.rec.length });
    const el = pg.els['sched-key-warn'];
    ok('⭐ …and, not silently, a red line says the key saved on this device has a character the new way can\'t send (never the key itself)', !!el && /has a character the new way can't send/.test(el.textContent) && el.textContent.includes('/api/gmail/token') &&
      /Please tell Vinny\.$/.test(el.textContent) && !el.textContent.includes(v) && pg.logged.length === 1 && !pg.logged.join(' ').includes(v), { line: el && el.textContent, logged: pg.logged });
  }
  { const pg = page({ ct_sched_key: KEY }); pg.localStorage.getItem = () => { throw new Error('blocked'); }; const R = recorder({ status: 401 }); const r = await run(() => make(pg, R.f)(U));
    ok('storage that throws (a private window) reads as no key, not a crash, and no red line', !r.err && R.rec.length === 1 && hdr(R.rec[0].o, 'x-api-key') === null && !pg.els['sched-key-warn'], r.err || !!pg.els['sched-key-warn']); }
  for (const [label, u] of [['another host', 'https://evil.test/api/gmail/token'], ['a look-alike host', SCHED + '.evil.test/api/gmail/token'], ['plain http', 'http://restaurant-scheduler-hh5e.onrender.com/api/gmail/token'],
    ['a path only', '/api/gmail/token'], ['an empty address', ''], ['an address that still carries key=', SCHED + '/api/gmail/token?key=abc&_=1']]) {
    const pg = page({ ct_sched_key: KEY }), R = recorder(); const r = await run(() => make(pg, R.f)(u));
    ok('⭐ ' + label + ' is refused before anything is sent', r.err === 'bad url' && R.rec.length === 0, { err: r.err, sent: R.rec.map((x) => x.u) });
  }
  { const pg = page({ ct_sched_key: KEY }), R = recorder({ status: 401 }, { status: 200, tag: 'second' }); const r = await run(() => make(pg, R.f)(U, { cache: 'no-store' }));
    const b = R.rec[1], bu = b ? new URL(b.u) : null, el = pg.els['sched-key-warn'];
    ok('⭐ header refused (401), the old way works: the same address plus key= (same value), no header, the second answer', !r.err && R.rec.length === 2 && r.v.tag === 'second' && !!bu && bu.searchParams.get('key') === KEY &&
      bu.searchParams.get('_') === '1798050000000' && hdr(b.o, 'x-api-key') === null && b.o.cache === 'no-store', { err: r.err, u: b && b.u });
    ok('⭐ …and a red line says so and to tell Vinny (the hosts see this page; "Jarvis" means nothing to them), never showing the key', !!el && /did not work/.test(el.textContent) && /Please tell Vinny\.$/.test(el.textContent) && !/Jarvis/.test(el.textContent) && !el.textContent.includes(KEY) && !pg.logged.join(' ').includes(KEY), el && el.textContent); }
  { const pg = page({ ct_sched_key: KEY }), R = recorder('throw', { status: 200, tag: 'second' }); const r = await run(() => make(pg, R.f)(U));
    ok('⭐ the header can\'t be sent at all (TypeError), the old way works: two asks, the second answer, the red line', !r.err && R.rec.length === 2 && r.v.tag === 'second' && !!pg.els['sched-key-warn'], { err: r.err, n: R.rec.length }); }
  { const pg = page({ ct_sched_key: KEY }), R = recorder({ status: 401 }, { status: 401 }); const r = await run(() => make(pg, R.f)(U));
    ok('a wrong key (401 both ways): two asks, the 401 back, no red line', !r.err && R.rec.length === 2 && r.v.status === 401 && !pg.els['sched-key-warn'], { err: r.err, n: R.rec.length }); }
  { const pg = page({ ct_sched_key: KEY }), R = recorder('throw', 'throw'); const r = await run(() => make(pg, R.f)(U));
    ok('unreachable both ways: the first error is thrown, no red line', r.name === 'TypeError' && R.rec.length === 2 && !pg.els['sched-key-warn'], r); }
  { const pg = page({ ct_sched_key: KEY }), R = recorder({ status: 401, tag: 'first' }, 'throw'); const r = await run(() => make(pg, R.f)(U));
    ok('header refused and the old way unreachable: the first 401 back, no red line', !r.err && r.v.tag === 'first' && !pg.els['sched-key-warn'], r); }
  for (const st of [403, 404, 500]) {
    const pg = page({ ct_sched_key: KEY }), R = recorder({ status: st }); const r = await run(() => make(pg, R.f)(U));
    ok('a ' + st + ' is the answer as it is: one ask', !r.err && r.v.status === st && R.rec.length === 1, { n: R.rec.length });
  }
  { const pg = page({ ct_sched_key: KEY }), R = recorder({ status: 401 }); const r = await run(() => make(pg, R.f)(U, { method: 'POST', body: '{}' }));
    ok('⭐ a write is never asked twice and never puts the key in the address', !r.err && R.rec.length === 1 && !/key=/.test(R.rec[0].u), { n: R.rec.length }); }
}

console.log('\nB. the Gmail token refresh, new form vs old form, with a made-up key');
const OLD = "fetch(GMAIL_TOKEN_ENDPOINT+'?key='+encodeURIComponent(k)+'&_='+Date.now(),\n                        {cache:'no-store'})";
const a = src.indexOf('const GMAIL_TOKEN_ENDPOINT='), b = src.indexOf('function gmailNetRetry(){');
ok('(the Gmail token block is where this check expects it)', a >= 0 && b > a && src.slice(a, b).includes('async function gmailRefreshFromBackend(){'));
const NOW = 1798050000000;
const rig = (stored, ...answers) => {
  const pg = page(stored), R = recorder(...answers);
  const FakeDate = class extends Date { static now() { return NOW; } };
  const api = new Function('localStorage', 'fetch', 'console', 'document', 'Headers', 'URL', 'Date', 'renderViewport', 'crypto', 'TextEncoder',
    src.slice(a, b) + '\nreturn { gmailRefreshFromBackend, state: () => ({ gmailConnected, gmailErr, token: gmailToken }) };')(
    pg.localStorage, R.f, pg.console, pg.document, Headers, URL, FakeDate, () => {}, globalThis.crypto, TextEncoder);
  return { api, R, pg };
};
if (a >= 0 && b > a) {
  { const { api, R, pg } = rig({ ct_sched_key: KEY }, { status: 200, body: { access_token: 'tok-new', expires_in: 3600 } });
    const r = await run(() => api.gmailRefreshFromBackend());
    const Ro = recorder(); const k = KEY;
    await run(() => new Function('S', 'with(S){return (' + OLD + ')}')({ GMAIL_TOKEN_ENDPOINT: SCHED + '/api/gmail/token', k, fetch: Ro.f, Date: { now: () => NOW } }));
    const n = R.rec[0], o = Ro.rec[0];
    const minusKey = (u) => { const x = new URL(u); return x.origin + x.pathname + '?' + [...x.searchParams].filter(([q]) => q !== 'key').map(([q, v]) => q + '=' + v).join('&'); };
    ok('⭐ a good key: the token comes back and is kept, from ONE ask', !r.err && r.v === true && R.rec.length === 1 && api.state().gmailConnected === true && api.state().token && api.state().token.token === 'tok-new', { err: r.err, v: r.v, n: R.rec.length });
    ok('⭐ …to the same address as before minus key= (still unique, still no-store), with x-api-key exactly what ?key= carried',
      !!n && !!o && !/[?&]key=/.test(n.u) && minusKey(o.u) === minusKey(n.u) && n.u === SCHED + '/api/gmail/token?_=' + NOW && new URL(o.u).searchParams.get('key') === KEY && hdr(n.o, 'x-api-key') === KEY &&
      n.o.cache === 'no-store' && o.o.cache === 'no-store', { now: n && n.u, was: o && o.u }); }
  { const { api, R } = rig({ ct_sched_key: KEY }, { status: 401 }, { status: 401 });
    await run(() => api.gmailRefreshFromBackend());
    ok('a wrong key: asked both ways, then the card says the key was rejected (401), as before', R.rec.length === 2 && api.state().gmailConnected === false && /rejected \(401\)/.test(api.state().gmailErr || ''), api.state().gmailErr); }
  { const { api, R } = rig({ ct_sched_key: 'ctsched-Ab3…' }, { status: 401 });
    const r = await run(() => api.gmailRefreshFromBackend());
    ok('a garbled saved key: no TypeError; asked once with no key, and the card says rejected (401), as the address did', !r.err && R.rec.length === 1 && hdr(R.rec[0].o, 'x-api-key') === null && /rejected \(401\)/.test(api.state().gmailErr || ''), { err: r.err, why: api.state().gmailErr }); }
  { const { api, R } = rig({});
    await run(() => api.gmailRefreshFromBackend());
    ok('no key on this device: the scheduler is never asked (as before)', R.rec.length === 0 && api.state().gmailConnected === false, R.rec.length); }
  { const { api, R, pg } = rig({ ct_sched_key: KEY }, { status: 401 }, { status: 200, body: { access_token: 'tok-old-way', expires_in: 3600 } });
    const r = await run(() => api.gmailRefreshFromBackend());
    ok('⭐ header refused, the old way works: the token still comes back, and the red line is up', !r.err && r.v === true && R.rec.length === 2 && api.state().token && api.state().token.token === 'tok-old-way' && !!pg.els['sched-key-warn'], { err: r.err, n: R.rec.length }); }
  { const { api, R } = rig({ ct_sched_key: KEY }, 'throw', 'throw');
    await run(() => api.gmailRefreshFromBackend());
    ok('the scheduler unreachable: "Could not reach the scheduler", as before', R.rec.length === 2 && /Could not reach the scheduler/.test(api.state().gmailErr || ''), api.state().gmailErr); }
}

console.log('\nC. nowhere on the page does an address to the scheduler carry a key');
{
  const code = src.split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
  const uses = [...code.matchAll(/\bGMAIL_TOKEN_ENDPOINT\b[^;\n]*/g)].map((m) => m[0]);
  ok('(the scan finds the token address in use: ' + uses.length + ')', uses.length >= 2, uses.length);
  ok('⛔ no use of it puts key= in the address', uses.every((u) => !/key=/.test(u)), uses.filter((u) => /key=/.test(u)).map((u) => u.slice(0, 120)));
  const raw = [...code.matchAll(/(?<![A-Za-z_$])fetch\(\s*GMAIL_TOKEN_ENDPOINT\b[^;\n]*/g)].map((m) => m[0]);
  ok('⛔ no plain fetch() to the scheduler\'s token address: it goes through schedFetch', raw.length === 0, raw.map((u) => u.slice(0, 120)));
  const literal = [...code.matchAll(/restaurant-scheduler-hh5e\.onrender\.com[^'"`\s]*/g)].map((m) => m[0]).filter((u) => /key=/.test(u));
  ok('⛔ no written-out scheduler address carries key=', literal.length === 0, literal);
  const calls = [...code.matchAll(/(?<!function )\bschedFetch\(/g)].length;
  ok('exactly one call goes through schedFetch (the token refresh)', calls === 1, calls);
  const fnOf = (i) => { const m = [...code.slice(0, i).matchAll(/(?:^|\n)(?:async\s+)?function\s+([A-Za-z0-9_$]+)\s*\(/g)].pop(); return m ? m[1] : '?'; };
  const apiAt = [...code.matchAll(/'x-api-key'/gi)].map((m) => fnOf(m.index));
  ok('x-api-key is attached only in schedFetch (and taken off there for the old way)', apiAt.length === 2 && apiAt.every((f) => f === 'schedFetch'), apiAt);
  const enc = [...code.matchAll(/encodeURIComponent\(\s*(k|GMAIL_BACKEND_KEY\(\))\s*\)/g)].map((m) => m[0]);
  ok('⛔ the Schedule key is never URL-encoded into anything', enc.length === 0, enc);
}

console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
