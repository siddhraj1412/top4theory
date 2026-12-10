// Pure framework-free analyzer module (safe for Node, Vercel, and Cloudflare Workers)
const canon = require('../data/canon.json');
const modelConfig = require('../data/model.json');
const itemsRegistry = require('../data/items.json');
const sourceModel = require('../data/source-model.json');
const MAX_CALIBRATED_EPICS = sourceModel.maxEpicCountForLevel;
const recommendationPool = require('../data/recommendation-pool.json');
const sourceItemTags = {
  '15': { types: ['Wild Card item'], wildCard: true },
  '62': { types: ['Legendary item', 'OP item'] },
  '11': { types: ['Legendary item', 'Early-game legendary item'] },
  '78': { types: ['Self-Credit item', 'Nerd item'] },
  '426': { types: ['Legendary item', 'BFI Mod item'], wildCard: true },
  '103': { types: ['Legendary item', 'OP item', 'Film Bro item'] },
  '115': { types: ['OP item', 'Generalist / Shield item'] },
  '238': { types: ['Legendary item', 'OP item', 'Universal item'] },
  '240': { types: ['Legendary item', 'Starter Pack item'] },
  '829': { types: ['Legendary item', 'OP item'] },
  '895': { types: ['Legendary item', 'OP item'] },
  '1213': { types: ['Rare Drop', 'Mid-Game item'] },
  '1317': { types: ['Legendary item', 'OP item'] },
  '14698': { types: ['Rare Drop', 'Mid-Game item'] },
  '20620': { types: ['Legendary item', 'OP item'] },
  '27064': { types: ['Legendary item', 'OP item'] },
  '324857': { types: ['Legendary item', 'OP item'] },
  '335984': { types: ['Legendary item', 'OP item'] },
  '397837': { types: ['Rare Drop', 'DLC item (2017)'] },
  '62204': { types: ['Rare Drop', 'Nerd item'] },
  '71859': { types: ['Rare Drop', 'Edgelord item'] },
  '780': { types: ['Legendary item', 'OP item'] },
  '11592': { types: ['Generalist / Versatility item'] },
  '133919': { types: ['Rare Drop', 'Generalist / Versatility item'] },
  '14886': { types: ['Rare Drop', 'Legendary item'] },
  '1578': { types: ['Legendary item', 'Starter Pack item'] },
  '10625': { types: ['Guilty Pleasure Shield', 'Comfort item'] },
  '10191': { types: ['Tutorial item', 'Franchise item'] },
  '603': { types: ['Legendary item', 'OP item', 'Universal item'] },
  '346': { types: ['OP item'] },
  '105': { types: ['OP item', 'Shield item'] },
  '289': { types: ['OP item'] },
  '8327': { types: ['OP item', 'Psychedelic item'] },
  '786': { types: ['Core / Signature item', 'Hangout item'] },
  '13': { types: ['Core / Signature item', 'Boomer Nostalgia item'] },
  '34584': { types: ['Tutorial item', 'Psychedelic item'] },
  '694': { types: ['OP item', 'Horror item'] },
  '37247': { types: ['Film History booster'] },
  '16858': { types: ['OP musical item'] },
  '843': { types: ['Legendary item', 'OP item'] },
  '345': { types: ['Legendary item', 'OP item'] },
  '11216': { types: ['Cinephile staple'] },
  '1278': { types: ['Rare Drop', 'Generalist / Versatility item'] },
  '39233': { types: ['Generalist / Versatility item'] },
  '429': { types: ['OP item', 'Film Bro item'] },
  '82702': { types: ['DLC item (2024)', 'OP item', 'Future Legendary prediction'] },
  '126889': { types: ['DLC item (2025)', 'OP item', 'Future Legendary prediction'] },
  '1061474': { types: ['DLC item (2026)'] },
  '41662': { types: ['Rare / niche combo item'] },
  '797': { types: ['Rare / niche combo item'] },
  '205321': { types: ['Common item', 'Brain-Rot item', 'Franchise item'] },
  '248504': { types: ['Common item', 'Brain-Rot item', 'Franchise item'] },
  '331446': { types: ['Common item', 'Brain-Rot item', 'Franchise item'] },
  '526896': { types: ['Common item', 'Brain-Rot item'] }
};

function sourceTagsFor(movie) {
  const tagged = sourceItemTags[String(getMovieId(movie))] || {};
  const types = [...(tagged.types || [])];
  const t = normTitle(movie.title);
  const directors = getMovieDirectors(movie);
  if (/^how to train your dragon(?::|$|\s)/.test(t)) types.push('Tutorial item', 'Franchise item');
  if (t === 'the godfather' || t === 'the matrix') types.push('Legendary item', 'OP item', 'Universal item');
  if (t === 'schindler\'s list' || t === 'jaws') types.push('Early-game legendary item');
  if (t === 'star wars') types.push('Early-game legendary item');
  if (t === 'the godfather part ii' || t === 'pulp fiction') types.push('Starter-Pack Legendary item');
  if (t === 'the return of the king') types.push('Legendary item', 'Generalist / Versatility item');
  if (t === 'seven samurai' || t === 'back to the future') types.push('OP item');
  if (t === 'the wolf of wall street') types.push('Core / Signature item', 'Film Bro item');
  if (t === 'almost famous' || t === 'forrest gump') types.push('Core / Signature item');
  if (t === 'the neverending story') types.push('Tutorial item', 'Psychedelic item');
  if (t === 'the shining') types.push('OP item', 'Horror item');
  if (t === 'love exposure') types.push('OP item', 'Attention Span booster');
  if (t === 'the tree of life') types.push('Cinematography booster');
  if (t === 'wedding crashers') types.push('Enlightenment trigger');
  if (t === '3 women' || t === 'persona') types.push('Rare / niche combo item', 'Psychedelic item');
  if (t === 'scenes from a marriage' || t === 'a woman under the influence') types.push('Legendary item', 'OP item');
  if (t === 'red sorghum') types.push('Rare Drop');
  if (t === 'the last detail') types.push('Rare Drop', 'Mid-Game item');
  if (t === 'suddenly, last summer') types.push('Rare Drop');
  if (t === 'steel magnolias') types.push('Mom item');
  if (t === 'dancer in the dark' || t === 'all that jazz') types.push('OP musical item');
  if (t === 'the graduate') types.push('Film History booster');
  if (t === 'the big lebowski') types.push('OP item', 'Shield item', 'Generalist / Versatility item');
  if (t === 'the dreamers') types.push('Rare Drop', 'Generalist / Versatility item');
  if (t === 'once around') types.push('Generalist / Versatility item');
  if (t === '2001: a space odyssey' || t === 'taxi driver') types.push('Legendary item', 'OP item');
  if (t === 'in the mood for love' || t === 'eyes wide shut' || t === 'the seventh seal' || t === 'andrei rublev' || t === 'mishima: a life in four chapters' || t === 'scenes from a marriage' || t === 'mulholland drive') types.push('Legendary item', 'OP item');
  if (directors.some(d => normTitle(d) === 'ridley scott') && t === 'blade runner') types.push('Self-Credit item', 'Nerd item');
  if (t === 'vertigo') types.push('Legendary item', 'BFI Mod item');
  if (t === 'sinners') types.push('DLC item (2025)', 'OP item', 'Future Legendary prediction');
  if (t === 'the wild robot') types.push('DLC item (2024)');
  if (t === 'the odyssey') types.push('DLC item (2026)');
  if (t === 'before i fall') types.push('DLC item (2017)', 'Rare Drop');
  if (t === 'the talented mr. ripley') types.push('Mid-Game item', 'Rare Drop');
  if (t === 'suddenly, last summer' || t === 'red sorghum' || t === 'the last detail' || t === 'quest for fire' || t === 'we need to talk about kevin') types.push('Rare Drop');
  if (t === 'the babadook') types.push('Common item', 'Edgelord item');
  if (t === 'i origins' || t === 'home alone' || t === 'willy wonka & the chocolate factory' || t === 'the dreamers' || t === 'the return of the king') types.push('Generalist / Versatility item');
  if (t === 'pulp fiction' || t === 'kill bill' || t === 'once upon a time in hollywood' || t === 'inglourious basterds') types.push('Custom-Crafting material');
  if (t === 'mean girls' || t === 'serial mom') types.push('Guilty Pleasure Shield');
  return { ...tagged, types: [...new Set(types)] };
}

function classify(tree, features) {
  while (Array.isArray(tree)) {
    const [feature, threshold, low, high] = tree;
    tree = features[feature] < threshold ? low : high;
  }
  return tree;
}

function traceClassification(tree, features) {
  const path = [];
  while (Array.isArray(tree)) {
    const [feature, threshold, low, high] = tree;
    const value = Number(features[feature]) || 0;
    const branch = value < threshold ? '<' : '>=';
    path.push({ feature, observed: value, branch, threshold });
    tree = value < threshold ? low : high;
  }
  return { value: tree, path };
}

const AUTEUR_DEEP_SET = new Set(canon.auteursDeep);
const AUTEUR_MAINSTREAM_SET = new Set(canon.auteursMainstream);
const FILM_BRO_SET = new Set(canon.filmBroDirectors);
const QUIRKY_DIRECTOR_SET = new Set(canon.quirkyDirectors);
const PIXAR_DIRECTOR_SET = new Set(canon.pixarDirectors);
const STARTER_PACK_SET = new Set(canon.starterPackTitles);
const PSYCHEDELIC_SET = new Set(canon.psychedelicTitles);
const PSYCHEDELIC_KEYWORDS = canon.psychedelicKeywords;
const RED_FLAG_SET = new Set(canon.redFlagTitles);
const EARLY_2000S_COMEDY_SET = new Set(canon.early2000sComedyTitles);
const COMFORT_SET = new Set(canon.comfortTitles);
const DAD_SET = new Set(canon.dadMovieTitles);
const MOM_SET = new Set(canon.momMovieTitles);
const MILLENNIAL_SET = new Set(canon.millennialTitles);
const ZOOMER_SET = new Set(canon.zoomerTitles);
const BOOMER_SET = new Set(canon.boomerTitles);
const HANGOUT_SET = new Set(canon.hangoutTitles || []);
const EDGELORD_SET = new Set(canon.edgelordTitles || []);
const VIDEO_GAME_ZOOMER_SET = new Set(canon.videoGameZoomerTitles || []);
const JOCK_SET = new Set(canon.jockTitles || []);
const PREQUEL_SET = new Set(canon.prequelTitles || []);
const FAMILY_ANIMATION_SET = new Set(canon.familyAnimationCompanies || []);
const INDIE_STUDIO_SET = new Set(canon.indieStudios || []);
const MODERN_CANON_SET = new Set(canon.modernCanonDirectors || []);
const EPIC_KEYWORDS = canon.epicKeywords || [];
const TECH_KEYWORDS = canon.techKeywords || [];
const HISTORY_KEYWORDS = canon.historyBiopicKeywords || [];

const DEFAULT_MODEL = modelConfig;

function normTitle(t) {
  return String(t || '').toLowerCase().trim();
}

function clamp(val, min = 0, max = 100) {
  return Math.max(min, Math.min(max, Math.round(val)));
}

function getMovieId(m) {
  return Number(m.tmdb_id || m.id || 0);
}

function getRegistryItem(m) {
  return itemsRegistry[String(getMovieId(m))] || null;
}

function getMovieYear(m) {
  return Number(m.release_year || (m.release_date ? m.release_date.slice(0, 4) : 0)) || 0;
}

function getMovieDirectors(m) {
  if (Array.isArray(m.directors)) return m.directors;
  if (m.credits && Array.isArray(m.credits.crew)) {
    return m.credits.crew.filter(c => c.job === 'Director').map(c => c.name);
  }
  return [];
}

function getMovieWriters(m) {
  if (Array.isArray(m.writers)) return m.writers;
  if (m.credits && Array.isArray(m.credits.crew)) {
    return m.credits.crew.filter(c => c.job === 'Writer' || c.job === 'Screenplay').map(c => c.name);
  }
  return [];
}

function getMovieCast(m) {
  if (Array.isArray(m.cast)) return m.cast;
  if (m.credits && Array.isArray(m.credits.cast)) {
    return m.credits.cast.slice(0, 5).map(c => c.name);
  }
  return [];
}

function getMovieCompanies(m) {
  if (Array.isArray(m.production_companies)) {
    return m.production_companies.map(c => (typeof c === 'string' ? c : c.name)).filter(Boolean);
  }
  return [];
}

function getMovieKeywords(m) {
  if (Array.isArray(m.keywords)) return m.keywords.map(k => String(k).toLowerCase());
  if (m.keywords && Array.isArray(m.keywords.keywords)) {
    return m.keywords.keywords.map(k => String(k.name).toLowerCase());
  }
  return [];
}

function getMovieGenres(m) {
  if (!Array.isArray(m.genres)) return [];
  return m.genres.map(g => (typeof g === 'string' ? g : g.name)).filter(Boolean);
}

function getMovieCountries(m) {
  if (Array.isArray(m.countries)) return m.countries;
  if (Array.isArray(m.production_countries)) {
    return m.production_countries.map(c => c.iso_3166_1).filter(Boolean);
  }
  return [];
}

function isDeepAuteur(directorName) {
  return AUTEUR_DEEP_SET.has(normTitle(directorName));
}

function isAnyAuteur(directorName) {
  const n = normTitle(directorName);
  return AUTEUR_DEEP_SET.has(n) || AUTEUR_MAINSTREAM_SET.has(n);
}

function isPsychedelicMovie(m) {
  const reg = getRegistryItem(m);
  if (reg && reg.types.includes('Psychedelic item')) return true;
  const t = normTitle(m.title);
  if (PSYCHEDELIC_SET.has(t)) return true;
  const vc = Number(m.vote_count) || 0;
  if ((m.belongs_to_collection && vc > 10000) || vc > 100000) return false;
  const kws = getMovieKeywords(m);
  const strong = ['surrealism', 'psychedelic', 'hallucination', 'avant-garde', 'dream sequence'];
  const hits = strong.filter(pk => kws.some(k => k.includes(pk))).length;
  return hits >= 2;
}

function isArthouseMovie(m) {
  const reg = getRegistryItem(m);
  if (reg && (reg.types.includes('Arthouse item') || reg.types.includes('Cinephile item'))) return true;
  const dirs = getMovieDirectors(m);
  const hasDeep = dirs.some(isDeepAuteur);
  const vc = Number(m.vote_count) || 0;
  const va = Number(m.vote_average ?? m.rating) || 0;
  const lang = m.original_language || 'en';
  const year = getMovieYear(m);
  if (hasDeep && (vc < 6500 || year < 1975 || lang !== 'en')) return true;
  if (vc > 0 && vc < 2500 && va >= 6.8) return true;
  if (lang !== 'en' && vc < 6500 && va >= 7.0) return true;
  return false;
}

function isFamilyAnimationMovie(m) {
  const dirs = getMovieDirectors(m);
  const comps = getMovieCompanies(m).map(normTitle);
  const t = normTitle(m.title);
  const pixarTitles = ['toy story', 'ratatouille', 'wall-e', 'up', 'coco', 'inside out', 'finding nemo', 'the incredibles', 'monsters, inc.', 'soul', 'turning red', 'luca'];
  return (
    dirs.some(d => PIXAR_DIRECTOR_SET.has(normTitle(d))) ||
    comps.some(c => FAMILY_ANIMATION_SET.has(c)) ||
    pixarTitles.some(pt => t.startsWith(pt))
  );
}

function deriveItemTypesAndBoosts(m, currentYear) {
  const reg = getRegistryItem(m);
  const sourceTags = sourceTagsFor(m);
  const types = [...(reg?.types || []), ...(sourceTags.types || [])];
  const year = getMovieYear(m);
  const lang = m.original_language || 'en';
  const vc = Number(m.vote_count) || 0;
  const va = Number(m.vote_average ?? m.rating) || 0;
  const genres = getMovieGenres(m);
  const dirs = getMovieDirectors(m);
  const titleL = normTitle(m.title);

  if (year > 0 && year < 1975 && !types.some(t => t.startsWith('Old Head'))) {
    const dec = Math.floor(year / 10) * 10;
    types.push(`Old Head item (${dec}s)`);
  }
  if (isArthouseMovie(m)) types.push('Arthouse item');
  if (dirs.some(isDeepAuteur)) types.push('Cinephile item');
  if (isPsychedelicMovie(m)) types.push('Psychedelic item');
  if (dirs.some(d => FILM_BRO_SET.has(normTitle(d)))) types.push('Film Bro item');
  if (COMFORT_SET.has(titleL)) types.push('Comfort item');
  if (DAD_SET.has(titleL)) types.push('Dad item');
  if (MOM_SET.has(titleL)) types.push('Mom item');
  if (EDGELORD_SET.has(titleL)) types.push('Edgelord item');
  if (HANGOUT_SET.has(titleL)) types.push('Hangout item');
  if (dirs.some(d => QUIRKY_DIRECTOR_SET.has(normTitle(d)))) types.push('Quirky item');
  if (STARTER_PACK_SET.has(titleL)) types.push('Starter Pack item');
  if (m.belongs_to_collection) types.push('Franchise item');
  if (genres.includes('Animation')) {
    types.push(lang === 'en' ? 'Animation item (American)' : 'Animation item (International)');
  }
  if (genres.includes('Science Fiction') || genres.includes('Fantasy')) types.push('Nerd item');
  if (genres.includes('Horror')) types.push('Horror item');
  if (genres.includes('Comedy')) types.push('Comedy item');
  if (genres.includes('Action')) types.push('Action item');
  if (genres.includes('History')) types.push('History item');
  if (reg?.rareDrop || sourceTags.rareDrop || (vc > 0 && vc < 1200 && va >= 7.7)) types.push('Rare Drop');

  const uniqueTypes = [...new Set(types)];
  let boostsLine = null;
  if (reg && reg.statBoosts && Object.keys(reg.statBoosts).length > 0) {
    boostsLine = 'Boosts: ' + Object.entries(reg.statBoosts).map(([k, v]) => `${k} (+${v})`).join(', ');
  } else if (reg && reg.shieldsAgainst && reg.shieldsAgainst.length > 0) {
    boostsLine = `Shields against: ${reg.shieldsAgainst.join(', ')}`;
  } else if (reg && reg.note) {
    boostsLine = reg.note;
  }

  return {
    itemTypes: uniqueTypes,
    boostsLine,
    quoteSpam: Boolean(reg?.quoteSpam),
    universal: Boolean(reg?.universal),
    wildCard: Boolean(reg?.wildCard || sourceTags.wildCard),
    shieldsAgainst: reg?.shieldsAgainst || []
  };
}

function extractFeatures(movies) {
  const n = movies.length || 1;
  const years = movies.map(getMovieYear).filter(y => y > 1880);
  const oldestYear = years.length ? Math.min(...years) : 2000;
  const newestYear = years.length ? Math.max(...years) : 2000;
  const yearSpread = years.length > 1 ? newestYear - oldestYear : 0;

  const decades = new Set(years.map(y => Math.floor(y / 10) * 10));
  const decadeCounts = {};
  const genres = new Set();
  const countries = new Set();
  const directors = new Set();
  const collectionCounts = {};
  const collectionNames = {};
  const directorCounts = {};
  const directorDisplay = {};
  const actorCounts = {};
  const actorDisplay = {};
  const companyCounts = {};
  const companyDisplay = {};
  const genreMovieCounts = {};
  const keywordCounts = {};
  const personMovieCredits = {};

  let deepAuteurCount = 0;
  let anyAuteurCount = 0;
  let filmBroCount = 0;
  const modernCanonDirectorsMatched = new Set();
  let pre1990Count = 0;
  let pre1980Count = 0;
  let pre1975Count = 0;
  let pre1970Count = 0;
  let pre1960Count = 0;
  let post2000Count = 0;
  let midEraCount = 0; // 1970..1999
  let fiftiesCount = 0;
  let recent8YrCount = 0;
  let nonEnglishCount = 0;
  let longRuntimeCount = 0;
  let psychedelicCount = 0;
  let arthouseCount = 0;
  let starterPackCount = 0;
  let redFlagCount = 0;
  let early2000sComedyCount = 0;
  let comfortCount = 0;
  let strictComfortCount = 0;
  let dadCount = 0;
  let momCount = 0;
  let millennialCount = 0;
  let zoomerCount = 0;
  let boomerCount = 0;
  let wesAndersonCount = 0;
  let familyAnimCount = 0;
  let quirkyDirCount = 0;
  let franchiseCount = 0;
  let animationCount = 0;
  let americanAnimationCount = 0;
  let comedyCount = 0;
  let horrorCount = 0;
  let actionCount = 0;
  let scifiFantasyCount = 0;
  let biopicCount = 0;
  let epicCount = 0;
  let techCount = 0;
  let historyCount = 0;
  let hangoutCount = 0;
  let gothicCount = 0;
  let edgelordCount = 0;
  let videoGameZoomerCount = 0;
  let jockCount = 0;
  let universalCount = 0;
  let wildCardCount = 0;
  let prequelCount = 0;
  let starWarsCount = 0;
  let starTrekCount = 0;
  let familyCount = 0;
  let prestigeAnchorCount = 0;
  let hasPretentiousShieldItem = false;

  let obscuritySum = 0;
  let mainstreamSum = 0;
  let voteAvgSum = 0;
  let runtimeSum = 0;
  let runtimeValidCount = 0;

  const currentYear = new Date().getFullYear();
  const rareDrops = [];
  const quoteSpamItems = [];
  const universalItems = [];

  const perMovie = movies.map((m, idx) => {
    const reg = getRegistryItem(m);
    const sourceTags = sourceTagsFor(m);
    const titleL = normTitle(m.title);
    const year = getMovieYear(m);
    const vc = Math.max(1, Number(m.vote_count) || 1000);
    const va = Number(m.vote_average ?? m.rating) || 0;
    const rt = Number(m.runtime) || 0;
    const lang = m.original_language || (m.is_foreign ? 'xx' : 'en');
    const mGenres = getMovieGenres(m);
    const mDirs = getMovieDirectors(m);
    const mWriters = getMovieWriters(m);
    const mCast = getMovieCast(m);
    const mComps = getMovieCompanies(m);
    const mCountries = getMovieCountries(m);
    const mKws = getMovieKeywords(m);
    const colId = m.belongs_to_collection?.id || null;
    const colName = m.belongs_to_collection?.name || null;

    if (year > 1880) {
      const dec = Math.floor(year / 10) * 10;
      decadeCounts[dec] = (decadeCounts[dec] || 0) + 1;
    }

    if (colId) {
      collectionCounts[colId] = (collectionCounts[colId] || 0) + 1;
      if (colName) collectionNames[colId] = colName.replace(/\s+Collection$/i, '');
      franchiseCount++;
    }

    mGenres.forEach(g => {
      genres.add(g);
      genreMovieCounts[g] = (genreMovieCounts[g] || 0) + 1;
    });
    mCountries.forEach(c => countries.add(c));
    mKws.forEach(k => {
      keywordCounts[k] = (keywordCounts[k] || 0) + 1;
    });

    mDirs.forEach(d => {
      const dl = normTitle(d);
      directors.add(dl);
      directorCounts[dl] = (directorCounts[dl] || 0) + 1;
      directorDisplay[dl] = d;
      if (MODERN_CANON_SET.has(dl)) modernCanonDirectorsMatched.add(d);
      personMovieCredits[dl] = personMovieCredits[dl] || new Set();
      personMovieCredits[dl].add(idx);
    });

    mWriters.forEach(w => {
      const wl = normTitle(w);
      personMovieCredits[wl] = personMovieCredits[wl] || new Set();
      personMovieCredits[wl].add(idx);
    });

    mCast.forEach(a => {
      const al = normTitle(a);
      actorCounts[al] = (actorCounts[al] || 0) + 1;
      actorDisplay[al] = a;
      personMovieCredits[al] = personMovieCredits[al] || new Set();
      personMovieCredits[al].add(idx);
    });

    mComps.forEach(c => {
      const cl = normTitle(c);
      companyCounts[cl] = (companyCounts[cl] || 0) + 1;
      companyDisplay[cl] = c;
    });

    const hasDeep = mDirs.some(isDeepAuteur);
    const hasAny = mDirs.some(isAnyAuteur);
    if (hasDeep) deepAuteurCount++;
    if (hasAny) anyAuteurCount++;
    if (mDirs.some(d => FILM_BRO_SET.has(normTitle(d))) || reg?.types?.includes('Film Bro item') || sourceTags.types?.includes('Film Bro item')) filmBroCount++;
    if (mDirs.some(d => normTitle(d) === 'wes anderson')) wesAndersonCount++;
    const isFamAnim = isFamilyAnimationMovie(m);
    if (isFamAnim) familyAnimCount++;
    if (mDirs.some(d => QUIRKY_DIRECTOR_SET.has(normTitle(d)))) quirkyDirCount++;

    if (year > 0 && year < 1990) pre1990Count++;
    if (year > 0 && year <= 1980) pre1980Count++;
    if (year > 0 && year < 1975) pre1975Count++;
    if (year > 0 && year < 1970) pre1970Count++;
    if (year > 0 && year < 1960) pre1960Count++;
    if (year >= 1970 && year <= 1999) midEraCount++;
    if (year >= 2000) post2000Count++;
    if (year >= 1950 && year <= 1959) fiftiesCount++;
    if (year >= currentYear - 8) recent8YrCount++;
    if (lang !== 'en') nonEnglishCount++;
    if (rt >= 170) longRuntimeCount++;
    if (rt > 0) { runtimeSum += rt; runtimeValidCount++; }

    const psych = isPsychedelicMovie(m);
    if (psych) psychedelicCount++;
    const art = isArthouseMovie(m);
    if (art) arthouseCount++;
    if (STARTER_PACK_SET.has(titleL)) starterPackCount++;
    if (RED_FLAG_SET.has(titleL)) redFlagCount++;
    if (EARLY_2000S_COMEDY_SET.has(titleL)) early2000sComedyCount++;
    if (COMFORT_SET.has(titleL) || reg?.types?.includes('Comfort item')) {
      comfortCount++;
      if (!art && !hasDeep) strictComfortCount++;
    }
    if (DAD_SET.has(titleL) || reg?.types?.includes('Dad item')) dadCount++;
    if (MOM_SET.has(titleL) || reg?.types?.includes('Mom item')) momCount++;
    if (MILLENNIAL_SET.has(titleL)) millennialCount++;
    if (ZOOMER_SET.has(titleL)) zoomerCount++;
    if (BOOMER_SET.has(titleL)) boomerCount++;
    if (HANGOUT_SET.has(titleL) || reg?.types?.includes('Hangout item')) hangoutCount++;
    if (reg?.types?.includes('Gothic item')) gothicCount++;
    if (EDGELORD_SET.has(titleL) || reg?.types?.includes('Edgelord item')) edgelordCount++;
    if (VIDEO_GAME_ZOOMER_SET.has(titleL)) videoGameZoomerCount++;
    if (JOCK_SET.has(titleL)) jockCount++;

    // Strict Universal Beloved Classic: ONLY from registry universal===true
    if (reg?.universal) {
      universalCount++;
      universalItems.push(m.title);
    }
    if (reg?.wildCard || sourceTags.wildCard) wildCardCount++;
    if (reg?.shieldsAgainst?.includes('Pretentious Attack')) hasPretentiousShieldItem = true;
    if (reg?.quoteSpam) quoteSpamItems.push(m.title);

    if (PREQUEL_SET.has(titleL)) prequelCount++;
    if (titleL.includes('star wars') || titleL.includes('return of the jedi') || titleL.includes('empire strikes back') || titleL === 'fanboys') starWarsCount++;
    if (titleL.includes('star trek')) starTrekCount++;
    if (mGenres.includes('Family') || mGenres.includes('Animation')) familyCount++;

    if (va >= 7.8 && vc >= 5000 && (year < 1980 || hasAny)) {
      prestigeAnchorCount++;
    }

    // Strict Rare Drop: curated in items.json OR (vote_count < 1200 AND vote_average >= 7.7)
    if (reg?.rareDrop) {
      rareDrops.push({ title: m.title, reason: reg.note || 'Curated rare deep-cut item.' });
    } else if (vc > 0 && vc < 1200 && va >= 7.7) {
      rareDrops.push({ title: m.title, reason: `High acclaim (${va.toFixed(1)}) with under 1,200 TMDB votes.` });
    }

    const isEpic = mGenres.includes('War') || mGenres.includes('History') || mKws.some(k => EPIC_KEYWORDS.some(ek => k.includes(ek)));
    if (isEpic) epicCount++;
    const isTech = mKws.some(k => TECH_KEYWORDS.some(tk => k.includes(tk)));
    if (isTech) techCount++;
    const isHist = mGenres.includes('History') || mKws.some(k => HISTORY_KEYWORDS.some(hk => k.includes(hk)));
    if (isHist) historyCount++;

    if (mGenres.includes('Animation')) {
      animationCount++;
      if (mCountries.includes('US') && lang === 'en') americanAnimationCount++;
    }
    if (mGenres.includes('Comedy')) comedyCount++;
    if (mGenres.includes('Horror')) horrorCount++;
    if (mGenres.includes('Action')) actionCount++;
    if (mGenres.includes('Science Fiction') || mGenres.includes('Fantasy')) scifiFantasyCount++;
    if (mGenres.includes('History') || mKws.some(k => k.includes('biography') || k.includes('biopic'))) biopicCount++;

    const logVc = Math.log10(vc);
    let obsc = Math.max(0, Math.min(1, (4.55 - logVc) / 2.25));
    if (year >= currentYear - 2) {
      obsc = Math.min(obsc, 0.15);
    }
    obscuritySum += obsc;

    const highVc = Math.max(0, Math.min(1, (logVc - 3.6) / 0.9));
    const main = highVc * 0.72 + (colId ? 0.28 : 0);
    mainstreamSum += main;

    voteAvgSum += va;

    const derived = deriveItemTypesAndBoosts(m, currentYear);
    return {
      title: m.title, titleL, year, vc, va, rt, lang, hasDeep, hasAny, psych, art, colId,
      mDirs, mGenres, isFamAnim, reg, ...derived
    };
  });

  const ratings = perMovie.map(p => p.va).filter(v => v > 0);
  const ratingSpan = ratings.length > 1 ? Math.max(...ratings) - Math.min(...ratings) : 0;
  const maxCollectionCount = Math.max(0, ...Object.values(collectionCounts));
  const maxDirectorCount = Math.max(0, ...Object.values(directorCounts));
  const maxSharedGenreCount = Math.max(0, ...Object.values(genreMovieCounts));

  // These supporting roles are documented in the supplied reference but omitted
  // from the five cast members retained in the movie snapshots.
  const goldblumCredits = new Set([402431, 3121, 120467]);
  const hasSelfCreditOverlap = movies.filter(m => goldblumCredits.has(getMovieId(m))).length >= 3 || Object.values(personMovieCredits).some(set => set.size >= 2);
  const hasArrogantSelfCredit = hasSelfCreditOverlap && prestigeAnchorCount === 0 && maxDirectorCount < 2;

  const isBrainRot =
    movies.length === 4 &&
    perMovie.every(p => p.va > 0 && p.va < 6.0 && !p.art) &&
    (voteAvgSum / 4) < 5.3;

  const hasDir = (substr) => perMovie.some(p => p.mDirs.some(d => normTitle(d).includes(substr)));
  const hasTitle = (t) => perMovie.some(p => p.titleL === t);

  const hasGodfather = hasTitle('the godfather') || hasTitle('the godfather part ii');
  const hasBTTF = hasTitle('back to the future');
  const hasParisTexas = hasTitle('paris, texas');
  const hasSevenSamurai = hasTitle('seven samurai');
  const hasGraduate = hasTitle('the graduate');

  // Dynamic Perks Generation with explicit "unlockedBy"
  const perks = [];

  for (const [dl, count] of Object.entries(directorCounts)) {
    const dName = directorDisplay[dl];
    if (count >= 3) {
      perks.push({
        id: `director_devotee_${dl}`,
        name: `${dName} Devotee`,
        unlockedBy: `${count} films directed by ${dName}`,
        description: `Three or more films directed by ${dName} equipped in one loadout.`
      });
    } else if (count === 2) {
      perks.push({
        id: `director_fanboy_${dl}`,
        name: `${dName} Fanboy`,
        unlockedBy: `2 films directed by ${dName}`,
        description: `Two films by ${dName} paired together for focused auteur synergy.`
      });
    }
  }

  for (const [al, count] of Object.entries(actorCounts)) {
    if (count >= 2) {
      const aName = actorDisplay[al];
      perks.push({
        id: `actor_stan_${al}`,
        name: `${aName} Stan`,
        unlockedBy: `${aName} in top-billed cast across ${count} films`,
        description: `${aName} appears in a top-billed cast slot across ${count} films.`
      });
    }
  }

  for (const [cl, count] of Object.entries(companyCounts)) {
  // Studio Loyalist and Actor Stan removed (not in source system)
  }

  for (const [colId, count] of Object.entries(collectionCounts)) {
    if (count >= 2 && collectionNames[colId]) {
      perks.push({
        id: `collection_loyalist_${colId}`,
        name: `${collectionNames[colId]} Loyalist`,
        unlockedBy: `${count} films in the ${collectionNames[colId]} collection`,
        description: `${count} entries from the ${collectionNames[colId]} series equipped.`
      });
    }
  }

  if (hasDir('villeneuve') && hasDir('nolan') && hasDir('tarantino')) {
    const names = 'Villeneuve, Nolan, Tarantino';
    perks.push({
      id: 'auteur_trifecta',
      name: 'Film Bro Trifecta',
      unlockedBy: `3 modern-canon directors (${names})`,
      description: `Three distinct modern-canon directors equipped: ${names}.`
    });
  }

  if (hasTitle('the social network') && hasTitle('oppenheimer')) {
    perks.push({
      id: 'server_combo_tech_history',
      name: 'Server Combo: Tech Bro and History Nerd',
      unlockedBy: 'The Social Network + Oppenheimer',
      description: 'Pairs modern tech/science ambition with historical-scale drama.'
    });
  }

  const wesPixar = wesAndersonCount > 0 && movies.some(m => getMovieCompanies(m).some(company => /pixar/i.test(company)));
  if (wesPixar) {
    perks.push({
      id: 'quirky_unlock',
      name: 'Quirky Unlock',
      unlockedBy: 'Wes Anderson + Pixar',
      description: 'Offbeat auteur sensibility paired with family animation craft.'
    });
  }

  if (epicCount >= 2) {
    const isMaximus = hasTitle('gladiator') && hasTitle('troy');
    perks.push({
      id: 'epic_era_subclass',
      name: isMaximus ? 'Epic Era Subclass: Maximus Mentality' : 'Epic Era Subclass',
      unlockedBy: isMaximus ? 'Gladiator + Troy' : `${epicCount} historical/war epic films`,
      description: isMaximus
        ? 'Gladiator + Troy equipped. Pure sword-and-sandal resolve.'
        : 'Two or more historical/war epics locking down grand-scale spectacle.'
    });
  }

  // Special Pairs
  const specialPairs = [];
  if (hasTitle('vertigo') && starterPackCount >= 2) specialPairs.push('BFI Sight & Sound Mod: Vertigo modifies the IMDb starter pack.');
  if (hasTitle('forrest gump') && hasTitle('interview with the vampire')) specialPairs.push('Forrest Gump + Interview with the Vampire: Boomer Nostalgia and Fantasy.');
  if (hasTitle('the tree of life')) specialPairs.push('The Tree of Life: max Cinematography.');
  if (hasTitle('sinners')) specialPairs.push('Sinners: Music Appreciation boost (2025 DLC).');
  if (hasTitle('school of rock') || hasTitle('the school of rock')) specialPairs.push('School of Rock: Rock Appreciation and Theory.');
  if (hasTitle('rudy') && hasTitle('bull durham')) specialPairs.push('Rudy + Bull Durham defend against the Theater Kid Attack.');
  if (hasTitle('oppenheimer') && hasTitle('the prestige')) specialPairs.push('Oppenheimer + The Prestige: Nolan Fanboy perks.');
  if (hasTitle('the social network') && hasTitle('oppenheimer')) specialPairs.push('Mark Zuckerberg / J. Robert Oppenheimer Combo.');

  if (hasTitle('gladiator') && hasTitle('troy')) {
    specialPairs.push('Swords and Sandals Bro: Gladiator + Troy unlock Maximus Mentality and the Achilles move set.');
  }
  if (wesPixar) specialPairs.push('Wes Anderson + Pixar unlocks Quirky.');
  if (hasTitle('dancer in the dark') && hasTitle('all that jazz')) specialPairs.push('Art Mom unlocks the interview ability.');
  if (hasTitle('the babadook')) specialPairs.push('The Babadook is the starting item for a Level 1 Edgelord.');
  if (hasTitle('jaws') && hasTitle('old yeller')) {
    specialPairs.push('Jaws + Old Yeller: tearjerker combo');
  }
  if (hasTitle('akira') && hasTitle('rounders')) {
    specialPairs.push('Akira + Rounders: counters Not Enough Explosions For You');
  }
  if (perMovie.some(m => /^(dekalog|decalogue)(?: |$)/.test(m.titleL)) && hasTitle('flubber')) {
    specialPairs.push('Dekalog + Flubber: high-contrast quirky combo');
  }
  if (hasTitle('steel magnolias') && hasTitle('the shining') && hasTitle('get out')) {
    specialPairs.push('Steel Magnolias + The Shining + Get Out: horror and romance combo');
  }
  if (hasTitle('3 women') && hasTitle('persona')) {
    specialPairs.push('3 Women + Persona: dual psychedelic pair');
  }
  if (hasTitle('the big lebowski') && hasTitle('clueless')) {
    specialPairs.push('The Big Lebowski + Clueless: 90s comedy combo');
  }
  if (hasTitle('scarface')) {
    perks.push({
      id: 'frat_bro_unlock',
      name: 'Level 2 Frat Bro Perks',
      unlockedBy: 'Scarface equipped',
      description: 'Unlocks Frat Bro synergy for party and crime-drama lobbies.'
    });
  }

  const threeCinephilesBeside = predicate => movies.some((movie, index) =>
    predicate(movie) && movies.filter((other, slot) => slot !== index &&
      (isArthouseMovie(other) || getMovieDirectors(other).some(isDeepAuteur))).length === 3);
  const hasGuiltyPleasureShield = threeCinephilesBeside(movie =>
    ['mean girls', 'serial mom'].includes(normTitle(movie.title)));
  const hasClassicShield = threeCinephilesBeside(movie => normTitle(movie.title) === 'the godfather');

  if (hasGuiltyPleasureShield) {
    perks.push({
      id: 'guilty_pleasure_shield',
      name: 'Guilty Pleasure Shield',
      unlockedBy: '3 cinephile films + Mean Girls or Serial Mom',
      description: 'High-craft picks armored by an unapologetic crowd-pleaser.'
    });
  }

  const hasEnlightenment = threeCinephilesBeside(movie => EARLY_2000S_COMEDY_SET.has(normTitle(movie.title)));
  if (hasEnlightenment) {
    perks.push({
      id: 'enlightenment',
      name: 'Enlightenment',
      unlockedBy: '3+ arthouse films + early-2000s comedy',
      description: 'Three arthouse titans balanced by an early-2000s comedy masterpiece.'
    });
  }

  const starterTitles = perMovie.filter(m => STARTER_PACK_SET.has(m.titleL)).map(m => m.title);
  const wildCardSlot = perMovie.find((candidate, index) => candidate.reg?.wildCard &&
    perMovie.filter((other, slot) => slot !== index && STARTER_PACK_SET.has(other.titleL)).length === 3);
  const hasImdbWildCard = Boolean(wildCardSlot);
  const fixedStarterSlots = perMovie.filter(m => m !== wildCardSlot);
  const franchiseStarterPack = hasImdbWildCard && fixedStarterSlots.some((m, i) =>
    m.colId && fixedStarterSlots.some((other, j) => j !== i && other.colId === m.colId));

  if (hasImdbWildCard) {
    perks.push({
      id: 'imdb_wild_card',
      name: 'IMDb Wild Card',
      unlockedBy: starterTitles.join(', ') + ' + Wild Card pool film: ' + wildCardSlot.title,
      description: 'Crowd-consensus staples paired with a classic wild card (+1 Tier boost).'
    });
  }

  if (universalCount >= 1) {
    perks.push({
      id: 'universal_classic_shield',
      name: 'Universal Beloved Classic',
      unlockedBy: `${universalItems[0]} (Universal Plug-and-Play)`,
      description: hasGodfather
        ? 'The Godfather anchors your defense. Secret boss weakness: Peter Griffin.'
        : `${universalItems[0]} provides near-universal cross-faction defense.`
    });
  }

  if (prequelCount >= 1) {
    perks.push({
      id: 'prequel_apologist',
      name: 'Prequel Apologist',
      unlockedBy: 'Prequel trilogy installment equipped',
      description: 'Raises Millennial/Gen Z approval, lowers Gen X/Boomer approval (Old Heads hit harder).'
    });
  }

  const allInOneEra = decades.size === 1;
  const allInOneGenre = maxSharedGenreCount === 4 && genres.size <= 2;
  const allInOneFranchise = maxCollectionCount === 4;
  const allInOneDirector = maxDirectorCount === 4;
  const isAllInStatDump = allInOneEra || allInOneGenre || allInOneFranchise || allInOneDirector;

  // Redundancy check: same collection, same director in 3+ slots, or 3+ shared subject keywords (unless special pair)
  const sharedKeyword3 = Object.values(keywordCounts).some(c => c >= 3);
  const isRedundant =
    maxCollectionCount >= 3 ||
    maxDirectorCount >= 3 ||
    (sharedKeyword3 && !(hasTitle('jaws') && hasTitle('old yeller')));

  let singleDecade = null;
  if (allInOneEra && years.length > 0) {
    singleDecade = Math.floor(years[0] / 10) * 10;
  }

  return {
    n,
    perMovie,
    obscurityAvg: obscuritySum / n,
    mainstreamAvg: mainstreamSum / n,
    avgRating: voteAvgSum / n,
    avgRuntime: runtimeValidCount ? runtimeSum / runtimeValidCount : 110,
    ratingSpan,
    yearSpread,
    oldestYear,
    newestYear,
    decadeCount: decades.size,
    decadeCounts,
    singleDecade,
    genreCount: genres.size,
    genreMovieCounts,
    countryCount: countries.size,
    directorCount: directors.size,
    deepAuteurCount,
    anyAuteurCount,
    filmBroCount,
    pre1990Count,
    pre1980Count,
    pre1975Count,
    pre1970Count,
    pre1960Count,
    midEraCount,
    post2000Count,
    fiftiesCount,
    recent8YrCount,
    nonEnglishCount,
    longRuntimeCount,
    psychedelicCount,
    arthouseCount,
    starterPackCount,
    starterTitles,
    hasImdbWildCard,
    franchiseStarterPack,
    redFlagCount,
    early2000sComedyCount,
    comfortCount,
    strictComfortCount,
    dadCount,
    momCount,
    millennialCount,
    zoomerCount,
    boomerCount,
    wesAndersonCount,
    familyAnimCount,
    quirkyDirCount,
    franchiseCount,
    maxCollectionCount,
    maxDirectorCount,
    animationCount,
    americanAnimationCount,
    comedyCount,
    horrorCount,
    actionCount,
    scifiFantasyCount,
    biopicCount,
    epicCount,
    techCount,
    historyCount,
    hangoutCount,
    gothicCount,
    edgelordCount,
    videoGameZoomerCount,
    jockCount,
    universalCount,
    universalItems,
    wildCardCount,
    prequelCount,
    starWarsCount,
    starTrekCount,
    familyCount,
    prestigeAnchorCount,
    goldblumCount: movies.filter(m => goldblumCredits.has(getMovieId(m))).length,
    hasSelfCreditOverlap,
    hasArrogantSelfCredit,
    hasPretentiousShieldItem,
    isAllInStatDump,
    isRedundant,
    allInOneEra,
    allInOneGenre,
    allInOneFranchise,
    allInOneDirector,
    hasBTTF,
    hasParisTexas,
    hasGodfather,
    hasSevenSamurai,
    hasGraduate,
    hasWolfOfWallStreet: hasTitle('the wolf of wall street'),
    hasFightClubAndMarty: hasTitle('fight club') && hasTitle('marty supreme'),
    hasChinatown: hasTitle('chinatown'),
    wesPixar,
    hasClassicShield,
    hasDekalogFlubber: hasTitle('dekalog') && hasTitle('flubber'),
    hasArtMomPair: hasTitle('dancer in the dark') && hasTitle('all that jazz'),
    hasBabadook: hasTitle('the babadook'),
    hasAkiraRounders: hasTitle('akira') && hasTitle('rounders'),
    hasJockDefense: hasTitle('rudy') && hasTitle('bull durham'),
    hasSocialAndOppenheimer: hasTitle('the social network') && hasTitle('oppenheimer'),
    isBrainRot,
    hasGuiltyPleasureShield,
    hasEnlightenment,
    rareDrops,
    quoteSpamItems,
    specialPairs,
    perks
  };
}

function computeTasteDepthBreakdown(f, weights = DEFAULT_MODEL.weights) {
  if (f.isBrainRot) return [{ label: 'Unironic Brain Rot bonus', points: 100, note: 'The source rule sets this build to 100 Happiness and 0 Film Criticism.' }];
  const obsc = f.obscurityAvg * weights.obscurity;
  const auteurRatio = Math.min(1, (f.deepAuteurCount * 1.0 + (f.anyAuteurCount - f.deepAuteurCount) * 0.5) / 3.2);
  const auteur = auteurRatio * weights.auteur;
  const era = Math.min(1, (f.pre1980Count * 0.65 + f.pre1960Count * 0.35 + f.pre1990Count * 0.22) / 3) * weights.era;
  const intl = (f.nonEnglishCount / f.n) * weights.international;
  const psych = Math.min(1, f.psychedelicCount / 2.5) * weights.psychedelic;
  const attn = Math.min(1, f.longRuntimeCount / 2) * weights.attention;

  const starterPenalty = (f.starterPackCount / f.n) * 0.22;
  const filmBroStarter = (f.filmBroCount >= 2 && f.deepAuteurCount === 0 && f.nonEnglishCount === 0) ? 0.22 : 0;
  const penalty = Math.min(1, f.mainstreamAvg + starterPenalty + filmBroStarter) * weights.mainstreamPenalty;
  return [
    { label: 'Starting depth', points: 18, note: 'Every loadout starts from the same baseline.' },
    { label: 'Obscurity', points: obsc, note: `${Math.round(f.obscurityAvg * 100)}% average obscurity × ${weights.obscurity} weight.` },
    { label: 'Auteur depth', points: auteur, note: `${f.deepAuteurCount} deep-canon and ${Math.max(0, f.anyAuteurCount - f.deepAuteurCount)} other auteur-linked films.` },
    { label: 'Era depth', points: era, note: `${f.pre1980Count} pre-1980, ${f.pre1960Count} pre-1960, and ${f.pre1990Count} pre-1990 films.` },
    { label: 'International reach', points: intl, note: `${f.nonEnglishCount} non-English films out of ${f.n}.` },
    { label: 'Psychedelic depth', points: psych, note: `${f.psychedelicCount} psychedelic or surreal items.` },
    { label: 'Epic runtime', points: attn, note: `${f.longRuntimeCount} films with runtimes of at least 170 minutes.` },
    { label: 'Popularity and starter penalty', points: -penalty, note: 'Mainstream popularity, starter-pack concentration, and the qualifying Film Bro penalty reduce depth.' }
  ];
}

function computeTasteDepthScore(f, weights = DEFAULT_MODEL.weights) {
  const total = computeTasteDepthBreakdown(f, weights).reduce((sum, part) => sum + part.points, 0);
  return clamp(total, 0, 100);
}

function scoreToLevel(score, thresholds = DEFAULT_MODEL.levelThresholds) {
  let lvl = 1;
  for (let i = 0; i < thresholds.length; i++) {
    if (score >= thresholds[i]) lvl = i + 2;
  }
  return Math.min(9, Math.max(1, lvl));
}

// Whitelisted enemy factions ONLY (from step_3.f)
function detectEnemyFactions(f, movies) {
  const enemies = [];
  const defenders = f.universalItems.length ? f.universalItems : [];

  if (f.starterPackCount >= 2 || f.franchiseCount >= 2 || f.mainstreamAvg > 0.58) {
    enemies.push({
      faction: 'Film Snobs and Sweats',
      attack: 'Basic Attack',
      severity: f.starterPackCount >= 3 ? 'Medium' : 'Light',
      reason: 'Targets popular consensus and blockbuster franchise staples.',
      defenders,
      counterTip: 'Swap one consensus hit for a pre-1980 or non-English deep cut.'
    });
  }
  if ((f.arthouseCount >= 2 || f.deepAuteurCount >= 2) && !f.hasGuiltyPleasureShield && !f.hasEnlightenment && !f.hasPretentiousShieldItem && f.universalCount === 0) {
    enemies.push({
      faction: 'Film Snobs and Sweats',
      attack: 'Pretentious Attack',
      severity: 'Medium',
      reason: 'Anti-intellectuals target unshielded arthouse stacks.',
      defenders: [],
      counterTip: 'Add Back to the Future, The Big Lebowski, or Mean Girls as a shield.'
    });
  }
  if (f.recent8YrCount >= 3 || f.oldestYear >= 2000 || f.prequelCount >= 1) {
    enemies.push({
      faction: 'Old Heads',
      attack: f.prequelCount >= 1 ? 'Prequel Backlash / Noob Attack' : 'Recency Bias Attack',
      severity: (f.recent8YrCount >= 3 || (f.oldestYear >= 2000 && f.pre1975Count === 0) || f.prequelCount >= 1) ? 'Heavy' : 'Medium',
      reason: f.prequelCount >= 1
        ? 'Prequel Apologist picks make Old Heads hit harder.'
        : 'Modern-leaning lineup leaves you open to classic-era gatekeeping.',
      defenders: f.pre1980Count >= 1 ? [movies.find((_, i) => f.perMovie[i].year <= 1980)?.title].filter(Boolean) : [],
      counterTip: 'Equip one pre-1975 classic to anchor your film history.'
    });
  }
  if (f.pre1970Count >= 3 || (f.singleDecade && f.singleDecade < 1970)) {
    enemies.push({
      faction: 'New School',
      attack: 'Boomer Attack',
      severity: f.pre1970Count === 4 ? 'Heavy' : 'Medium',
      reason: 'Heavy pre-1970 tilt draws fire from modern-cinema purists.',
      defenders: [],
      counterTip: 'Add a sharp post-2000 release to balance your era spread.'
    });
  }
  if (f.redFlagCount >= 2 || (f.redFlagCount >= 1 && f.arthouseCount === 0)) {
    enemies.push({
      faction: 'Moral Puritans',
      attack: 'Toxic Attack',
      severity: f.redFlagCount >= 2 ? 'Heavy' : 'Medium',
      reason: 'Edgy anti-hero picks trigger instant discourse.',
      defenders,
      counterTip: 'Pair with a warm comfort watch or universal classic for cover.'
    });
  }
  if (f.perMovie.some(m => m.titleL === 'lincoln')) {
    enemies.push({
      faction: 'History Buffs',
      attack: 'Idiot Attack',
      severity: 'Light',
      reason: 'Lincoln draws History Buffs who challenge historical accuracy.',
      defenders,
      counterTip: 'Pair with an acknowledged classic or genre counterweight.'
    });
  }
  if (f.americanAnimationCount >= 2 && f.animationCount === f.americanAnimationCount) {
    enemies.push({
      faction: 'Anime, Weeb and French Animation Snobs',
      attack: 'Sub-Only Attack',
      severity: 'Medium',
      reason: 'US-only animation build draws heat from international animation fans.',
      defenders: [],
      counterTip: 'Equip one Studio Ghibli, Satoshi Kon, or French animated film.'
    });
  }
  if (f.starWarsCount >= 2 || f.starTrekCount >= 2) {
    enemies.push({
      faction: f.starWarsCount >= 2 ? 'Star Wars Sub-Factions' : 'Trekkies',
      attack: 'Canon War',
      severity: f.maxCollectionCount >= 3 ? 'Heavy' : 'Medium',
      reason: 'Leaning heavily on one sci-fi canon sparks endless trilogy debates.',
      defenders: [],
      counterTip: 'Swap one sequel for a standalone sci-fi original.'
    });
  }
  if (f.jockCount >= 2 && !f.hasJockDefense) {
    enemies.push({
      faction: 'Drama Club',
      attack: 'Theater Kid Attack',
      severity: 'Medium',
      reason: 'Sports and jock builds draw Theater Kid criticism.',
      defenders: [],
      counterTip: 'Rudy and Bull Durham defend this matchup.'
    });
  }
  if (f.actionCount >= 3 && !f.hasAkiraRounders) {
    enemies.push({
      faction: 'Action Purists',
      attack: 'Not Enough Explosions For You',
      severity: 'Medium',
      reason: 'Action-heavy builds get tested unless countered by an Akira + Rounders style pairing.',
      defenders: [],
      counterTip: 'Pair high-craft animated action (Akira) with tension drama (Rounders).'
    });
  }
  if (f.hasBabadook || f.edgelordCount >= 2) {
    enemies.push({
      faction: 'Comment Section',
      attack: 'Easily Offended',
      severity: 'Medium',
      reason: 'Edgelord loadouts provoke instant pushback.',
      defenders,
      counterTip: 'Balance psychological dread with a beloved comedy or classic.'
    });
  }
  if (f.videoGameZoomerCount >= 1) {
    enemies.push({
      faction: 'Cinephile Gatekeepers',
      attack: 'Idiot Attack',
      severity: 'Heavy',
      reason: 'Video-game-movie picks invite blunt gatekeeping.',
      defenders: [],
      counterTip: 'Offset with one acclaimed genre classic like The Matrix.'
    });
  }
  if (f.hasArrogantSelfCredit) {
    enemies.push({
      faction: 'Ensemble Purists',
      attack: 'Arrogant and Self-Centered Attack',
      severity: 'Light',
      reason: 'Repeated multi-role self-credit pattern across slots without a prestige anchor.',
      defenders: [],
      counterTip: 'Anchor the build with a high-acclaim pre-1980 or canon classic.'
    });
  }
  if (f.maxCollectionCount >= 3 && f.isBrainRot === false) {
    enemies.push({
      faction: 'Self-Serious NPCs',
      attack: 'Meme Check',
      severity: 'Light',
      reason: 'Single-franchise meme lock invites literal-minded criticism (irony not detectable).',
      defenders: [],
      counterTip: 'Keep the commitment if it is for fun, or swap one slot for variety.'
    });
  }
  if (f.jockCount >= 2 || (enemies.length === 0 && f.anyAuteurCount === 0 && f.pre1980Count === 0 && f.nonEnglishCount === 0)) {
    enemies.push({
      faction: 'Basement Dwellers',
      attack: 'Trivia Check',
      reason: 'Weak film-knowledge signals leave you open to trivia gatekeeping.',
      severity: 'Light',
      defenders,
      counterTip: 'Add one canon classic from before 1980.'
    });
  }

  return enemies;
}

function qualifiesForComfortWatch(f) {
  return f.strictComfortCount >= 3 && f.arthouseCount === 0 && f.deepAuteurCount === 0;
}

function detectArchetype(f, level) {
  if (f.isBrainRot) {
    return {
      name: 'Unironic Brain Rot (irony not detectable)',
      shortName: 'Brain Rot',
      unlockedBy: '4 low-acclaim camp/franchise picks with 0 arthouse flags',
      buildPath: 'Full-circle camp loop (Level 9)',
      description: 'Full-circle cosmic camp. Zero Film Criticism, maxed Happiness, S-tier immunity.'
    };
  }
  if (f.hasEnlightenment) {
    return {
      name: 'Enlightened',
      shortName: 'Enlightened',
      unlockedBy: '3+ arthouse films + early-2000s comedy',
      buildPath: 'Cinephile -> Enlightened (S-Tier peak)',
      description: 'Three arthouse pillars anchored by an early-2000s comedy. Peak balance.'
    };
  }
  if (f.maxCollectionCount >= 3 || f.maxDirectorCount >= 3) {
    return {
      name: 'Tutorial / Franchise Lock',
      shortName: 'Tutorial/Franchise Lock',
      unlockedBy: f.maxCollectionCount >= 3 ? '3+ films from one collection' : '3+ films by one director',
      buildPath: 'Break lock by swapping 1 sequel or same-director slot',
      description: 'Hyper-committed to a single series or filmmaker. Iconic loyalty, zero spread.'
    };
  }
  if (f.singleDecade && !f.hasEnlightenment && !f.hasGuiltyPleasureShield && !f.hasBabadook && f.edgelordCount < 2) {
    return {
      name: `${f.singleDecade}s Purist (Era Lock)`,
      shortName: `${f.singleDecade}s Purist`,
      unlockedBy: `All 4 films from the ${f.singleDecade}s`,
      buildPath: 'Add 1 film from another era to lift the C-Tier cap',
      description: `All four films locked to the ${f.singleDecade}s. Pure single-decade devotion.`
    };
  }
  if (f.dadCount >= 2 && f.hasChinatown) {
    return {
      name: 'Cinephile Dad',
      shortName: 'Cinephile Dad',
      unlockedBy: 'Dad-movie base + Chinatown',
      buildPath: 'Dad Movie -> Cinephile Dad (A-Tier floor)',
      description: 'Classic Dad-movie grit upgraded with noir precision.'
    };
  }
  if (f.arthouseCount >= 3 && !f.hasGuiltyPleasureShield && !f.hasGodfather) {
    return {
      name: 'Art Connoisseur',
      shortName: 'Art Connoisseur',
      unlockedBy: '3+ arthouse films with no crowd-pleaser shield',
      buildPath: 'Add a Guilty Pleasure Shield to reach S Tier',
      description: 'Uncompromising arthouse stack with no crowd-pleaser safety net.'
    };
  }
  if (f.perMovie.filter(p => p.itemTypes.includes('Film School item')).length >= 2) {
    return {
      name: 'Film School',
      shortName: 'Film School',
      unlockedBy: '2+ Film School craft and history staples',
      buildPath: 'Film School -> Cinephile',
      description: 'Craft-obsessed syllabus picks across genre and auteur theory.'
    };
  }
  if (level >= 7 && f.arthouseCount >= 2 && (f.hasGuiltyPleasureShield || f.nonEnglishCount >= 1 || f.pre1980Count >= 1 || f.hasGodfather)) {
    return {
      name: 'Cinephile',
      shortName: 'Cinephile',
      unlockedBy: 'High Taste Depth with arthouse, international, or pre-1980 pillars',
      buildPath: 'Film Bro -> Cinephile -> Can respec into Guilty Pleasure, Comfort, Mom, or Dad',
      description: 'Deep-cut literacy across eras and borders with intentional curation.'
    };
  }
  if (f.psychedelicCount >= 2 && f.arthouseCount < 4) {
    return {
      name: 'Psychedelic',
      shortName: 'Psychedelic',
      unlockedBy: `${f.psychedelicCount} psychedelic/surrealist items`,
      buildPath: 'Psychedelic -> Psychedelic Cinephile',
      description: 'Surrealist, dream-logic, and sensory-overload cinema.'
    };
  }
  if (f.deepAuteurCount >= 2 && f.anyAuteurCount >= 3 && f.directorCount >= 3 && f.arthouseCount < 3) {
    return {
      name: 'Legendary Directors',
      shortName: 'Legendary Directors',
      unlockedBy: `${f.anyAuteurCount} films by distinct canon auteur directors`,
      buildPath: 'Legendary Directors -> Cinephile / S-Tier',
      description: 'Multiple distinct canon auteurs anchored in one balanced loadout.'
    };
  }
  if (f.hasBabadook || f.edgelordCount >= 2) {
    return {
      name: 'Edgelord',
      shortName: 'Edgelord',
      unlockedBy: f.hasBabadook ? 'The Babadook starter + dark psychological picks' : `${f.edgelordCount} Edgelord items`,
      buildPath: 'Edgelord progression: starter -> add-on -> rare add-on',
      description: 'Unsettling psychological tension and midnight-cult darkness.'
    };
  }
  if (f.hangoutCount >= 3) {
    return {
      name: 'Hangout Movie (Boomer Nostalgia)',
      shortName: 'Hangout Movie',
      unlockedBy: `${f.hangoutCount} 60s-80s-coded hangout films`,
      buildPath: 'Hangout -> Old Head / Cinephile',
      description: '1960s to 1980s-coded hangout classics built on vibes and ensemble chemistry.'
    };
  }
  if (f.singleDecade) {
    return {
      name: `${f.singleDecade}s Purist (Era Lock)`,
      shortName: `${f.singleDecade}s Purist`,
      unlockedBy: `All 4 films from the ${f.singleDecade}s`,
      buildPath: 'Add 1 film from another era to lift the C-Tier cap',
      description: `All four films locked to the ${f.singleDecade}s. Pure single-decade devotion.`
    };
  }
  if (f.pre1975Count >= 3) {
    return {
      name: 'Old Head',
      shortName: 'Old Head',
      unlockedBy: `${f.pre1975Count} films released before 1975`,
      buildPath: 'Old Head -> Historian / Cinephile',
      description: 'Golden-age and New Hollywood classics before 1975.'
    };
  }
  if (f.gothicCount >= 3) {
    return {
      name: 'Gothic Frat',
      shortName: 'Gothic Frat',
      unlockedBy: `${f.gothicCount} gothic cult items`,
      buildPath: 'Gothic -> Midnight Cult',
      description: 'Dark romanticism, midnight cult energy, and theatrical style.'
    };
  }
  if (f.hasFightClubAndMarty) {
    return {
      name: 'Red Flag (Film Bro Variant)',
      shortName: 'Red Flag',
      unlockedBy: 'Fight Club + Marty Supreme',
      buildPath: 'Film Bro -> Cinephile',
      description: 'High-intensity ambition and anti-hero chaos.'
    };
  }
  if (f.biopicCount >= 2 && f.techCount >= 1) {
    return {
      name: 'Biopic Merchant',
      shortName: 'Biopic Merchant',
      unlockedBy: `${f.biopicCount} biography/historical dramas`,
      buildPath: 'Biopic -> History Buff / Cinephile',
      description: 'True stories, prestige performances, and historical drama.'
    };
  }
  if (f.maxDirectorCount === 2 && f.prequelCount >= 1) {
    return {
      name: 'Director Fanboy',
      shortName: 'Director Fanboy',
      unlockedBy: '2 films by the same director',
      buildPath: 'Director Fanboy -> Auteur Devotee',
      description: 'Focused loyalty to a signature filmmaker paired with wild-card picks.'
    };
  }
  if (f.familyCount >= 4) {
    return {
      name: 'Childhood Nostalgia',
      shortName: 'Childhood Nostalgia',
      unlockedBy: '4 family and childhood adventure staples',
      buildPath: 'Family-only lobby build',
      description: 'Pure nostalgic comfort from childhood favorites.'
    };
  }
  if (f.hasWolfOfWallStreet || (f.filmBroCount >= 2 && f.redFlagCount <= 1 && f.starterPackCount <= 3 && !f.hasAkiraRounders && f.scifiFantasyCount < 3)) {
    return {
      name: 'Film Bro',
      shortName: 'Film Bro',
      unlockedBy: f.hasWolfOfWallStreet ? 'The Wolf of Wall Street + crime/auteur picks' : `${f.filmBroCount} Film Bro canon directors`,
      buildPath: level >= 6 ? 'Level 6+ Film Bro: can respec into Cinephile, Comfort, Mom, or Dad' : 'Film Bro -> Cinephile',
      description: 'Canon crime-drama and auteur intensity. Sharp craft, familiar swagger.'
    };
  }
  if (qualifiesForComfortWatch(f)) {
    return {
      name: 'Comfort Watch',
      shortName: 'Comfort Watch',
      unlockedBy: `${f.strictComfortCount} comfort items with 0 arthouse/canon locks`,
      buildPath: 'Pure cozy lobby build',
      description: 'Warm, endlessly rewatchable favorites that feel like home.'
    };
  }
  if (f.mainstreamAvg >= 0.6 && f.avgRating >= 7.5 && f.starterPackCount >= 2 && f.pre1980Count <= 1) {
    return {
      name: 'Casual',
      shortName: 'Casual',
      unlockedBy: 'High-popularity crowd-pleasers with broad appeal',
      buildPath: 'Casual -> Advanced Casual -> Specialist',
      description: 'Universally loved crowd-pleasers with massive replay value.'
    };
  }
  if (f.starterPackCount >= 3) {
    return {
      name: 'IMDb Starter Pack',
      shortName: 'IMDb Starter Pack',
      unlockedBy: 'Starter picks: ' + f.starterTitles.join(', '),
      buildPath: 'Starter Pack -> Modded Starter Pack / Cinephile',
      description: 'Consensus all-timers everyone agrees are great.'
    };
  }
  if (f.recent8YrCount >= 3) {
    return {
      name: 'Recency Bias',
      shortName: 'Recency Bias',
      unlockedBy: `${f.recent8YrCount} films from the last 8 years`,
      buildPath: 'Add 1 pre-1980 classic to counter Old Heads',
      description: 'Fresh-off-the-presses favorites from the last eight years.'
    };
  }
  if (f.starWarsCount >= 1 && f.scifiFantasyCount >= 1 && f.comedyCount >= 2 && f.pre1990Count >= 1) {
    return {
      name: 'Star Wars Fanboy',
      shortName: 'Star Wars Fanboy',
      unlockedBy: 'Star Wars canon + fandom comedy picks',
      buildPath: 'Franchise Fanboy -> Sci-Fi Nerd',
      description: 'Dedicated galaxy-far-far-away fandom loadout.'
    };
  }
  if (f.animationCount >= 2 && f.familyCount >= 3) {
    return {
      name: 'Animation Enthusiast',
      shortName: 'Animation Enthusiast',
      unlockedBy: `${f.animationCount} animated films`,
      buildPath: 'Mix US + international animation for full defense',
      description: 'Hand-drawn, stop-motion, or CG craft front and center.'
    };
  }
  if (f.familyCount >= 4) {
    return {
      name: 'Childhood Nostalgia',
      shortName: 'Childhood Nostalgia',
      unlockedBy: '4 family and childhood adventure staples',
      buildPath: 'Family-only lobby build',
      description: 'Pure nostalgic comfort from childhood favorites.'
    };
  }
  if (f.comedyCount >= 3) {
    return {
      name: 'Comedy Connoisseur',
      shortName: 'Comedy Connoisseur',
      unlockedBy: `${f.comedyCount} comedies equipped`,
      buildPath: 'Comedy -> Guilty Pleasure / Enlightened',
      description: 'Built for laughs, timing, and infinite rewatchability.'
    };
  }
  if (f.wesPixar) {
    return {
      name: 'Quirky',
      shortName: 'Quirky',
      unlockedBy: 'Quirky director + family animation studio film',
      buildPath: 'Quirky -> Art Connoisseur',
      description: 'Whimsical, offbeat, and color-graded with storybook charm.'
    };
  }
  if (f.wesAndersonCount > 0) {
    return {
      name: 'Quirky',
      shortName: 'Quirky',
      unlockedBy: 'Wes Anderson film equipped',
      buildPath: 'Quirky -> Cinephile',
      description: 'Symmetrical, deadpan, and stylistically distinct.'
    };
  }
  if (f.redFlagCount >= 2 || (f.redFlagCount >= 1 && f.recent8YrCount >= 2)) {
    return {
      name: 'Red Flag',
      shortName: 'Red Flag',
      unlockedBy: `${f.redFlagCount} edgy anti-hero picks`,
      buildPath: 'Film Bro -> Cinephile',
      description: 'High-intensity anti-hero energy that sparks immediate debate.'
    };
  }
  if (f.hasBabadook || f.edgelordCount >= 2) {
    return {
      name: 'Edgelord',
      shortName: 'Edgelord',
      unlockedBy: f.hasBabadook ? 'The Babadook starter + dark psychological picks' : `${f.edgelordCount} Edgelord items`,
      buildPath: 'Edgelord progression: starter -> add-on -> rare add-on',
      description: 'Unsettling psychological tension and midnight-cult darkness.'
    };
  }
  if (f.jockCount >= 2) {
    return {
      name: 'Jock',
      shortName: 'Jock',
      unlockedBy: `${f.jockCount} sports/jock items`,
      buildPath: 'Add Rudy or Bull Durham to counter Theater Kid Attack',
      description: 'Locker-room grit, underdog sports spirit, and crowd-pleasing heart.'
    };
  }
  if (f.scifiFantasyCount >= 3) {
    return {
      name: 'Nerd',
      shortName: 'Nerd',
      unlockedBy: `${f.scifiFantasyCount} sci-fi/fantasy items`,
      buildPath: 'Nerd -> Psychedelic Nerd / Arthouse Nerd',
      description: 'World-building, lore, and speculative-fiction devotion.'
    };
  }
  if (f.starWarsCount >= 1 && f.scifiFantasyCount >= 1 && f.comedyCount >= 2 && f.pre1990Count >= 1) {
    return {
      name: 'Star Wars Fanboy',
      shortName: 'Star Wars Fanboy',
      unlockedBy: 'Star Wars canon + fandom comedy picks',
      buildPath: 'Franchise Fanboy -> Sci-Fi Nerd',
      description: 'Dedicated galaxy-far-far-away fandom loadout.'
    };
  }
  if (f.animationCount >= 2 && f.familyCount >= 3) {
    return {
      name: 'Animation Enthusiast',
      shortName: 'Animation Enthusiast',
      unlockedBy: `${f.animationCount} animated films`,
      buildPath: 'Mix US + international animation for full defense',
      description: 'Hand-drawn, stop-motion, or CG craft front and center.'
    };
  }
  if (f.familyCount >= 4) {
    return {
      name: 'Childhood Nostalgia',
      shortName: 'Childhood Nostalgia',
      unlockedBy: '4 family and childhood adventure staples',
      buildPath: 'Family-only lobby build',
      description: 'Pure nostalgic comfort from childhood favorites.'
    };
  }
  if (f.comedyCount >= 3) {
    return {
      name: 'Comedy Connoisseur',
      shortName: 'Comedy Connoisseur',
      unlockedBy: `${f.comedyCount} comedies equipped`,
      buildPath: 'Comedy -> Guilty Pleasure / Enlightened',
      description: 'Built for laughs, timing, and infinite rewatchability.'
    };
  }
  if (f.horrorCount >= 3) {
    return {
      name: 'Horror Connoisseur',
      shortName: 'Horror Connoisseur',
      unlockedBy: `${f.horrorCount} horror films`,
      buildPath: 'Horror -> Arthouse Horror',
      description: 'Thrives on dread, tension, and midnight-screening energy.'
    };
  }
  if (f.actionCount >= 3 || f.hasAkiraRounders) {
    return {
      name: 'Action Connoisseur',
      shortName: 'Action Connoisseur',
      unlockedBy: f.hasAkiraRounders ? 'Akira + Rounders counter-action combo' : `${f.actionCount} action films`,
      buildPath: 'Action -> Akira + Rounders counter build',
      description: 'Momentum, stunt craft, and big-screen spectacle.'
    };
  }
  if (f.dadCount >= 2 && f.hasChinatown) {
    return {
      name: 'Cinephile Dad',
      shortName: 'Cinephile Dad',
      unlockedBy: 'Dad-movie base + Chinatown',
      buildPath: 'Dad Movie -> Cinephile Dad (A-Tier floor)',
      description: 'Classic Dad-movie grit upgraded with noir precision.'
    };
  }
  if (f.dadCount >= 2) {
    return {
      name: 'Dad Movie',
      shortName: 'Dad Movie',
      unlockedBy: `${f.dadCount} Dad-movie classics`,
      buildPath: 'Dad builds hold an A-Tier floor unless capped',
      description: 'Historical grit, stoic heroes, and Sunday-afternoon cable classics.'
    };
  }
  if (f.hasArtMomPair) {
    return {
      name: 'Art Mom',
      shortName: 'Art Mom',
      unlockedBy: 'Dancer in the Dark + All That Jazz',
      buildPath: 'Mom Movie -> Art Mom',
      description: 'Devastating musical auteurism and high-emotion craft.'
    };
  }
  if (f.momCount >= 2) {
    return {
      name: 'Mom Movie',
      shortName: 'Mom Movie',
      unlockedBy: `${f.momCount} Mom-movie staples`,
      buildPath: 'Mom Movie -> Art Mom',
      description: 'Heartfelt ensemble stories and timeless comfort.'
    };
  }
  if (f.millennialCount >= 2) {
    return {
      name: 'Millennial Nostalgia',
      shortName: 'Millennial Nostalgia',
      unlockedBy: `${f.millennialCount} 2000s-era nostalgic staples`,
      buildPath: 'Nostalgia -> Comfort / Cinephile',
      description: '2000s cult classics, soundtrack-driven coming-of-age, and DVD-era staples.'
    };
  }
  if (f.hangoutCount >= 2) {
    return {
      name: 'Hangout Movie (Boomer Nostalgia)',
      shortName: 'Hangout Movie',
      unlockedBy: `${f.hangoutCount} 60s-80s-coded hangout films`,
      buildPath: 'Hangout -> Old Head / Cinephile',
      description: '1960s to 1980s-coded hangout classics built on vibes and ensemble chemistry.'
    };
  }
  if (f.boomerCount >= 2) {
    return {
      name: 'Boomer Nostalgia',
      shortName: 'Boomer Nostalgia',
      unlockedBy: `${f.boomerCount} mid-century Hollywood classics`,
      buildPath: 'Boomer Nostalgia -> Old Head',
      description: 'Mid-century Hollywood icons and classic studio storytelling.'
    };
  }
  if (f.zoomerCount >= 2 || f.videoGameZoomerCount >= 2) {
    return {
      name: 'Zoomer',
      shortName: 'Zoomer',
      unlockedBy: `${Math.max(f.zoomerCount, f.videoGameZoomerCount)} post-2015 internet-era picks`,
      buildPath: 'Zoomer -> Modern Cinephile',
      description: 'Post-2015 internet-era favorites and event-cinema staples.'
    };
  }
  if (f.comedyCount >= 2 && f.avgRating < 7.4 && (f.comfortCount >= 1 || f.early2000sComedyCount >= 1 || f.millennialCount >= 1)) {
    return {
      name: 'Guilty Pleasure',
      shortName: 'Guilty Pleasure',
      unlockedBy: 'Rewatchable comedy and nostalgia picks',
      buildPath: 'Guilty Pleasure -> Comfort Watch / Comedy Connoisseur',
      description: 'Unapologetic crowd-pleasers with high Happiness and lobby charm.'
    };
  }
  if (f.biopicCount >= 2) {
    return {
      name: 'Biopic Merchant',
      shortName: 'Biopic Merchant',
      unlockedBy: `${f.biopicCount} biography/historical dramas`,
      buildPath: 'Biopic -> History Buff / Cinephile',
      description: 'True stories, prestige performances, and historical drama.'
    };
  }

  // Advanced Casual fallback: well-liked picks that fit no narrow bucket
  if (f.avgRating >= 6.8 && f.arthouseCount <= 1 && f.pre1980Count <= 1 && f.starterPackCount <= 1) {
    return {
      name: 'Advanced Casual',
      shortName: 'Advanced Casual',
      unlockedBy: 'Well-liked eclectic picks outside mainstream starter packs',
      buildPath: '1000+ films watched pattern: bridges Casual and Specialist',
      description: 'Sharp, well-liked selections that skip both obvious starter packs and pure arthouse.'
    };
  }

  const signals = [
    { label: 'Cinephile', score: f.arthouseCount * 2 + f.deepAuteurCount },
    { label: 'Film Bro', score: f.filmBroCount * 2 },
    { label: 'Psychedelic', score: f.psychedelicCount * 2 },
    { label: 'Nerd', score: f.scifiFantasyCount * 1.5 },
    { label: 'Comfort', score: f.comfortCount * 1.5 + f.comedyCount },
    { label: 'Classic', score: f.pre1980Count * 1.5 }
  ].sort((a, b) => b.score - a.score);

  const topTwo = signals.filter(s => s.score > 0).slice(0, 2).map(s => s.label);
  const hybridName = topTwo.length === 2 ? `${topTwo[0]} / ${topTwo[1]} Hybrid` : 'Eclectic Hybrid';
  return {
    name: hybridName,
    shortName: hybridName,
    unlockedBy: topTwo.length === 2 ? `Strongest signals: ${topTwo[0]} + ${topTwo[1]}` : 'Balanced multi-signal spread',
    buildPath: null,
    description: 'A custom blend of distinct film tastes that refuses a single box.'
  };
}

function computeStats(f, level) {
  if (f.isBrainRot) {
    return {
      filmCriticism: 0,
      filmHistory: 10,
      happiness: 100,
      attentionSpan: 35,
      psychedelicDamage: 40,
      quirkiness: 85
    };
  }

  const boostTotal = (statName) => f.perMovie.reduce((acc, p) => acc + (p.reg?.statBoosts?.[statName] || 0), 0);

  const filmCriticism = clamp(
    (f.avgRating - 5.5) * 18 + f.deepAuteurCount * 8 + f.arthouseCount * 6 + boostTotal('Film Criticism'),
    10,
    100
  );
  const filmHistory = clamp(
    (f.pre1980Count / f.n) * 45 + (f.pre1960Count / f.n) * 20 + Math.min(25, f.yearSpread * 0.4) + f.nonEnglishCount * 5 + boostTotal('Film History'),
    8,
    100
  );
  const happiness = clamp(
    25 + f.comfortCount * 16 + f.comedyCount * 12 + f.animationCount * 10 + f.early2000sComedyCount * 10 - f.redFlagCount * 10 + boostTotal('Happiness'),
    10,
    100
  );
  const attentionSpan = clamp(
    ((f.avgRuntime - 85) / 80) * 65 + f.longRuntimeCount * 15 + f.pre1970Count * 6 + boostTotal('Attention Span'),
    15,
    100
  );
  const psychedelicDamage = clamp(
    10 + f.psychedelicCount * 22 + (f.arthouseCount >= 2 ? 10 : 0) + boostTotal('Psychedelic Damage'),
    5,
    100
  );
  const quirkiness = clamp(
    12 + f.wesAndersonCount * 25 + f.quirkyDirCount * 16 + f.familyAnimCount * 12 + f.psychedelicCount * 10 + (level >= 7 && f.comfortCount >= 1 ? 12 : 0),
    8,
    100
  );

  return {
    filmCriticism,
    filmHistory,
    happiness,
    attentionSpan,
    psychedelicDamage,
    quirkiness
  };
}

function computeTier(f, enemies, archetype, stats, tierThresholds = DEFAULT_MODEL.tierThresholds) {
  if (f.isBrainRot) {
    return {
      tier: 'S',
      score: 95,
      versatility: 90,
      defense: 95,
      synergy: 100,
      capReason: null,
      reason: 'Full-circle Brain Rot immunity.'
    };
  }

  if (f.maxCollectionCount >= 3 || f.maxDirectorCount >= 3) {
    const capReason = f.maxCollectionCount >= 3
      ? 'Hard F rule: 3+ films from the same franchise or collection.'
      : 'Hard F rule: 3+ films by the same director.';
    return {
      tier: 'F',
      score: 18,
      versatility: 20,
      defense: 15,
      synergy: 20,
      capReason,
      reason: capReason
    };
  }

  const genrePts = Math.min(18, f.genreCount * 2.1);
  const decadePts = Math.min(16, f.decadeCount * 4.0);
  const countryPts = Math.min(10, f.countryCount * 3.0);
  const ratingPts = Math.min(8, f.ratingSpan * 4.0);
  const versatility = genrePts + decadePts + countryPts + ratingPts;

  const heavyPenalty = enemies.filter(e => e.severity === 'Heavy').length * 3;
  const defense = Math.max(4, 22 - enemies.length * 5 - heavyPenalty);
  const universalBonus = Math.min(6, f.universalCount * 3);
  const synergy = Math.min(24, f.perks.length * 6 + (f.directorCount >= 4 ? 4 : 0) + (f.hasGuiltyPleasureShield ? 6 : 0) + universalBonus);

  let score = clamp(versatility + defense + synergy, 0, 100);

  let tier = 'C';
  if (score >= tierThresholds.S) tier = 'S';
  else if (score >= tierThresholds.A) tier = 'A';
  else if (score >= tierThresholds.B) tier = 'B';
  else if (score >= tierThresholds.C) tier = 'C';
  else tier = 'F';

  const order = ['F', 'C', 'B', 'A', 'S'];
  let capReason = null;

  const has3CinephilePlusClassic = (f.arthouseCount >= 3 || f.deepAuteurCount >= 3) && f.hasGodfather;
  const has3CinephilePlusShield = (f.arthouseCount >= 3 || f.deepAuteurCount >= 3) && f.hasGuiltyPleasureShield;

  if (f.isAllInStatDump || f.genreCount <= 2 || f.decadeCount <= 1 || f.maxCollectionCount >= 2) {
    if (has3CinephilePlusClassic || has3CinephilePlusShield) {
      tier = 'S';
      score = Math.max(score, 88);
    } else if ((archetype.shortName === 'Comfort Watch' || archetype.shortName === 'Guilty Pleasure') && stats.happiness >= 95) {
      tier = 'B';
      score = Math.max(score, tierThresholds.B);
    } else if (order.indexOf(tier) > order.indexOf('C')) {
      tier = 'C';
      score = Math.min(score, tierThresholds.B - 1);
      if (f.allInOneEra) capReason = `All-in stat dump cap: all four films share the ${f.singleDecade}s.`;
      else if (f.allInOneGenre || f.genreCount <= 2) capReason = 'All-in stat dump cap: narrow genre concentration caps this build at C.';
      else capReason = 'Single-franchise pair caps versatility at C.';
    }
  } else {
    // Dad Movie floor: Dad builds stay at A+ unless capped
    if ((archetype.shortName === 'Dad Movie' || archetype.shortName === 'Cinephile Dad') && order.indexOf(tier) < order.indexOf('A')) {
      tier = 'A';
      score = Math.max(score, tierThresholds.A);
    }

    if (enemies.some(e => e.faction === 'Old Heads' && e.severity === 'Heavy') && f.pre1975Count === 0 && !f.hasGuiltyPleasureShield && !f.hasPretentiousShieldItem) {
      const acclaimedModern = f.avgRating >= 7.7 && f.franchiseCount <= 1;
      const capTier = acclaimedModern ? 'B' : 'C';
      if (order.indexOf(tier) > order.indexOf(capTier)) {
        tier = capTier;
        score = Math.min(score, tierThresholds[capTier === 'B' ? 'A' : 'B'] - 1);
        capReason = acclaimedModern
          ? 'Heavy Old Heads exposure caps this modern build at B.'
          : 'Heavy Old Heads exposure with no pre-1975 anchor caps this build at C.';
      }
    }
    if (archetype.shortName === 'Hangout Movie' && order.indexOf(tier) > order.indexOf('C')) {
      tier = 'C';
      score = Math.min(score, tierThresholds.B - 1);
      capReason = 'Hangout Movie era concentration caps ranked survivability at C.';
    } else if (f.hasEnlightenment || has3CinephilePlusClassic || has3CinephilePlusShield) {
      tier = 'S';
      score = Math.max(score, 90);
    }

    if (f.hasImdbWildCard && order.indexOf(tier) < order.indexOf('A')) {
      const nextIdx = Math.min(order.length - 1, order.indexOf(tier) + 1);
      tier = order[nextIdx];
    }
  }

  return {
    tier,
    score,
    versatility: clamp((versatility / 52) * 100),
    defense: clamp((defense / 22) * 100),
    synergy: clamp((synergy / 24) * 100),
    capReason,
    reason: `${canon.tierDefinitions[tier].description}`
  };
}

// Custom Level 10: Grandmaster, the Meta-Breaker
function checkCustomLevel10(f, tier, enemies, stats) {
  if (f.n !== 4 || f.maxCollectionCount >= 3 || f.maxDirectorCount >= 3 || f.isAllInStatDump) return null;
  if (tier !== 'S') return null;

  const hasPre1970 = f.perMovie.some(p => p.year > 0 && p.year < 1970);
  const hasMidEra = f.perMovie.some(p => p.year >= 1970 && p.year <= 1999);
  const hasModern = f.perMovie.some(p => p.year >= 2000);
  if (!hasPre1970 || !hasMidEra || !hasModern) return null;

  const hasHeavy = enemies.some(e => e.severity === 'Heavy');
  const lightCount = enemies.filter(e => e.severity === 'Light').length;
  if (hasHeavy || enemies.length > 1 || lightCount > 1) return null;

  if (stats.happiness < 50) return null;

  const metaCount =
    (f.hasEnlightenment ? 1 : 0) +
    (f.hasGuiltyPleasureShield ? 1 : 0) +
    (f.universalCount >= 1 ? 1 : 0);
  if (metaCount < 2) return null;

  // Subclass B: Zen Grandmaster
  const hasWildCard = f.hasImdbWildCard;
  if (stats.happiness >= 90 && hasWildCard) {
    return {
      subclass: 'Zen Grandmaster',
      note: 'Custom level beyond the 9 in the source system.'
    };
  }

  // Subclass A: Ascended Enlightened Cinephile (1-to-1 assignment across 4 roles)
  const rolesPerMovie = f.perMovie.map(p => ({
    pre70Classic: p.year > 0 && p.year < 1970 && (p.va >= 7.5 || p.hasDeep),
    highDmgArt: p.psych || p.rt >= 170 || p.art,
    universal: Boolean(p.reg?.universal),
    shieldComedy: EARLY_2000S_COMEDY_SET.has(p.titleL) || Boolean(p.reg?.shieldsAgainst?.includes('Pretentious Attack')) || (p.mGenres.includes('Comedy') && !p.art)
  }));

  // Check if a 1-to-1 permutation of [0,1,2,3] satisfies the 4 roles
  const perms = [
    [0,1,2,3],[0,1,3,2],[0,2,1,3],[0,2,3,1],[0,3,1,2],[0,3,2,1],
    [1,0,2,3],[1,0,3,2],[1,2,0,3],[1,2,3,0],[1,3,0,2],[1,3,2,0],
    [2,0,1,3],[2,0,3,1],[2,1,0,3],[2,1,3,0],[2,3,0,1],[2,3,1,0],
    [3,0,1,2],[3,0,2,1],[3,1,0,2],[3,1,2,0],[3,2,0,1],[3,2,1,0]
  ];
  const hasAssignment = perms.some(([a, b, c, d]) =>
    rolesPerMovie[a].pre70Classic &&
    rolesPerMovie[b].highDmgArt &&
    rolesPerMovie[c].universal &&
    rolesPerMovie[d].shieldComedy
  );

  if (hasAssignment) {
    return {
      subclass: 'Ascended Enlightened Cinephile',
      note: 'Custom level beyond the 9 in the source system.'
    };
  }

  return null;
}

function detectBestServer(f, archetype) {
  if (f.starWarsCount >= 2) return 'Star Wars-only';
  if (f.hasSocialAndOppenheimer || (f.techCount >= 1 && f.historyCount >= 1)) return 'Tech Bro and History Nerd';
  if (f.dadCount >= 2 || archetype.shortName.includes('Dad')) return 'Dad servers';
  if (f.familyCount >= 3) return 'Family-only';
  if (f.scifiFantasyCount >= 2 && f.pre1990Count >= 2) return 'Gen X Nerd';
  return null;
}

// A statistical prediction can select among supported builds only.
function supportsBuild(name, f) {
  const pair = (a, b) => [a, b].every(title => f.perMovie.some(m => m.titleL === title));
  switch (name) {
    case 'Film Bro': return f.hasWolfOfWallStreet || f.filmBroCount >= 2;
    case 'Film Bro Swords and Sandals': return pair('gladiator', 'troy');
    case 'Tutorial Franchise': return f.maxCollectionCount >= 3;
    case 'Single Franchise': return f.allInOneFranchise;
    case 'Single Franchise Meme': return f.allInOneFranchise && f.quoteSpamItems.length > 0;
    case 'Director Fanboy': return f.maxDirectorCount >= 2;
    case 'Recency Bias': return f.recent8YrCount >= 3;
    case 'Quirky': return f.wesPixar || f.specialPairs.some(combo => combo.startsWith('Dekalog + Flubber'));
    case 'Casual': return f.starterPackCount >= 2;
    case 'Red Flag': return f.hasFightClubAndMarty || f.redFlagCount >= 2;
    case 'IMDb Starter Pack': return f.starterPackCount >= 3;
    case 'Modded Starter Pack': return f.starterPackCount >= 2 && f.wildCardCount > 0;
    case 'Biopic Merchant': return f.biopicCount >= 2;
    case 'Comfort Watch': return qualifiesForComfortWatch(f);
    case 'Blockbuster Connoisseur': return f.starterPackCount >= 3 && f.franchiseCount >= 2;
    case 'Fantasy Enthusiast': return f.genreMovieCounts.Fantasy >= 2;
    case 'Comedy Connoisseur': return f.comedyCount >= 3;
    case 'Nerd': return f.scifiFantasyCount >= 2;
    case 'Animation Enthusiast': return f.animationCount >= 3;
    case '80s Fantasy': return f.scifiFantasyCount >= 3 && f.decadeCounts[1980] >= 2;
    case 'Jock': return f.jockCount >= 2;
    case 'Millennial Nostalgia': return f.millennialCount >= 2;
    case 'Advanced Casual': return f.starterPackCount <= 1 && f.genreCount >= 3;
    case 'Star Wars Fanboy': return f.starWarsCount >= 2;
    case 'Psychedelic Nerd': return f.psychedelicCount >= 2 && f.scifiFantasyCount > 0;
    case 'Guilty Pleasure': return f.comedyCount >= 2 && (f.comfortCount || f.familyCount);
    case 'Zoomer': return f.zoomerCount >= 2;
    case 'Boomer Nostalgia Fantasy Hybrid': return f.scifiFantasyCount >= 2 && f.midEraCount >= 2;
    case 'Film Connoisseur':
    case 'Cinephile': return f.arthouseCount > 0 && f.anyAuteurCount >= 2;
    case 'Edgelord Cinephile Hybrid': return f.arthouseCount >= 2 && (f.horrorCount || f.edgelordCount);
    case 'Art Connoisseur': return f.arthouseCount >= 3;
    case 'Arthouse Nerd Hybrid': return f.arthouseCount >= 2 && f.scifiFantasyCount >= 2;
    case 'Psychedelic Film Bro': return f.psychedelicCount >= 2 && f.filmBroCount > 0;
    case 'Psychedelic': return f.psychedelicCount >= 2;
    case 'Gothic Frat': return f.gothicCount >= 3;
    case 'Legendary Directors': return f.deepAuteurCount >= 2 && f.anyAuteurCount >= 3;
    case 'Action Connoisseur': return f.actionCount >= 2;
    case 'Film School': return f.perMovie.filter(m => m.itemTypes.includes('Film School item')).length >= 2;
    case 'Cinephile Dad': return f.dadCount >= 2 && f.hasChinatown;
    case 'Enlightened': return f.hasEnlightenment;
    case 'Old Head 1950s Purist': return f.fiftiesCount === 4;
    case 'Old Head': return f.pre1975Count >= 2;
    case 'Cinephile with Shield': return f.hasGuiltyPleasureShield;
    case 'Self-Credit Pattern': return f.hasSelfCreditOverlap;
    case 'Horror Romance Hybrid': return f.horrorCount >= 2 && f.genreMovieCounts.Romance > 0;
    case 'Cinephile with Universal Classic': return f.hasClassicShield;
    case 'Unironic Brain Rot': return f.isBrainRot;
    case 'Jack of All Trades Hybrid': return f.decadeCount >= 3 && f.genreCount >= 4;
    case 'Edgelord': return f.hasBabadook || f.edgelordCount >= 2;
    case 'Dad Movie': return f.dadCount >= 2;
    case 'Boomer Nostalgia Hangout': return f.hangoutCount >= 3;
    case 'Childhood Nostalgia': return f.familyCount === 4;
    default: return false;
  }
}

function sourceBuildName(name, f) {
  const names = {
    'Tutorial Franchise': 'Tutorial',
    'Modded Starter Pack': 'Modded IMDb Starter Pack',
    '80s Fantasy': '80s Fantasy Enthusiast',
    'Cinephile with Shield': 'Cinephile',
    'Cinephile with Universal Classic': 'Cinephile',
    'Boomer Nostalgia Hangout': 'Boomer Nostalgia',
    'Boomer Nostalgia Fantasy Hybrid': 'Boomer Nostalgia',
    'Horror Romance Hybrid': 'Horror Connoisseur / Romance Enthusiast Hybrid',
    'Film Bro Swords and Sandals': 'Film Bro / Swords & Sandals Bro',
    'Old Head 1950s Purist': 'Old Head / 1950s Purist',
    'Cinephile Dad': 'Dad / Cinephile Dad',
    'Jack of All Trades Hybrid': 'Jack-of-All-Trades Hybrid',
    'Art Mom': 'Mom Movie / Art Mom'
  };
  if (name === 'Self-Credit Pattern' && f.goldblumCount >= 3) return 'Jeff Goldblum';
  if (name === 'Director Fanboy') return f.perks.find(p => p.name.endsWith(' Fanboy'))?.name || name;
  if (name === 'Single Franchise' || name === 'Single Franchise Meme') {
    const collection = f.perks.find(p => p.id.startsWith('collection_loyalist_'))?.name.replace(/ Loyalist$/, '');
    if (name === 'Single Franchise Meme' && collection === 'Shrek') return 'Shrek Supremacist';
    if (name === 'Single Franchise') return 'Single Franchise';
    if (collection) return collection + ' Super Fan';
  }
  return names[name] || name;
}

function evaluateCore(movies, model = DEFAULT_MODEL) {
  const f = extractFeatures(movies);
  const depthScore = computeTasteDepthScore(f, model.weights);
  const predictedBuild = classify(sourceModel.build, f);
  const levelTrace = traceClassification(sourceModel.level, f);
  const predictedLevel = levelTrace.value;
  const supported = supportsBuild(predictedBuild, f);
  const tutorial = f.maxCollectionCount >= 3 || (f.starterPackCount >= 3 && f.arthouseCount === 0);
  const useCalibration = supported && (predictedLevel !== 1 || tutorial);
  // The numbered calibration examples cover up to two epic runtimes.
  // Use the depth scale consistently beyond that range.
  const useLevelCalibration = useCalibration && f.longRuntimeCount <= MAX_CALIBRATED_EPICS;
  const depthLevel = f.isBrainRot ? 9 : f.hasDekalogFlubber ? 6 : f.hasArtMomPair && f.momCount >= 2 ? 8 : f.franchiseStarterPack ? 3 : useLevelCalibration ? predictedLevel : scoreToLevel(depthScore, model.levelThresholds);
  const levelMethod = f.isBrainRot ? 'Unironic Brain Rot rule'
    : f.hasDekalogFlubber ? 'Dekalog + Flubber quirky unlock'
      : f.hasArtMomPair && f.momCount >= 2 ? 'Art Mom pair unlock'
        : f.franchiseStarterPack ? 'IMDb franchise starter-pack rule'
          : useLevelCalibration ? 'Source-pattern feature tree'
            : 'Taste Depth score thresholds';
  const enemies = (f.isBrainRot || f.hasClassicShield) ? [] : detectEnemyFactions(f, movies);
  const archetype = detectArchetype(f, depthLevel);
  const stats = computeStats(f, depthLevel);
  const tierResult = computeTier(f, enemies, archetype, stats, model.tierThresholds);
  let name = supported ? predictedBuild : archetype.name;
  if (f.isBrainRot) name = 'Unironic Brain Rot';
  else if (f.hasArtMomPair) name = 'Art Mom';
  else if (f.hasDekalogFlubber) name = 'Quirky';
  else if (f.hasFightClubAndMarty) name = 'Red Flag';
  else if (f.hasWolfOfWallStreet) name = name.startsWith('Film Bro') ? name : 'Film Bro';
  else if (f.hasImdbWildCard) name = 'IMDb Starter Pack';
  else if (f.hasClassicShield && name !== "Psychedelic Film Bro") name = 'Cinephile with Universal Classic';
  else if (f.hasGuiltyPleasureShield) name = 'Cinephile with Shield';
  else if (f.hasEnlightenment) name = 'Enlightened';
  else if (f.fiftiesCount === 4) name = 'Old Head 1950s Purist';
  else if (f.dadCount >= 2 && f.hasChinatown) name = 'Cinephile Dad';
  if (name === 'Comfort Watch' && !qualifiesForComfortWatch(f)) name = archetype.name;
  if (name !== archetype.name) {
    Object.assign(archetype, { name, shortName: name, buildPath: '', unlockedBy: 'Film traits compared with the reference builds', description: name + ' build.' });
  }
  if (name === 'IMDb Starter Pack' && f.hasImdbWildCard) {
    archetype.unlockedBy = f.perks.find(perk => perk.id === 'imdb_wild_card').unlockedBy;
    archetype.description = 'Three starter picks with a rotating IMDb Wild Card slot.';
  }
  if (name === 'Guilty Pleasure' && f.comedyCount === 4) stats.happiness = 100;
  const protectedTier = (f.hasArtMomPair && f.momCount >= 2) || f.isBrainRot || f.hasClassicShield || f.hasGuiltyPleasureShield || f.hasEnlightenment;
  let tier = protectedTier ? 'S' : f.hasDekalogFlubber ? 'A' : f.franchiseStarterPack ? 'B' : useCalibration ? classify(sourceModel.tier, f) : tierResult.tier;
  // The source ranks the genre-diverse Edgelord build B despite its shared decade.
  const edgelordEraException = name === 'Edgelord' && tier === 'B' &&
    f.allInOneEra && f.edgelordCount === 4 && f.genreCount > 2 &&
    !f.allInOneDirector && !f.allInOneFranchise;
  const capped = !protectedTier && !edgelordEraException && f.isAllInStatDump;
  if (capped) {
    if (name === 'Guilty Pleasure' && stats.happiness === 100) tier = 'B';
    else if (!['C', 'F'].includes(tier)) tier = 'C';
  }
  if (tier !== tierResult.tier) {
    Object.assign(tierResult, { tier, score: model.tierThresholds[tier] || 0, capReason: null, reason: canon.tierDefinitions[tier].description });
  }
  if (capped && tier === 'C') {
    tierResult.capReason = 'All four picks concentrate on one era, genre, franchise, or director.';
    tierResult.reason = tierResult.capReason;
  }
  if (name === 'Single Franchise Meme') tierResult.reason = 'Authentic commitment earns C Tier. An ironic decoy earns F Tier.';
  return { f, depthScore, level: depthLevel, levelMethod, levelTrace: levelTrace.path, enemies, archetype, stats, tierResult, l10: null };
}

function computeFilmRoles(movies, base) {
  if (movies.length !== 4) return [];
  const tierRank = { F: 0, C: 1, B: 2, A: 3, S: 4 };
  const isDad = base.archetype.shortName.includes('Dad');

  // Leave-one-out metrics per film
  const loo = movies.map((m, idx) => {
    const sub = movies.filter((_, j) => j !== idx);
    const subCore = evaluateCore(sub);
    return {
      idx,
      m,
      depthDrop: base.depthScore - subCore.depthScore,
      defenseDrop: base.tierResult.defense - subCore.tierResult.defense,
      tierGain: tierRank[subCore.tierResult.tier] - tierRank[base.tierResult.tier]
    };
  });

  const maxDepthDrop = Math.max(...loo.map(x => x.depthDrop));
  const maxDefenseDrop = Math.max(...loo.map(x => x.defenseDrop));

  return loo.map(({ idx, m, depthDrop, defenseDrop, tierGain }) => {
    const p = base.f.perMovie[idx];
    let role = null;
    let insight = '';

    if (depthDrop === maxDepthDrop && depthDrop >= 6) {
      role = 'Anchor';
      insight = `Lifts Taste Depth by ${Math.round(depthDrop)} pts; removing it drops the build's core depth.`;
    } else if (tierGain >= 1) {
      role = 'Weak Link';
      insight = `Removing or swapping this slot raises projected Tier by ${tierGain} step.`;
    } else if ((defenseDrop === maxDefenseDrop && defenseDrop >= 10) || p.shieldsAgainst.length > 0 || p.universal) {
      role = 'Shield';
      insight = p.shieldsAgainst.length > 0
        ? `Defends against ${p.shieldsAgainst.join(', ')}.`
        : 'Stabilizes matchup defense and reduces enemy pressure.';
    } else if (p.reg?.statBoosts && Object.keys(p.reg.statBoosts).length > 0) {
      const topBoost = Object.keys(p.reg.statBoosts)[0];
      role = `Booster (${topBoost})`;
      insight = `Spikes ${topBoost} (+${p.reg.statBoosts[topBoost]}) for this loadout.`;
    } else if (isDad && depthDrop < 4 && defenseDrop < 5 && tierGain <= 0) {
      role = 'Free Slot';
      insight = 'Dad builds hold their A-Tier floor regardless of this 4th slot.';
    }

    return {
      slot: idx + 1,
      tmdb_id: getMovieId(m),
      role,
      insight,
      decade: p.year > 1880 ? `${Math.floor(p.year / 10) * 10}s` : 'Classic',
      itemTypes: p.itemTypes,
      boostsLine: p.boostsLine
    };
  });
}

function hashOrderedIds(movies) {
  let h = 2166136261;
  for (const m of movies) {
    const id = getMovieId(m);
    h ^= id;
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function getEraBand(year) {
  if (year > 0 && year < 1970) return 'pre1970';
  if (year >= 1970 && year <= 1999) return 'mid';
  return 'modern';
}

function explainLevel(f, level) {
  const reasons = [];
  if (f.longRuntimeCount >= 1) reasons.push(`${f.longRuntimeCount} epic runtime${f.longRuntimeCount === 1 ? '' : 's'} deepen Attention Span.`);
  if (f.deepAuteurCount > 0) reasons.push(`${f.deepAuteurCount} deep-canon director credit${f.deepAuteurCount === 1 ? '' : 's'} add${f.deepAuteurCount === 1 ? 's' : ''} auteur depth.`);
  if (f.anyAuteurCount > 0) reasons.push(`${f.anyAuteurCount} auteur-linked pick${f.anyAuteurCount === 1 ? '' : 's'} add${f.anyAuteurCount === 1 ? 's' : ''} film-literacy depth.`);
  if (f.nonEnglishCount > 0) reasons.push(`${f.nonEnglishCount} non-English film${f.nonEnglishCount === 1 ? '' : 's'} add international reach.`);
  if (f.pre1980Count > 0) reasons.push(`${f.pre1980Count} pre-1980 film${f.pre1980Count === 1 ? '' : 's'} add${f.pre1980Count === 1 ? 's' : ''} era depth.`);
  if (f.rareDrops.length > 0) reasons.push(`${f.rareDrops.length} source-tagged rare item${f.rareDrops.length === 1 ? '' : 's'} mark${f.rareDrops.length === 1 ? 's' : ''} specialized inventory.`);
  if (f.isAllInStatDump) reasons.push('A single-era, genre, franchise, or director focus signals specialization rather than broad build depth.');
  if (!reasons.length) reasons.push('The four picks show an early progression profile with limited deep-cut, era, or auteur signals.');
  const nextStep = level < 9
    ? 'A swap toward an explicitly tagged deep-cut or cross-era item can increase Taste Depth; compare the projected level before replacing a favorite.'
    : 'This build is already at the highest numbered level used in the source examples.';
  return { explanation: `Level ${level} reflects specialization depth and progression. ${reasons.join(' ')}`, nextStep };
}

function createPersonalRead(movies, filmRoles, build) {
  const byId = new Map(movies.map(movie => [getMovieId(movie), movie]));
  const items = filmRoles.map(role => ({
    role,
    movie: byId.get(Number(role.tmdb_id)),
    tags: role.itemTypes || []
  })).filter(item => item.movie);
  const meaning = tags => {
    if (tags.some(tag => /Rare Drop|Rare \/ niche/.test(tag))) return 'a deep-cut flex';
    if (tags.some(tag => /Generalist|Versatility/.test(tag))) return 'a versatility pick';
    if (tags.some(tag => /Guilty Pleasure Shield|Shield item/.test(tag))) return 'a protective counterpick';
    if (tags.some(tag => /Comfort item/.test(tag))) return 'a comfort anchor';
    if (tags.some(tag => /DLC item/.test(tag))) return 'a newer patch-era pick';
    if (tags.some(tag => /BFI Mod/.test(tag))) return 'a canon-mod pick';
    if (tags.some(tag => /Self-Credit/.test(tag))) return 'a personal filmmaker pick';
    if (tags.some(tag => /Legendary item/.test(tag))) return 'a high-impact classic';
    if (tags.some(tag => /Tutorial item/.test(tag))) return 'a gateway pick';
    if (tags.some(tag => /OP item/.test(tag))) return 'a cross-build staple';
    if (tags.some(tag => /Core \/ Signature/.test(tag))) return 'a signature staple';
    return null;
  };
  const tagged = items.map(item => ({ ...item, meaning: meaning(item.tags) })).filter(item => item.meaning);
  let signature = tagged[0] || items.find(item => item.role.role === 'Anchor') || items[0];
  let counterpoint = tagged.find(item => item !== signature && item.meaning !== signature?.meaning);
  if (!counterpoint) counterpoint = items.find(item => item !== signature && item.role.decade !== signature?.role.decade);
  if (!signature) return {
    headline: `${build.displayName || build.name}: your four-film throughline`,
    insight: `These four picks resolve into a ${build.displayName || build.name} build. The combination itself gives the set its identity.`,
    signaturePick: null,
    counterpoint: null
  };

  let insight;
  if (signature.meaning && counterpoint?.meaning) {
    insight = `The signature move is pairing ${signature.movie.title}, ${signature.meaning}, with ${counterpoint.movie.title}, ${counterpoint.meaning}. That gives your ${build.displayName || build.name} lineup both a clear center and a counterweight.`;
  } else if (signature.meaning) {
    insight = `${signature.movie.title} is the defining move here: it works as ${signature.meaning} inside your ${build.displayName || build.name} lineup${counterpoint ? `, while ${counterpoint.movie.title} shifts the tone` : ''}.`;
  } else if (counterpoint) {
    insight = `${signature.movie.title} is the build's anchor; ${counterpoint.movie.title} is the counterpoint that keeps the four from reading as one repeated move.`;
  } else {
    insight = `${signature.movie.title} is the anchor for this ${build.displayName || build.name} lineup. The other picks reinforce that same direction.`;
  }
  return {
    headline: 'The personal read on your Top 4',
    insight,
    signaturePick: { title: signature.movie.title, role: signature.meaning || signature.role.role || 'anchor' },
    counterpoint: counterpoint ? { title: counterpoint.movie.title, role: counterpoint.meaning || counterpoint.role.role || 'counterpoint' } : null
  };
}

function recommendLevelSwaps(movies, base) {
  if (movies.length !== 4 || base.level >= 9) return [];
  const tierRank = { F: 0, C: 1, B: 2, A: 3, S: 4 };
  const currentIds = new Set(movies.map(getMovieId));
  const candidates = [];
  for (const candidate of recommendationPool) {
      const id = getMovieId(candidate);
      if (!id || currentIds.has(id) || candidates.some(c => getMovieId(c) === id)) continue;
      candidates.push(candidate);
  }
  const suggestions = [];
  const usedSwapIds = new Set();
  for (let slot = 0; slot < 4; slot++) {
    const outMovie = movies[slot];
    const ranked = [];
    for (const candidate of candidates) {
      const trial = movies.map((movie, index) => index === slot ? candidate : movie);
      const next = evaluateCore(trial);
      if (next.level <= base.level || next.level > 9 || next.level - base.level > 2 || usedSwapIds.has(getMovieId(candidate))) continue;
      const levelGain = next.level - base.level;
      const sameTier = next.tierResult.tier === base.tierResult.tier;
      const saferTier = tierRank[next.tierResult.tier] >= tierRank[base.tierResult.tier];
      const tags = deriveItemTypesAndBoosts(candidate, new Date().getFullYear()).itemTypes;
      const explanation = `Raises projected Level ${base.level} → ${next.level} through ${tags.filter(t => /Legendary|Rare Drop|OP|Auteur|Old Head|Arthouse|Cinephile|International/i.test(t)).slice(0, 3).join(', ') || 'added era/auteur depth'}` +
        (sameTier ? ` while preserving ${base.tierResult.tier} Tier.` : saferTier ? ` and raises Tier to ${next.tierResult.tier}.` : ` but lowers Tier to ${next.tierResult.tier}; use only if Level is your priority.`);
      ranked.push({ slot: slot + 1, replaceTitle: outMovie.title, replaceYear: getMovieYear(outMovie), swapInId: getMovieId(candidate), swapInTitle: candidate.title, swapInYear: getMovieYear(candidate), projectedLevel: next.level, projectedTier: next.tierResult.tier, levelGain, keepsTier: sameTier, improvesTier: tierRank[next.tierResult.tier] > tierRank[base.tierResult.tier], incomingTypes: tags, reason: explanation });
    }
    ranked.sort((a, b) => b.levelGain - a.levelGain || Number(b.keepsTier || b.improvesTier) - Number(a.keepsTier || a.improvesTier) || a.swapInTitle.localeCompare(b.swapInTitle));
    const best = ranked.find(x => x.keepsTier || x.improvesTier) || ranked[0];
    if (best) {
      usedSwapIds.add(best.swapInId);
      suggestions.push(best);
    }
  }
  return suggestions.sort((a, b) => b.levelGain - a.levelGain || Number(b.keepsTier || b.improvesTier) - Number(a.keepsTier || a.improvesTier)).slice(0, 3);
}

function computeRespecSuggestions(movies, base, roles) {
  if (!Array.isArray(respecPool) || respecPool.length === 0 || movies.length !== 4) return [];

  const hasWeakness =
    base.enemies.some(e => e.severity === 'Medium' || e.severity === 'Heavy') ||
    base.tierResult.tier === 'F' ||
    Boolean(base.tierResult.capReason) ||
    (base.stats.happiness < 35);

  if (!hasWeakness) return [];

  const tierRank = { F: 0, C: 1, B: 2, A: 3, S: 4 };
  const currentIds = new Set(movies.map(getMovieId));
  const currentCols = new Set(movies.map(m => m.belongs_to_collection?.id).filter(Boolean));
  const anchorId = roles.find(r => r.role === 'Anchor')?.tmdb_id;
  const seedHash = hashOrderedIds(movies);

  // Sample deterministically across the full stratified pool so no single film dominates
  const eligible = respecPool.filter(c =>
    !currentIds.has(getMovieId(c)) &&
    (!c.belongs_to_collection || !currentCols.has(c.belongs_to_collection.id))
  );

  // Deterministic stride across eligible pool (60 candidates per run)
  const stride = Math.max(1, Math.floor(eligible.length / 60));
  const startOffset = seedHash % stride;
  const sampled = [];
  for (let i = startOffset; i < eligible.length && sampled.length < 60; i += stride) {
    sampled.push(eligible[i]);
  }

  const baseEnemyCount = base.enemies.length;
  const baseHeavyMed = base.enemies.filter(e => e.severity === 'Heavy' || e.severity === 'Medium').length;

  const suggestions = [];
  const usedIncomingIds = new Set();

  for (let slot = 0; slot < 4; slot++) {
    const outMovie = movies[slot];
    if (getMovieId(outMovie) === anchorId) continue; // Never swap the Anchor

    const outGenres = new Set(getMovieGenres(outMovie));
    const outEra = getEraBand(getMovieYear(outMovie));
    const outLang = outMovie.original_language || 'en';

    const rankedForSlot = [];
    for (const cand of sampled) {
      if (usedIncomingIds.has(getMovieId(cand))) continue;

      const candGenres = getMovieGenres(cand);
      const sharesGenre = candGenres.some(g => outGenres.has(g));
      const sharesEra = getEraBand(getMovieYear(cand)) === outEra;
      const sharesLang = (cand.original_language || 'en') === outLang;
      if (!sharesGenre && !sharesEra && !sharesLang) continue;

      const trial = movies.map((m, idx) => (idx === slot ? cand : m));
      const tr = evaluateCore(trial);

      // Sanity limit: |projectedLevel - baseLevel| <= 2
      if (Math.abs(tr.level - base.level) > 2) continue;

      const trHeavyMed = tr.enemies.filter(e => e.severity === 'Heavy' || e.severity === 'Medium').length;
      const enemyReduced = (baseHeavyMed - trHeavyMed) + (baseEnemyCount - tr.enemies.length);
      const tierGain = tierRank[tr.tierResult.tier] - tierRank[base.tierResult.tier];
      const capFixed = Boolean(base.tierResult.capReason) && !tr.tierResult.capReason;

      if (tierGain > 0 || enemyReduced > 0 || capFixed) {
        const closeness = (sharesGenre ? 2 : 0) + (sharesEra ? 1 : 0) + (sharesLang ? 1 : 0);
        const tieBreak = ((getMovieId(cand) ^ seedHash) % 97) / 1000;
        const score = (tierGain * 10) + (enemyReduced * 5) + (capFixed ? 6 : 0) + closeness + tieBreak;

        // Accurate weakness-fix explanation
        const fixedNames = base.enemies
          .filter(be => !tr.enemies.some(te => te.attack === be.attack && (te.severity === 'Heavy' || te.severity === 'Medium')))
          .map(be => be.attack);

        let fixText = '';
        if (capFixed) {
          fixText = 'Lifts the single-era/genre cap';
        } else if (fixedNames.length > 0) {
          fixText = `Counters ${fixedNames[0]}`;
        } else {
          fixText = 'Improves Tier versatility and defense';
        }
        const candDecade = getMovieYear(cand) > 1880 ? `${Math.floor(getMovieYear(cand) / 10) * 10}s` : 'classic';
        fixText += ` and adds a ${candDecade} ${candGenres[0] || 'film'}`;

        rankedForSlot.push({
          slot: slot + 1,
          replaceTitle: outMovie.title,
          replaceYear: getMovieYear(outMovie),
          swapInId: getMovieId(cand),
          swapInTitle: cand.title,
          swapInYear: getMovieYear(cand),
          incomingTypes: deriveItemTypesAndBoosts(cand, new Date().getFullYear()).itemTypes,
          projectedTier: tr.tierResult.tier,
          projectedLevel: tr.level,
          score,
          reason: fixText
        });
      }
    }

    if (rankedForSlot.length > 0) {
      rankedForSlot.sort((a, b) => b.score - a.score);
      const best = rankedForSlot[0];
      usedIncomingIds.add(best.swapInId);
      suggestions.push(best);
    }
  }

  return suggestions.sort((a, b) => b.score - a.score).slice(0, 3);
}

function getNearestArchetypes(archetypeShortName, level) {
  const ladder = [
    { name: 'Casual', typicalLevel: 2, note: 'High-consensus crowd-pleasers with broad appeal.' },
    { name: 'IMDb Starter Pack', typicalLevel: 3, note: 'All-time consensus greats across major genres.' },
    { name: 'Film Bro', typicalLevel: 4, note: 'Modern auteur crime-drama and intense blockbusters.' },
    { name: 'Quirky', typicalLevel: 4, note: 'Offbeat visual stylists paired with animation charm.' },
    { name: 'Advanced Casual', typicalLevel: 5, note: 'Well-liked eclectic picks outside obvious starter packs.' },
    { name: 'Psychedelic', typicalLevel: 6, note: 'Surrealist, dream-logic, and midnight-cult cinema.' },
    { name: 'Old Head', typicalLevel: 7, note: 'Pre-1975 studio classics and New Hollywood.' },
    { name: 'Cinephile', typicalLevel: 8, note: 'Deep-cut global cinema balanced across eras.' },
    { name: 'Enlightened', typicalLevel: 8, note: 'Three arthouse pillars shielded by an early-2000s comedy.' }
  ];

  const filtered = ladder.filter(a => !archetypeShortName.toLowerCase().includes(a.name.toLowerCase()));
  filtered.sort((a, b) => Math.abs(a.typicalLevel - level) - Math.abs(b.typicalLevel - level));
  return filtered.slice(0, 2);
}

function analyzeTop4(movies, model = DEFAULT_MODEL, options = {}) {
  const validMovies = (movies || []).filter(Boolean).slice(0, 4);
  if (validMovies.length === 0) {
    throw new Error('No valid movies provided for analysis');
  }

  const base = evaluateCore(validMovies, model);
  const { f, depthScore, level, levelMethod, levelTrace, enemies, archetype, stats, tierResult, l10 } = base;
  const levelMeta = canon.levelTitles[String(level)];

  const perks = [...f.perks];
  if (level >= 6 && archetype.shortName.includes('Cinephile')) {
    perks.push({
      id: 'pipeline_respec',
      name: 'Pipeline Respec',
      unlockedBy: 'Cinephile build at Level 6+',
      description: 'Respec into Guilty Pleasure, Comfort Watch, Mom Movie, or Dad Movie.'
    });
  }

  const unrankedVerdict = (tierResult.tier === 'C' || tierResult.tier === 'F')
    ? 'Unranked verdict: this build is great for casual lobbies and co-op movie nights.'
    : null;

  const secretBossNote = f.hasClassicShield
    ? 'Secret boss weakness: Peter Griffin.'
    : null;

  const bestServer = detectBestServer(f, archetype);
  const filmRoles = computeFilmRoles(validMovies, base);

  // Why This Level: separate lifted vs heldDown accurately
  const obscPct = clamp(f.obscurityAvg * 100);
  const auteurPct = clamp(((f.deepAuteurCount + f.anyAuteurCount * 0.5) / 4) * 100);
  const eraPct = clamp(((f.pre1980Count * 0.75 + f.pre1990Count * 0.25) / 4) * 100);
  const intlPct = clamp((f.nonEnglishCount / f.n) * 100);
  const psychPct = clamp((f.psychedelicCount / 2.5) * 100);
  const attnPct = clamp((f.longRuntimeCount / 2) * 100);
  const penaltyPct = clamp(f.mainstreamAvg * 100);

  const lifted = [];
  const heldDown = [];

  if (auteurPct >= 25) lifted.push({ label: 'Auteur Depth', value: auteurPct, reason: `${f.deepAuteurCount} deep canon and ${f.anyAuteurCount} total auteur films.` });
  else heldDown.push({ label: 'Auteur Depth', value: auteurPct, reason: 'Few recognized auteur directors.' });

  if (eraPct >= 25) lifted.push({ label: 'Era Depth', value: eraPct, reason: `${f.pre1980Count} film(s) from 1980 or earlier.` });
  else heldDown.push({ label: 'Era Depth', value: eraPct, reason: 'Mostly modern-era releases.' });

  if (intlPct >= 25) lifted.push({ label: 'International Reach', value: intlPct, reason: `${f.nonEnglishCount} non-English original-language film(s).` });

  if (obscPct >= 45) lifted.push({ label: 'Obscurity', value: obscPct, reason: 'Lower TMDB vote counts point to deeper cuts.' });
  else heldDown.push({ label: 'Obscurity', value: obscPct, reason: 'Mostly well-known titles with large TMDB vote counts.' });

  if (psychPct >= 30) lifted.push({ label: 'Psychedelic / Surreal', value: psychPct, reason: `${f.psychedelicCount} surrealist or psychedelic item(s).` });
  if (attnPct >= 40) lifted.push({ label: 'Attention Span', value: attnPct, reason: `${f.longRuntimeCount} epic-length runtime(s) (170+ min).` });

  if (penaltyPct >= 35) {
    heldDown.push({ label: 'Mainstream Penalty', value: penaltyPct, reason: 'High-popularity hits or franchise titles pull Taste Depth down.' });
  }

  lifted.sort((a, b) => b.value - a.value);

  const doubleEdged = [];
  if (archetype.name === 'Self-Credit Pattern') doubleEdged.push({ label: 'Confidence and Self-Promotion', plus: 'Equipping your own films boosts Confidence and Self-Promotion.', minus: f.prestigeAnchorCount ? 'Your prestige classic defends against the Arrogant / Self-Centered attack.' : 'Vulnerable to Arrogant / Self-Centered attacks.' });
  if (f.prequelCount >= 1) {
    doubleEdged.push({
      label: 'Prequel Apologist',
      plus: 'Raises Millennial and Gen Z lobby approval.',
      minus: 'Lowers Gen X/Boomer approval (Old Heads hit harder).'
    });
  }
  if (f.isAllInStatDump) {
    doubleEdged.push({
      label: 'All-In Specialization',
      plus: 'Unmistakable identity and commitment.',
      minus: 'Caps ranked Tier at C unless shielded.'
    });
  }
  if (f.redFlagCount >= 1) {
    doubleEdged.push({
      label: 'Contrarian / Edge Factor',
      plus: 'High entertainment and instant recognition.',
      minus: 'Attracts Moral Puritans and discourse.'
    });
  }

  const statList = [
    { key: 'filmCriticism', label: 'Film Criticism', value: stats.filmCriticism, meaning: 'Critical craft, rating strength, and auteur rigor.' },
    { key: 'filmHistory', label: 'Film History', value: stats.filmHistory, meaning: 'Pre-1980 roots, classic eras, and global reach.' },
    { key: 'happiness', label: 'Happiness', value: stats.happiness, meaning: 'Comfort, comedy, animation, and rewatch joy.' },
    { key: 'attentionSpan', label: 'Attention Span', value: stats.attentionSpan, meaning: 'Patience for epic runtimes and slow-burn pacing.' },
    { key: 'psychedelicDamage', label: 'Psychedelic Damage', value: stats.psychedelicDamage, meaning: 'Surrealism, dream logic, and sensory intensity.' },
    { key: 'quirkiness', label: 'Quirkiness', value: stats.quirkiness, meaning: 'Offbeat style, whimsy, and idiosyncratic tone.' }
  ];
  const strongestStat = [...statList].sort((a, b) => b.value - a.value)[0];

  const sortedGenres = Object.entries(f.genreMovieCounts).sort((a, b) => b[1] - a[1]);
  const levelExplanation = explainLevel(f, level);
  const totalGenreHits = sortedGenres.reduce((acc, [, c]) => acc + c, 0) || 1;
  const genreMix = sortedGenres.slice(0, 5).map(([name, count]) => ({
    name,
    count,
    pct: Math.round((count / totalGenreHits) * 100)
  }));

  const decadesCovered = Object.keys(f.decadeCounts).map(Number).sort((a, b) => a - b);
  const compareWith = getNearestArchetypes(archetype.shortName, level);
  const displayBuildName = sourceBuildName(archetype.name, f);
  const personalRead = createPersonalRead(validMovies, filmRoles, { displayName: displayBuildName, name: archetype.name });

  return {
    level,
    levelLabel: `Level ${level}`,
    levelIsSourceNumbered: true,
    levelTitle: levelMeta.title,
    levelColor: levelMeta.color,
    levelTagline: levelMeta.tagline,
    isCustomLevel10: Boolean(l10),
    customLevel10Subclass: l10 ? l10.subclass : null,
    customLevel10Note: l10 ? l10.note : null,
    depthScore,
    depthScoreBreakdown: computeTasteDepthBreakdown(f, model.weights).map(part => ({
      label: part.label,
      points: Number(part.points.toFixed(1)),
      note: part.note
    })),
    levelCalculation: {
      method: levelMethod,
      scoreThresholds: levelMethod === 'Taste Depth score thresholds' ? {
        currentScore: depthScore,
        nextLevel: level < 9 ? level + 1 : null,
        minimumScore: level < 9 ? model.levelThresholds[level - 1] : null,
        pointsNeeded: level < 9 ? Math.max(0, model.levelThresholds[level - 1] - depthScore) : null
      } : null,
      featurePath: levelMethod === 'Source-pattern feature tree' ? levelTrace : []
    },
    depthScoreBreakdown: computeTasteDepthBreakdown(f, model.weights).map(part => ({
      label: part.label,
      points: Number(part.points.toFixed(1)),
      note: part.note
    })),
    levelCalculation: {
      method: levelMethod,
      scoreThresholds: levelMethod === 'Taste Depth score thresholds' ? {
        currentScore: depthScore,
        nextLevel: level < 9 ? level + 1 : null,
        minimumScore: level < 9 ? model.levelThresholds[level - 1] : null,
        pointsNeeded: level < 9 ? Math.max(0, model.levelThresholds[level - 1] - depthScore) : null
      } : null,
      featurePath: levelMethod === 'Source-pattern feature tree' ? levelTrace : []
    },
    tier: tierResult.tier,
    tierLabel: canon.tierDefinitions[tierResult.tier].label,
    tierColor: canon.tierDefinitions[tierResult.tier].color,
    tierDescription: tierResult.reason,
    tierNote: 'Tier measures ranked survivability against annoying opponents, not how good your movies are.',
    tierBreakdown: {
      versatility: tierResult.versatility,
      defense: tierResult.defense,
      synergy: tierResult.synergy,
      capReason: tierResult.capReason
    },
    whyLevel: {
      lifted: lifted.slice(0, 3),
      heldDown: heldDown.slice(0, 3),
      explanation: levelExplanation.explanation,
      nextStep: levelExplanation.nextStep
    },
    unrankedVerdict,
    secretBossNote,
    bestServer,
    tierScore: tierResult.score,
    build: {
      displayName: displayBuildName,
      name: archetype.name,
      shortName: archetype.shortName,
      unlockedBy: archetype.unlockedBy,
      buildPath: archetype.buildPath,
      description: archetype.description
    },
    stats: statList,
    strongestStat: strongestStat.key,
    perks,
    rareDrops: f.rareDrops,
    quoteSpamItems: f.quoteSpamItems,
    specialPairs: f.specialPairs,
    doubleEdged,
    enemies,
    filmRoles,
    personalRead,
    levelRecommendations: recommendLevelSwaps(validMovies, base),
    tasteProfile: {
      primaryGenre: sortedGenres[0]?.[0] || 'Drama',
      eraPreference: f.pre1980Count >= 2 ? 'Classic Era' : f.recent8YrCount >= 2 ? 'Modern Era' : 'Balanced Eras',
      culturalScope: f.nonEnglishCount >= 2 ? 'Global Cinema' : f.nonEnglishCount === 1 ? 'Cross-Border' : 'English-Language',
      avgRuntime: Math.round(f.avgRuntime),
      decadesCovered,
      genreMix
    },
    compareWith,
    summary: {
      avgRating: (f.avgRating / 2).toFixed(1),
      avgRatingTen: f.avgRating.toFixed(1),
      genreCount: f.genreCount,
      decadeCount: f.decadeCount,
      countryCount: f.countryCount,
      yearSpread: f.yearSpread,
      oldestYear: f.oldestYear,
      newestYear: f.newestYear,
      nonEnglishCount: f.nonEnglishCount,
      auteurCount: f.anyAuteurCount
    }
  };
}

module.exports = {
  analyzeTop4,
  sourceTagsFor,
  evaluateCore,
  extractFeatures,
  computeTasteDepthScore,
  scoreToLevel,
  DEFAULT_MODEL,
  canon
};
