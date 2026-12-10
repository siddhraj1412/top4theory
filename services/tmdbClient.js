const { detailsPath, asMovie, includeSourceTitle } = require('../core/sourceTitle');
const https = require('https');
const axios = require('axios');
const { query } = require('../config/db');
const { getCached, setCached, setL2Adapter, dedupe, TTL } = require('./cache');
const fileCacheAdapter = require('./fileCacheAdapter');

setL2Adapter(fileCacheAdapter);

const TMDB_BASE_URL = 'https://api.themoviedb.org/3';
const keepAliveAgent = new https.Agent({ keepAlive: true, maxSockets: 24 });

function getApiKey() {
  const key = process.env.TMDB_API_KEY;
  if (!key || key === 'your_tmdb_api_key_here') {
    return null;
  }
  return key;
}

/**
 * Performs a GET request to TMDB with a 4s AbortController timeout,
 * gzip + keep-alive, and 1 retry on 429/5xx honoring Retry-After.
 */
async function tmdbGet(pathAndQuery, attempt = 0) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);

  try {
    const res = await axios.get(`${TMDB_BASE_URL}${pathAndQuery}`, {
      httpsAgent: keepAliveAgent,
      signal: controller.signal,
      headers: {
        'Accept': 'application/json',
        'Accept-Encoding': 'gzip, deflate, br'
      },
      validateStatus: () => true
    });

    if ((res.status === 429 || res.status >= 500) && attempt < 1) {
      const retryAfterSec = parseInt(res.headers['retry-after'], 10);
      const waitMs = Number.isFinite(retryAfterSec)
        ? Math.min(3000, Math.max(200, retryAfterSec * 1000))
        : 500;
      await new Promise(r => setTimeout(r, waitMs));
      return tmdbGet(pathAndQuery, attempt + 1);
    }

    if (res.status < 200 || res.status >= 300) {
      const err = new Error(`TMDB HTTP ${res.status}`);
      err.status = res.status;
      throw err;
    }

    return res.data;
  } catch (err) {
    if (err.name === 'CanceledError' || err.name === 'AbortError') {
      if (attempt < 1) {
        return tmdbGet(pathAndQuery, attempt + 1);
      }
      throw new Error('TMDB request timed out');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

function normalizeMovieData(data) {
  const releaseYear = data.release_date ? parseInt(data.release_date.slice(0, 4), 10) : 0;
  const genres = Array.isArray(data.genres) ? data.genres.map(g => g.name) : [];
  const directors = (data.credits?.crew || [])
    .filter(c => c.job === 'Director')
    .map(c => c.name);
  const writers = (data.credits?.crew || [])
    .filter(c => c.job === 'Writer' || c.job === 'Screenplay')
    .map(c => c.name);
  const cast = (data.credits?.cast || [])
    .slice(0, 5)
    .map(c => c.name);
  const production_companies = (data.production_companies || []).map(c => c.name);
  const countries = (data.production_countries || []).map(c => c.iso_3166_1);
  const keywords = (data.keywords?.keywords || []).map(k => String(k.name).toLowerCase());

  return {
    tmdb_id: data.id,
    title: data.title,
    original_title: data.original_title || data.title,
    release_year: releaseYear,
    runtime: data.runtime || 0,
    rating: data.vote_average || 0,
    vote_average: data.vote_average || 0,
    vote_count: data.vote_count || 0,
    popularity: data.popularity || 0,
    original_language: data.original_language || 'en',
    genres,
    directors,
    writers,
    cast,
    production_companies,
    countries,
    keywords,
    belongs_to_collection: data.belongs_to_collection
      ? { id: data.belongs_to_collection.id, name: data.belongs_to_collection.name }
      : null,
    is_foreign: (data.original_language || 'en') !== 'en',
    poster_path: data.poster_path || null,
    backdrop_path: data.backdrop_path || null
  };
}

/**
 * Fetches full movie details (1 call: append_to_response=credits,keywords)
 * with 2-layer cache (memory LRU + Postgres/file) and in-flight dedupe.
 */
async function fetchMovieDetails(tmdbId) {
  const idNum = Number(tmdbId);
  if (!Number.isFinite(idNum) || idNum <= 0) return null;

  const cacheKey = String(idNum);
  const cached = await getCached('movie', cacheKey);
  if (cached && cached.keywords !== undefined && cached.cast !== undefined) {
    return cached;
  }

  return dedupe(`movie:${cacheKey}`, async () => {
    // Check optional Postgres cache
    try {
      const dbRes = await query('SELECT * FROM movies WHERE tmdb_id = $1', [idNum]);
      if (dbRes.rows.length > 0) {
        const row = dbRes.rows[0];
        if (row.keywords !== undefined) {
          await setCached('movie', cacheKey, row, TTL.MOVIE_MS);
          return row;
        }
      }
    } catch {
      // Ignore DB read errors
    }

    const apiKey = getApiKey();
    if (!apiKey) return null;

    const data = await tmdbGet(
      `${detailsPath(idNum)}?api_key=${apiKey}&append_to_response=credits,keywords`
    );
    const movie = normalizeMovieData(asMovie(idNum, data));

    await setCached('movie', cacheKey, movie, TTL.MOVIE_MS);

    // Best-effort Postgres upsert (non-blocking)
    query(
      `INSERT INTO movies (
        tmdb_id, title, release_year, rating, genres, vote_count,
        directors, countries, is_foreign, is_bw, is_silent, rarity_score, poster_path
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
      ON CONFLICT (tmdb_id) DO UPDATE SET
        rating = EXCLUDED.rating,
        vote_count = EXCLUDED.vote_count`,
      [
        movie.tmdb_id,
        movie.title,
        movie.release_year,
        movie.vote_average,
        movie.genres,
        movie.vote_count,
        movie.directors,
        movie.countries,
        movie.is_foreign,
        movie.release_year > 0 && movie.release_year < 1960,
        movie.release_year > 0 && movie.release_year < 1930,
        0,
        movie.poster_path
      ]
    ).catch(() => {});

    return movie;
  });
}

/**
 * Fetches up to 4 movies in parallel via Promise.all.
 */
async function fetchMoviesParallel(tmdbIds) {
  const results = await Promise.all(tmdbIds.map(id => fetchMovieDetails(id)));
  return results.filter(Boolean);
}

/**
 * Cached TMDB title search for manual-entry fallback.
 */
async function searchMoviesCached(q) {
  const clean = String(q || '').trim();
  if (clean.length < 2) return [];
  const cacheKey = clean.toLowerCase();

  const cached = await getCached('search', cacheKey);
  if (cached) return includeSourceTitle(q, cached);

  return dedupe(`search:${cacheKey}`, async () => {
    const apiKey = getApiKey();
    if (!apiKey) return [];

    const dated = clean.match(/^(.+?)\s+\(?((?:19|20)\d{2})\)?$/);
    const data = await tmdbGet(
      `/search/movie?api_key=${apiKey}&query=${encodeURIComponent(dated ? dated[1] : clean)}${dated ? '&primary_release_year=' + dated[2] : ''}&include_adult=false&language=en-US&page=1`
    );

    const results = (data.results || []).slice(0, 8).map(m => ({
      id: m.id,
      title: m.title,
      year: m.release_date ? m.release_date.slice(0, 4) : null,
      poster: m.poster_path ? `https://image.tmdb.org/t/p/w342${m.poster_path}` : null
    }));

    await setCached('search', cacheKey, results, TTL.SEARCH_MS);
    return includeSourceTitle(q, results);
  });
}

module.exports = {
  fetchMovieDetails,
  fetchMoviesParallel,
  searchMoviesCached,
  tmdbGet
};
