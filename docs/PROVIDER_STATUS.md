# Provider status and coverage

"Owner-verified" = the project owner ran `npm run test:live` on their own network **before** the hardening release (13 of 15 layers answered; spaceWeather and markets failed and were then fixed but not re-verified). **The hardened client now also enforces content types, an allow-list and redirect rules, so every provider must be re-verified**: run `npm run test:live` and read `/api/providers`.

| Layer | Source (host) | Auth | Update | What it is NOT | Verification |
|---|---|---|---|---|---|
| flights | OpenSky (`opensky-network.org`, OAuth2 optional) → fallback adsb.lol (`api.adsb.lol`) | none/optional | 60 s | Not all aircraft; anonymous OpenSky is quota-limited; fallback covers ~22 regional hubs only (state becomes PARTIAL) | Owner-verified (5,896 aircraft) pre-hardening |
| military | adsb.lol | none | 60 s | Community flags, not authoritative | Owner-verified (33) |
| satellites | CelesTrak TLE + SGP4 | none | elements 6 h, positions per request | Estimates; only configured groups; reports element age | Owner-verified (864) |
| earthquakes | USGS GeoJSON | none | 120 s | Magnitude cut-off in feed | Owner-verified (46) |
| fires | NASA FIRMS VIIRS CSV | optional key | 15 min | Detections, not confirmed fires; thinned per 0.2° cell | Owner-verified (6,000) |
| events | NASA EONET | none | 15 min | Curated, incomplete | Owner-verified (300) |
| spaceWeather | NOAA SWPC | none | 5 min | Kp + scales only | Failed (format change) → fixed, **unverified** |
| alerts | US NWS | none | 3 min | US only; geometry-bearing alerts only | Owner-verified (19) |
| cctv | TfL, Caltrans, 511 ON/AB, LTA SG, Ottawa | none | 10 min | Listed regions only; images are third-party | Owner-verified (1,326) |
| cyber | NVD, CISA KEV, abuse.ch Feodo | none | 30 min | CVE ≠ exploited; Feodo may require a key | Owner-verified (100) |
| disasters | GDACS RSS | none | 10 min | Significant events only | Owner-verified (224) |
| gdelt | GDELT 2.0 export | none | 15 min | Machine-coded; media attention, not truth | Owner-verified (546) |
| markets | Yahoo (unofficial), CoinGecko, Frankfurter | none | 2 min | Delayed, informational; Yahoo often blocks | Failed (Yahoo blocked) → resilient redesign, **unverified** |
| outages | Georgia Tech IODA | none | 10 min | Country level, drawn at country centre | Owner-verified (3) |
| news | BBC, Al Jazeera, DW, France 24, Anadolu, Africanews | none | 10 min | Six outlets; different editorial lines | Owner-verified (269) |

**Coverage statements Meridian makes (and does not make):** it does *not* claim global flight coverage; fallback flight data is regional and flagged PARTIAL; satellite positions are model estimates; camera coverage is limited to the listed regions; none of this is suitable for safety-critical, navigation, trading or emergency decisions.
