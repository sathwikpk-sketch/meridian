import test from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../src/mock/fixtures.js';
import { normalizeOpenSky, normalizeAdsb } from '../src/providers/flights.js';
import { normalizeUSGS } from '../src/providers/earthquakes.js';
import { normalizeFirms } from '../src/providers/fires.js';
import { normalizeEonet } from '../src/providers/events.js';
import { normalizeSwpc } from '../src/providers/spaceWeather.js';
import { normalizeNws } from '../src/providers/alerts.js';
import { normalizeTfl } from '../src/providers/cctv.js';
import { normalizeNvd, summariseFeodo } from '../src/providers/cyber.js';
import { parseTLE, buildElements, positions, passes } from '../src/providers/satellites.js';
import { normalizeGdacs } from '../src/providers/disasters.js';
import { unzipSingle, parseGdeltExport } from '../src/providers/gdelt.js';
import { normalizeYahoo, normalizeCoinGecko, normalizeFrankfurter, TICKERS } from '../src/providers/markets.js';
import { normalizeIoda } from '../src/providers/outages.js';
import { normalizeFeed } from '../src/providers/news.js';
import { normalizeCaltransArcgis, normalize511, normalizeSingapore, normalizeOttawa } from '../src/providers/cctv.js';
import { summariseKev } from '../src/providers/cyber.js';
import { rssItems, stripTags } from '../src/providers/common.js';

test('opensky: drops aircraft without a position, keeps units', () => {
  const items = normalizeOpenSky(F.openskyFixture(1_700_000_000_000));
  assert.equal(items.length, 480);
  const a = items[0];
  assert.ok(Math.abs(a.lat) <= 90 && Math.abs(a.lon) <= 180); assert.equal(a.src, 'opensky'); assert.equal(typeof a.cs, 'string');
});
test('adsb.lol: converts feet/knots, flags military and ground, drops position-less', () => {
  const items = normalizeAdsb(F.adsbFixture);
  assert.equal(items.length, 2);
  const [mil, ground] = items;
  assert.equal(mil.id, 'ae1234'); assert.equal(mil.alt, Math.round(31000 * 0.3048)); assert.equal(mil.mil, true); assert.equal(mil.cs, 'RCH123');
  assert.equal(ground.gnd, true); assert.equal(ground.alt, 0); assert.equal(ground.mil, false);
  assert.ok(normalizeAdsb(F.adsbFixture, true).every((x) => x.mil));
});
test('usgs: skips broken features and sorts newest first', () => {
  const items = normalizeUSGS(F.usgsFixture);
  assert.equal(items.length, 4); assert.equal(items[0].id, 'us4');
  assert.equal(items.find((x) => x.id === 'us3').tsunami, true);
  assert.equal(items.find((x) => x.id === 'us1').lat, 23.6);
});
test('firms: drops low confidence and keeps the strongest hotspot per cell', () => {
  const items = normalizeFirms(F.firmsFixture);
  assert.equal(items.length, 3);
  assert.equal(items[0].frp, 88.2);
  assert.ok(items.some((x) => x.frp === 41.5) && !items.some((x) => x.frp === 12));
  assert.equal(items[0].t, '2026-10-09T21:12:00Z');
});
test('eonet: points and polygons become lat/lon, empty geometry is dropped', () => {
  const items = normalizeEonet(F.eonetFixture);
  assert.equal(items.length, 3);
  assert.deepEqual([items[0].lon, items[0].lat], [87.5, 16]); // most recent geometry wins
  assert.ok(items[2].lat < -60 && items[2].lat > -62);
});
test('swpc: reads Kp and scales, tolerates a missing half', () => {
  const full = normalizeSwpc(F.swpcKpFixture, F.swpcScalesFixture);
  assert.equal(full.kp, 5); assert.equal(full.g, 1); assert.equal(full.level, 'minor');
  assert.equal(normalizeSwpc(F.swpcKpFixture, null).kp, 5);
  assert.equal(normalizeSwpc(null, null), null);
});
test('nws: keeps only alerts that have geometry', () => {
  const items = normalizeNws(F.nwsFixture);
  assert.equal(items.length, 1); assert.equal(items[0].event, 'Tornado Warning'); assert.ok(items[0].lat > 35 && items[0].lat < 36);
});
test('cctv: tfl', () => {
  const t = normalizeTfl(F.tflFixture);
  assert.equal(t.length, 2); assert.match(t[0].img, /jpg$/); assert.equal(t[1].img, null);
});
test('cyber: cve ordering/severity and botnet summary', () => {
  const cves = normalizeNvd(F.nvdFixture);
  assert.equal(cves[0].id, 'CVE-2026-0001'); assert.equal(cves[0].severity, 'CRITICAL'); assert.equal(cves[1].severity, null);
  const s = summariseFeodo(F.feodoFixture);
  assert.equal(s.activeC2, 2); assert.equal(s.topFamilies[0].name, 'QakBot');
});
test('satellites: TLE parse, SGP4 positions, and ISS passes', () => {
  const tle = F.tleFixture('stations');
  const parsed = parseTLE(tle);
  assert.ok(parsed.length >= 5);
  const els = buildElements(parsed, 'stations');
  assert.equal(els.length, parsed.length);
  const when = new Date('2026-10-07T12:00:00Z');
  const pos = positions(els, when);
  assert.equal(pos.length, els.length);
  const iss = pos.find((p) => p.id === 25544);
  assert.ok(iss && Math.abs(iss.lat) <= 52 && iss.alt > 300 && iss.alt < 500, JSON.stringify(iss));
  const issEl = els.find((e) => e.id === 25544);
  const ps = passes(issEl, 40, -100, when, { hours: 48, minElevation: 5 });
  assert.ok(ps.length >= 1, 'expected at least one pass in 48 h');
  assert.ok(ps[0].maxElevationDeg >= 5 && ps[0].durationMin >= 1 && Date.parse(ps[0].end) >= Date.parse(ps[0].start));
});

test('gdacs: decodes escaped links, maps event types, drops items without a position', () => {
  const items = normalizeGdacs(F.gdacsFixture);
  assert.equal(items.length, 2);
  assert.equal(items[0].type, 'earthquake'); assert.equal(items[0].link, 'https://www.gdacs.org/report.aspx?eventtype=EQ&eventid=1001'); assert.equal(items[0].alert, 'green');
  assert.equal(items[1].type, 'cyclone'); assert.equal(items[1].title, 'Orange tropical cyclone DEMO'); assert.equal(items[1].lat, 15.2);
});
test('gdelt: unzips the export and keeps well-formed, multi-article events', () => {
  const text = unzipSingle(F.makeZip('x.export.CSV', F.gdeltCsv));
  const items = parseGdeltExport(text);
  assert.equal(items.length, 2); assert.equal(items[0].articles, 9); assert.equal(items[0].quadLabel, 'Verbal cooperation'); assert.equal(items[1].quad, 4); assert.equal(items[1].date, '2026-10-09');
  assert.throws(() => unzipSingle(Buffer.from('not a zip at all, definitely not a zip')), /ZIP/);
  assert.equal(parseGdeltExport(text, { minArticles: 1 }).length, 3);
});
test('markets: yahoo chart -> quote with day move, sparkline and session state', () => {
  const q = normalizeYahoo(F.yahooFixture('LMT'), { symbol: 'LMT', name: 'Lockheed', group: 'defence' });
  assert.equal(q.symbol, 'LMT'); assert.ok(q.price > 100); assert.equal(q.marketOpen, true); assert.equal(q.spark.length, 22); assert.ok(Number.isFinite(q.changePct));
  assert.equal(normalizeYahoo({ chart: { result: [{ meta: {} }] } }, { symbol: 'X' }), null);
  assert.ok(TICKERS.length >= 25 && new Set(TICKERS.map((t) => t.symbol)).size === TICKERS.length);
});
test('ioda: country events become map points, unknown countries are dropped', () => {
  const items = normalizeIoda(F.iodaFixture);
  assert.equal(items.length, 2); assert.equal(items[0].cc, 'IR'); assert.equal(items[0].level, 'critical'); assert.ok(items[0].lat > 28 && items[0].lat < 36);
  assert.ok(Date.parse(items[0].until) > Date.parse(items[0].from));
});
test('rss: handles CDATA, entities and both RSS and Atom shapes', () => {
  assert.equal(stripTags('<p>Fish &amp; chips</p>'), 'Fish & chips');
  const items = normalizeFeed(F.rssFixture('BBC'), 'BBC');
  assert.equal(items.length, 4); assert.equal(items[0].summary, 'Summary & details 1'); assert.ok(items[0].t.startsWith('2026-10-09'));
  const atom = rssItems('<feed><entry><title>A</title><link href="https://a.example/x"/><updated>2026-01-01T00:00:00Z</updated></entry></feed>');
  assert.equal(atom[0].link, 'https://a.example/x');
});
test('cctv: caltrans arcgis, 511, singapore, ottawa', () => {
  assert.equal(normalizeCaltransArcgis(F.arcgisFixture).length, 1);
  const on = normalize511(F.on511Fixture, '511 Ontario'); assert.equal(on.length, 1); assert.equal(on[0].img, 'https://511on.ca/map/Cctv/11');
  const sg = normalizeSingapore(F.singaporeFixture); assert.equal(sg.length, 1); assert.equal(sg[0].lat, 1.29);
  assert.equal(normalizeOttawa(F.ottawaFixture)[0].img, 'https://traffic.ottawa.ca/map/camera?id=105');
});
test('cisa kev: counts and newest first', () => {
  const k = summariseKev(F.kevFixture);
  assert.equal(k.total, 2); assert.equal(k.recent[0].id, 'CVE-2026-1111'); assert.equal(k.recent[0].ransomware, true);
});

test('swpc: current NOAA layout (array of objects) and the older array-of-arrays layout both work', () => {
  const now = normalizeSwpc(F.swpcKpObjectsFixture, F.swpcScalesFixture);
  assert.equal(now.kp, 5); assert.equal(now.kpTime, '2026-10-09T21:00:00.000Z'); assert.equal(now.level, 'minor');
  assert.equal(normalizeSwpc(F.swpcKpFixture, null).kp, 5);
  assert.equal(normalizeSwpc([], {}), null);
});
test('markets: coingecko and frankfurter normalisers', () => {
  const c = normalizeCoinGecko(F.coingeckoFixture);
  assert.equal(c.length, 4); assert.equal(c[0].symbol, 'BTC-USD'); assert.equal(c[0].changePct, 1.5); assert.ok(Math.abs(c[0].prevClose - 66009.9) < 1);
  const f = normalizeFrankfurter(F.frankfurterFixture);
  assert.equal(f.length, 4);
  const eur = f.find((x) => x.symbol === 'EURUSD=X'); assert.ok(Math.abs(eur.price - 1 / 0.9) < 0.001); assert.equal(eur.spark.length, 3);
  assert.equal(f.find((x) => x.symbol === 'USDJPY=X').price, 150);
  assert.deepEqual(normalizeFrankfurter({ rates: {} }), []);
});

test('source hygiene: javascript:/data: URLs are dropped, control and bidi characters removed, hostile text kept only as text', async () => {
  const { safeHttpUrl, cleanText } = await import('../src/providers/common.js');
  assert.equal(safeHttpUrl('https://a.example/x'), 'https://a.example/x'); assert.equal(safeHttpUrl('http://a.example/'), 'http://a.example/');
  for (const u of ['javascript:alert(1)', 'JaVaScRiPt:alert(1)', ' javascript:alert(1)', 'data:text/html,<script>', 'file:///etc/passwd', 'vbscript:x', 'https://u:p@a.example/', '//a.example', 'a.example', '', null, undefined, 'https://' + 'a'.repeat(3000) + '.com']) assert.equal(safeHttpUrl(u), null, String(u).slice(0, 30));
  assert.equal(cleanText('a\u0000b\u202eevil\u200f  c'), 'abevil c'); assert.equal(cleanText('<img src=x onerror=1>'), '<img src=x onerror=1>'); assert.equal(cleanText('x'.repeat(500), 10).length, 10); assert.equal(cleanText('   '), null);
  const items = normalizeFeed('<rss><channel><item><title>Bad</title><link>javascript:alert(1)</link></item><item><title>Good</title><link>https://ok.example/a</link></item></channel></rss>', 'T');
  assert.deepEqual(items.map((i) => i.title), ['Good']);
  const cams = (await import('../src/providers/cctv.js')).cleanCams([{ id: 1, img: 'javascript:alert(1)', name: 'x' }, { id: 2, img: 'https://ok.example/i.jpg', video: 'data:video/mp4;base64,AA', name: 'ok\u0000' }]);
  assert.equal(cams.length, 1); assert.equal(cams[0].video, null); assert.equal(cams[0].name, 'ok');
});
