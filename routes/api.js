const express = require('express');
const router = express.Router();
const axios = require('axios');
const https = require('https');
const { fetchMoviesParallel, searchMoviesCached } = require('../services/tmdbClient');
const { analyzeTop4, canon } = require('../services/analyzer');
const { getCached, setCached, dedupe, TTL } = require('../services/cache');
const { createRateLimiter } = require('../services/rateLimit');

const analyzeLimiter = createRateLimiter({ windowMs: 60 * 1000, max: 30 });
const searchLimiter = createRateLimiter({ windowMs: 60 * 1000, max: 60 });

const viewNoteClicks = {
  hero: 0,
  respec_lab: 0,
  result_action: 0,
  sticky_bar: 0,
  share_card: 0,
  builder_note: 0,
  footer: 0
};

function formatMovieForClient(m) {
  return {
    id: m.tmdb_id,
    title: m.title,
    release_year: m.release_year,
    runtime: m.runtime || 0,
    rating: Number(m.vote_average || m.rating || 0).toFixed(1),
    original_language: m.original_language || 'en',
    genres: m.genres || [],
    directors: m.directors || [],
    cast: m.cast || [],
    production_companies: m.production_companies || [],
    countries: m.countries || [],
    poster_path: m.poster_path || null,
    poster_url: m.poster_path ? `https://image.tmdb.org/t/p/w342${m.poster_path}` : null,
    backdrop_url: m.backdrop_path ? `https://image.tmdb.org/t/p/w780${m.backdrop_path}` : null
  };
}

function setSuccessCacheHeaders(res) {
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
}

function setErrorCacheHeaders(res) {
  res.setHeader('Cache-Control', 'no-store');
}

function parseIdsParam(idsParam) {
  const parts = String(idsParam || '').split('-').map(Number);
  if (parts.length !== 4 || parts.some(n => !Number.isInteger(n) || n <= 0)) {
    return null;
  }
  if (new Set(parts).size !== 4) {
    return null;
  }
  return parts;
}

async function analyzeMovieIds(movieIds) {
  const cleanIds = (movieIds || []).map(Number).filter(n => Number.isInteger(n) && n > 0);
  if (cleanIds.length !== 4 || new Set(cleanIds).size !== 4) {
    const err = new Error('Please select 4 distinct valid films.');
    err.status = 400;
    throw err;
  }

  const orderedIds = [...cleanIds];
  const orderedKey = orderedIds.join('-');
  const sortedIds = [...cleanIds].sort((a, b) => a - b);
  const sortedKey = sortedIds.join('-');

  let base = await getCached('analysis', 'v14:' + sortedKey);
  if (base && (!base.analysis?.whyLevel || !base.analysis?.levelLabel || !base.analysis?.levelRecommendations || !base.analysis?.personalRead)) {
    base = null;
  }
  if (!base) {
    base = await dedupe(`analyze:${sortedKey}`, async () => {
      const rawMovies = await fetchMoviesParallel(sortedIds);
      if (rawMovies.length < 4) {
        const err = new Error('Could not load all 4 films from TMDB.');
        err.status = 404;
        throw err;
      }

      const analysis = analyzeTop4(rawMovies);
      const entry = {
        sortedKey,
        rawMovies,
        movies: rawMovies.map(formatMovieForClient),
        analysis,
        generatedAt: new Date().toISOString()
      };
      await setCached('analysis', 'v14:' + sortedKey, entry, TTL.ANALYSIS_MS);
      return entry;
    });
  }

  // Re-order movies, filmRoles, and respec slot numbers to match the user's exact slot order
  const movieById = new Map(base.movies.map(m => [Number(m.id), m]));
  const orderedMovies = orderedIds.map(id => movieById.get(id)).filter(Boolean);

  const roleById = new Map((base.analysis.filmRoles || []).map(r => [Number(r.tmdb_id), r]));
  const orderedRoles = orderedIds.map((id, idx) => {
    const r = roleById.get(id);
    return r ? { ...r, slot: idx + 1 } : null;
  }).filter(Boolean);

  const slotByTitle = new Map(orderedMovies.map((m, idx) => [m.title, idx + 1]));
  const orderedRespec = (base.analysis.respecSuggestions || []).map(s => ({
    ...s,
    slot: slotByTitle.get(s.replaceTitle) || s.slot
  })).sort((a, b) => a.slot - b.slot);

  return {
    orderedKey,
    sortedKey,
    canonicalIds: orderedIds,
    movies: orderedMovies,
    analysis: {
      ...base.analysis,
      filmRoles: orderedRoles,
      respecSuggestions: orderedRespec
    },
    generatedAt: base.generatedAt
  };
}

// =====================================================
// GET /api/search - Cached & rate-limited TMDB title search
// =====================================================
router.get('/search', searchLimiter, async (req, res) => {
  try {
    const q = String(req.query.q || '').trim();
    if (q.length < 2) {
      setSuccessCacheHeaders(res);
      return res.json([]);
    }
    const movies = await searchMoviesCached(q);
    setSuccessCacheHeaders(res);
    return res.json(movies);
  } catch (error) {
    console.error('[SEARCH] Error:', error.message);
    setErrorCacheHeaders(res);
    return res.status(500).json({ error: 'Search failed' });
  }
});

// =====================================================
// POST /api/analyze - Analyze 4 TMDB movie IDs
// =====================================================
router.post('/analyze', analyzeLimiter, async (req, res) => {
  try {
    const { movieIds } = req.body || {};
    const result = await analyzeMovieIds(movieIds);
    setSuccessCacheHeaders(res);
    return res.json(result);
  } catch (error) {
    setErrorCacheHeaders(res);
    return res.status(error.status || 500).json({
      error: error.message || 'Analysis failed'
    });
  }
});

// =====================================================
// GET /api/result/:ids - Fetch analysis for sorted IDs
// =====================================================
router.get('/result/:ids', analyzeLimiter, async (req, res) => {
  try {
    const ids = parseIdsParam(req.params.ids);
    if (!ids) {
      setErrorCacheHeaders(res);
      return res.status(400).json({ error: 'Invalid film ID set.' });
    }
    const result = await analyzeMovieIds(ids);
    setSuccessCacheHeaders(res);
    return res.json(result);
  } catch (error) {
    setErrorCacheHeaders(res);
    return res.status(error.status || 500).json({
      error: error.message || 'Analysis failed'
    });
  }
});

// =====================================================
// GET /api/levels - Level 1-9 & Tier S-F reference
// =====================================================
router.get('/levels', (req, res) => {
  setSuccessCacheHeaders(res);
  res.json({
    levels: canon.levelTitles,
    tiers: canon.tierDefinitions
  });
});

// =====================================================
// GET /api/poster - Same-origin TMDB poster proxy for share cards
// =====================================================
const posterAgent = new https.Agent({ keepAlive: true, maxSockets: 12 });
router.get('/poster', async (req, res) => {
  const posterPath = String(req.query.path || '').trim();
  if (!/^\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png)$/i.test(posterPath)) {
    return res.status(400).send('Invalid poster path');
  }
  try {
    const imgRes = await axios.get(`https://image.tmdb.org/t/p/w342${posterPath}`, {
      responseType: 'arraybuffer',
      timeout: 4000,
      httpsAgent: posterAgent
    });
    res.setHeader('Content-Type', imgRes.headers['content-type'] || 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=604800, s-maxage=604800');
    return res.send(Buffer.from(imgRes.data));
  } catch {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(404).send('Poster not found');
  }
});

// =====================================================
// POST /api/track - Privacy-friendly ViewNote CTA click counter
// =====================================================
router.post('/track', (req, res) => {
  const placement = String(req.body?.placement || '');
  if (Object.prototype.hasOwnProperty.call(viewNoteClicks, placement)) {
    viewNoteClicks[placement] += 1;
  }
  res.status(204).end();
});

const { renderCard } = require('../services/cardRenderer');

router.get('/card', async (req, res) => {
  try {
    const rawIds = String(req.query.ids || '');
    const ids = parseIdsParam(rawIds);
    if (!ids || ids.length !== 4 || new Set(ids).size !== 4) {
      return res.status(400).send('Invalid ids');
    }
    const size = req.query.size === 'story' ? 'story' : 'card';
    const movies = await fetchMoviesParallel(ids);
    const result = analyzeTop4(movies);
    const png = await renderCard({
      films: movies.map((m, i) => ({
        ...m,
        itemTypes: result.filmRoles?.[i]?.itemTypes || []
      })),
      result,
      size,
      name: String(req.query.name || '').slice(0, 40)
    });
    res.set('Content-Type', 'image/png');
    res.set('Cache-Control', 'public, max-age=3600, s-maxage=3600');
    return res.send(png);
  } catch (err) {
    return res.status(500).send('Failed to render card');
  }
});

module.exports = router;
module.exports.analyzeMovieIds = analyzeMovieIds;
module.exports.parseIdsParam = parseIdsParam;
