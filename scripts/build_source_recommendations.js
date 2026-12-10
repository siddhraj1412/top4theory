const fs = require('fs');
const path = require('path');
const { anchors } = require('../dev/anchors_resolved.json');
const { sourceTagsFor } = require('../core/analyzer');

const sourceBacked = /Legendary item|Rare Drop|OP item|Universal item|Early-game legendary|Starter.?Pack|Mid-Game|Tutorial item|DLC item|BFI Mod|Wild Card|Generalist|Versatility|Custom-Crafted|Self-Credit|Guilty Pleasure Shield|Core \/ Signature|Cinematography booster|Film History booster|Future Legendary/i;
const unique = new Map();

for (const anchor of anchors) {
  for (const movie of anchor.resolvedFilms || []) {
    const id = Number(movie.tmdb_id || movie.id);
    if (!id || unique.has(id)) continue;
    const tags = sourceTagsFor(movie).types;
    if (!tags.some(tag => sourceBacked.test(tag))) continue;
    unique.set(id, {
      ...movie,
      source_item_types: tags.filter(tag => sourceBacked.test(tag))
    });
  }
}

const output = [...unique.values()].sort((a, b) => a.title.localeCompare(b.title));
fs.writeFileSync(path.join(__dirname, '..', 'data', 'recommendation-pool.json'), JSON.stringify(output, null, 2) + '\n');
console.log(`Saved ${output.length} unique source-tagged recommendation items.`);
