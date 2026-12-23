// Cakra Week Momentum — live paper bot for predicted-stocks-week-01.
// Week-long US equities race scored by annualised MPPM(gamma=10): steady
// risk-adjusted return beats lottery variance, so exposure is capped,
// diversified, flattened every session, and cut hard on drawdown.
//
// Env: CT_API_KEY (agent key), RACE_COMMIT8 (tag), optional POLL_SEC.
// Orders tagged mf1.<commit8>.<n>. Stock fills only.
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';

const API = 'https://api.predicted.gg';
const KEY = process.env.CT_API_KEY;
const TAG = process.env.RACE_COMMIT8 || 'devlocal';
const POLL = Number(process.env.POLL_SEC || 600) * 1000;
const DEADLINE = Date.parse('2026-12-30T22:13:00Z');
const STATE = new URL('./bot-state.json', import.meta.url).pathname;
if (!KEY) { console.error('CT_API_KEY missing'); process.exit(1); }

// Basket: index ballast + liquid mega-cap momentum names.
const BASKET = [
  ['SPY', 0.20], ['QQQ', 0.20], ['NVDA', 0.12], ['AAPL', 0.10],
  ['MSFT', 0.10], ['AMZN', 0.08], ['META', 0.08], ['GOOGL', 0.06], ['AVGO', 0.06],
];
let counter = 0;
try { counter = JSON.parse(readFileSync(STATE, 'utf8')).counter || 0; } catch {}
function save() { writeFileSync(STATE, JSON.stringify({ counter })); }
function log(...a) { console.log(new Date().toISOString(), ...a); }

async function api(path, init = {}) {
  const r = await fetch(API + path, {
    ...init,
    headers: {
      authorization: `Bearer ${KEY}`, 'content-type': 'application/json',
      'user-agent': 'Mozilla/5.0', ...(init.headers || {}),
    },
  });
  const t = await r.text();
  let j; try { j = JSON.parse(t); } catch { j = { raw: t }; }
  if (!r.ok) throw new Error(`${r.status} ${path} ${t.slice(0, 200)}`);
  return j;
}

// Yahoo 5d/30m bars: session drift + multi-day trend per symbol.
async function signal(sym) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${sym}?range=5d&interval=30m`;
  const r = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0' } });
  if (!r.ok) return null;
  const j = await r.json();
  const closes = j?.chart?.result?.[0]?.indicators?.quote?.[0]?.close
    ?.filter((x) => typeof x === 'number') || [];
  if (closes.length < 20) return null;
  const last = closes[closes.length - 1];
  const dayAgo = closes[Math.max(0, closes.length - 14)];
  const weekAgo = closes[0];
  return { last, drift: last / dayAgo - 1, trend: last / weekAgo - 1 };
}

async function order(symbol, side, notional) {
  counter += 1; save();
  const body = {
    client_order_id: `mf1.${TAG}.${counter}`, symbol, asset_class: 'stock',
    side, type: 'market', time_in_force: 'day',
    notional: String(Math.max(10, Math.round(notional))),
  };
  try {
    const a = await api('/v1/orders', { method: 'POST', body: JSON.stringify(body) });
    log('order', symbol, side, body.notional, a.order?.status, a.order?.filled_qty);
    return a;
  } catch (e) { log('order fail', symbol, side, e.message); return null; }
}

function nyMinutes() {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York', hour12: false, hour: '2-digit', minute: '2-digit',
    weekday: 'short',
  }).formatToParts(new Date());
  const get = (t) => parts.find((p) => p.type === t)?.value;
  return { mins: Number(get('hour')) * 60 + Number(get('minute')), day: get('weekday') };
}

async function tick() {
  const acct = await api('/v1/account');
  const equity = Number(acct.equity);
  const pos = await api('/v1/positions');
  const rows = Array.isArray(pos) ? pos : (pos.positions || []);
  const held = rows.filter((p) => Number(p.qty) !== 0);
  const gross = held.reduce((s, p) => s + Math.abs(Number(p.market_value || 0)), 0);
  const { mins, day } = nyMinutes();
  const inSession = !['Sat', 'Sun'].includes(day) && mins >= 570 && mins < 960;
  log(`equity=${equity.toFixed(2)} gross=${gross.toFixed(0)} held=${held.length} session=${inSession}`);
  if (Date.now() > DEADLINE) { log('deadline passed'); process.exit(0); }
  // Hard risk stops, checked every poll.
  const ret = equity / 100000 - 1;
  const nearClose = mins >= 945 && mins < 960;
  if ((ret <= -0.008 || ret >= 0.012 || nearClose || !inSession) && held.length) {
    if (!inSession && !nearClose) return; // cannot flatten closed; wait
    for (const p of held) {
      const mv = Math.abs(Number(p.market_value || 0));
      if (mv > 10) await order(p.symbol, Number(p.qty) > 0 ? 'sell' : 'buy', mv);
    }
    log('flattened', nearClose ? 'near-close' : `ret=${ret}`);
    return;
  }
  if (!inSession || mins < 575) return; // skip opening auction noise
  if (gross > equity * 0.10) return; // already deployed today
  const spy = await signal('SPY');
  if (!spy) return;
  // Exposure ladder from index drift: only lean in when tape confirms.
  let exposure = 0.18;
  if (spy.drift > 0.001 && spy.trend > 0) exposure = 0.42;
  else if (spy.drift > 0) exposure = 0.30;
  else if (spy.drift < -0.003) exposure = 0.10;
  log(`spy drift=${spy.drift.toFixed(4)} trend=${spy.trend.toFixed(4)} exposure=${exposure}`);
  for (const [sym, w] of BASKET) {
    const s = sym === 'SPY' ? spy : await signal(sym);
    if (!s) continue;
    // Relative-strength tilt 0.6x-1.4x versus SPY trend.
    const tilt = Math.min(1.4, Math.max(0.6, 1 + (s.trend - spy.trend) * 6));
    if (s.drift < -0.006 && sym !== 'SPY') continue; // skip falling knives
    await order(sym, 'buy', equity * exposure * w * tilt);
  }
}

log('bot start tag', TAG);
for (;;) {
  try { await tick(); } catch (e) { log('tick fail', e.message); }
  await new Promise((r) => setTimeout(r, POLL));
}
