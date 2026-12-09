import { pool, num } from './common.js';
import { UpstreamError } from '../lib/http.js';
export const TICKERS = [
  ['ES=F', 'S&P 500', 'indices'], ['NQ=F', 'Nasdaq 100', 'indices'], ['^VIX', 'VIX', 'indices'], ['DX-Y.NYB', 'Dollar Index', 'indices'], ['^TNX', 'US 10Y', 'indices'], ['^GDAXI', 'DAX', 'indices'], ['^FTSE', 'FTSE 100', 'indices'], ['^N225', 'Nikkei 225', 'indices'], ['^HSI', 'Hang Seng', 'indices'],
  ['RTX', 'RTX', 'defence'], ['LMT', 'Lockheed Martin', 'defence'], ['NOC', 'Northrop Grumman', 'defence'], ['GD', 'General Dynamics', 'defence'], ['BA', 'Boeing', 'defence'], ['LHX', 'L3Harris', 'defence'],
  ['CL=F', 'WTI crude', 'energy'], ['BZ=F', 'Brent crude', 'energy'], ['NG=F', 'Natural gas', 'energy'], ['GC=F', 'Gold', 'commodities'], ['SI=F', 'Silver', 'commodities'], ['HG=F', 'Copper', 'commodities'], ['ZW=F', 'Wheat', 'commodities'],
  ['BTC-USD', 'Bitcoin', 'crypto'], ['ETH-USD', 'Ethereum', 'crypto'], ['SOL-USD', 'Solana', 'crypto'], ['EURUSD=X', 'EUR/USD', 'fx'], ['USDJPY=X', 'USD/JPY', 'fx'], ['GBPUSD=X', 'GBP/USD', 'fx'], ['USDCNY=X', 'USD/CNY', 'fx'],
].map(([symbol, name, group]) => ({ symbol, name, group }));
const r4 = (n) => Math.round(n * 1e4) / 1e4;
/** Yahoo v8 chart payload -> one quote row (price, day move, 1-month sparkline, session state). */
export function normalizeYahoo(json, t, nowSec = Date.now() / 1000) {
  const res = json?.chart?.result?.[0], meta = res?.meta;
  const price = num(meta?.regularMarketPrice);
  if (price === null) return null;
  const closes = (res.indicators?.quote?.[0]?.close || []).filter((v) => num(v) !== null).map(r4);
  const prev = closes.length >= 2 ? closes[closes.length - 2] : num(meta.chartPreviousClose);
  const reg = meta.currentTradingPeriod?.regular;
  return { symbol: t.symbol, name: t.name, group: t.group, price: r4(price), prevClose: prev === null ? null : r4(prev), changePct: prev ? Math.round(((price - prev) / prev) * 1e4) / 100 : null,
    currency: meta.currency || null, marketOpen: reg ? nowSec >= reg.start && nowSec <= reg.end : null, spark: closes.slice(-22) };
}
const rd = (n) => Math.round(n * 100) / 100;
/** CoinGecko simple price: { bitcoin: { usd, usd_24h_change } } */
export function normalizeCoinGecko(json) {
  const map = { bitcoin: ['BTC-USD', 'Bitcoin'], ethereum: ['ETH-USD', 'Ethereum'], solana: ['SOL-USD', 'Solana'], ripple: ['XRP-USD', 'XRP'] };
  return Object.entries(map).flatMap(([id, [symbol, name]]) => {
    const p = num(json?.[id]?.usd);
    if (p === null) return [];
    const ch = num(json[id].usd_24h_change);
    return [{ symbol, name, group: 'crypto', price: r4(p), prevClose: ch === null ? null : r4(p / (1 + ch / 100)), changePct: ch === null ? null : rd(ch), currency: 'USD', marketOpen: true, spark: [] }];
  });
}
/** Frankfurter (ECB reference rates), base USD time series -> four FX pairs with a sparkline. */
export function normalizeFrankfurter(json) {
  const dates = Object.keys(json?.rates || {}).sort();
  if (dates.length < 2) return [];
  const last = json.rates[dates[dates.length - 1]], prev = json.rates[dates[dates.length - 2]];
  return [['EURUSD=X', 'EUR/USD', 'EUR', true], ['USDJPY=X', 'USD/JPY', 'JPY', false], ['GBPUSD=X', 'GBP/USD', 'GBP', true], ['USDCNY=X', 'USD/CNY', 'CNY', false]].flatMap(([symbol, name, cur, inv]) => {
    const a = num(last[cur]), b = num(prev[cur]);
    if (a === null || b === null) return [];
    const price = inv ? 1 / a : a, pv = inv ? 1 / b : b;
    const spark = dates.map((d) => num(json.rates[d]?.[cur])).filter((v) => v !== null).map((v) => r4(inv ? 1 / v : v));
    return [{ symbol, name, group: 'fx', price: r4(price), prevClose: r4(pv), changePct: rd(((price - pv) / pv) * 100), currency: inv ? 'USD' : cur, marketOpen: null, spark: spark.slice(-22) }];
  });
}
export function markets(ctx) {
  return {
    id: 'markets', title: 'Markets', source: 'Yahoo Finance (unofficial chart endpoint)', description: 'Indices, defence stocks, energy, metals, crypto and FX with a one-month sparkline.', geo: false, ttlSec: 120, staleSec: 3600, defaultLimit: 100,
    async load() {
      const ua = { 'user-agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36', accept: 'application/json' };
      const yahoo = async () => {
        let firstErr = null;
        const res = await pool(TICKERS.filter((t) => t.group !== 'crypto' && t.group !== 'fx').map((t) => async () => {
          for (const host of ['query1', 'query2']) { // a second host often answers when the first throttles
            try { return normalizeYahoo(await ctx.http.json(`https://${host}.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(t.symbol)}?interval=1d&range=1mo`, { source: 'yahoo', retries: 0, headers: ua }), t, ctx.now() / 1000); } catch (e) { firstErr = firstErr || e; }
          }
          return null;
        }), 3);
        const items = res.filter((r) => r.status === 'fulfilled' && r.value).map((r) => r.value);
        if (!items.length) throw new UpstreamError(`yahoo blocked or returned nothing (${firstErr?.message || 'no data'})`, { source: 'yahoo' });
        return items;
      };
      const d0 = new Date(ctx.now() - 16 * 86400e3).toISOString().slice(0, 10);
      const [y, c, f] = await Promise.allSettled([
        yahoo(),
        ctx.http.json('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,solana,ripple&vs_currencies=usd&include_24hr_change=true', { source: 'coingecko', retries: 0, headers: ua }).then(normalizeCoinGecko),
        ctx.http.json(`https://api.frankfurter.dev/v1/${d0}..?base=USD&symbols=EUR,JPY,GBP,CNY`, { source: 'frankfurter', retries: 0 }).then(normalizeFrankfurter),
      ]);
      const groups = {}, items = [];
      [['indices+stocks+commodities (Yahoo)', y], ['crypto (CoinGecko)', c], ['fx (ECB via Frankfurter)', f]].forEach(([k, r]) => { groups[k] = r.status === 'fulfilled' ? r.value.length : `error: ${r.reason?.message}`; if (r.status === 'fulfilled') items.push(...r.value); });
      if (!items.length) throw new UpstreamError(`no market source answered. ${Object.values(groups).join(' | ')}`, { source: 'markets' });
      return { items, meta: { requested: TICKERS.length, received: items.length, groups } };
    },
    project: (data, { limit, query }) => { let items = data.items; if (query?.group) items = items.filter((i) => i.group === String(query.group)); return { items: items.slice(0, limit), total: items.length }; },
  };
}
