// Sample upstream payloads in each provider's REAL format. Used by the offline "mock" mode and by the tests.
const rng = (seed) => { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };

/** ~480 aircraft that drift along their headings as time passes, so the map visibly moves in mock mode. */
export function openskyFixture(nowMs = Date.now()) {
  const r = rng(42);
  const hubs = [[51.5, -0.5], [40.6, -73.8], [33.9, -118.4], [25.25, 55.4], [28.5, 77.1], [1.36, 103.99], [35.5, 139.8], [-33.9, 151.2], [-23.4, -46.5], [50, 8.5], [41.9, -87.9], [22.3, 114.2]];
  const states = [];
  for (let i = 0; i < 480; i++) {
    const h = hubs[i % hubs.length];
    const hdg = r() * 360, spd = 180 + r() * 100, alt = 8000 + r() * 4000;
    let lat = h[0] + (r() - 0.5) * 26, lon = h[1] + (r() - 0.5) * 40;
    const km = ((nowMs / 1000) % 1800) * spd / 1000;
    lat += (Math.cos((hdg * Math.PI) / 180) * km) / 111;
    lon += (Math.sin((hdg * Math.PI) / 180) * km) / (111 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)));
    lat = Math.max(-80, Math.min(80, lat)); lon = ((lon + 540) % 360) - 180;
    states.push([`a${(100000 + i).toString(16)}`, `MER${100 + (i % 900)} `, 'Demoland', 0, 0, lon, lat, alt, false, spd, hdg, 0, null, alt + 50, '1200', false, 0, 3]);
  }
  states.push(['bad001', 'NOPOS', 'X', 0, 0, null, null, null, false, null, null, null, null, null, null, false, 0, 0]); // no position: must be dropped
  return { time: Math.floor(nowMs / 1000), states };
}
export const adsbFixture = { ac: [
  { hex: 'AE1234', flight: 'RCH123  ', lat: 38.9, lon: -77.0, alt_baro: 31000, gs: 440, track: 90, baro_rate: 0, squawk: '1200', t: 'C17', r: '05-5140', dbFlags: 1 },
  { hex: 'ABC001', flight: 'TEST1   ', lat: 51.4, lon: -0.4, alt_baro: 'ground', gs: 12, track: 270, t: 'A320', dbFlags: 0 },
  { hex: 'NOPOS1', flight: 'NOPOS   ', alt_baro: 5000 },
], now: 1, total: 3, msg: 'No error' };

export const usgsFixture = { type: 'FeatureCollection', features: [
  { id: 'us1', properties: { mag: 5.4, place: '72 km SE of Hualien, Taiwan', time: Date.now() - 3 * 3600e3, url: 'https://earthquake.usgs.gov/e/us1', tsunami: 0, sig: 450, alert: 'green' }, geometry: { type: 'Point', coordinates: [121.9, 23.6, 18] } },
  { id: 'us2', properties: { mag: 4.7, place: '30 km W of Valparaiso, Chile', time: Date.now() - 6 * 3600e3, tsunami: 0, sig: 330 }, geometry: { type: 'Point', coordinates: [-71.9, -33.1, 35] } },
  { id: 'us3', properties: { mag: 6.1, place: 'Kermadec Islands, New Zealand', time: Date.now() - 10 * 3600e3, tsunami: 1, sig: 620 }, geometry: { type: 'Point', coordinates: [-177.4, -30.2, 20] } },
  { id: 'us4', properties: { mag: 3.1, place: '10 km N of Ridgecrest, CA', time: Date.now() - 1 * 3600e3 }, geometry: { type: 'Point', coordinates: [-117.7, 35.7, 8] } },
  { id: 'bad', properties: { mag: 2.5 }, geometry: { type: 'Point', coordinates: [] } },
] };

export const firmsFixture = [
  'latitude,longitude,bright_ti4,scan,track,acq_date,acq_time,satellite,instrument,confidence,version,bright_ti5,frp,daynight',
  '-12.511,-55.321,340.1,0.4,0.4,2026-10-09,1830,N,VIIRS,h,2.0NRT,300.2,41.5,D',
  '-12.512,-55.322,330.1,0.4,0.4,2026-10-09,1830,N,VIIRS,n,2.0NRT,300.2,12.0,D',
  '37.201,-120.101,350.0,0.4,0.4,2026-10-09,2112,N,VIIRS,h,2.0NRT,301.0,88.2,N',
  '-33.001,150.502,320.0,0.4,0.4,2026-10-09,0345,N,VIIRS,l,2.0NRT,299.0,3.0,N',
  '4.511,22.331,338.0,0.4,0.4,2026-10-09,1200,N,VIIRS,n,2.0NRT,300.0,25.0,D',
].join('\n');

export const eonetFixture = { events: [
  { id: 'EONET_1', title: 'Tropical Cyclone Demo', categories: [{ id: 'severeStorms', title: 'Severe Storms' }], sources: [{ url: 'https://example.org/storm' }], geometry: [{ date: '2026-10-08T00:00:00Z', type: 'Point', coordinates: [88.2, 15.1] }, { date: '2026-10-09T00:00:00Z', type: 'Point', coordinates: [87.5, 16.0] }] },
  { id: 'EONET_2', title: 'Volcano Demo', categories: [{ id: 'volcanoes', title: 'Volcanoes' }], geometry: [{ date: '2026-10-09T00:00:00Z', type: 'Point', coordinates: [-155.6, 19.4] }] },
  { id: 'EONET_3', title: 'Iceberg Demo', categories: [{ id: 'seaLakeIce', title: 'Sea and Lake Ice' }], geometry: [{ date: '2026-10-09T00:00:00Z', type: 'Polygon', coordinates: [[[-50, -60], [-48, -60], [-48, -62], [-50, -62], [-50, -60]]] }] },
  { id: 'EONET_BAD', title: 'No geometry', categories: [], geometry: [] },
] };

export const swpcKpFixture = [['time_tag', 'Kp', 'a_running', 'station_count'], ['2026-10-09 18:00:00.000', '3.33', '18', '8'], ['2026-10-09 21:00:00.000', '5.00', '48', '8']];
export const swpcScalesFixture = { 0: { DateStamp: '2026-10-10', TimeStamp: '00:00:00', R: { Scale: '1', Text: 'minor' }, S: { Scale: '0', Text: 'none' }, G: { Scale: '1', Text: 'minor' } } };

export const nwsFixture = { features: [
  { id: 'a1', geometry: { type: 'Polygon', coordinates: [[[-97.5, 35.2], [-97.0, 35.2], [-97.0, 35.7], [-97.5, 35.7], [-97.5, 35.2]]] }, properties: { id: 'a1', event: 'Tornado Warning', severity: 'Extreme', urgency: 'Immediate', areaDesc: 'Cleveland, OK', headline: 'Tornado Warning issued', effective: '2026-10-09T20:00:00Z', expires: '2026-10-09T21:00:00Z' } },
  { id: 'a2', geometry: null, properties: { id: 'a2', event: 'Flood Watch', areaDesc: 'Zone-only alert' } },
] };

export const tflFixture = [
  { id: 'JamCams_00001.01251', commonName: 'Edgware Rd/Marylebone Rd', lat: 51.5206, lon: -0.1706, additionalProperties: [{ key: 'imageUrl', value: 'https://s3-eu-west-1.amazonaws.com/jamcams.tfl.gov.uk/00001.01251.jpg' }, { key: 'videoUrl', value: 'https://s3-eu-west-1.amazonaws.com/jamcams.tfl.gov.uk/00001.01251.mp4' }] },
  { id: 'JamCams_00001.01252', commonName: 'Park Lane', lat: 51.5074, lon: -0.1585, additionalProperties: [] },
  { id: 'bad', commonName: 'No position' },
];
export const caltransFixture = { data: [
  { cctv: { index: '1', inService: 'true', location: { latitude: '37.7749', longitude: '-122.4194', locationName: 'US-101 at Market' }, imageData: { static: { currentImageURL: 'https://cwwp2.dot.ca.gov/data/d4/cctv/image/demo.jpg' } } } },
  { cctv: { index: '2', inService: 'false', location: { latitude: '37.8', longitude: '-122.3' } } },
] };

export const nvdFixture = { vulnerabilities: [
  { cve: { id: 'CVE-2026-0001', published: '2026-10-09T10:00:00.000', descriptions: [{ lang: 'en', value: 'Demo remote code execution flaw.' }], metrics: { cvssMetricV31: [{ cvssData: { baseScore: 9.8, baseSeverity: 'CRITICAL' } }] } } },
  { cve: { id: 'CVE-2026-0002', published: '2026-10-08T10:00:00.000', descriptions: [{ lang: 'en', value: 'Demo information leak.' }], metrics: {} } },
] };
export const feodoFixture = [
  { ip_address: '203.0.113.5', port: 443, status: 'online', malware: 'QakBot', country: 'US' },
  { ip_address: '203.0.113.6', port: 8080, status: 'offline', malware: 'QakBot', country: 'DE' },
  { ip_address: '203.0.113.7', port: 80, status: 'online', malware: 'Emotet', country: 'NL' },
];

export const ndbcFixture = `#STN       LAT      LON  YYYY MM DD hh mm WDIR WSPD   GST WVHT   DPD   APD MWD   PRES  PTDY  ATMP  WTMP  DEWP  VIS  TIDE
41001    34.700  -72.640 2026 10 09 23 50 180   8.5  10.2  2.1    9   6.2 175 1015.2  -0.5  22.1  24.3  18.0   MM    MM
46042    36.785 -122.398 2026 10 09 23 50 310  11.0  13.5  3.2   12   7.8 300 1018.4  +0.2  15.4  13.9  12.1   MM    MM`;

// ---- synthetic but well-formed TLEs (checksums computed) ----
const checksum = (line) => { let s = 0; for (const ch of line) { if (ch >= '0' && ch <= '9') s += +ch; else if (ch === '-') s += 1; } return s % 10; };
export function makeTLE(name, num, { incl, raan, ecc = 0.0007, argp = 130, ma = 0, mm, epoch = '26280.50000000' }) {
  const n5 = String(num).padStart(5, '0');
  const l1 = `1 ${n5}U 98067A   ${epoch}  .00016717  00000-0  30000-3 0  999`;
  const l2 = `2 ${n5} ${incl.toFixed(4).padStart(8)} ${raan.toFixed(4).padStart(8)} ${String(Math.round(ecc * 1e7)).padStart(7, '0')} ${argp.toFixed(4).padStart(8)} ${ma.toFixed(4).padStart(8)} ${mm.toFixed(8).padStart(11)}00001`;
  return `${name}\n${l1}${checksum(l1)}\n${l2}${checksum(l2)}`;
}
export function tleFixture(group) {
  const r = rng(group.length * 977 + group.charCodeAt(0));
  const out = [];
  if (group === 'stations') out.push(makeTLE('ISS (ZARYA)', 25544, { incl: 51.64, raan: 247.46, ma: 325.03, mm: 15.5 }));
  const spec = { visual: [40, 98.0, 14.4], weather: [14, 98.7, 14.2], 'gps-ops': [12, 55.0, 2.0056], science: [10, 97.4, 15.0], geo: [16, 0.05, 1.0027], stations: [4, 51.6, 15.4] }[group] || [5, 60, 15];
  for (let i = 0; i < spec[0]; i++) out.push(makeTLE(`${group.toUpperCase()}-${i + 1}`, (group.charCodeAt(0) * 100 + i + 1) % 99999 || 1, { incl: spec[1] + (r() - 0.5) * 2, raan: r() * 360, ma: r() * 360, argp: r() * 360, mm: spec[2] + (r() - 0.5) * 0.2 }));
  return out.join('\n');
}

// ---------------- second wave of sources ----------------
import { deflateRawSync } from 'node:zlib';

export const gdacsFixture = `<?xml version="1.0"?><rss xmlns:geo="http://www.w3.org/2003/01/geo/wgs84_pos#" xmlns:gdacs="http://www.gdacs.org"><channel>
<item><title>Green earthquake alert (Magnitude 5.4M, Depth:10km) in Taiwan</title><link>https://www.gdacs.org/report.aspx?eventtype=EQ&amp;eventid=1001</link><pubDate>Fri, 09 Oct 2026 08:00:00 GMT</pubDate><geo:lat>23.6</geo:lat><geo:long>121.9</geo:long><gdacs:eventtype>EQ</gdacs:eventtype><gdacs:eventid>1001</gdacs:eventid><gdacs:alertlevel>Green</gdacs:alertlevel></item>
<item><title><![CDATA[Orange tropical cyclone DEMO]]></title><link>https://www.gdacs.org/report.aspx?eventtype=TC&amp;eventid=1002</link><pubDate>Fri, 09 Oct 2026 06:00:00 GMT</pubDate><geo:lat>15.2</geo:lat><geo:long>88.4</geo:long><gdacs:eventtype>TC</gdacs:eventtype><gdacs:eventid>1002</gdacs:eventid><gdacs:alertlevel>Orange</gdacs:alertlevel></item>
<item><title>No position</title><link>https://example.org</link></item></channel></rss>`;

/** Builds a single-entry ZIP the way GDELT does (local header + deflated body). */
export function makeZip(name, text) {
  const data = deflateRawSync(Buffer.from(text, 'utf8'));
  const h = Buffer.alloc(30);
  h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(8, 8); h.writeUInt32LE(data.length, 18); h.writeUInt32LE(text.length, 22); h.writeUInt16LE(Buffer.byteLength(name), 26);
  return Buffer.concat([h, Buffer.from(name), data]);
}
export function gdeltRow({ id, date = '20261009', code = '190', root = '19', quad = 4, gold = -10, articles = 5, sources = 3, tone = -4.2, name = 'Kyiv, Ukraine', cc = 'UP', lat = 50.45, lon = 30.52, url = 'https://news.example/a' }) {
  const c = new Array(61).fill('');
  Object.assign(c, { 0: String(id), 1: date, 26: code, 28: root, 29: String(quad), 30: String(gold), 32: String(sources), 33: String(articles), 34: String(tone), 52: name, 53: cc, 56: String(lat), 57: String(lon), 60: url });
  return c.join('\t');
}
export const gdeltCsv = [gdeltRow({ id: 1 }), gdeltRow({ id: 2, quad: 1, gold: 5, articles: 9, name: 'Geneva, Switzerland', cc: 'SZ', lat: 46.2, lon: 6.14 }), gdeltRow({ id: 3, articles: 1 }), gdeltRow({ id: 4, lat: '', lon: '' })].join('\n');
export const gdeltLast = 'x\nx http://data.gdeltproject.org/gdeltv2/20261009201500.export.CSV.zip\n';
export const gdeltLastReal = '123 abc http://data.gdeltproject.org/gdeltv2/20261009201500.export.CSV.zip\n456 def http://data.gdeltproject.org/gdeltv2/20261009201500.mentions.CSV.zip\n';

export function yahooFixture(symbol = 'LMT') {
  const closes = Array.from({ length: 22 }, (_, i) => 100 + i * 0.5 + (symbol.length % 3));
  const now = Math.floor(Date.now() / 1000);
  return { chart: { result: [{ meta: { symbol, currency: 'USD', regularMarketPrice: closes[21] + 1, chartPreviousClose: closes[0], currentTradingPeriod: { regular: { start: now - 3600, end: now + 3600 } } }, indicators: { quote: [{ close: closes }] } }] } };
}
export const iodaFixture = { data: [
  { location: 'country/IR', score: 950000, severity: 'critical', start: 1_790_000_000, duration: 3600, datasource: 'bgp' },
  { location: 'country/FR', score: 120, severity: 'normal', start: 1_790_001_000, duration: 600, datasource: 'ping_slash24' },
  { location: 'country/ZZ', score: 1, start: 1, duration: 1 },
] };
const rss = (title, n) => `<?xml version="1.0"?><rss><channel>${Array.from({ length: n }, (_, i) => `<item><title><![CDATA[${title} story ${i + 1}]]></title><link>https://news.example/${encodeURIComponent(title)}/${i + 1}</link><pubDate>Fri, 09 Oct 2026 ${String(10 + i).padStart(2, '0')}:00:00 GMT</pubDate><description><![CDATA[<p>Summary &amp; details ${i + 1}</p>]]></description></item>`).join('')}</channel></rss>`;
export const rssFixture = (name) => rss(name, 4);
export const arcgisFixture = { features: [
  { attributes: { OBJECTID: 7, latitude: 37.77, longitude: -122.41, currentImageURL: 'https://cwwp2.dot.ca.gov/data/d4/cctv/image/a.jpg', locationName: 'I-80 at Bay Bridge', nearbyPlace: 'San Francisco', county: 'SF' } },
  { attributes: { OBJECTID: 8, latitude: 0, longitude: 0, currentImageURL: '' } },
] };
export const on511Fixture = [
  { Id: 11, Latitude: 43.65, Longitude: -79.38, Location: 'Hwy 401 at Yonge', Roadway: '401', Views: [{ Status: 'Enabled', Url: 'https://511on.ca/map/Cctv/11' }] },
  { Id: 12, Latitude: 44, Longitude: -79, Views: [] },
];
export const singaporeFixture = { items: [{ cameras: [{ camera_id: '1001', image: 'https://images.data.gov.sg/api/traffic-images/1001.jpg', location: { latitude: 1.29, longitude: 103.85 } }, { camera_id: '1002', location: { latitude: 1.3, longitude: 103.9 } }] }] };
export const ottawaFixture = [{ id: 5, number: 105, latitude: 45.42, longitude: -75.69, description: 'Rideau at Sussex' }];
export const kevFixture = { vulnerabilities: [
  { cveID: 'CVE-2026-1111', vendorProject: 'Acme', product: 'Router', vulnerabilityName: 'Acme Router RCE', dateAdded: '2026-10-08', knownRansomwareCampaignUse: 'Known' },
  { cveID: 'CVE-2026-0999', vendorProject: 'Beta', product: 'VPN', vulnerabilityName: 'Beta VPN auth bypass', dateAdded: '2026-10-01', knownRansomwareCampaignUse: 'Unknown' },
] };

// OSINT upstream samples
export const osint = {
  dns: (type) => ({ Status: 0, Answer: ({ A: [{ name: 'example.com.', type: 1, TTL: 300, data: '93.184.216.34' }], MX: [{ name: 'example.com.', type: 15, TTL: 300, data: '10 mail.example.com.' }], TXT: [{ name: 'example.com.', type: 16, TTL: 300, data: '"v=spf1 -all"' }], NS: [{ name: 'example.com.', type: 2, TTL: 300, data: 'a.iana-servers.net.' }] })[type] || [] }),
  rdap: { ldhName: 'EXAMPLE.COM', status: ['client delete prohibited'], events: [{ eventAction: 'registration', eventDate: '1995-08-14T04:00:00Z' }, { eventAction: 'expiration', eventDate: '2027-08-13T04:00:00Z' }, { eventAction: 'last changed', eventDate: '2026-08-14T07:01:34Z' }], nameservers: [{ ldhName: 'A.IANA-SERVERS.NET' }], entities: [{ roles: ['registrar'], vcardArray: ['vcard', [['version', {}, 'text', '4.0'], ['fn', {}, 'text', 'RESERVED-Internet Assigned Numbers Authority']]] }] },
  crt: [{ name_value: 'example.com\nwww.example.com', issuer_name: 'C=US, O=DigiCert Inc, CN=DigiCert TLS RSA', not_before: '2026-01-10T00:00:00', common_name: 'example.com' }, { name_value: '*.example.com\napi.example.com\nevil.other.org', issuer_name: "C=US, O=Let's Encrypt, CN=R3", not_before: '2026-06-01T00:00:00' }],
  ipwho: { success: true, ip: '8.8.8.8', type: 'IPv4', country: 'United States', country_code: 'US', region: 'California', city: 'Mountain View', latitude: 37.39, longitude: -122.08, connection: { asn: 15169, org: 'Google LLC', isp: 'Google LLC' }, timezone: { id: 'America/Los_Angeles' } },
  ripeAsn: { data: { resource: '13335', holder: 'CLOUDFLARENET - Cloudflare, Inc.', announced: true, block: { name: 'Assigned by ARIN' } } },
  ripePrefix: { data: { resource: '1.1.1.0/24', announced: true, asns: [{ asn: 13335, holder: 'CLOUDFLARENET' }], block: { resource: '1.0.0.0/8' } } },
  internetdb: { ip: '8.8.8.8', ports: [53, 443], hostnames: ['dns.google'], tags: ['cloud'], vulns: [], cpes: ['cpe:/a:google:dns'] },
  mac: { found: true, macPrefix: '44:38:39', company: 'Cumulus Networks, Inc', country: 'US', blockType: 'MA-L', isRand: false, isPrivate: false },
  github: { login: 'octocat', name: 'The Octocat', company: '@github', location: 'San Francisco', bio: null, public_repos: 8, followers: 1000, following: 9, created_at: '2011-01-25T18:44:36Z', html_url: 'https://github.com/octocat', type: 'User', email: 'secret@example.com' },
  cve: { cveMetadata: { cveId: 'CVE-2024-3094', state: 'PUBLISHED', datePublished: '2024-03-29T16:51:12.588Z' }, containers: { cna: { descriptions: [{ lang: 'en', value: 'Malicious code was discovered in the upstream tarballs of xz.' }], metrics: [{ cvssV3_1: { baseScore: 10, baseSeverity: 'CRITICAL', vectorString: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:C/C:H/I:H/A:H' } }], affected: [{ vendor: 'tukaani', product: 'xz' }], references: [{ url: 'https://www.openwall.com/lists/oss-security/2024/03/29/4' }] } } },
  route: { response: { flightroute: { callsign: 'BAW117', airline: { name: 'British Airways' }, origin: { name: 'London Heathrow', iata_code: 'LHR', icao_code: 'EGLL', municipality: 'London', country_name: 'United Kingdom', latitude: 51.47, longitude: -0.45 }, destination: { name: 'John F Kennedy Intl', iata_code: 'JFK', icao_code: 'KJFK', municipality: 'New York', country_name: 'United States', latitude: 40.64, longitude: -73.78 } } } },
};

export const swpcKpObjectsFixture = [{ time_tag: '2026-10-09T18:00:00', Kp: 3.33, a_running: 18, station_count: 8 }, { time_tag: '2026-10-09T21:00:00', Kp: 5.0, a_running: 48, station_count: 8 }, { time_tag: '2026-10-10T00:00:00', Kp: null }];
export const coingeckoFixture = { bitcoin: { usd: 67000, usd_24h_change: 1.5 }, ethereum: { usd: 3200, usd_24h_change: -0.8 }, solana: { usd: 150, usd_24h_change: 2.2 }, ripple: { usd: 0.55, usd_24h_change: 0.1 } };
export const frankfurterFixture = { base: 'USD', rates: { '2026-10-07': { EUR: 0.92, JPY: 148.5, GBP: 0.78, CNY: 7.2 }, '2026-10-08': { EUR: 0.91, JPY: 149.0, GBP: 0.77, CNY: 7.21 }, '2026-10-09': { EUR: 0.9, JPY: 150.0, GBP: 0.77, CNY: 7.22 } } };
