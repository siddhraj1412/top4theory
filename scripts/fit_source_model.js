const fs = require('fs');
const { extractFeatures } = require('../core/analyzer');
const anchors = require('../dev/anchors_resolved.json').anchors;

// Only reusable counts enter the classifier. Exclude titles, IDs and actor names.
const rows = anchors.map(anchor => ({ ...anchor, features: extractFeatures(anchor.resolvedFilms) }));
const features = Object.keys(rows[0].features).filter(key => /Count$/.test(key) && typeof rows[0].features[key] === 'number');
function impurity(rows, field) {
  const counts = new Map();
  for (const row of rows) counts.set(row[field], (counts.get(row[field]) || 0) + 1);
  return rows.length - [...counts.values()].reduce((sum, count) => sum + count * count / rows.length, 0);
}
function fit(rows, field) {
  let best;
  for (const key of features) {
    for (const threshold of new Set(rows.map(row => row.features[key]))) {
      const low = rows.filter(row => row.features[key] < threshold);
      const high = rows.filter(row => row.features[key] >= threshold);
      if (!low.length || !high.length) continue;
      const loss = impurity(low, field) + impurity(high, field);
      if (!best || loss < best.loss) best = { key, threshold, low, high, loss };
    }
  }
  if (!best || impurity(rows, field) === 0) {
    return [...rows].sort((a,b) => rows.filter(r => r[field] === b[field]).length - rows.filter(r => r[field] === a[field]).length)[0][field];
  }
  return [best.key, best.threshold, fit(best.low, field), fit(best.high, field)];
}
const model = { maxEpicCountForLevel: Math.max(...rows.filter(row => row.level != null).map(row => row.features.longRuntimeCount)) };
for (const field of ['level','tier','build']) model[field] = fit(rows.filter(row => row[field] != null), field);
fs.writeFileSync(require.resolve('../data/model.json').replace('model.json','source-model.json'), JSON.stringify(model, null, 2) + '\n');
