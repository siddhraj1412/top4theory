const { searchMovies } = require('../_lib/tmdb');
const { checkRateLimit } = require('../_lib/rateLimit');

export async function onRequestGet(context) {
  const { request, env } = context;
  const rl = await checkRateLimit(request, env, 'search', 60);
  if (!rl.allowed) {
    return new Response(JSON.stringify({ error: 'Too many requests.' }), {
      status: 429,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
    });
  }

  const url = new URL(request.url);
  const q = (url.searchParams.get('q') || '').trim();
  if (q.length < 2) {
    return new Response(JSON.stringify([]), {
      status: 200,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, s-maxage=3600' }
    });
  }

  try {
    const results = await searchMovies(q, env);
    return new Response(JSON.stringify(results), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400'
      }
    });
  } catch (err) {
    const missingSecret = err?.code === 'TMDB_SECRET_MISSING';
    const invalidCredential = err?.status === 401 || err?.status === 403;
    const message = missingSecret
      ? 'TMDB_API_KEY is missing from this Pages deployment. Add it as an encrypted secret for Production, then redeploy.'
      : invalidCredential
        ? 'TMDB rejected the credential. Check that TMDB_API_KEY contains a valid v3 API key or v4 API Read Access Token.'
        : 'TMDB search is temporarily unavailable. Please retry in a moment.';
    return new Response(JSON.stringify({ error: message }), {
      status: missingSecret ? 500 : 502,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
    });
  }
}
