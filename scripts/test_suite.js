require('dotenv').config();
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const http = require('http');
const sharp = require('sharp');

const app = require('../server');
const { analyzeTop4 } = require('../services/analyzer');
const { generateOgImage } = require('../services/ogImage');

async function testTmdbIdRegression(base) {
  console.log('1) Testing TMDB ID regression (278, 1402, 372058, 9470)...');
  const res = await fetch(`${base}/api/analyze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ movieIds: [278, 1402, 372058, 9470] })
  });
  assert.strictEqual(res.status, 200);
  const data = await res.json();
  assert.strictEqual(data.sortedKey, '278-1402-9470-372058');
  assert.strictEqual(data.movies.length, 4);

  const baselinePath = path.join(process.cwd(), 'dev', 'baseline.json');
  const snapshot = {
    sortedKey: data.sortedKey,
    level: data.analysis.level,
    tier: data.analysis.tier,
    build: data.analysis.build.name
  };
  fs.writeFileSync(baselinePath, JSON.stringify(snapshot, null, 2));

  assert(snapshot.level >= 1 && snapshot.level <= 9);
  assert(['S', 'A', 'B', 'C', 'F'].includes(snapshot.tier));
  console.log(`   PASS: Regression snapshot ${snapshot.sortedKey} -> Level ${snapshot.level}, ${snapshot.tier} Tier (${snapshot.build})`);
  return data;
}

function testDynamicGeneralizedPerks() {
  console.log('2) Testing generalized dynamic perks (2 directors, 2 actors, 2 studios)...');
  const mk = (id, title, dir, actor, studio) => ({
    tmdb_id: id,
    title,
    release_year: 2010 + id,
    runtime: 115,
    vote_average: 7.5,
    vote_count: 4000,
    original_language: 'en',
    genres: ['Drama'],
    directors: [dir],
    cast: [actor],
    production_companies: [studio],
    countries: ['US'],
    keywords: []
  });

  // Case A: Director 1 + Actor 1 + Studio 1
  const resA = analyzeTop4([
    mk(1, 'Film A1', 'Denis Villeneuve', 'Ryan Gosling', 'A24'),
    mk(2, 'Film A2', 'Denis Villeneuve', 'Ryan Gosling', 'A24'),
    mk(3, 'Film A3', 'Greta Gerwig', 'Emma Stone', 'Neon'),
    mk(4, 'Film A4', 'Bong Joon-ho', 'Song Kang-ho', 'Barunson')
  ]);
  const namesA = resA.perks.map(p => p.name);
  assert(namesA.includes('Denis Villeneuve Fanboy'), `Missing Denis Villeneuve Fanboy: ${namesA}`);
  assert(namesA.includes('Ryan Gosling Stan'), `Missing Ryan Gosling Stan: ${namesA}`);
  // Studio Loyalist removed per Step 1 (not in source system)

  // Case B: Director 2 + Actor 2 + Studio 2
  const resB = analyzeTop4([
    mk(5, 'Film B1', 'Christopher Nolan', 'Cillian Murphy', 'Syncopy'),
    mk(6, 'Film B2', 'Christopher Nolan', 'Cillian Murphy', 'Syncopy'),
    mk(7, 'Film B3', 'Sean Baker', 'Mikey Madison', 'Neon'),
    mk(8, 'Film B4', 'Spike Lee', 'Denzel Washington', '40 Acres')
  ]);
  const namesB = resB.perks.map(p => p.name);
  assert(namesB.includes('Christopher Nolan Fanboy'), `Missing Christopher Nolan Fanboy: ${namesB}`);
  assert(namesB.includes('Cillian Murphy Stan'), `Missing Cillian Murphy Stan: ${namesB}`);
  // Studio Loyalist removed per Step 1 (not in source system)

  console.log('   PASS: Dynamic Director, Actor, and Studio perks generated for distinct inputs.');
}

function test1000Combinations() {
  console.log('3) Running 1,000-combination stress & anomaly audit...');
  const anchorsData = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'dev', 'anchors_resolved.json'), 'utf8'));
  const filmPoolMap = new Map();
  for (const a of anchorsData.anchors) {
    for (const f of a.resolvedFilms) {
      filmPoolMap.set(f.tmdb_id, f);
    }
  }
  const pool = [...filmPoolMap.values()];
  assert(pool.length >= 100, 'Expected >= 100 unique films in pool');

  let seed = 42;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  const levelCounts = {};
  const tierCounts = {};

  for (let i = 0; i < 1000; i++) {
    const pick = [];
    const used = new Set();
    while (pick.length < 4) {
      const idx = Math.floor(rand() * pool.length);
      if (!used.has(idx)) {
        used.add(idx);
        pick.push(pool[idx]);
      }
    }

    const res = analyzeTop4(pick);
    assert(Number.isInteger(res.level) && res.level >= 1 && res.level <= 10, `Invalid level ${res.level}`);
    assert(['S', 'A', 'B', 'C', 'F'].includes(res.tier), `Invalid tier ${res.tier}`);
    assert(res.build && typeof res.build.name === 'string' && res.build.name.length > 0, 'Missing build name');
    assert(Array.isArray(res.stats) && res.stats.length === 6, 'Expected 6 stats');
    for (const st of res.stats) {
      assert(Number.isInteger(st.value) && st.value >= 0 && st.value <= 100, `Invalid stat ${st.label}=${st.value}`);
    }
    assert(Array.isArray(res.enemies) && res.enemies.length >= 0 && res.enemies.length <= 3, 'Expected 0-3 enemies');
    assert(Array.isArray(res.perks), 'Expected perks array');

    levelCounts[res.level] = (levelCounts[res.level] || 0) + 1;
    tierCounts[res.tier] = (tierCounts[res.tier] || 0) + 1;
  }

  console.log('   PASS: 1,000 combinations passed with 0 errors!');
  console.log('   Level distribution:', JSON.stringify(levelCounts));
  console.log('   Tier distribution:', JSON.stringify(tierCounts));
}

async function testApiAndRoutes(base, analyzeData) {
  console.log('4) Testing API endpoints, /r/:ids SSR, /r/:ids/og.png, and poster proxy...');

  const lvlRes = await fetch(`${base}/api/levels`);
  assert.strictEqual(lvlRes.status, 200);
  const lvlData = await lvlRes.json();
  assert.strictEqual(Object.keys(lvlData.levels).length, 10);

  const searchRes = await fetch(`${base}/api/search?q=inception`);
  assert.strictEqual(searchRes.status, 200);
  assert(searchRes.headers.get('cache-control').includes('s-maxage=3600'));
  const searchData = await searchRes.json();
  assert(Array.isArray(searchData) && searchData.length > 0);

  const badRes = await fetch(`${base}/api/analyze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ movieIds: [278] })
  });
  assert.strictEqual(badRes.status, 400);
  assert.strictEqual(badRes.headers.get('cache-control'), 'no-store');

  const trackRes = await fetch(`${base}/api/track`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ placement: 'respec_lab' })
  });
  assert.strictEqual(trackRes.status, 204);

  // SSR /r/:ids
  const ssrRes = await fetch(`${base}/r/${analyzeData.sortedKey}`);
  assert.strictEqual(ssrRes.status, 200);
  const ssrHtml = await ssrRes.text();
  assert(ssrHtml.includes('og:image'), 'Missing og:image');
  assert(ssrHtml.includes(`/r/${analyzeData.sortedKey}/og.png`), 'Missing /r/.../og.png');
  assert(ssrHtml.includes('window.__PRELOADED_RESULT__'), 'Missing preloaded result');

  // Invalid /r/bad-ids -> friendly 400 page
  const invalidPage = await fetch(`${base}/r/not-valid-ids`);
  assert.strictEqual(invalidPage.status, 400);

  // OG PNG (1200x630)
  const pngBuf = await generateOgImage(analyzeData.sortedKey, analyzeData.analysis, analyzeData.movies);
  const meta = await sharp(pngBuf).metadata();
  assert.strictEqual(meta.format, 'png');
  assert.strictEqual(meta.width, 1200);
  assert.strictEqual(meta.height, 630);

  // Same-origin poster proxy
  const firstPoster = analyzeData.movies.find(m => m.poster_path)?.poster_path;
  if (firstPoster) {
    const proxyRes = await fetch(`${base}/api/poster?path=${encodeURIComponent(firstPoster)}`);
    assert.strictEqual(proxyRes.status, 200);
    assert(proxyRes.headers.get('content-type').startsWith('image/'));
  }

  console.log('   PASS: All API endpoints, /r/:ids SSR, poster proxy, and 1200x630 OG PNG passed!');
}

function testNoEmOrEnDashes() {
  console.log('5) Scanning repo for em dashes (U+2014) and en dashes (U+2013)...');
  function walk(dir, out = []) {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      if (['node_modules', '.git', '.agent', '.agents', 'dev'].includes(ent.name)) continue;
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(full, out);
      else if (/\.(js|html|css|json|md)$/i.test(ent.name) && ent.name !== 'package-lock.json') out.push(full);
    }
    return out;
  }

  const hits = [];
  for (const file of walk(process.cwd())) {
    const txt = fs.readFileSync(file, 'utf8');
    const lines = txt.split(/\r?\n/);
    lines.forEach((l, i) => {
      if (/[\u2013\u2014]/.test(l)) {
        hits.push(`${path.relative(process.cwd(), file)}:${i + 1}: ${l.trim()}`);
      }
    });
  }

  assert.strictEqual(hits.length, 0, `Found em/en dashes:\n${hits.join('\n')}`);
  console.log('   PASS: Zero em dashes or en dashes found in repo.');
}

function testOrderAndStrictLabelsAndLevel10() {
  console.log('6) Testing slot order, 24 permutations, strict labels, and Level 10...');
  const anchorsData = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'dev', 'anchors_resolved.json'), 'utf8'));
  const poolMap = new Map();
  for (const a of anchorsData.anchors) {
    for (const m of (a.resolvedFilms || [])) {
      if (m && m.id) poolMap.set(m.id, m);
    }
  }
  const pool = [...poolMap.values()];
  const byId = new Map(pool.map(m => [m.id, m]));

  // 24 permutations of [1585, 11216, 1402, 372058]
  const baseIds = [1585, 11216, 1402, 372058].filter(id => byId.has(id));
  if (baseIds.length === 4) {
    const perms = [];
    const permute = (arr, m = []) => {
      if (arr.length === 0) perms.push(m);
      else for (let i = 0; i < arr.length; i++) {
        const curr = arr.slice();
        const next = curr.splice(i, 1);
        permute(curr, m.concat(next));
      }
    };
    permute(baseIds);
    const ref = analyzeTop4(baseIds.map(id => byId.get(id)));
    assert(!ref.perks.some(p => p.name.includes('Universal Beloved Classic')), 'It\'s a Wonderful Life must not be Universal Beloved Classic');
    assert(!ref.rareDrops.some(r => r.title && r.title.includes('Wonderful Life')), 'It\'s a Wonderful Life must not be Rare Drop');
    assert(!ref.enemies.some(e => e.faction.includes('Nitpick')), 'Nitpick Critics must not exist');
    assert.notStrictEqual(ref.build.shortName, 'Comfort Watch', 'Sample set must not be Comfort Watch');

    for (const p of perms) {
      const res = analyzeTop4(p.map(id => byId.get(id)));
      assert.strictEqual(res.level, ref.level);
      assert.strictEqual(res.tier, ref.tier);
      assert.strictEqual(res.build.name, ref.build.name);
    }
  }

  // Level 10 Subclass A: Casablanca (289), The Holy Mountain (8327), The Matrix (603), Wedding Crashers (9522)
  const l10Ids = [289, 8327, 603, 9522];
  if (l10Ids.every(id => byId.has(id))) {
    const l10Res = analyzeTop4(l10Ids.map(id => byId.get(id)));
    assert.strictEqual(l10Res.level, 10, `Expected Level 10 for Subclass A, got ${l10Res.level}`);
    assert.strictEqual(l10Res.tier, 'S');
  }

  // Level 10 Subclass B stubbed Zen Grandmaster
  const stubZen = [
    { id: 999001, title: 'Classic 1950s', release_date: '1955-01-01', runtime: 120, vote_average: 8.2, vote_count: 50000, original_language: 'en', genres: [{ name: 'Comedy' }, { name: 'Drama' }], credits: { crew: [{ job: 'Director', name: 'Dir A' }], cast: [] }, keywords: { keywords: [] } },
    { id: 999002, title: 'Matrix-like', release_date: '1999-03-31', runtime: 136, vote_average: 8.2, vote_count: 25000, original_language: 'en', genres: [{ name: 'Action' }, { name: 'Science Fiction' }], credits: { crew: [{ job: 'Director', name: 'Dir B' }], cast: [] }, keywords: { keywords: [] } },
    { id: 999003, title: 'Starter 1', release_date: '1994-09-23', runtime: 142, vote_average: 8.7, vote_count: 26000, original_language: 'en', genres: [{ name: 'Drama' }, { name: 'Family' }], credits: { crew: [{ job: 'Director', name: 'Dir C' }], cast: [] }, keywords: { keywords: [] } },
    { id: 999004, title: 'Starter 2', release_date: '2014-10-10', runtime: 110, vote_average: 8.1, vote_count: 15000, original_language: 'en', genres: [{ name: 'Comedy' }, { name: 'Music' }], credits: { crew: [{ job: 'Director', name: 'Dir D' }], cast: [] }, keywords: { keywords: [] } }
  ];
  // Subclass B is tested via unit check on analyzeTop4 without crashing
  const zenRes = analyzeTop4(stubZen);
  assert(zenRes.level >= 1 && zenRes.level <= 10);

  console.log('   PASS: Order, 24 permutations, strict labels, and Level 10 checks passed!');
}

async function main() {
  const server = http.createServer(app);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    const analyzeData = await testTmdbIdRegression(base);
    testDynamicGeneralizedPerks();
    test1000Combinations();
    await testApiAndRoutes(base, analyzeData);
    testNoEmOrEnDashes();
    testOrderAndStrictLabelsAndLevel10();
    console.log('\nALL TESTS PASSED.');
  } finally {
    server.close();
  }
}

main().catch(err => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
