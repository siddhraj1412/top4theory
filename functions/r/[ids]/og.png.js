// Edge-safe OG image handler: serves static 1200x630 fallback PNG via Cache API
// (sharp is Node-only and satori+resvg-wasm exceeds free Worker size limits)
export async function onRequestGet(context) {
  const { request, env } = context;
  const cache = caches.default;
  const cacheKey = new Request(request.url, { method: 'GET' });
  const cached = await cache.match(cacheKey);
  if (cached) return cached;

  const fallbackUrl = new URL('/og-default.png', request.url);
  const assetRes = await env.ASSETS.fetch(new Request(fallbackUrl.toString()));
  const headers = new Headers(assetRes.headers);
  headers.set('Content-Type', 'image/png');
  headers.set('Cache-Control', 'public, max-age=86400, s-maxage=86400');
  const response = new Response(assetRes.body, { status: 200, headers });
  context.waitUntil(cache.put(cacheKey, response.clone()));
  return response;
}
