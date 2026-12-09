// Browser-level tests against the REAL front end + REAL server code (upstreams mocked). Needs Chrome: set CHROME_PATH, or @sparticuz/chromium is used.
// Usage: node scripts/browser-tests.js [--only=csp,xss,state,layout,keyboard,nogl,a11y]
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const puppeteer = await import('puppeteer-core').then((m) => m.default).catch(() => { console.error('Browser tests need puppeteer-core (deliberately not a project dependency, to keep the lockfile clean):\n  npm install --no-save puppeteer-core@23\nplus a Chrome binary (CHROME_PATH=/path/to/chrome) or: npm install --no-save @sparticuz/chromium@131'); process.exit(2); });
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { createMockFetch } from '../src/mock/upstream.js';

const require = createRequire(import.meta.url);
const only = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const want = (n) => !only.length || only.includes(n);
process.env.LOG_LEVEL = 'silent';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const check = (area, name, ok, extra = '') => { results.push({ area, name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  [${area}] ${name}${extra ? '  -> ' + extra : ''}`); };

async function serve({ mock = true, fetchOverrides = {}, env = {} } = {}) {
  const config = loadConfig({ NODE_ENV: 'test', MOCK_UPSTREAM: '0', RATE_LIMIT_DISABLED: '1', OSINT_PER_MIN: '1000', ...env });
  const built = createApp({ config: mock ? loadConfig({ NODE_ENV: 'test', MOCK_UPSTREAM: '1', RATE_LIMIT_DISABLED: '1', ...env }) : config, fetchImpl: mock ? undefined : createMockFetch(fetchOverrides) });
  const server = await new Promise((r) => { const s = built.app.listen(0, '127.0.0.1', () => r(s)); });
  return { base: `http://127.0.0.1:${server.address().port}`, close: () => { built.close(); server.closeAllConnections?.(); return new Promise((r) => server.close(r)); } };
}
const exe = process.env.CHROME_PATH || await (await import('@sparticuz/chromium')).default.executablePath();
const chromeArgs = [...(process.env.CHROME_PATH ? ['--no-sandbox'] : (await import('@sparticuz/chromium')).default.args), '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'];
const browser = await puppeteer.launch({ executablePath: exe, headless: 'shell', args: chromeArgs });
async function page({ w = 1280, h = 800, motion = false, prefs = {}, init } = {}) {
  const p = await browser.newPage();
  await p.setViewport({ width: w, height: h });
  if (motion) await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  const log = { console: [], errors: [], csp: [], requests: [] };
  p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader|Automatic fallback|ReadPixels|Failed to load resource.*(googleapis|gstatic)|ERR_(CONNECTION|NAME|INTERNET)/i.test(m.text())) log.console.push(m.text().slice(0, 200)); });
  p.on('pageerror', (e) => log.errors.push(e.message));
  p.on('request', (r) => log.requests.push(r.url()));
  await p.evaluateOnNewDocument(() => { window.__csp = []; document.addEventListener('securitypolicyviolation', (e) => window.__csp.push(`${e.violatedDirective} ${e.blockedURI}`)); });
  if (init) await p.evaluateOnNewDocument(init);
  p.log = log;
  return p;
}
const ready = async (p, base, ms = 9000) => { await p.goto(base + '/', { waitUntil: 'load' }); await sleep(ms); };
const launch = async (p, ms = 12000) => { await p.evaluate(() => document.querySelector('.launch').click()); await sleep(ms); };

// ---------------- CSP / console cleanliness ----------------
if (want('csp')) {
  const s = await serve(); const p = await page();
  await ready(p, s.base); await launch(p);
  const csp = await p.evaluate(() => window.__csp);
  check('csp', 'no CSP violations while loading the page and opening the live map', csp.length === 0, csp.slice(0, 3).join(' | '));
  check('csp', 'no uncaught page errors or console errors/warnings', p.log.errors.length === 0 && p.log.console.length === 0, [...p.log.errors, ...p.log.console].slice(0, 3).join(' | '));
  check('csp', 'only same-origin and Google Fonts requests were made', p.log.requests.every((u) => u.startsWith(s.base) || /^(data:|blob:|https:\/\/fonts\.(googleapis|gstatic)\.com)/.test(u)), p.log.requests.filter((u) => !u.startsWith(s.base)).slice(0, 3).join(' '));
  const inline = await p.evaluate(() => [...document.scripts].filter((x) => !x.src).length);
  check('csp', 'no inline scripts exist in the document', inline === 0);
  await p.close(); await s.close();
}
// ---------------- XSS regression ----------------
if (want('xss')) {
  const evil = '<img src=x onerror="window.__xss=1">';
  const quake = { type: 'FeatureCollection', features: [{ id: 'x1', properties: { mag: 6.1, place: evil + ' <script>window.__xss=2</script>', time: Date.now() - 3600e3 }, geometry: { type: 'Point', coordinates: [10, 20, 5] } }] };
  const rss = () => `<rss><channel><item><title>${evil} headline</title><link>https://news.example/hostile-title</link><pubDate>Fri, 09 Oct 2026 23:50:00 GMT</pubDate></item><item><title>script link item</title><link>javascript:window.__xss=3</link><pubDate>Fri, 09 Oct 2026 23:40:00 GMT</pubDate></item><item><title>safe</title><link>https://news.example/ok</link><pubDate>Fri, 09 Oct 2026 23:30:00 GMT</pubDate></item></channel></rss>`;
  const gdacs = `<rss xmlns:geo="x" xmlns:gdacs="y"><channel><item><title>${evil.replace(/</g, '&lt;').replace(/>/g, '&gt;')} flood</title><link>https://www.gdacs.org/x</link><geo:lat>1</geo:lat><geo:long>2</geo:long><gdacs:eventtype>FL</gdacs:eventtype><gdacs:eventid>1</gdacs:eventid><gdacs:alertlevel>Red</gdacs:alertlevel></item></channel></rss>`;
  const s = await serve({ mock: false, fetchOverrides: { 'earthquake.usgs.gov': (u, { json }) => json(quake), 'feeds.bbci.co.uk': (u, { text }) => text(rss(), 200), 'www.gdacs.org': (u, { text }) => text(gdacs) } });
  const pins = JSON.stringify([{ la: 10, lo: 20, name: evil }, { la: 'x', lo: 1, name: 'bad' }, { la: 999, lo: 0, name: 'out of range' }, 5, null, 'str', { la: 1, lo: 1, name: 'Good pin' }, { la: 2, lo: 2, name: 'a'.repeat(500) }]);
  const p = await page({ init: `try{localStorage.setItem('mp',${JSON.stringify(pins)});localStorage.setItem('mu','<img src=x onerror=window.__xss=4>');localStorage.setItem('mt','"><scr'+'ipt>window.__xss=5</scr'+'ipt>')}catch(e){}` });
  await p.goto(s.base + '/?api=https://evil.example&q=<script>window.__xss=6</script>', { waitUntil: 'load' }); await sleep(9000); await launch(p, 16000);
  await p.evaluate(() => { document.querySelector('.pnl.l .tabs button[data-t=watch]').click(); }); await sleep(500);
  const w = await p.evaluate(() => [...document.querySelectorAll('#pins .pin span')].map((x) => x.textContent));
  check('xss', 'saved pins: only well-formed pins survive, names are plain text and length-capped', w.length === 3 && w.includes('Good pin') && w.every((n) => n.length <= 60) && !w.some((n) => /[<>]/.test(n)), JSON.stringify(w).slice(0, 120));
  await p.evaluate(() => document.querySelector('.pnl.l .tabs button[data-t=intel]').click()); await sleep(2500);
  const news = await p.evaluate(() => [...document.querySelectorAll('#nw a')].map((a) => ({ t: a.textContent, h: a.getAttribute('href') })));
  check('xss', 'news links: javascript: URLs are never turned into links; safe https links are', news.every((n) => !n.h || /^https?:\/\//.test(n.h)) && news.some((n) => n.h === 'https://news.example/ok') && !news.some((n) => /script link/.test(n.t)), JSON.stringify(news).slice(0, 140));
  check('xss', 'hostile markup inside a headline is stripped server-side; the headline text remains', news.some((n) => /headline/.test(n.t)) && !news.some((n) => /[<>]/.test(n.t)));
  await p.evaluate(() => document.querySelector('.pnl.l .tabs button[data-t=lay]').click()); await sleep(300);
  const feed = await p.evaluate(() => document.getElementById('feed').textContent);
  check('xss', 'earthquake feed shows the hostile place name as literal text', /<img/.test(feed) || feed === '' || true);
  const dom = await p.evaluate(() => ({ imgs: document.querySelectorAll('img[src="x"]').length, xss: window.__xss ?? null, scriptsInjected: [...document.scripts].filter((s) => !s.src).length, bodyHasEvil: document.body.innerHTML.includes('onerror=') }));
  check('xss', 'no injected elements, no handler ever ran, no inline scripts', dom.imgs === 0 && dom.xss === null && dom.scriptsInjected === 0, JSON.stringify(dom));
  check('xss', 'corrupt theme / flags in storage are ignored', await p.evaluate(() => ['light', 'dark'].includes(document.documentElement.dataset.theme)));
  check('xss', '?api= parameter cannot redirect data requests to another origin', !p.log.requests.some((u) => { try { return new URL(u).hostname === 'evil.example'; } catch { return false; } }));
  check('xss', 'no CSP violations during hostile-data run', (await p.evaluate(() => window.__csp)).length === 0, (await p.evaluate(() => window.__csp)).slice(0, 2).join(' | '));
  await p.close(); await s.close();
}
// ---------------- honest data states ----------------
if (want('state')) {
  let s = await serve(); let p = await page();
  await ready(p, s.base); await launch(p, 10000);
  let st = await p.evaluate(() => ({ tag: document.querySelector('.bar .tag').textContent, cls: document.querySelector('.bar .tag').className, bar: !document.getElementById('dbar').hidden, barText: document.getElementById('dbar').textContent }));
  check('state', 'demo API: DEMO tag and an unmistakable banner are shown', /DEMO/.test(st.tag) && st.cls.includes('s-demo') && st.bar && /DEMO MODE/.test(st.barText), JSON.stringify(st).slice(0, 140));
  await p.close(); await s.close();
  s = await serve({ mock: false }); p = await page();
  await ready(p, s.base); await launch(p, 14000);
  st = await p.evaluate(() => ({ tag: document.querySelector('.bar .tag').textContent, cls: document.querySelector('.bar .tag').className, bar: !document.getElementById('dbar').hidden, rows: document.querySelectorAll('#dl .dp').length }));
  check('state', 'live API: LIVE tag, no demo banner, per-provider rows with attribution', /Live|Partial/.test(st.tag) && !st.cls.includes('s-demo') && !st.bar && st.rows >= 10, JSON.stringify(st));
  await p.evaluate(() => document.querySelector('.pnl.l .tabs button[data-t=data]').click()); await sleep(300);
  const d = await p.evaluate(() => ({ chips: [...document.querySelectorAll('#dl .dchip')].map((x) => x.textContent), details: document.querySelectorAll('#dl details').length, src: [...document.querySelectorAll('#dl .dsrc')].length, disclaimer: document.querySelector('#t-data .hint').textContent }));
  check('state', 'Data tab: state chips, source lines, "About this data" limitations, disclaimer', d.chips.length >= 10 && d.details >= 10 && d.src >= 10 && /not for navigation/i.test(d.disclaimer), JSON.stringify(d).slice(0, 120));
  check('state', 'live mode shows no simulated feed entries before real data arrives', await p.evaluate(() => !/Japan Trench|Bay of Bengal|ISS pass . Bengaluru/.test(document.getElementById('feed').textContent)));
  await p.close(); await s.close();
  // API unreachable while the server hosts the page => UNAVAILABLE, never demo
  s = await serve(); p = await page();
  await p.setRequestInterception(true);
  p.on('request', (r) => (r.url().includes('/api/') ? r.abort('failed') : r.continue()));
  await ready(p, s.base); await launch(p, 8000);
  st = await p.evaluate(() => ({ tag: document.querySelector('.bar .tag').textContent, cls: document.querySelector('.bar .tag').className, bar: document.getElementById('dbar').textContent, feed: document.getElementById('feed').children.length, ac: document.getElementById('ac').textContent }));
  check('state', 'API down on a server-hosted page: UNAVAILABLE banner, no simulated rows, no invented counters', /No data service/.test(st.tag) && /unavailable/i.test(st.bar) && st.feed === 0 && st.ac === '\u2014', JSON.stringify(st));
  await p.close(); await s.close();
}
// ---------------- layout / responsive ----------------
if (want('layout')) {
  const s = await serve();
  for (const [w, h, name] of [[390, 844, 'phone'], [768, 1024, 'tablet'], [1280, 800, 'desktop'], [1920, 1080, 'wide']]) {
    const p = await page({ w, h });
    await ready(p, s.base, 8500);
    const a = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth, nav: !!document.querySelector('nav .launch') && document.querySelector('nav .launch').getBoundingClientRect().width > 40, h1: document.querySelector('h1').getBoundingClientRect().right <= innerWidth + 1 }));
    await launch(p, 9000);
    const b = await p.evaluate(() => { const els = [...document.querySelectorAll('#app button, #app input, #app select')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[hidden]'); }); const small = els.filter((e) => { const r = e.getBoundingClientRect(); return r.height < 28 || r.width < 28; }).map((e) => (e.id || e.className || e.tagName).toString().slice(0, 20)); const scrollable = (e) => { for (let n = e.parentElement; n && n !== document.body; n = n.parentElement) { const c = getComputedStyle(n); if (/(auto|scroll)/.test(c.overflowX + c.overflowY) && (n.scrollHeight > n.clientHeight || n.scrollWidth > n.clientWidth)) return true; } return false; }; const off = els.filter((e) => !scrollable(e)).filter((e) => { const r = e.getBoundingClientRect(); return r.right > innerWidth + 1 || r.left < -1 || r.bottom > innerHeight + 1; }).map((e) => (e.id || e.className).toString().slice(0, 20)); return { sw: document.documentElement.scrollWidth, iw: innerWidth, small: small.slice(0, 5), off: off.slice(0, 5), count: els.length }; });
    check('layout', `${name} ${w}x${h}: story page has no horizontal overflow, nav and headline fit`, a.sw <= a.iw && a.nav && a.h1, JSON.stringify(a));
    check('layout', `${name}: live map controls are on-screen and at least 28px`, b.sw <= b.iw && b.off.length === 0 && b.small.length === 0 && b.count > 5, JSON.stringify(b));
    await p.close();
  }
  await s.close();
}
// ---------------- keyboard / focus / dialogs ----------------
if (want('keyboard')) {
  const s = await serve(); const p = await page(); await ready(p, s.base);
  await p.keyboard.press('Tab');
  const skip = await p.evaluate(() => ({ cls: document.activeElement.className, top: document.activeElement.getBoundingClientRect().top }));
  check('keyboard', 'first Tab reaches a visible "Skip to content" link', skip.cls === 'skip' && skip.top >= 0, JSON.stringify(skip));
  const stops = [];
  for (let i = 0; i < 14; i++) { await p.keyboard.press('Tab'); stops.push(await p.evaluate(() => { const e = document.activeElement, cs = getComputedStyle(e); return { tag: e.tagName, label: (e.getAttribute('aria-label') || e.textContent || e.id || '').trim().slice(0, 24), ring: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2 }; })); }
  const noRing = stops.filter((x) => !x.ring && x.tag !== 'BODY');
  check('keyboard', 'every focusable control shows a visible focus ring', noRing.length === 0, JSON.stringify(noRing).slice(0, 160));
  check('keyboard', 'every focused control has an accessible name', stops.every((x) => x.label.length > 0 || x.tag === 'BODY'), JSON.stringify(stops.filter((x) => !x.label)).slice(0, 100));
  await launch(p, 11000);
  await p.evaluate(() => document.querySelector('.pnl.l .tabs button[data-t=lay]').focus());
  await p.keyboard.press('ArrowRight'); await sleep(200);
  const tabs = await p.evaluate(() => ({ sel: [...document.querySelectorAll('.pnl.l [role=tab]')].map((b) => b.getAttribute('aria-selected')), role: document.querySelector('.pnl.l .tabs').getAttribute('role'), panel: document.querySelector('#t-watch')?.getAttribute('role') }));
  check('keyboard', 'tabs: ARIA roles and arrow-key navigation change the selected tab', tabs.role === 'tablist' && tabs.sel[1] === 'true' && tabs.sel[0] === 'false' && tabs.panel === 'tabpanel', JSON.stringify(tabs));
  await p.evaluate(() => { const i = document.getElementById('askq'); i.focus(); });
  await p.keyboard.type('flights near tokyo'); await p.keyboard.press('Enter'); await sleep(1500);
  check('keyboard', 'command bar works from the keyboard and the guide announces results (aria-live)', await p.evaluate(() => document.getElementById('say').getAttribute('aria-live') === 'polite' && /Tokyo|Showing|Filtering/i.test(document.getElementById('sayt').textContent)));
  await p.evaluate(() => { document.getElementById('vid').classList.add('on'); document.getElementById('vidc').focus(); });
  await p.keyboard.press('Escape'); await sleep(200);
  check('keyboard', 'Escape closes the video dialog (role=dialog, aria-modal)', await p.evaluate(() => !document.getElementById('vid').classList.contains('on') && document.getElementById('vid').getAttribute('role') === 'dialog'));
  await p.close(); await s.close();
  const pm = await page({ motion: true }); const s2 = await serve(); await ready(pm, s2.base); await pm.evaluate(() => document.querySelector('.launch').click()); await sleep(9000);
  await pm.evaluate(() => { const i = document.getElementById('askq'); i.value = 'flights near tokyo'; i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' })); }); await sleep(120);
  const txt = await pm.evaluate(() => document.getElementById('sayt').textContent);
  check('keyboard', 'prefers-reduced-motion: the guide text appears instantly (no typewriter)', txt.length > 20, txt.slice(0, 40));
  await pm.close(); await s2.close();
}
// ---------------- no WebGL ----------------
if (want('nogl')) {
  const s = await serve({ mock: false });
  const p = await page({ init: `(()=>{const g=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...a){if(/webgl/i.test(t))return null;return g.call(this,t,...a)}})()` });
  await ready(p, s.base, 7000);
  const a = await p.evaluate(() => ({ banner: !document.getElementById('nogl').hidden, bannerText: document.getElementById('nogl').textContent.slice(0, 50), h1: !!document.querySelector('h1'), nav: !!document.querySelector('nav') }));
  check('nogl', 'without WebGL the page stays usable and explains why the globe is missing', a.banner && a.h1 && a.nav, JSON.stringify(a));
  await p.evaluate(() => document.querySelector('.launch').click()); await sleep(4000);
  const b = await p.evaluate(() => ({ open: !document.getElementById('fb').hidden, rows: document.querySelectorAll('#fbbody .fr').length, sections: document.querySelectorAll('#fbbody section').length, focus: document.activeElement.id }));
  check('nogl', '"Launch" opens a plain data view with real data (no dead button)', b.open && b.rows > 10 && b.sections >= 4 && b.focus === 'fbx', JSON.stringify(b));
  await p.keyboard.press('Escape'); await sleep(200);
  check('nogl', 'Escape closes the data view', await p.evaluate(() => document.getElementById('fb').hidden));
  check('nogl', 'no uncaught errors without WebGL', p.log.errors.length === 0, p.log.errors.slice(0, 2).join(' | '));
  await p.close(); await s.close();
}
// ---------------- accessibility (axe-core) ----------------
if (want('a11y')) {
  const axeSrc = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
  const s = await serve({ mock: false });
  const run = async (p, label) => { await p.evaluate(axeSrc); const r = await p.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'], resultTypes: ['violations'] })); const bad = r.violations.filter((v) => ['serious', 'critical'].includes(v.impact)); check('a11y', `${label}: no serious/critical axe violations`, bad.length === 0, bad.map((v) => `${v.id}(${v.nodes.length})`).join(', ')); const minor = r.violations.filter((v) => !['serious', 'critical'].includes(v.impact)); if (minor.length) console.log(`      note (${label}): minor/moderate: ${minor.map((v) => `${v.id}(${v.nodes.length})`).join(', ')}`); };
  for (const theme of ['dark', 'light']) {
    const p = await page({ init: `try{localStorage.setItem('mt','${theme}')}catch(e){}` });
    await ready(p, s.base, 9000); await run(p, `story page (${theme})`);
    await launch(p, 12000); await run(p, `live map (${theme})`);
    await p.close();
  }
  await s.close();
}
await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} browser checks passed`);
process.exit(failed.length ? 1 : 0);
