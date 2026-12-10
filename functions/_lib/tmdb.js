const { detailsPath, asMovie, includeSourceTitle } = require('../../core/sourceTitle');
// Cloudflare Pages TMDB client using global fetch + AbortController + KV cache
const TMDB_BASE = 'https://api.themoviedb.org/3';
const TIMEOUT_MS = 4000;

async function fetchWithTimeoutRetry(url, attempt = 0) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' }
    });
    if ((res.status === 429 || res.status >= 500) && attempt < 1) {
      const retryAfter = parseInt(res.headers.get('retry-after') || '1', 10);
      const delayMs = Math.min(3000, Math.max(300, (Number.isFinite(retryAfter) ? retryAfter : 1) * 1000));
      await new Promise(r => setTimeout(r, delayMs));
      return fetchWithTimeoutRetry(url, attempt + 1);
    }
    if (!res.ok) {
      const err = new Error(`TMDB HTTP ${res.status}`);
      err.status = res.status;
      throw err;
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function getMovieDetails(id, env) {
  const key = `tmdb:movie:${id}`;
  if (env.CACHE) {
    const cached = await env.CACHE.get(key, 'json');
    if (cached) return cached;
  }
  const url = `${TMDB_BASE}${detailsPath(id)}?api_key=${encodeURIComponent(env.TMDB_API_KEY)}&append_to_response=credits,keywords`;
  const data = asMovie(id, await fetchWithTimeoutRetry(url));
  if (env.CACHE) {
    await env.CACHE.put(key, JSON.stringify(data), { expirationTtl: 7 * 24 * 3600 });
  }
  return data;
}

async function searchMovies(query, env) {
  const norm = query.trim().toLowerCase();
  const key = `tmdb:search:${norm}`;
  if (env.CACHE) {
    const cached = await env.CACHE.get(key, 'json');
    if (cached) return includeSourceTitle(query, cached);
  }
  const url = `${TMDB_BASE}/search/movie?api_key=${encodeURIComponent(env.TMDB_API_KEY)}&query=${encodeURIComponent(query)}&include_adult=false`;
  const data = await fetchWithTimeoutRetry(url);
  const results = (data.results || []).slice(0, 12).map(m => ({
    id: m.id,
    title: m.title,
    release_date: m.release_date || '',
    poster_path: m.poster_path || null,
    vote_average: m.vote_average || 0
  }));
  if (env.CACHE) {
    await env.CACHE.put(key, JSON.stringify(results), { expirationTtl: 3600 });
  }
  return includeSourceTitle(query, results);
}

module.exports = {
  getMovieDetails,
  searchMovies
};
