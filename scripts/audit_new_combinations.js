const {analyzeTop4} = require('../core/analyzer');
const {anchors} = require('../dev/anchors_resolved.json');
const canon = require('../data/canon.json');
const items = require('../data/items.json');
const pool = [...new Map(anchors.flatMap(a => a.resolvedFilms.map(m => [m.tmdb_id,m]))).values()];
const key = ms => ms.map(m=>m.tmdb_id).sort().join('/');
const seen = new Set(anchors.map(a=>key(a.resolvedFilms)));
let seed = 4519;
const pick = list => list[(seed = seed*16807 % 2147483647) % list.length];
const starter = m => canon.starterPackTitles.includes(m.title.toLowerCase());
const wild = m => items[m.tmdb_id]?.wildCard;
const title = t => pool.find(m=>m.title===t);
const failures = {}, checks = {};
for(let i=0;i<1000;){
  const mode = i%5;
  const ms = new Set(mode===0 ? [pick(pool.filter(wild))] : mode===1 ? [title('Fight Club'),title('Marty Supreme')] : mode===2 ? [title('The Wolf of Wall Street')] : mode===3 ? [title('Fantastic Mr. Fox'),title('Ratatouille')] : []);
  while(ms.size<4) ms.add(pick(mode===0 ? pool.filter(starter) : pool));
  const movies=[...ms];
  if(seen.has(key(movies))) continue;
  seen.add(key(movies)); i++;
  const r=analyzeTop4(movies), ids=r.perks.map(p=>p.id);
  function check(rule, pass){checks[rule]=(checks[rule]||0)+1;if(!pass) failures[rule]=(failures[rule]||0)+1;}
  const hasWild=movies.some((m,j)=>wild(m)&&movies.every((n,k)=>j===k||starter(n)));
  check('wild perk', ids.includes('imdb_wild_card')===hasWild);
  if(mode===0) check('wild build',r.build.name==='IMDb Starter Pack'||movies.some(m=>m.title==='The Wolf of Wall Street')&&r.build.name.startsWith('Film Bro'));
  if(mode===1) check('red flag',r.build.name==='Red Flag');
  if(mode===2) check('film bro',r.build.name.startsWith('Film Bro')||r.build.name==='Red Flag'&&movies.includes(title('Fight Club'))&&movies.includes(title('Marty Supreme')));
  if(mode===3) check('quirky unlock',ids.includes('quirky_unlock'));
  check('stat bounds',r.stats.length===6&&r.stats.every(s=>Number.isInteger(s.value)&&s.value>=0&&s.value<=100));
}
console.log({checks,failures});
process.exitCode=Object.keys(failures).length?1:0;
module.exports = seen;
