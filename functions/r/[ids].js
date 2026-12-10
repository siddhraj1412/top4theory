const { analyzeTop4 } = require('../../core/analyzer');
const { injectSsrTags } = require('../../core/ssrHtml');
const { getMovieDetails } = require('../_lib/tmdb');

export async function onRequestGet(context) {
  const { params, request, env } = context;
  const rawIds = String(params.ids || '');
  const parts = rawIds.split('-').map(s => parseInt(s, 10)).filter(n => Number.isInteger(n) && n > 0);

  if (parts.length !== 4 || new Set(parts).size !== 4) {
    return new Response(
      '<!DOCTYPE html><html><head><title>Invalid Build | Top 4 Theory</title></head><body style="background:#14181c;color:#fff;font-family:sans-serif;padding:40px;text-align:center;"><h1>Invalid Top 4 Build</h1><p>Please select 4 distinct films.</p><a href="/" style="color:#00c030;">Back to Top 4 Theory</a></body></html>',
      { status: 400, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } }
    );
  }

  const sortedKey = [...parts].sort((a, b) => a - b).join('-');
  const cacheKey = `share:v14:${sortedKey}`;
  let result = null;
  if (env.CACHE) {
    const cached = await env.CACHE.get(cacheKey, 'json');
    if (cached && cached.whyLevel) result = cached;
  }

  if (!result) {
    try {
      const movies = await Promise.all(parts.map(id => getMovieDetails(id, env)));
      result = { ...analyzeTop4(movies), movies: movies.map(m => ({ id: m.id, title: m.title })) };
      if (env.CACHE) {
        await env.CACHE.put(cacheKey, JSON.stringify(result), { expirationTtl: 24 * 3600 });
      }
    } catch (_) {
      return new Response(
        '<!DOCTYPE html><html><head><title>Error | Top 4 Theory</title></head><body style="background:#14181c;color:#fff;font-family:sans-serif;padding:40px;text-align:center;"><h1>Could not load build</h1><p>TMDB is temporarily unavailable.</p><a href="/" style="color:#00c030;">Back to Top 4 Theory</a></body></html>',
        { status: 502, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } }
      );
    }
  }

  const movieById = new Map((result.movies || []).map(m => [m.tmdbId || m.id, m]));
  const orderedMovies = parts.map(id => movieById.get(id)).filter(Boolean);
  const roleById = new Map((result.filmRoles || []).map(r => [r.tmdb_id || r.tmdbId || r.id, r]));
  const orderedRoles = parts.map((id, idx) => {
    const r = roleById.get(id);
    return r ? { ...r, slot: idx + 1 } : null;
  }).filter(Boolean);
  const slotMap = new Map(parts.map((id, idx) => [id, idx + 1]));
  const orderedRespec = (result.respecSuggestions || []).map(s => ({
    ...s,
    slot: slotMap.get(s.replacedTmdbId) || s.slot
  }));

  const orderedResult = {
    ...result,
    idsString: parts.join('-'),
    movies: orderedMovies,
    filmRoles: orderedRoles,
    respecSuggestions: orderedRespec
  };

  const assetUrl = new URL('/index.html', request.url);
  const assetRes = await env.ASSETS.fetch(new Request(assetUrl.toString()));
  const indexHtml = await assetRes.text();

  const html = injectSsrTags(indexHtml, {
    idsString: parts.join('-'),
    analysis: orderedResult,
    siteUrl: env.SITE_URL
  });

  return new Response(html, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400'
    }
  });
}
