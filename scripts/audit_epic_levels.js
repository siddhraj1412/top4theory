const { analyzeTop4, extractFeatures, DEFAULT_MODEL } = require('../core/analyzer');
const { anchors } = require('../dev/anchors_resolved.json');
const seen = new Set(require('./audit_build_levels'));
const pool = [...new Map(anchors.flatMap(a => a.resolvedFilms.map(m => [m.tmdb_id,m]))).values()];
const long = pool.filter(m => m.runtime >= 170);
const short = pool.filter(m => m.runtime < 170);
let seed = 98107;
const pick = values => values[(seed = seed*16807%2147483647)%values.length];
function trace(movies) {
  const f = extractFeatures(movies), w = DEFAULT_MODEL.weights;
  const parts = [18,f.obscurityAvg*w.obscurity,Math.min(1,(f.deepAuteurCount + f.anyAuteurCount)/6.4)*w.auteur,
    Math.min(1,(.65*f.pre1980Count+.35*f.pre1960Count+.22*f.pre1990Count)/3)*w.era,
    f.nonEnglishCount/4*w.international, Math.min(1,f.psychedelicCount/2.5)*w.psychedelic,
    Math.min(1,f.longRuntimeCount/2)*w.attention,
    -Math.min(1,f.mainstreamAvg+.22*f.starterPackCount/4+(f.filmBroCount>=2&&!f.deepAuteurCount&&!f.nonEnglishCount?.22:0))*w.mainstreamPenalty];
  const score=Math.max(0,Math.min(100,Math.round(parts.reduce((a,b)=>a+b,0))));
  return { parts:parts.map(n=>+n.toFixed(2)), score, expected:1+DEFAULT_MODEL.levelThresholds.filter(n=>score>=n).length };
}
for(const titles of [['The Odyssey',"Schindler's List",'Scarface','The Godfather'],['The Wolf of Wall Street','The Lord of the Rings: The Return of the King','The Deer Hunter','Oppenheimer']]){
 const movies=titles.map(t=>pool.find(m=>m.title===t));console.log(titles[0],trace(movies),analyzeTop4(movies).level);
}
const failures=[0,0];
for(let i=0;i<1000;){
 const four=i%10===0, set=new Set(four?[]:[pick(short)]);
 while(set.size<4)set.add(pick(long));
 const movies=[...set], key=movies.map(m=>m.tmdb_id).sort().join('/');
 if(seen.has(key))continue;
 seen.add(key); i++;
 const r=analyzeTop4(movies), t=trace(movies);
 if(r.level!==t.expected || r.depthScore!==t.score){
  const group=Number(four);
  if(!failures[group])console.log('First mismatch',movies.map(m=>m.title),r.level,t.expected,t.score,r.build.name,r.tier);
  failures[group]++;
 }
}
console.log('Depth-scale mismatches (three epics, four epics)',failures);
if(failures.some(Boolean))process.exitCode=1;
