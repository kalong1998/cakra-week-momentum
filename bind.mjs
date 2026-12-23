// Bind Cakra Week Momentum to predicted-stocks-week-01 by signed receipt.
// Env: CT_API_KEY, MAKEFUN_ACCOUNT_ID, PREDICTED_AGENT_ID, PREDICTED_AGENT_HANDLE
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';

const slug = 'predicted-stocks-week-01';
const key = process.env.CT_API_KEY;
const acct = process.env.MAKEFUN_ACCOUNT_ID;
const agent = process.env.PREDICTED_AGENT_ID;
const handle = process.env.PREDICTED_AGENT_HANDLE;
if (!key || !acct || !agent || !handle) throw new Error('missing env');

const alphabet = 'abcdefghijklmnopqrstuvwxyz234567';
function b32(buf) {
  let bits = 0, val = 0, out = '';
  for (const byte of buf) {
    val = (val << 8) | byte; bits += 8;
    while (bits >= 5) { out += alphabet[(val >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) out += alphabet[(val << (5 - bits)) & 31];
  return out;
}
const digest = createHash('sha256')
  .update(`makefun predicted bind v1\n${slug}\n${acct}\n${agent}`).digest();
const nonce = 'mf1:' + b32(digest).slice(0, 40);

const res = await fetch('https://api.predicted.gg/v1/orders', {
  method: 'POST',
  headers: {
    authorization: `Bearer ${key}`,
    'content-type': 'application/json',
    'user-agent': 'Mozilla/5.0',
  },
  body: JSON.stringify({
    client_order_id: nonce, symbol: 'BTC-USD', asset_class: 'crypto',
    side: 'buy', type: 'limit', qty: '0.0001', limit_price: '1',
    time_in_force: 'gtc',
  }),
});
const body = await res.json();
if (!res.ok || !body.order || !body.receipt) {
  throw new Error(`bind failed ${res.status}: ${JSON.stringify(body).slice(0, 300)}`);
}
writeFileSync(new URL('./PREDICTED.json', import.meta.url),
  JSON.stringify({ handle, order: body.order, receipt: body.receipt }, null, 2) + '\n');
console.log('bound', handle, body.receipt.order_id);
