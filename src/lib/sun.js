/** Sunrise / sunset (UTC) using the classic "Almanac for Computers" algorithm. Accurate to a few minutes. */
export function sunTimes(date, lat, lon) {
  const R = Math.PI / 180;
  const day0 = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  const N = Math.floor((day0 - Date.UTC(date.getUTCFullYear(), 0, 0)) / 864e5);
  const mod = (x, m) => ((x % m) + m) % m;
  function calc(rising) {
    const lngHour = lon / 15;
    const t = N + ((rising ? 6 : 18) - lngHour) / 24;
    const M = 0.9856 * t - 3.289;
    const L = mod(M + 1.916 * Math.sin(M * R) + 0.02 * Math.sin(2 * M * R) + 282.634, 360);
    let RA = mod(Math.atan(0.91764 * Math.tan(L * R)) / R, 360);
    RA = (RA + (Math.floor(L / 90) * 90 - Math.floor(RA / 90) * 90)) / 15;
    const sinDec = 0.39782 * Math.sin(L * R);
    const cosDec = Math.cos(Math.asin(sinDec));
    const cosH = (Math.cos(90.833 * R) - sinDec * Math.sin(lat * R)) / (cosDec * Math.cos(lat * R));
    if (cosH > 1) return { polar: 'night' };
    if (cosH < -1) return { polar: 'day' };
    const H = (rising ? 360 - Math.acos(cosH) / R : Math.acos(cosH) / R) / 15;
    const UT = mod(H + RA - 0.06571 * t - 6.622 - lngHour, 24);
    return { ms: day0 + UT * 3600e3 };
  }
  const up = calc(true), down = calc(false);
  if (up.polar || down.polar) return { polar: up.polar || down.polar, sunrise: null, sunset: null, dayLengthMin: up.polar === 'day' || down.polar === 'day' ? 1440 : 0 };
  let sunset = down.ms;
  if (sunset < up.ms) sunset += 864e5;
  return { polar: null, sunrise: new Date(up.ms).toISOString(), sunset: new Date(sunset).toISOString(), dayLengthMin: Math.round((sunset - up.ms) / 60000) };
}
