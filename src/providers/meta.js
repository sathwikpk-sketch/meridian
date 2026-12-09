/** Honest, user-visible facts about each layer: what it is, what it is NOT, and how fresh it should be. Shown in the UI and /api/providers. */
export const PROVIDER_META = {
  flights: { limitations: 'ADS-B aircraft only (not all aircraft transmit). Anonymous OpenSky access is rate-limited; the fallback (adsb.lol) covers about 22 busy regions, so fallback data is regional, not global.', license: 'OpenSky Network terms; adsb.lol (ODbL)', expectedUpdateSec: 60, expectChangeMin: 10 },
  military: { limitations: 'Community-flagged aircraft only; not an authoritative or complete list.', license: 'adsb.lol (ODbL)', expectedUpdateSec: 60, allowEmpty: true },
  satellites: { limitations: 'Positions are SGP4 estimates computed now from public orbital elements; accuracy degrades as elements age. Only the configured groups are shown, not every object in orbit. Not for navigation or collision avoidance.', license: 'CelesTrak (public data)', expectedUpdateSec: 21600 },
  earthquakes: { limitations: 'USGS feed with a minimum magnitude cut-off, so small events are absent. Times are event origin times; early magnitudes are revised.', license: 'USGS (public domain)', expectedUpdateSec: 120 },
  fires: { limitations: 'Satellite thermal detections (VIIRS), not confirmed fires. May include industrial heat sources; revisit gaps and cloud cover hide fires. Thinned to the strongest hotspot per ~0.2 degree cell.', license: 'NASA FIRMS (open data)', expectedUpdateSec: 900 },
  events: { limitations: 'Curated open events from NASA EONET; incomplete by design. Coordinates are representative points.', license: 'NASA EONET (open data)', expectedUpdateSec: 900 },
  spaceWeather: { limitations: 'Planetary Kp index and NOAA storm scales only.', license: 'NOAA SWPC (public domain)', expectedUpdateSec: 300 },
  alerts: { limitations: 'United States only. Alerts that carry no geometry are omitted.', license: 'US National Weather Service (public domain)', expectedUpdateSec: 180, allowEmpty: true },
  cctv: { limitations: 'Only the listed public-camera sources (London, California, Ontario, Alberta, Singapore, Ottawa). Images belong to third parties and may be unavailable.', license: 'Each operator\'s open-data terms', expectedUpdateSec: 600 },
  cyber: { limitations: 'Publication of a CVE does not mean it is exploited; the CISA KEV list does. Botnet figures cover one tracker only. No map position.', license: 'NIST NVD, CISA, abuse.ch', expectedUpdateSec: 1800, allowEmpty: true },
  disasters: { limitations: 'GDACS alert feed: significant events only; alert levels are automated estimates.', license: 'GDACS (UN/EU)', expectedUpdateSec: 600, allowEmpty: true },
  gdelt: { limitations: 'Machine-coded news events: location and category can be wrong. Reflects media attention, not ground truth.', license: 'GDELT Project (open)', expectedUpdateSec: 900, expectChangeMin: 45 },
  markets: { limitations: 'Delayed, informational quotes from unofficial/free sources. Not investment advice and not suitable for trading.', license: 'Yahoo Finance (unofficial), CoinGecko, ECB via Frankfurter', expectedUpdateSec: 120 },
  outages: { limitations: 'Country-level internet disruption signals (IODA). Shown at the country centre, not the actual location of the outage.', license: 'Georgia Tech IODA (open)', expectedUpdateSec: 600, allowEmpty: true },
  news: { limitations: 'Headlines from six outlets with different ownership and editorial lines. Not a complete or neutral picture.', license: 'Headlines/links only, from public RSS', expectedUpdateSec: 600, expectChangeMin: 180 },
  buoys: { limitations: 'NOAA NDBC marine buoys (coastal & ocean stations); missing sensors report null.', license: 'NOAA NDBC (public domain)', expectedUpdateSec: 600, allowEmpty: true },
};
