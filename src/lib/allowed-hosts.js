/** Outbound allow-list: the ONLY hosts the server will contact (exact match, or "*.suffix" entries). */
const HOSTS = [
  // flights, satellites, hazards
  'opensky-network.org', 'auth.opensky-network.org', 'api.adsb.lol', 'celestrak.org', 'earthquake.usgs.gov', 'firms.modaps.eosdis.nasa.gov', 'eonet.gsfc.nasa.gov',
  'services.swpc.noaa.gov', 'api.weather.gov', 'www.gdacs.org', 'data.gdeltproject.org', 'api.ioda.inetintel.cc.gatech.edu', 'www.ndbc.noaa.gov',
  // cameras
  'api.tfl.gov.uk', 'caltrans-gis.dot.ca.gov', '511on.ca', '511.alberta.ca', 'api.data.gov.sg', 'traffic.ottawa.ca',
  // cyber
  'services.nvd.nist.gov', 'feodotracker.abuse.ch', 'www.cisa.gov',
  // markets
  'query1.finance.yahoo.com', 'query2.finance.yahoo.com', 'api.coingecko.com', 'api.frankfurter.dev',
  // news
  'feeds.bbci.co.uk', 'www.aljazeera.com', 'rss.dw.com', 'www.france24.com', 'www.aa.com.tr', 'www.africanews.com',
  // passive OSINT lookups
  'dns.google', 'rdap.org', 'crt.sh', 'ipwho.is', 'ipapi.co', 'stat.ripe.net', 'internetdb.shodan.io', 'api.maclookup.app', 'api.github.com', 'cveawg.mitre.org', 'api.adsbdb.com',
];
const set = new Set(HOSTS);
export const hostAllowed = (host) => set.has(String(host).toLowerCase());
export const ALLOWED_HOSTS = Object.freeze([...HOSTS]);
