const fs = require('fs');
const path = require('path');
const {
  analyzeTop4,
  evaluateCore,
  extractFeatures,
  computeTasteDepthScore,
  scoreToLevel,
  DEFAULT_MODEL
} = require('../services/analyzer');

const pool = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data', 'respec_pool.json'), 'utf8'));
const anchorsData = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'dev', 'anchors_resolved.json'), 'utf8'));
const TIER_ORDER = ['F', 'C', 'B', 'A', 'S'];

function makeRng(seed = 1337) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

function drawBuild(rand) {
  const pick = [];
  const used = new Set();
  while (pick.length < 4) {
    const idx = Math.floor(rand() * pool.length);
    if (!used.has(idx)) {
      used.add(idx);
      pick.push(pool[idx]);
    }
  }
  return pick;
}

function runAudit() {
  const rand = makeRng(2026);

  // 1. Single-swap sensitivity (3000 random builds)
  let swapOk = 0;
  const outliers = [];
  for (let i = 0; i < 3000; i++) {
    const b1 = drawBuild(rand);
    const c1 = evaluateCore(b1);
    const slot = Math.floor(rand() * 4);
    let rep = pool[Math.floor(rand() * pool.length)];
    while (b1.some(m => m.tmdb_id === rep.tmdb_id)) {
      rep = pool[Math.floor(rand() * pool.length)];
    }
    const b2 = b1.map((m, idx) => (idx === slot ? rep : m));
    const c2 = evaluateCore(b2);
    const lDiff = Math.abs(c1.level - c2.level);
    const tDiff = Math.abs(TIER_ORDER.indexOf(c1.tierResult.tier) - TIER_ORDER.indexOf(c2.tierResult.tier));
    if (lDiff <= 2 && tDiff <= 1) swapOk++;
    else if (outliers.length < 5) {
      outliers.push({ lDiff, tDiff, from: `${c1.level}/${c1.tierResult.tier}`, to: `${c2.level}/${c2.tierResult.tier}` });
    }
  }
  const swapPct = (swapOk / 3000) * 100;

  // 2. Respec diversity (1000 random builds)
  const incomingCounts = {};
  let totalSuggestions = 0;
  let repeatedFilmViolations = 0;
  let missingFixViolations = 0;
  for (let i = 0; i < 1000; i++) {
    const b = drawBuild(rand);
    const res = analyzeTop4(b);
    const seenIn = new Set();
    for (const s of res.respecSuggestions) {
      totalSuggestions++;
      if (seenIn.has(s.swapInTitle)) repeatedFilmViolations++;
      seenIn.add(s.swapInTitle);
      if (!s.reason || s.reason.length < 4) missingFixViolations++;
      incomingCounts[s.swapInTitle] = (incomingCounts[s.swapInTitle] || 0) + 1;
    }
  }
  const maxIncoming = Math.max(0, ...Object.values(incomingCounts));
  const maxIncomingPct = totalSuggestions ? (maxIncoming / totalSuggestions) * 100 : 0;

  // 3. Distribution & Level 10 rate & Group Parity (5000 random builds)
  const levelHist = {};
  const tierHist = { S: 0, A: 0, B: 0, C: 0, F: 0 };
  const groups = {
    usOnly: [], nonUs: [],
    pre1980Heavy: [], modern: [],
    animation: [], liveAction: []
  };

  for (let i = 0; i < 5000; i++) {
    const b = drawBuild(rand);
    const c = evaluateCore(b);
    levelHist[c.level] = (levelHist[c.level] || 0) + 1;
    tierHist[c.tierResult.tier]++;

    const tVal = TIER_ORDER.indexOf(c.tierResult.tier);
    const allUS = b.every(m => (m.countries || []).includes('US') && m.original_language === 'en');
    if (allUS) groups.usOnly.push(tVal);
    else groups.nonUs.push(tVal);

    const pre80 = b.filter(m => m.release_year > 0 && m.release_year < 1980).length;
    if (pre80 >= 2) groups.pre1980Heavy.push(tVal);
    else if (pre80 === 0) groups.modern.push(tVal);

    const hasAnim = b.some(m => (m.genres || []).includes('Animation'));
    if (hasAnim) groups.animation.push(tVal);
    else groups.liveAction.push(tVal);
  }

  const avg = arr => arr.length ? (arr.reduce((a, b) => a + b, 0) / arr.length) : 0;
  const l10Count = levelHist[10] || 0;
  const l10Pct = (l10Count / 5000) * 100;

  // 4. Overfit control: 20 random 70/30 splits of numbered anchors
  const validAnchors = anchorsData.anchors.filter(a => a.resolvedFilms && a.resolvedFilms.length === 4);
  let heldOutLvlSum = 0;
  let heldOutTierSum = 0;

  for (let split = 0; split < 20; split++) {
    const shuffled = [...validAnchors].sort(() => rand() - 0.5);
    const cut = Math.floor(shuffled.length * 0.7);
    const train = shuffled.slice(0, cut);
    const test = shuffled.slice(cut);

    // Fit thresholds on train
    const pairs = train
      .filter(a => a.level !== null)
      .map(a => ({ level: a.level, score: computeTasteDepthScore(extractFeatures(a.resolvedFilms), DEFAULT_MODEL.weights) }))
      .sort((a, b) => a.score - b.score);

    const thresholds = [...DEFAULT_MODEL.levelThresholds];
    for (let i = 0; i < 8; i++) {
      const minT = i === 0 ? 4 : thresholds[i - 1] + 2;
      const maxT = i === 7 ? 96 : thresholds[i + 1] - 2;
      let bestT = thresholds[i];
      let bestOk = -1;
      for (let t = minT; t <= maxT; t++) {
        thresholds[i] = t;
        let ok = 0;
        for (const p of pairs) {
          if (Math.abs(scoreToLevel(p.score, thresholds) - p.level) <= 1) ok++;
        }
        if (ok > bestOk) { bestOk = ok; bestT = t; }
      }
      thresholds[i] = bestT;
    }

    const splitModel = { ...DEFAULT_MODEL, levelThresholds: thresholds };
    let lOk = 0, lTot = 0, tOk = 0;
    for (const a of test) {
      const res = evaluateCore(a.resolvedFilms, splitModel);
      if (a.level !== null) {
        lTot++;
        if (Math.abs(res.level - a.level) <= 1) lOk++;
      }
      if (Math.abs(TIER_ORDER.indexOf(res.tierResult.tier) - TIER_ORDER.indexOf(a.tier)) <= 1) tOk++;
    }
    heldOutLvlSum += lTot ? (lOk / lTot) * 100 : 0;
    heldOutTierSum += test.length ? (tOk / test.length) * 100 : 0;
  }

  const report = {
    singleSwapSensitivityPct: Number(swapPct.toFixed(2)),
    outliers,
    respecDiversity: {
      totalSuggestions,
      maxSingleFilmPct: Number(maxIncomingPct.toFixed(2)),
      repeatedFilmViolations,
      missingFixViolations
    },
    distribution5000: {
      levelHist,
      tierHist,
      level10Count: l10Count,
      level10Pct: Number(l10Pct.toFixed(3))
    },
    groupParityMeanTierIndex: {
      usOnly: Number(avg(groups.usOnly).toFixed(2)),
      nonUs: Number(avg(groups.nonUs).toFixed(2)),
      pre1980Heavy: Number(avg(groups.pre1980Heavy).toFixed(2)),
      modern: Number(avg(groups.modern).toFixed(2)),
      animation: Number(avg(groups.animation).toFixed(2)),
      liveAction: Number(avg(groups.liveAction).toFixed(2))
    },
    heldOut20SplitsMeanPct: {
      levelWithin1: Number((heldOutLvlSum / 20).toFixed(1)),
      tierWithin1: Number((heldOutTierSum / 20).toFixed(1))
    }
  };

  console.log(JSON.stringify(report, null, 2));
  return report;
}

if (require.main === module) {
  runAudit();
}

module.exports = { runAudit };
