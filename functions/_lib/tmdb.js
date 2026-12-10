const { detailsPath, asMovie, includeSourceTitle } = require('../../core/sourceTitle');
// Cloudflare Pages TMDB client using global fetch + AbortController + KV cache
const TMDB_BASE = 'https://api.themoviedb.org/3';
const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p/w342';
const TIMEOUT_MS = 4000;

async function fetchWithTimeoutRetry(url, attempt = 0, authHeaders = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json', ...authHeaders }
    });
    if ((res.status === 429 || res.status >= 500) && attempt < 1) {
      const retryAfter = parseInt(res.headers.get('retry-after') || '1', 10);
      const delayMs = Math.min(3000, Math.max(300, (Number.isFinite(retryAfter) ? retryAfter : 1) * 1000));
      await new Promise(r => setTimeout(r, delayMs));
      return fetchWithTimeoutRetry(url, attempt + 1, authHeaders);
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

function buildTmdbRequest(path, env) {
  const credential = String(env.TMDB_API_KEY || '').trim();
  if (!credential) {
    const err = new Error('TMDB_API_KEY secret is missing from this Pages deployment.');
    err.code = 'TMDB_SECRET_MISSING';
    throw err;
  }

  const url = new URL(`${TMDB_BASE}${path}`);
  const authHeaders = {};
  // TMDB supports either a v3 API key in the query string or a v4 read token
  // as a Bearer token for v3 endpoints.
  if (credential.startsWith('eyJ') && credential.split('.').length === 3) {
    authHeaders.Authorization = `Bearer ${credential}`;
  } else {
    url.searchParams.set('api_key', credential);
  }
  return { url: url.toString(), authHeaders };
}

async function getMovieDetails(id, env) {
  const key = `tmdb:movie:${id}`;
  if (env.CACHE) {
    const cached = await env.CACHE.get(key, 'json');
    if (cached) return cached;
  }
  const request = buildTmdbRequest(`${detailsPath(id)}?append_to_response=credits,keywords`, env);
  const data = asMovie(id, await fetchWithTimeoutRetry(request.url, 0, request.authHeaders));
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
    if (cached) return toPickerResults(query, cached);
  }
  const request = buildTmdbRequest('/search/movie', env);
  const url = new URL(request.url);
  const dated = query.match(/^(.+?)\s+\(?((?:19|20)\d{2})\)?$/);
  url.searchParams.set('query', dated ? dated[1] : query);
  if (dated) url.searchParams.set('primary_release_year', dated[2]);
  url.searchParams.set('include_adult', 'false');
  url.searchParams.set('language', 'en-US');
  url.searchParams.set('page', '1');
  const data = await fetchWithTimeoutRetry(url.toString(), 0, request.authHeaders);
  const results = (data.results || []).slice(0, 12).map(m => ({
    id: m.id,
    title: m.title,
    year: m.release_date ? m.release_date.slice(0, 4) : null,
    poster: m.poster_path ? `${TMDB_IMAGE_BASE}${m.poster_path}` : null,
    release_date: m.release_date || '',
    poster_path: m.poster_path || null,
    vote_average: m.vote_average || 0
  }));
  if (env.CACHE) {
    await env.CACHE.put(key, JSON.stringify(results), { expirationTtl: 3600 });
  }
  return toPickerResults(query, results);
}

function toPickerResults(query, results) {
  return includeSourceTitle(query, results).map(movie => ({
    id: movie.id,
    title: movie.title,
    year: movie.year || movie.release_date?.slice(0, 4) || null,
    poster: movie.poster || (movie.poster_path ? `${TMDB_IMAGE_BASE}${movie.poster_path}` : null)
  }));
}

module.exports = {
  getMovieDetails,
  searchMovies
};
