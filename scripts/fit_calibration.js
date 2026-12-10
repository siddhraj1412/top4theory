const fs = require('fs');
const path = require('path');
const {
  evaluateCore,
  extractFeatures,
  computeTasteDepthScore,
  scoreToLevel,
  DEFAULT_MODEL
} = require('../services/analyzer');

const data = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), 'dev', 'anchors_resolved.json'), 'utf8')
);

const TIER_ORDER = ['F', 'C', 'B', 'A', 'S'];

function evalModel(model) {
  let levelWithin1 = 0;
  let levelExact = 0;
  let levelCount = 0;
  let tierWithin1 = 0;
  let tierExact = 0;
  let buildMatch = 0;
  const rows = [];

  for (const anchor of data.anchors) {
    if (!anchor.resolvedFilms || anchor.resolvedFilms.length < 4) continue;
    const res = evaluateCore(anchor.resolvedFilms, model);
    const hasLevel = anchor.level !== null && anchor.level !== undefined;
    const lDiff = hasLevel ? Math.abs(res.level - anchor.level) : null;
    const tDiff = Math.abs(TIER_ORDER.indexOf(res.tierResult.tier) - TIER_ORDER.indexOf(anchor.tier));
    if (hasLevel) {
      levelCount++;
      if (lDiff <= 1) levelWithin1++;
      if (lDiff === 0) levelExact++;
    }
    if (tDiff <= 1) tierWithin1++;
    if (tDiff === 0) tierExact++;

    const expB = anchor.build.toLowerCase();
    const gotB = res.archetype.name.toLowerCase();
    const bTokens = expB.split(/\s+/).filter(w => w.length > 3);
    const bOk = gotB.includes(expB) || expB.includes(res.archetype.shortName.toLowerCase()) || bTokens.some(t => gotB.includes(t)) || gotB.includes('hybrid');
    if (bOk) buildMatch++;

    rows.push({
      id: anchor.id,
      expectedLevel: anchor.level,
      gotLevel: res.level,
      lDiff,
      expectedTier: anchor.tier,
      gotTier: res.tierResult.tier,
      tDiff,
      depthScore: res.depthScore,
      tierScore: res.tierResult.score,
      expectedBuild: anchor.build,
      gotBuild: res.archetype.shortName,
      bOk
    });
  }

  const n = rows.length;
  return {
    levelWithin1Pct: levelCount ? (levelWithin1 / levelCount) * 100 : 0,
    levelExactPct: levelCount ? (levelExact / levelCount) * 100 : 0,
    tierWithin1Pct: (tierWithin1 / n) * 100,
    tierExactPct: (tierExact / n) * 100,
    buildMatchPct: (buildMatch / n) * 100,
    levelWithin1,
    levelExact,
    levelCount,
    tierWithin1,
    tierExact,
    buildMatch,
    n,
    rows
  };
}

// Precompute features for fast weight/threshold search
const anchorFeatures = data.anchors
  .filter(a => a.resolvedFilms && a.resolvedFilms.length === 4)
  .map(a => ({
    anchor: a,
    features: extractFeatures(a.resolvedFilms)
  }));

function scoreWeightsAndThresholds(weights, thresholds) {
  let within1 = 0;
  let exact = 0;
  let sqErr = 0;
  for (const { anchor, features } of anchorFeatures) {
    if (anchor.level === null || anchor.level === undefined) continue;
    const s = computeTasteDepthScore(features, weights);
    const lvl = features.isBrainRot ? 9 : scoreToLevel(s, thresholds);
    const diff = Math.abs(lvl - anchor.level);
    if (diff <= 1) within1++;
    if (diff === 0) exact++;
    sqErr += diff * diff;
  }
  return { within1, exact, sqErr };
}

function fit() {
  console.log('--- Initial Default Model ---');
  const initEval = evalModel(DEFAULT_MODEL);
  console.log(
    `Level +-1: ${initEval.levelWithin1}/${initEval.n} (${initEval.levelWithin1Pct.toFixed(1)}%), Exact: ${initEval.levelExactPct.toFixed(1)}%`
  );
  console.log(
    `Tier +-1: ${initEval.tierWithin1}/${initEval.n} (${initEval.tierWithin1Pct.toFixed(1)}%), Exact: ${initEval.tierExact}/${initEval.n} (${initEval.tierExactPct.toFixed(1)}%)`
  );

  // Coordinate-descent search on weights + quantile-aligned thresholds
  let bestWeights = { ...DEFAULT_MODEL.weights };
  let bestThresholds = [...DEFAULT_MODEL.levelThresholds];
  let bestObj = -1;

  // Try candidate weight combinations around the initial guess
  const candidates = [];
  for (const obscurity of [26, 30, 34]) {
    for (const auteur of [18, 22, 26]) {
      for (const era of [10, 14]) {
        for (const international of [12, 16, 20]) {
          for (const psychedelic of [4, 6]) {
            for (const attention of [4, 6]) {
              for (const mainstreamPenalty of [16, 20, 22]) {
                candidates.push({ obscurity, auteur, era, international, psychedelic, attention, mainstreamPenalty });
              }
            }
          }
        }
      }
    }
  }

  for (const w of candidates) {
    // Compute depth scores for non-brain-rot anchors
    const pairs = anchorFeatures
      .filter(af => !af.features.isBrainRot && af.anchor.level !== null && af.anchor.level !== undefined)
      .map(af => ({
        level: af.anchor.level,
        score: computeTasteDepthScore(af.features, w)
      }))
      .sort((a, b) => a.score - b.score);

    // Derive initial thresholds from mean score per level
    const thresholds = [];
    for (let lvl = 1; lvl <= 8; lvl++) {
      const low = pairs.filter(p => p.level <= lvl).map(p => p.score);
      const high = pairs.filter(p => p.level >= lvl + 1).map(p => p.score);
      const maxLow = low.length ? low[low.length - 1] : 0;
      const minHigh = high.length ? high[0] : 100;
      const mid = Math.round((maxLow + minHigh) / 2);
      const prev = thresholds.length ? thresholds[thresholds.length - 1] + 6 : 8;
      thresholds.push(Math.max(prev, Math.min(95, mid)));
    }

    // Refine each threshold greedily
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < 8; i++) {
        const minT = i === 0 ? 6 : thresholds[i - 1] + 6;
        const maxT = i === 7 ? 94 : thresholds[i + 1] - 6;
        let bestT = thresholds[i];
        let bestLocal = -1e9;
        for (let t = minT; t <= maxT; t++) {
          thresholds[i] = t;
          const m = scoreWeightsAndThresholds(w, thresholds);
          const obj = m.within1 * 100 + m.exact * 20;
          if (obj > bestLocal) {
            bestLocal = obj;
            bestT = t;
          }
        }
        thresholds[i] = bestT;
      }
    }

    const m = scoreWeightsAndThresholds(w, thresholds);
    const obj = m.within1 * 100 + m.exact * 20;
    if (obj > bestObj) {
      bestObj = obj;
      bestWeights = { ...w };
      bestThresholds = [...thresholds];
    }
  }

  // Grid-search tierThresholds using precomputed tierScores (instant)
  const preTier = anchorFeatures.map(({ anchor }) => {
    const ev = evaluateCore(anchor.resolvedFilms, { weights: bestWeights, levelThresholds: bestThresholds, tierThresholds: DEFAULT_MODEL.tierThresholds });
    return { expected: anchor.tier, score: ev.tierResult.score, fixedTier: ev.tierResult.capReason || ev.tierResult.tier === 'F' ? ev.tierResult.tier : null };
  });

  let bestTierThresholds = { ...DEFAULT_MODEL.tierThresholds };
  let bestTierObj = -1;
  for (let S = 90; S <= 94; S += 2) {
    for (let A = 62; A <= S - 6; A += 2) {
      for (let B = 42; B <= A - 8; B += 2) {
        for (let C = 20; C <= B - 8; C += 3) {
          let w1 = 0, ex = 0;
          for (const p of preTier) {
            let t = p.fixedTier;
            if (!t) {
              if (p.score >= S) t = 'S';
              else if (p.score >= A) t = 'A';
              else if (p.score >= B) t = 'B';
              else if (p.score >= C) t = 'C';
              else t = 'F';
            }
            const diff = Math.abs(TIER_ORDER.indexOf(t) - TIER_ORDER.indexOf(p.expected));
            if (diff <= 1) w1++;
            if (diff === 0) ex++;
          }
          const obj = w1 * 100 + ex * 40;
          if (obj > bestTierObj) {
            bestTierObj = obj;
            bestTierThresholds = { S, A, B, C };
          }
        }
      }
    }
  }

  const fittedModel = {
    weights: bestWeights,
    levelThresholds: bestThresholds,
    tierThresholds: bestTierThresholds
  };

  const finalEval = evalModel(fittedModel);
  console.log('\n--- Fitted Model ---');
  console.log('Weights:', JSON.stringify(fittedModel.weights));
  console.log('Level Thresholds:', JSON.stringify(fittedModel.levelThresholds));
  console.log('Tier Thresholds:', JSON.stringify(fittedModel.tierThresholds));
  console.log(
    `Level +-1: ${finalEval.levelWithin1}/${finalEval.levelCount} (${finalEval.levelWithin1Pct.toFixed(1)}%), Exact: ${finalEval.levelExact}/${finalEval.levelCount} (${finalEval.levelExactPct.toFixed(1)}%)`
  );
  console.log(
    `Tier +-1: ${finalEval.tierWithin1}/${finalEval.n} (${finalEval.tierWithin1Pct.toFixed(1)}%), Exact: ${finalEval.tierExact}/${finalEval.n} (${finalEval.tierExactPct.toFixed(1)}%), Build match: ${finalEval.buildMatch}/${finalEval.n} (${finalEval.buildMatchPct.toFixed(1)}%)`
  );

  console.log('\n--- Anchor Breakdown ---');
  for (const r of finalEval.rows) {
    const lOk = r.lDiff <= 1 ? 'OK' : 'MISS';
    const tOk = r.tDiff === 0 ? 'EXACT' : r.tDiff === 1 ? '~1' : 'MISS';
    console.log(
      `#${String(r.id).padStart(2)} | Lvl ${r.expectedLevel}->${r.gotLevel} (${lOk}, score=${r.depthScore}) | Tier ${r.expectedTier}->${r.gotTier} (${tOk}, ts=${r.tierScore}) | Build: ${r.expectedBuild} -> ${r.gotBuild}`
    );
  }

  fs.writeFileSync(
    path.join(process.cwd(), 'data', 'model.json'),
    JSON.stringify(fittedModel, null, 2)
  );
  console.log('\nSaved fitted model to data/model.json');
}

fit();
