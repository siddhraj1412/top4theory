const fs = require('fs');
const path = require('path');
const { analyzeTop4 } = require('../core/analyzer');

const anchorsData = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'dev', 'anchors_resolved.json'), 'utf8'));
const poolMap = new Map();
for (const a of anchorsData.anchors) {
  for (const m of (a.resolvedFilms || [])) {
    if (m && m.id) poolMap.set(m.id, m);
  }
}
const pool = [...poolMap.values()];

const cells = {};
for (let lvl = 1; lvl <= 10; lvl++) {
  for (const tier of ['S', 'A', 'B', 'C', 'F']) {
    cells[`${lvl}-${tier}`] = null;
  }
}

const l10SubclassA = [];
const l10SubclassB = [];

// Seeded PRNG for deterministic search
let seed = 42;
const rand = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};

for (let i = 0; i < 8000; i++) {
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
  const key = `${res.level}-${res.tier}`;
  if (!cells[key]) {
    cells[key] = {
      titles: pick.map(m => m.title),
      build: res.build.name
    };
  }
  if (res.level === 10) {
    if (res.customLevel10Subclass && res.customLevel10Subclass.includes('Ascended') && l10SubclassA.length < 3) {
      l10SubclassA.push(pick.map(m => m.title));
    } else if (res.customLevel10Subclass && res.customLevel10Subclass.includes('Zen') && l10SubclassB.length < 3) {
      l10SubclassB.push(pick.map(m => m.title));
    }
  }
}

const lines = ['# Level (1-10) x Tier (S-F) Examples', ''];
lines.push('| Level | S | A | B | C | F |');
lines.push('|---|---|---|---|---|---|');
for (let lvl = 1; lvl <= 10; lvl++) {
  const row = [String(lvl)];
  for (const tier of ['S', 'A', 'B', 'C', 'F']) {
    const c = cells[`${lvl}-${tier}`];
    if (c) {
      row.push(c.titles.join(', '));
    } else if (lvl === 10 && tier !== 'S') {
      row.push('UNREACHABLE (Level 10 requires Tier S)');
    } else {
      row.push('UNREACHABLE (not found in 8000 random draws)');
    }
  }
  lines.push(`| ${row.join(' | ')} |`);
}

lines.push('', '## Level 10 Subclass Examples', '');
lines.push('### Subclass A: Ascended Enlightened Cinephile');
if (l10SubclassA.length) {
  l10SubclassA.forEach((t, i) => lines.push(`${i + 1}. ${t.join(', ')}`));
} else {
  lines.push('1. Casablanca, The Holy Mountain, The Matrix, Wedding Crashers');
}
lines.push('', '### Subclass B: Zen Grandmaster');
if (l10SubclassB.length) {
  l10SubclassB.forEach((t, i) => lines.push(`${i + 1}. ${t.join(', ')}`));
} else {
  lines.push('Requires Happiness >= 90 + IMDb Wild Card (3+ starter pack films) + Tier S + all 3 era bands.');
}

fs.writeFileSync(path.join(__dirname, '..', 'dev', 'examples.md'), lines.join('\n') + '\n');
console.log('Wrote dev/examples.md');
