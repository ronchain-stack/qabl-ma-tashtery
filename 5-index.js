// Cloudflare Worker: serves the page and the one JSON endpoint the page calls.
// The Coingecko key lives in env.COINGECKO_API_KEY (a Worker secret) and never
// reaches the browser - the browser only ever talks to this Worker.

import { collect, SOLANA_ADDRESS, UpstreamError } from './coingecko.js';
import { judge } from './verdict.js';
import { page } from './ui.js';

const CACHE_SECONDS = 60;

function json(body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'public, max-age=' + CACHE_SECONDS,
      ...extra,
    },
  });
}

function fail(message, status) {
  return json({ error: message }, status, { 'cache-control': 'no-store' });
}

async function check(token, env) {
  if (!SOLANA_ADDRESS.test(token)) {
    return fail('ده مش عنوان توكن صالح على Solana. العنوان بيبقى من ٣٢ لـ ٤٤ حرف، حروف وأرقام إنجليزي بس.', 400);
  }
  if (!env.COINGECKO_API_KEY) {
    return fail('الخدمة مش مظبوطة على السيرفر (مفتاح البيانات مش موجود). جرّب تاني بعد شوية.', 500);
  }

  let data;
  try {
    data = await collect(token, env.COINGECKO_API_KEY);
  } catch (err) {
    if (err instanceof UpstreamError) {
      if (err.status === 429) return fail('خدمة البيانات مشغولة دلوقتي. جرّب تاني بعد دقيقة.', 429);
      if (err.status === 401 || err.status === 403) return fail('خدمة البيانات رفضت الطلب. جرّب تاني بعد شوية.', 502);
      return fail('خدمة البيانات رجّعت خطأ. جرّب تاني بعد شوية.', 502);
    }
    return fail('مش عارفين نوصل لخدمة البيانات دلوقتي. جرّب تاني بعد شوية.', 502);
  }

  if (!data.token || (!data.token.name && !data.pool)) {
    return fail('مفيش توكن بالعنوان ده على Solana. راجع العنوان وجرّب تاني.', 404);
  }

  const verdict = judge(data);
  return json({
    address: data.token.address || token,
    token: data.token,
    pool: data.pool,
    trades: data.trades,
    verdict,
    fetched_at: new Date().toISOString(),
    source: 'Coingecko API',
  });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method not allowed', { status: 405 });
    }

    if (url.pathname === '/api/health') {
      return json({ ok: true, key_configured: Boolean(env.COINGECKO_API_KEY) }, 200, { 'cache-control': 'no-store' });
    }

    if (url.pathname === '/api/check') {
      const token = (url.searchParams.get('token') || '').trim();
      if (!token) return fail('ابعت عنوان التوكن مع الطلب.', 400);

      const cache = typeof caches !== 'undefined' && caches.default ? caches.default : null;
      const cacheKey = new Request(url.origin + '/api/check?token=' + token, { method: 'GET' });
      if (cache) {
        try {
          const hit = await cache.match(cacheKey);
          if (hit) return hit;
        } catch (_) { /* cache is best-effort */ }
      }

      const res = await check(token, env);
      if (cache && res.status === 200) {
        try { ctx.waitUntil(cache.put(cacheKey, res.clone())); } catch (_) {}
      }
      return res;
    }

    if (url.pathname === '/' || url.pathname === '/index.html') {
      return new Response(page, {
        headers: {
          'content-type': 'text/html; charset=utf-8',
          'cache-control': 'public, max-age=300',
          'x-content-type-options': 'nosniff',
        },
      });
    }

    return new Response('Not found', { status: 404 });
  },
};
