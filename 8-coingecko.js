// Thin Coingecko Pro API client: fetch the four onchain endpoints we need for one
// Solana token and normalise them into the small object the verdict engine reads.
// The API key only ever exists here, server side.

const BASE = 'https://pro-api.coingecko.com/api/v3';
const NETWORK = 'solana';

export class UpstreamError extends Error {
  constructor(status, path) {
    super('Coingecko returned ' + status + ' for ' + path);
    this.status = status;
    this.path = path;
  }
}

async function cg(path, key, timeoutMs = 8000) {
  const res = await fetch(BASE + path, {
    headers: { 'x-cg-pro-api-key': key, accept: 'application/json' },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new UpstreamError(res.status, path);
  return res.json();
}

function num(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function pickPool(pools) {
  const rows = (pools && pools.data) || [];
  if (!rows.length) return null;
  const sorted = [...rows].sort((a, b) => (num(b.attributes.reserve_in_usd) || 0) - (num(a.attributes.reserve_in_usd) || 0));
  const p = sorted[0];
  const a = p.attributes || {};
  return {
    address: a.address || null,
    name: a.name || null,
    dex: p.relationships && p.relationships.dex && p.relationships.dex.data
      ? p.relationships.dex.data.id
      : null,
    liquidity_usd: num(a.reserve_in_usd),
    created_at: a.pool_created_at || null,
    price_usd: num(a.base_token_price_usd),
    change_24h: a.price_change_percentage ? num(a.price_change_percentage.h24) : null,
    volume_24h: a.volume_usd ? num(a.volume_usd.h24) : null,
    buys_24h: a.transactions && a.transactions.h24 ? num(a.transactions.h24.buys) : null,
    sells_24h: a.transactions && a.transactions.h24 ? num(a.transactions.h24.sells) : null,
    pools_seen: rows.length,
  };
}

function normaliseToken(info) {
  const a = (info && info.data && info.data.attributes) || {};
  const dist = (a.holders && a.holders.distribution_percentage) || {};
  return {
    address: a.address || null,
    name: a.name || null,
    symbol: a.symbol || null,
    image_url: a.image_url || null,
    decimals: num(a.decimals),
    gt_score: num(a.gt_score),
    gt_verified: a.gt_verified === true,
    mint_authority: a.mint_authority || null,
    freeze_authority: a.freeze_authority || null,
    holders_count: a.holders ? num(a.holders.count) : null,
    top10_pct: num(dist.top_10),
    top1_pct: null,
    websites: a.websites || [],
    coingecko_coin_id: a.coingecko_coin_id || null,
  };
}

function normaliseTrades(trades) {
  const rows = (trades && trades.data) || [];
  if (!rows.length) return { count: 0, buys: 0, sells: 0, buy_volume: 0, sell_volume: 0 };
  let buys = 0, sells = 0, buyVolume = 0, sellVolume = 0;
  for (const row of rows) {
    const a = row.attributes || {};
    const usd = num(a.volume_in_usd) || 0;
    if (a.kind === 'sell') { sells += 1; sellVolume += usd; }
    else { buys += 1; buyVolume += usd; }
  }
  return {
    count: rows.length,
    buys,
    sells,
    buy_volume: Number(buyVolume.toFixed(2)),
    sell_volume: Number(sellVolume.toFixed(2)),
  };
}

function topHolderPct(holders) {
  const list = (holders && holders.data && holders.data.attributes && holders.data.attributes.holders) || [];
  if (!list.length) return null;
  const ranked = [...list].sort((a, b) => (a.rank || 99) - (b.rank || 99));
  return num(ranked[0].percentage);
}

// Returns {token, pool, trades} - pool and trades may be null.
export async function collect(address, key) {
  const [info, pools] = await Promise.all([
    cg('/onchain/networks/' + NETWORK + '/tokens/' + address + '/info', key),
    cg('/onchain/networks/' + NETWORK + '/tokens/' + address + '/pools?page=1', key),
  ]);

  const token = normaliseToken(info);
  const pool = pickPool(pools);
  if (!token.address) token.address = address;

  if (!pool) return { token, pool: null, trades: null };

  // These two are optional: a plan without them, or a brand-new pool, must not
  // break the answer. Each failure degrades to "not known" in the verdict.
  const [holders, trades] = await Promise.all([
    cg('/onchain/networks/' + NETWORK + '/tokens/' + address + '/top_holders?holders=10', key).catch(() => null),
    pool.address
      ? cg('/onchain/networks/' + NETWORK + '/pools/' + pool.address + '/trades?trade_volume_in_usd_greater_than=0', key).catch(() => null)
      : Promise.resolve(null),
  ]);

  token.top1_pct = topHolderPct(holders);
  return { token, pool, trades: normaliseTrades(trades) };
}

export const SOLANA_ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
