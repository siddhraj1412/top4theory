const { analyzeTop4 } = require('../core/analyzer');
const { anchors } = require('../dev/anchors_resolved.json');
const canon = require('../data/canon.json');
const seen = new Set(require('./audit_new_combinations'));
const pool = [...new Map(anchors.flatMap(a => a.resolvedFilms.map(m => [m.tmdb_id, m]))).values()];
const film = title => pool.find(m => m.title === title);
const deep = pool.filter(m => m.directors.some(d => canon.auteursDeep.includes(d.toLowerCase())));
const failures = {};
let seed = 271828;
function pick(list) { seed = seed * 16807 % 2147483647; return list[seed % list.length]; }
for (let i = 0; i < 1000;) {
  const mode = i % 5;
  const base = [[], ['The Godfather'], [i % 2 ? 'Serial Mom' : 'Mean Girls'], ['Star Wars: Episode III - Revenge of the Sith'], []][mode];
  const candidates = [pool.filter(m => m.release_year >= 1980 && m.release_year < 1990), deep, deep, pool, pool.filter(m => m.runtime >= 170)][mode];
  const set = new Set(base.map(film));
  while (set.size < 4) set.add(pick(candidates));
  const movies = [...set];
  const key = movies.map(m=>m.tmdb_id).sort().join('/');
  if (seen.has(key)) continue;
  seen.add(key);
  i++;
  const r = analyzeTop4(movies);
  const attacks = r.enemies.map(e => e.attack);
  const stats = Object.fromEntries(r.stats.map(s => [s.key, s.value]));
  const has = id => r.perks.some(p => p.id === id);
  const checks = [
    ['era cap', ['C','F'].includes(r.tier) || r.build.shortName === 'Guilty Pleasure' && stats.happiness === 100 && r.tier === 'B'],
    ['classic shield', r.tier === 'S' && !!r.secretBossNote && !attacks.length],
    ['guilty shield', has('guilty_pleasure_shield') && r.tier === 'S' && !attacks.includes('Pretentious Attack')],
    ['prequel counter', has('prequel_apologist') && (r.secretBossNote || attacks.includes('Prequel Backlash / Noob Attack')) && r.doubleEdged.some(d => d.label === 'Prequel Apologist')],
    ['attention span', stats.attentionSpan === 100]
  ];
  const [rule, pass] = checks[mode];
  const snapshot = { titles: movies.map(m=>m.title), level:r.level, tier:r.tier, build:r.build.name, attacks, happiness:stats.happiness, attention:stats.attentionSpan };
  if(i<=5) console.log(rule, JSON.stringify(snapshot));
  if(!pass) {
    if(!failures[rule]) console.log('first failure',rule,JSON.stringify(snapshot));
    failures[rule]=(failures[rule]||0)+1;
  }
}
console.log('1000 additional combinations',failures);
if(Object.keys(failures).length) process.exitCode=1;
module.exports = seen;
