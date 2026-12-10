# Top 4 Theory

Pick your 4 favorite films and turn them into a **Level (1-10)** and **Tier (S-F)** cinema build with **6 stats**, **dynamic perks**, **rare drops**, **enemy factions**, and **Respec ideas**.

Live at [top4theory.vercel.app](https://top4theory.vercel.app) | Built by [@SiddhrajThakor](https://letterboxd.com/SiddhrajThakor/) | Creator of [ViewNote](https://viewnote.online/?utm_source=top4theory&utm_medium=readme&utm_campaign=level_system)

---

## How the System Works

Top 4 Theory is built for fun and is approximate. **Level** and **Tier** are independent:

- **Level (1-10)** measures *taste depth* (TMDB vote-count obscurity, canon auteur presence, era depth, international reach, long-runtime attention span, and surrealist signals, minus a mainstream/franchise penalty).
  - `1` Fresh Spawn, `2` Rookie, `3` Regular, `4` Specialist, `5` Adept, `6` Veteran, `7` Elite, `8` Master, `9` Endgame, `10` Grandmaster (custom meta-breaker level beyond the 9 in the source system)
  - **Full-Circle Rule**: 4 low-acclaim camp/franchise films loop to Level 9 (`Unironic Brain Rot (irony not detectable)`, Tier S).
- **Tier (S, A, B, C, F)** measures *ranked survivability* against enemy factions (versatility across genres/decades/countries/ratings, defense, and perk synergies).
- **6 Stats (0-100)**: Film Criticism, Film History, Happiness, Attention Span, Psychedelic Damage, Quirkiness.
- **Item Registry & Dynamic Perks**: `data/items.json` defines item types, stat boosts, and shields; dynamic rules generate `{Director} Fanboy/Devotee`, `{Actor} Stan`, `Studio Loyalist: {Company}`, `{Collection} Loyalist`, `Auteur Trifecta`, `{Decade}s Purist`, `Epic Era Subclass`, `Server Combo`, `Rare Drop`, `Universal Beloved Classic`.
- **Respec ideas**: Unbiased local swap suggestions computed against the stratified `data/respec_pool.json` with zero extra TMDB calls.

---

## Architecture & TMDB Optimization

- **Single-Call TMDB Fetch**: `GET /movie/{id}?append_to_response=credits,keywords` for each of the 4 films in parallel (`Promise.all`, 4s `AbortController` timeout, 1 retry on `429`/`5xx` honoring `Retry-After`, keep-alive agent, gzip).
- **Two-Layer Cache**: Framework-free in-memory LRU (`services/cache.js`) plus pluggable L2 adapter (`services/fileCacheAdapter.js` for `/tmp` file fallback or optional PostgreSQL via `config/schema.sql`). Movie details TTL 7 days, analysis TTL 24h, in-flight request deduplication.
- **Static Canon Data**: Auteur tiers, starter-pack titles, studio/keyword lists, fitted model weights, and the Respec Lab pool ship in `data/canon.json`, `data/model.json`, and `data/respec_pool.json`.
- **Shareable `/r/:id1-:id2-:id3-:id4` & OG Cards**: Canonical sorted TMDB IDs with server-rendered OG/Twitter tags, cached `1200x630` PNG previews (`/r/:ids/og.png` via `sharp`), and client-side `1080x1350` / `1080x1920` PNG downloads using TMDB poster image URLs directly.
- **Low Pages Function usage**: Search waits for a short typing pause and caches recent queries and analyses in the browser session. Repeat analyses of the same four films avoid another Function call in that session. Search and first-time analysis still use Pages Functions to protect the TMDB key; Google Analytics events are sent directly from the browser.
- **Google Analytics 4**: The site uses measurement ID `G-R5MDJJEHGF`. It records page views plus search, movie selection, successful build generation, share method, and ViewNote link placement events. No Cloudflare environment variable is needed for GA4.

### Cloudflare Pages Setup

Note: Cloudflare recommends **Workers with Static Assets** for new full-stack projects, but this repo supports **Cloudflare Pages** directly via `/functions` and `wrangler.toml`. The Pages Functions directory and `pages_build_output_dir = "public"` are configured in the repository. There is no build step.

1. **Connect Repository** in Cloudflare Pages with:
   - Project name: `top4theory` (or another available name)
   - Framework preset: `None`
   - Build command: leave blank (no build step)
   - Build output directory: `public`
   - Root directory: `/`
2. **Environment Variables** (Settings -> Variables and Secrets), for Production and Preview as needed:
   - `TMDB_API_KEY` (Secret; required for search and film analysis; accepts either TMDB's v3 API key or v4 API Read Access Token)
   - `SITE_URL` (e.g. `https://top4theory.pages.dev`; set to your custom domain after adding one)
3. **Optional KV cache and rate-limit binding**:
   - The site deploys and works without KV. Without it, TMDB responses and analysis are not cached between requests, and the best-effort KV rate limiter allows requests without tracking counts.
   - To enable those features, create a KV namespace in Cloudflare and bind it in Pages Settings -> Functions -> KV namespace bindings with variable name `CACHE`. Configure bindings separately for Production and Preview. Do not add placeholder IDs to `wrangler.toml`.
4. **Custom Domain**: Add your domain under Custom domains and update `SITE_URL` to match.
5. **Local Cloudflare Dev**:
   - Copy `.dev.vars.example` to `.dev.vars` and set `TMDB_API_KEY`
   - Run `npm run dev:cf` (`wrangler pages dev public --kv CACHE`)

### Differences from Vercel
- **Runtime**: Vercel runs Node/Express (`server.js` + `routes/api.js`); Cloudflare Pages runs `/functions` on the V8 edge runtime with global `fetch` and `CACHE` KV.
- **OG Image**: Vercel generates dynamic `1200x630` PNGs via `sharp` (`services/ogImage.js`); Cloudflare Pages serves `public/og-default.png` via Cache API (`functions/r/[ids]/og.png.js`) to stay within Worker bundle size limits.
- **Rate Limiting**: Vercel uses in-memory sliding windows; Cloudflare Pages uses best-effort KV counters in `functions/_lib/rateLimit.js` (or Cloudflare WAF rate-limiting rules). KV is optional and should be enabled only if you want its caching/rate-limit behavior.

---

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and add your `TMDB_API_KEY`:
   ```bash
   cp .env.example .env
   ```
3. Start the server:
   ```bash
   npm start
   ```
   Open `http://localhost:3000`.

### Scripts

- `node scripts/build_data_assets.js` - Builds `data/items.json`, `data/respec_pool.json`, and `dev/anchors_resolved.json` (62 anchors) via TMDB.
- `node scripts/fit_calibration.js` - Fits Level/Tier weights and thresholds into `data/model.json`.
- `node scripts/audit_bias.js` - Runs single-swap sensitivity, respec diversity, 5,000-build distribution, group parity, and 20x 70/30 held-out split audits.
- `node scripts/test_suite.js` - Runs TMDB ID regression, order/permutation/Level 10 tests, dynamic perk tests, 1,000-combination audit, `/r/:ids` SSR + OG PNG tests, and em/en dash scan.

---

## Credits

- Level system inspired by [JangoDisc's Letterboxd Top 4 videos](https://www.youtube.com/@JangoDisc). Not affiliated.
- Film metadata & posters from [TMDB](https://www.themoviedb.org/).
- Built by [@SiddhrajThakor](https://letterboxd.com/SiddhrajThakor/) | [ViewNote](https://viewnote.online/?utm_source=top4theory&utm_medium=readme&utm_campaign=level_system).
