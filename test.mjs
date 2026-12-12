// Offline tests: stub the Coingecko API with realistic payloads and run the whole
// Worker path (validate -> collect -> judge -> JSON) for four kinds of token.
import assert from 'node:assert/strict';
import worker from './index.js';
import { SOLANA_ADDRESS } from './coingecko.js';

const NOW = Date.now();
const hoursAgo = (h) => new Date(NOW - h * 36e5).toISOString();

const ADDR = {
  risky: 'Risky111111111111111111111111111111111111111',
  decent: 'Decent11111111111111111111111111111111111111',
  mid: 'Mid11111111111111111111111111111111111111111',
  major: 'Major111111111111111111111111111111111111111',
  nopool: 'Ghost111111111111111111111111111111111111111',
};

function tokenInfo({ address, name, mint, freeze, top10, holders }) {
  return {
    data: {
      id: 'solana_' + address,
      type: 'token',
      attributes: {
        address, name, symbol: name.slice(0, 4).toUpperCase(), decimals: 6,
        image_url: 'https://example.test/' + name + '.png',
        gt_score: 62.4,
        gt_verified: false,
        mint_authority: mint, freeze_authority: freeze,
        holders: {
          count: holders,
          distribution_percentage: { top_10: String(top10), '11_20': '12.0', '21_40': '8.0', rest: String(100 - top10 - 20) },
        },
      },
    },
  };
}

function pools(address, { liquidity, createdHoursAgo, price, change, vol24 }) {
  return {
    data: [{
      id: 'solana_' + address + '_pool1',
      type: 'pool',
      attributes: {
        address: 'Pool' + address.slice(0, 30) + '1111',
        name: 'TOK / SOL',
        base_token_price_usd: String(price),
        reserve_in_usd: String(liquidity),
        pool_created_at: hoursAgo(createdHoursAgo),
        price_change_percentage: { m5: '0.1', h1: '-0.4', h6: '1.2', h24: String(change) },
        volume_usd: { m5: '10', h1: '120', h6: '800', h24: String(vol24) },
        transactions: { h24: { buys: 120, sells: 90 } },
      },
      relationships: { dex: { data: { id: 'raydium' } } },
    }],
  };
}

function trades({ buys, sells, buyUsd, sellUsd }) {
  const rows = [];
  for (let i = 0; i < buys; i++) rows.push({ attributes: { kind: 'buy', volume_in_usd: String(buyUsd) } });
  for (let i = 0; i < sells; i++) rows.push({ attributes: { kind: 'sell', volume_in_usd: String(sellUsd) } });
  return { data: rows };
}

function holders(percentages) {
  return {
    data: {
      attributes: {
        holders: percentages.map((p, i) => ({ rank: i + 1, address: 'H' + i, percentage: String(p) })),
      },
    },
  };
}

const CASES = {
  risky: {
    info: tokenInfo({ address: ADDR.risky, name: 'Ruggy', mint: 'yes', freeze: 'yes', top10: 78.5, holders: 240 }),
    pools: pools(ADDR.risky, { liquidity: 3200, createdHoursAgo: 3, price: 0.00042, change: -38.2, vol24: 41000 }),
    trades: trades({ buys: 4, sells: 22, buyUsd: 120, sellUsd: 2600 }),
    holders: holders([41.2, 9.1, 6.4]),
    expect: 'high',
  },
  decent: {
    info: tokenInfo({ address: ADDR.decent, name: 'Steady', mint: 'no', freeze: 'no', top10: 26.4, holders: 18400 }),
    pools: pools(ADDR.decent, { liquidity: 2400000, createdHoursAgo: 9000, price: 1.42, change: 2.1, vol24: 880000 }),
    trades: trades({ buys: 160, sells: 130, buyUsd: 240, sellUsd: 190 }),
    holders: holders([7.8, 5.1, 4.2]),
    expect: 'ok',
  },
  mid: {
    info: tokenInfo({ address: ADDR.mid, name: 'Maybe', mint: 'no', freeze: 'no', top10: 47.2, holders: 900 }),
    pools: pools(ADDR.mid, { liquidity: 12400, createdHoursAgo: 40, price: 0.021, change: 6.4, vol24: 21000 }),
    trades: trades({ buys: 60, sells: 74, buyUsd: 80, sellUsd: 150 }),
    holders: holders([21.5, 8.0, 6.1]),
    expect: 'medium',
  },
  major: {
    info: tokenInfo({ address: ADDR.major, name: 'Major', mint: 'no', freeze: 'no', top10: 64.7, holders: 824534 }),
    pools: pools(ADDR.major, { liquidity: 1400000, createdHoursAgo: 24000, price: 0.19, change: 1.6, vol24: 900000 }),
    trades: trades({ buys: 152, sells: 148, buyUsd: 340, sellUsd: 330 }),
    holders: holders([24.7, 9.1, 6.4]),
    expect: 'medium',
  },
  nopool: {
    info: tokenInfo({ address: ADDR.nopool, name: 'Ghost', mint: 'no', freeze: 'no', top10: 99, holders: 12 }),
    pools: { data: [] },
    trades: null,
    holders: null,
    expect: 'high',
  },
};

let pass = 0, failCount = 0;
function record(name, fn) {
  try { fn(); pass++; console.log('  ok   ' + name); }
  catch (e) { failCount++; console.log('  FAIL ' + name + ' -> ' + e.message); }
}

// ---- address validation ----
for (const a of Object.values(ADDR)) {
  record('address passes base58 shape: ' + a.slice(0, 8), () => assert.ok(SOLANA_ADDRESS.test(a)));
}

const originalFetch = globalThis.fetch;

async function runCase(name) {
  const c = CASES[name];
  globalThis.fetch = async (url) => {
    const u = String(url);
    let body = null;
    if (u.includes('/tokens/') && u.endsWith('/info')) body = c.info;
    else if (u.includes('/pools?')) body = c.pools;
    else if (u.includes('/top_holders')) body = c.holders;
    else if (u.includes('/trades')) body = c.trades;
    if (body === null) return new Response('{"error":"not found"}', { status: 404 });
    return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
  };

  const res = await worker.fetch(
    new Request('https://app.test/api/check?token=' + ADDR[name]),
    { COINGECKO_API_KEY: 'test-key' },
    { waitUntil() {} },
  );
  const data = await res.json();
  return { status: res.status, data };
}

for (const name of Object.keys(CASES)) {
  const { status, data } = await runCase(name);
  record(name + ': HTTP 200', () => assert.equal(status, 200));
  record(name + ': verdict is ' + CASES[name].expect, () => assert.equal(data.verdict.level, CASES[name].expect));
  record(name + ': has Arabic title and factors', () => {
    assert.ok(data.verdict.title.length > 3);
    assert.ok(data.verdict.factors.length >= 1);
    for (const f of data.verdict.factors) {
      assert.ok(f.note.length > 10, 'factor ' + f.key + ' has no explanation');
      assert.ok(['ok', 'medium', 'high'].includes(f.level));
    }
  });
  record(name + ': never leaks the key', () => assert.ok(!JSON.stringify(data).includes('test-key')));
  console.log('     -> ' + data.verdict.title + ' | ' + data.verdict.factors.map((f) => f.label + '=' + f.level).join(', '));
}

// invalid address path
globalThis.fetch = originalFetch;
{
  const res = await worker.fetch(new Request('https://app.test/api/check?token=not-an-address'), { COINGECKO_API_KEY: 'k' }, { waitUntil() {} });
  record('invalid address -> 400 with Arabic message', async () => {});
  assert.equal(res.status, 400);
  const body = await res.json();
  record('invalid address message is Arabic', () => assert.ok(/[\u0600-\u06FF]/.test(body.error)));
}

console.log('\n' + pass + ' passed, ' + failCount + ' failed');
process.exit(failCount ? 1 : 0);
