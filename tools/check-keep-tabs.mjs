// Tabs that show another page (Tipout, Catering, Schedule...) stay ALIVE across tab switches.
// Vinny 12/09: "when im in tipout and go over to catering, the entered employees and numbers on the
// calculator dont save". Every switch used to wipe #viewport and rebuild the frame, so the page inside
// reloaded and lost whatever was typed and not yet saved. This RUNS the real renderViewport, vpLive,
// activeFrame, reloadActive and bodyHTML from index.html against a small stand-in DOM.
//     node tools/check-keep-tabs.mjs
import { readFileSync } from 'node:fs';

let bad = 0;
const ok = (t, c) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t); };
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const fn = (name) => {
  const i = src.indexOf('function ' + name + '(');
  if (i < 0) throw new Error('no ' + name);
  let d = 0, j = src.indexOf('{', src.indexOf(')', i));
  for (; j < src.length; j++) { if (src[j] === '{') d++; else if (src[j] === '}' && --d === 0) break; }
  return src.slice(i, j + 1);
};

// ── a stand-in DOM, just enough for these functions ──
let made = 0;
class El {
  constructor(tag) { this.tag = tag; this.id = ''; this.className = ''; this.dataset = {}; this.style = {}; this.children = []; this.parent = null; this._html = ''; this.serial = ++made; this.src = ''; }
  set innerHTML(h) { this._html = h; this.children.forEach((c) => { c.parent = null; }); this.children = []; const m = /^<iframe src="([^"]*)"/.exec(h); if (m) { const f = new El('iframe'); f.src = m[1]; f.parent = this; this.children.push(f); } }
  get innerHTML() { return this._html; }
  get firstChild() { return this.children[0] || null; }
  get isConnected() { let e = this; while (e.parent) e = e.parent; return e === vp; }
  insertBefore(c, ref) { c.parent = this; const i = ref ? this.children.indexOf(ref) : -1; if (i < 0) this.children.push(c); else this.children.splice(i, 0, c); return c; }
  appendChild(c) { c.parent = this; this.children.push(c); return c; }
  remove() { if (this.parent) { this.parent.children = this.parent.children.filter((x) => x !== this); this.parent = null; } }
  all() { return this.children.flatMap((c) => [c, ...c.all()]); }
  querySelectorAll(sel) { const want = sel.replace(/^#viewport\s+/, ''); return this.all().filter((e) => (want === '.vp-keep' ? e.className === 'vp-keep' : want === 'iframe' ? e.tag === 'iframe' : false)); }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
}
const vp = new El('div'); vp.id = 'viewport';
const document = {
  body: { classList: { toggle() {} } },
  createElement: (t) => new El(t),
  getElementById: (id) => (id === 'viewport' ? vp : vp.all().find((e) => e.id === id) || null),
  querySelectorAll: (sel) => vp.querySelectorAll(sel),
  querySelector: (sel) => vp.querySelector(sel),
};
const env = {
  DASH: 'dashboard', ONLINE: 'online', XMAS: 'xmas', activeTab: 2,
  cfg: { panels: [
    { id: 1, name: 'Schedule', url: 'https://restaurant-scheduler.example.com/dashboard' },
    { id: 2, name: 'Tipout', url: 'https://vinny4567.github.io/tipout/?v=40' },
    { id: 3, name: 'Reservations', url: 'https://mail.google.com/mail/u/3/#inbox', launcher: true },
    { id: 4, name: 'Catering', url: 'https://order.angeliscatering.com/catering-internal.html' },
    { id: 8, name: 'Calculator', url: '' },
  ] },
};
const names = ['vpLive', 'renderViewport', 'activeFrame', 'reloadActive', 'bodyHTML', 'esc'];
const body = names.map(fn).join('\n') + `
  function dashboardHTML(){ return '<div class="dashboard">DASH</div>'; }
  function onlineHTML(){ return '<div>ONLINE</div>'; }
  function gmailMailboxHTML(){ return '<div>MAIL</div>'; }
  function calculatorHTML(){ return '<div>CALC</div>'; }
  function xmPaint(){} function renderChat(){} function ordersKey(){ return ''; } function loadCmdConsole(){} function restoreGmailListScroll(){}
  return { renderViewport, activeFrame, reloadActive, setTab: (t) => { activeTab = t; } };`;
const { renderViewport, activeFrame, reloadActive, setTab } = new Function('document', 'localStorage', 'navigator', 'DASH', 'ONLINE', 'XMAS', 'cfg', 'let activeTab = 2;' + body)(
  document, { getItem: () => '' }, { userAgent: '' }, env.DASH, env.ONLINE, env.XMAS, env.cfg);
const go = (t) => { setTab(t); renderViewport(); };
const shown = () => vp.querySelectorAll('.vp-keep').filter((k) => k.style.display !== 'none').map((k) => k.dataset.panel);

go(2); const tip = activeFrame();
ok('the Tipout tab shows its page', tip && tip.tag === 'iframe' && /tipout/.test(tip.src));
go(4); const cat = activeFrame();
ok('switching to Catering shows Catering, and ONLY Catering', /catering-internal/.test(cat.src) && shown().join() === '4');
ok('⛔ …while the Tipout page is still there, just hidden (not torn down)', tip.isConnected);
go('dashboard');
ok('the Dashboard shows with every page tab hidden', /DASH/.test(document.getElementById('vp-live').innerHTML) && shown().length === 0 && tip.isConnected && cat.isConnected);
go(2);
ok('⛔ back to Tipout → the SAME page, never rebuilt (so what was typed is still in it)', activeFrame() === tip && tip.isConnected && shown().join() === '2');
ok('…and the Tower\'s own area is out of the way (hidden, empty), so the page fills the screen', document.getElementById('vp-live').style.display === 'none' && document.getElementById('vp-live').innerHTML === '');
renderViewport();
ok('⛔ a repaint while on Tipout (Gmail refresh etc.) doesn\'t rebuild it either', activeFrame() === tip);
go(4);
ok('Catering is kept the same way (a half-typed order survives too)', activeFrame() === cat);
go(8); go(3);
ok('tabs drawn by the Tower itself (Calculator, Reservations) still draw in place', /MAIL/.test(document.getElementById('vp-live').innerHTML) && shown().length === 0);
ok('one frame per page tab, never duplicates', vp.querySelectorAll('iframe').length === 2);
go(2); const sets = []; for (const f of vp.querySelectorAll('iframe')) { let v = f.src; Object.defineProperty(f, 'src', { get: () => v, set: (x) => { v = x; sets.push(f); } }); }
reloadActive();
ok('Reload reloads the tab on screen (not some hidden one)', sets.length === 1 && sets[0] === tip);
go(4); sets.length = 0; reloadActive();
ok('…on Catering it reloads Catering, not the first page that was ever opened', sets.length === 1 && sets[0] === cat);
go(2);
env.cfg.panels[1].url = 'https://vinny4567.github.io/tipout/?v=41'; renderViewport();
ok('a new address in Settings → that tab is built fresh (old one removed)', activeFrame() !== tip && !tip.isConnected && /v=41/.test(activeFrame().src) && vp.querySelectorAll('iframe').length === 2);

console.log(bad ? `\n${bad} FAILED` : '\nall ok');
process.exit(bad ? 1 : 0);
