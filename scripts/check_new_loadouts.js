const { analyzeTop4 } = require('../core/analyzer');
const { anchors } = require('../dev/anchors_resolved.json');
const pool = new Map(anchors.flatMap(a => a.resolvedFilms.map(m => [m.title, m])));
const cases = [
 ['The Holy Mountain','Andrei Rublev','Love Exposure','Mean Girls'],
 ['The Holy Mountain','Andrei Rublev','Love Exposure','The Godfather'],
 ['The Holy Mountain','Andrei Rublev','Love Exposure','Wedding Crashers'],
 ['The Holy Mountain','Andrei Rublev','Gladiator','Mean Girls'],
 ['Fantastic Mr. Fox','Ratatouille','Gladiator','Drive'],
 ['Fantastic Mr. Fox','Shrek','Gladiator','Drive']
];
const key = films => films.map(m => m.tmdb_id).sort().join('-');
for (const titles of cases) {
 const movies = titles.map(title => pool.get(title));
 if (anchors.some(a => key(a.resolvedFilms) === key(movies))) throw Error('Repeated reference example');
 const r = analyzeTop4(movies);
 console.log(JSON.stringify({titles,level:r.level,tier:r.tier,build:r.build.name,perks:r.perks.map(p=>p.name),stats:r.stats.map(s=>s.value),attacks:r.enemies.map(e=>e.attack),boss:r.secretBossNote}));
}
