import * as F from './fixtures.js';

/** A fetch() stand-in that answers every upstream URL from the bundled sample data. */
export function createMockFetch(overrides = {}) {
  const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  const text = (body, status = 200) => new Response(body, { status, headers: { 'content-type': 'text/plain' } });
  return async function mockFetch(url) {
    const u = String(url);
    for (const [needle, fn] of Object.entries(overrides)) if (u.includes(needle)) return fn(u, { json, text });
    if (u.includes('opensky-network.org/api/states/all')) return json(F.openskyFixture());
    if (u.includes('auth.opensky-network.org')) return json({ access_token: 'demo-token', expires_in: 1800 });
    if (u.includes('api.adsb.lol/v2/mil')) return json(F.adsbFixture);
    if (u.includes('api.adsb.lol/v2/point')) return json(F.adsbFixture);
    if (u.includes('celestrak.org')) return text(F.tleFixture(new URL(u).searchParams.get('GROUP') || 'visual'));
    if (u.includes('earthquake.usgs.gov')) return json(F.usgsFixture);
    if (u.includes('firms.modaps.eosdis.nasa.gov')) return text(F.firmsFixture);
    if (u.includes('eonet.gsfc.nasa.gov')) return json(F.eonetFixture);
    if (u.includes('noaa-planetary-k-index')) return json(F.swpcKpObjectsFixture);
    if (u.includes('planetary_k_index_1m')) return json(F.swpcKpObjectsFixture);
    if (u.includes('noaa-scales')) return json(F.swpcScalesFixture);
    if (u.includes('api.weather.gov')) return json(F.nwsFixture);
    if (u.includes('ndbc.noaa.gov')) return text(F.ndbcFixture);
    if (u.includes('api.tfl.gov.uk')) return json(F.tflFixture);
    if (u.includes('cwwp2.dot.ca.gov')) return json(F.caltransFixture);
    if (u.includes('services.nvd.nist.gov')) return json(F.nvdFixture);
    if (u.includes('feodotracker.abuse.ch')) return json(F.feodoFixture);
    if (u.includes('gdacs.org')) return text(F.gdacsFixture);
    if (u.includes('gdeltproject.org/gdeltv2/lastupdate')) return text(F.gdeltLastReal);
    if (u.includes('gdeltproject.org/gdeltv2/') && u.includes('export.CSV.zip')) return new Response(F.makeZip('x.export.CSV', F.gdeltCsv), { status: 200 });
    if (u.includes('api.coingecko.com')) return json(F.coingeckoFixture);
    if (u.includes('frankfurter')) return json(F.frankfurterFixture);
    if (u.includes('finance.yahoo.com')) return json(F.yahooFixture(decodeURIComponent(u.split('/chart/')[1].split('?')[0])));
    if (u.includes('ioda.inetintel')) return json(F.iodaFixture);
    if (u.includes('feeds.bbci') || u.includes('aljazeera') || u.includes('dw.com') || u.includes('france24') || u.includes('aa.com.tr') || u.includes('africanews')) return text(F.rssFixture(new URL(u).hostname));
    if (u.includes('caltrans-gis.dot.ca.gov')) return json(F.arcgisFixture);
    if (u.includes('511on.ca') || u.includes('511.alberta.ca')) return json(F.on511Fixture);
    if (u.includes('api.data.gov.sg')) return json(F.singaporeFixture);
    if (u.includes('traffic.ottawa.ca')) return json(F.ottawaFixture);
    if (u.includes('cisa.gov')) return json(F.kevFixture);
    if (u.includes('dns.google')) return json(F.osint.dns(new URL(u).searchParams.get('type')));
    if (u.includes('rdap.org')) return json(F.osint.rdap);
    if (u.includes('crt.sh')) return json(F.osint.crt);
    if (u.includes('ipwho.is')) return json(F.osint.ipwho);
    if (u.includes('stat.ripe.net/data/as-overview')) return json(F.osint.ripeAsn);
    if (u.includes('stat.ripe.net/data/prefix-overview')) return json(F.osint.ripePrefix);
    if (u.includes('internetdb.shodan.io')) return json(F.osint.internetdb);
    if (u.includes('maclookup.app')) return json(F.osint.mac);
    if (u.includes('api.github.com/users')) return json(F.osint.github);
    if (u.includes('cveawg.mitre.org')) return json(F.osint.cve);
    if (u.includes('api.adsbdb.com')) return json(F.osint.route);
    return text('not found in mock', 404);
  };
}
