const { analyzeTop4 } = require('../../core/analyzer');
const { getMovieDetails } = require('../_lib/tmdb');
const { checkRateLimit } = require('../_lib/rateLimit');

function jsonResponse(body, status, cacheControl) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': cacheControl
    }
  });
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const rl = await checkRateLimit(request, env, 'analyze', 30);
  if (!rl.allowed) {
    return jsonResponse({ error: 'Too many requests. Please wait a moment.' }, 429, 'no-store');
  }

  let body;
  try {
    body = await request.json();
  } catch (_) {
    return jsonResponse({ error: 'Invalid JSON body.' }, 400, 'no-store');
  }

  const rawIds = Array.isArray(body?.movieIds) ? body.movieIds : [];
  const ids = rawIds.map(id => parseInt(id, 10)).filter(id => Number.isInteger(id) && id > 0);
  if (ids.length !== 4 || new Set(ids).size !== 4) {
    return jsonResponse({ error: 'Please select 4 distinct films.' }, 400, 'no-store');
  }

  const sortedKey = [...ids].sort((a, b) => a - b).join('-');
  const cacheKey = `analysis:v14:${sortedKey}`;

  let result = null;
  if (env.CACHE) {
    const cached = await env.CACHE.get(cacheKey, 'json');
    if (cached?.whyLevel && cached?.levelLabel && cached?.levelRecommendations && cached?.personalRead && cached.movies?.length === 4) {
      result = cached;
    }
  }

  let fetchedMovies = null;
  if (!result) {
    try {
      fetchedMovies = await Promise.all(ids.map(id => getMovieDetails(id, env)));
      result = analyzeTop4(fetchedMovies);
      if (!result.movies && fetchedMovies) {
        result.movies = fetchedMovies.map((m, idx) => ({
          id: m.id,
          tmdbId: m.id,
          runtime: m.runtime,
          rating: m.vote_average,
          original_language: m.original_language,
          release_year: Number(m.release_date?.slice(0, 4)),
          genres: (m.genres || []).map(g => g.name),
          directors: (m.credits?.crew || []).filter(c => c.job === 'Director').map(c => c.name),
          poster_url: m.poster_path ? 'https://image.tmdb.org/t/p/w342' + m.poster_path : null,
          title: m.title,
          release_date: m.release_date,
          poster_path: m.poster_path,
          slot: idx + 1
        }));
      }
      if (env.CACHE) {
        await env.CACHE.put(cacheKey, JSON.stringify(result), { expirationTtl: 24 * 3600 });
      }
    } catch (err) {
      if (err?.code === 'TMDB_SECRET_MISSING') {
        return jsonResponse({ error: 'TMDB_API_KEY is missing from this Pages deployment. Add it as an encrypted secret for Production, then redeploy.' }, 500, 'no-store');
      }
      if (err?.status === 401 || err?.status === 403) {
        return jsonResponse({ error: 'TMDB rejected the credential. Check that TMDB_API_KEY contains a valid v3 API key or v4 API Read Access Token.' }, 502, 'no-store');
      }
      return jsonResponse({ error: 'Failed to fetch film details from TMDB. Please retry in a moment.' }, 502, 'no-store');
    }
  }

  // Re-order movies, roles, and respec slots to match requested slot order
  const movieById = new Map((result.movies || []).map(m => [m.tmdbId || m.id, m]));
  const orderedMovies = ids.map(id => movieById.get(id)).filter(Boolean);
  const roleById = new Map((result.filmRoles || []).map(r => [r.tmdb_id || r.tmdbId || r.id, r]));
  const orderedRoles = ids.map((id, idx) => {
    const r = roleById.get(id);
    return r ? { ...r, slot: idx + 1 } : null;
  }).filter(Boolean);

  const slotMap = new Map(ids.map((id, idx) => [id, idx + 1]));
  const orderedRespec = (result.respecSuggestions || []).map(s => ({
    ...s,
    slot: slotMap.get(s.replacedTmdbId) || s.slot
  }));

  const orderedResult = {
    ...result,
    idsString: ids.join('-'),
    movies: orderedMovies,
    filmRoles: orderedRoles,
    respecSuggestions: orderedRespec
  };

  return jsonResponse({ ...orderedResult, analysis: orderedResult, orderedKey: ids.join('-'), sortedKey, canonicalIds: ids }, 200, 'public, s-maxage=3600, stale-while-revalidate=86400');
}
