const {analyzeTop4}=require('../core/analyzer');
const pool=require('../dev/anchors_resolved.json').anchors.flatMap(a=>a.resolvedFilms);
const cases=[
['The Shawshank Redemption','Forrest Gump','Vertigo','Jaws'],
['The Shining','Steel Magnolias','Drive','Jaws'],
['The Shining','Steel Magnolias','Get Out','Jaws'],
['Forrest Gump','Interview with the Vampire','Drive','Jaws'],
['Lincoln','Chinatown','Jaws','Drive'],
['Rudy','Bull Durham','Mrs. Doubtfire','Drive'],
['The Tree of Life','Sinners','School of Rock','Drive'],
['The Social Network','Oppenheimer','The Prestige','Jaws']
];
for(const titles of cases){
 const movies=titles.map(t=>pool.find(m=>m.title===t)||pool.find(m=>m.title.toLowerCase().endsWith(t.toLowerCase())));
 if(movies.includes(undefined))throw Error(titles);
 const r=analyzeTop4(movies);
 console.log(JSON.stringify([movies.map(m=>m.title),r.level,r.tier,r.build.name,r.specialPairs,r.perks.map(p=>p.name),r.enemies.map(e=>e.faction+' / '+e.attack)]));
}
