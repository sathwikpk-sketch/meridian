# Coverage versus OSIRIS

OSIRIS (https://github.com/simplifaisoul/osiris, MIT) exposes 82 API route files. This is an honest status of what Meridian covers.
"Done" means implemented, unit-tested with sample data, and wired into the map where it makes sense. Nothing below has been run against the real upstream servers from the build environment: run `npm run test:live`.

## Done
| OSIRIS route | Meridian |
|---|---|
| flights, aircraft | `/api/flights` (OpenSky + adsb.lol fallback), `/api/military`, `/api/flight-route` |
| satellites | `/api/satellites` (CelesTrak, SGP4 positions), ISS passes in `/api/above` |
| earthquakes | `/api/earthquakes` |
| fires | `/api/fires` (NASA FIRMS VIIRS) |
| gdelt (GDACS), weather | `/api/disasters`, `/api/alerts`, `/api/events` |
| gdelt-events | `/api/gdelt` |
| space-weather | `/api/spaceWeather` (Kp + scales; X-ray flares not yet) |
| cctv | `/api/cctv` (6 sources) |
| cyber-threats, cyber-attacks | `/api/cyber` (NVD, CISA KEV, Feodo) |
| markets, crypto | `/api/markets` (29 instruments incl. BTC/ETH/SOL) |
| radar | `/api/outages` (IODA) |
| news | `/api/news` (6 RSS outlets) |
| osint: dns, whois, certs, ip, bgp, shodan, mac, github, cve | `/api/osint/<tool>` |
| stats, health | `/api/stats`, `/api/health` |

## Not yet (needs more work, a key, or a design decision)
| OSIRIS route | Notes |
|---|---|
| cctv (thousands more cameras) | OSIRIS aggregates dozens of regional feeds and a large catalogue; add providers one by one |
| conflicts, frontlines, country-risk, scm-suppliers | curated/derived data; DeepState frontlines is a simple pass-through to add |
| infrastructure, maritime | static reference data (nuclear sites, ports, chokepoints) |
| air-quality | OpenAQ v2 was retired; v3 needs a key |
| cloudflare-radar | needs a Cloudflare token |
| sentinel | satellite imagery search (Copernicus STAC) |
| live-news | live video streams |
| osint: leaks, hudsonrock, sanctions, threats (OTX), phone, username, fingerprint, crypto | some need keys or have terms-of-use limits |
| scanner | active port scanning: deliberately NOT included (legal/abuse risk) |
| ai/*, oi/*, entity/*, chain/* | assistants, forecasting and an entity graph that need AI keys and a separate intel service |
| sdk/*, mcp, github-webhook | integration surfaces |
| geo, geosearch, directions, region-dossier, proxy-tiles | geocoding, routing, place dossiers, map tiles |
