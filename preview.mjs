// Builds a self-contained preview of the page with a mocked API response, so the
// design can be looked at (and screenshotted) without a deployment or a key.
import { writeFileSync } from 'node:fs';
import { page } from './ui.js';
import { judge } from './verdict.js';

const hoursAgo = (h) => new Date(Date.now() - h * 36e5).toISOString();
const which = process.argv[2] || 'high';
const base = {
  token: { address: 'Dfh5DzRgSvvCFDoYc2ciTkMrbDfRKybA4SoFbPmApump', name: 'Sample Cat', symbol: 'SCAT', image_url: 'https://www.coingecko.com/favicon.ico', mint_authority: 'yes', freeze_authority: 'no', holders_count: 4821, top10_pct: 52.4, top1_pct: 18.3 },
  pool: { address: 'PoolAddr', name: 'SCAT / SOL', dex: 'raydium', liquidity_usd: 18400, created_at: hoursAgo(30), price_usd: 0.004213, change_24h: -12.6, volume_24h: 96000 },
  trades: { count: 300, buys: 96, sells: 204, buy_volume: 18200, sell_volume: 52800 },
};
if (which === 'ok') {
  base.token = { address: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN', name: 'Jupiter', symbol: 'JUP', image_url: 'https://www.coingecko.com/favicon.ico', mint_authority: 'no', freeze_authority: 'no', holders_count: 214900, top10_pct: 24.8, top1_pct: 6.1 };
  base.pool = { address: 'PoolAddr2', name: 'JUP / SOL', dex: 'orca', liquidity_usd: 4200000, created_at: hoursAgo(9200), price_usd: 0.4312, change_24h: 3.4, volume_24h: 1850000 };
  base.trades = { count: 300, buys: 171, sells: 129, buy_volume: 412000, sell_volume: 288000 };
}
const data = base;
data.verdict = judge(data);

const mock = '<script>window.fetch=function(){return Promise.resolve({ok:true,json:function(){return Promise.resolve(' + JSON.stringify(data) + ')}})};' +
  'history.replaceState=function(){};</script>';
const html = page.replace('<script>\n(function () {', mock + '<script>\n(function () {');
const suffix = which === 'ok' ? '-ok' : '';
writeFileSync('/tmp/preview' + suffix + '.html', html);
writeFileSync('/tmp/preview' + suffix + '-write.js', 'document.open();document.write(' + JSON.stringify(html) + ');document.close();return document.title;');
console.log('wrote preview', which, html.length);
