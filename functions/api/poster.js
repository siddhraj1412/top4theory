export async function onRequestGet(context) {
  const { request } = context;
  const url = new URL(request.url);
  const posterPath = url.searchParams.get('path') || '';

  if (!/^\/[a-zA-Z0-9_]+\.(jpg|jpeg|png)$/i.test(posterPath)) {
    return new Response('Invalid poster path', { status: 400, headers: { 'Cache-Control': 'no-store' } });
  }

  const cache = caches.default;
  const cacheKey = new Request(url.toString(), { method: 'GET' });
  const cached = await cache.match(cacheKey);
  if (cached) return cached;

  const tmdbUrl = `https://image.tmdb.org/t/p/w342${posterPath}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch(tmdbUrl, { signal: controller.signal });
    if (!res.ok) {
      return new Response('Poster not found', { status: res.status, headers: { 'Cache-Control': 'no-store' } });
    }
    const headers = new Headers(res.headers);
    headers.set('Cache-Control', 'public, max-age=604800, s-maxage=604800');
    headers.set('Access-Control-Allow-Origin', '*');
    const response = new Response(res.body, { status: 200, headers });
    context.waitUntil(cache.put(cacheKey, response.clone()));
    return response;
  } catch (_) {
    return new Response('Upstream error', { status: 502, headers: { 'Cache-Control': 'no-store' } });
  } finally {
    clearTimeout(timer);
  }
}
