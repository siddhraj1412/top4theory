const { analyzeTop4 } = require('../core/analyzer');
const { anchors } = require('../dev/anchors_resolved.json');
const seen = new Set(require('./audit_ranked_rules'));
const pool = [...new Map(anchors.flatMap(a => a.resolvedFilms.map(m => [m.tmdb_id, m]))).values()];
const named = title => pool.find(m => m.title === title);
const long = pool.filter(m => m.runtime >= 170);
const fifties = pool.filter(m => m.release_year >= 1950 && m.release_year < 1960);
let seed = 12883;
const pick = values => values[(seed = seed * 16807 % 2147483647) % values.length];
const groups = ['long runtimes', '1950s purist', 'swords and sandals', 'red flag'];
const failures = {};
for (let i=0; i<1000;) {
  const group = i % groups.length;
  const movies = new Set([[], [], ['Gladiator','Troy'], ['Fight Club','Marty Supreme']][group].map(named));
  while (movies.size < 4) movies.add(pick([long, fifties, pool, pool][group]));
  const ms = [...movies];
  const key = ms.map(m=>m.tmdb_id).sort().join('/');
  if (seen.has(key)) continue;
  seen.add(key);
  i++;
  const result = analyzeTop4(ms);
  const pass = [
    result.level > 1,
    result.build.name.includes('1950s Purist') || result.tier === 'S' && !!result.secretBossNote,
    result.build.name.includes('Swords and Sandals') || result.specialPairs.some(p=>p.includes('Swords and Sandals')),
    result.build.shortName === 'Red Flag'
  ][group];
  if (!pass) {
    if (!failures[groups[group]]) console.log(groups[group], ms.map(m=>m.title), result.level,result.tier,result.build.name);
    failures[groups[group]]=(failures[groups[group]]||0)+1;
  }
}
console.log('1000 new level/build checks', failures);
if(Object.keys(failures).length) process.exitCode=1;
module.exports = seen;
