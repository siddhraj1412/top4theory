const fs=require('fs'),path=require('path'),os=require('os'),{spawn}=require('child_process');
const {anchors}=require('../dev/anchors_resolved.json');
const dir='D:/LBtop4/top4theory/dev';
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
(async()=>{
 const app=require('../server');
 const server=await new Promise(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s));});
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),'top4-picker-'));
 const debugPort=Number(process.env.TOP4_DEBUG_PORT||9222)+Math.floor(Math.random()*1000);
 const browser=spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',['--headless=new','--disable-gpu','--no-first-run','--remote-debugging-port='+debugPort,'--user-data-dir='+profile,'about:blank'],{windowsHide:true,stdio:'ignore'});
 try {
  const port=debugPort;
  for(let i=0;i<100;i++){try{await fetch('http://127.0.0.1:'+port+'/json/version');break}catch{await wait(100)}}
  const target=(await(await fetch('http://127.0.0.1:'+port+'/json')).json()).find(x=>x.type==='page');
  const ws=new WebSocket(target.webSocketDebuggerUrl);await Promise.race([new Promise(resolve=>ws.onopen=resolve),wait(3000).then(()=>{throw Error('Could not open Edge debugging WebSocket')})]);
  let id=0;const pending=new Map();ws.onmessage=e=>{const m=JSON.parse(e.data);if(pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id)}};
  const cmd=(method,params={})=>new Promise(resolve=>{pending.set(++id,resolve);ws.send(JSON.stringify({id,method,params}))});
  const ev=async expression=>{const m=await cmd('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(m.result?.exceptionDetails)throw Error(m.result.exceptionDetails.exception?.description||'browser eval error');return m.result?.result.value};
  await cmd('Page.navigate',{url:'http://127.0.0.1:'+server.address().port});
  for(let i=0;i<100&&!await ev("document.getElementById('summaryStripText')");i++)await wait(100);
  await ev('window.__originalTimeout=window.setTimeout; window.setTimeout=(fn,ms,...args)=>window.__originalTimeout(fn,ms===3000?0:ms,...args); true');
  const report=[];
  for(const a of anchors){
   const picks=a.resolvedFilms.map(m=>({id:m.tmdb_id||m.id,title:m.title,poster:m.poster_path||null}));
   await ev('Object.assign(selectedMovies,{1:'+JSON.stringify(picks[0])+',2:'+JSON.stringify(picks[1])+',3:'+JSON.stringify(picks[2])+',4:'+JSON.stringify(picks[3])+'}); analyzeTop4(); true');
   for(let i=0;i<300;i++){await wait(100);const done=await ev("document.getElementById('result') && !document.getElementById('result').classList.contains('hidden') && document.getElementById('summaryStripText').textContent.includes('Tier')");if(done)break;if(i===299)throw Error('analysis timeout for '+a.id)}
   const actual=await ev("({level:currentResult.analysis.level,tier:currentResult.analysis.tier,build:currentResult.analysis.build.displayName||currentResult.analysis.build.name,summary:document.getElementById('summaryStripText').textContent,posterCount:document.querySelectorAll('#movieGrid img').length})");
   const expectNames={'Tutorial Franchise':'Tutorial','Modded Starter Pack':'Modded IMDb Starter Pack','80s Fantasy':'80s Fantasy Enthusiast','Boomer Nostalgia Fantasy Hybrid':'Boomer Nostalgia','Cinephile Dad':'Dad / Cinephile Dad','Old Head 1950s Purist':'Old Head / 1950s Purist','Cinephile with Shield':'Cinephile','Cinephile with Universal Classic':'Cinephile','Self-Credit Pattern':'Jeff Goldblum','Horror Romance Hybrid':'Horror Connoisseur / Romance Enthusiast Hybrid','Single Franchise Meme':'Shrek Supremacist','Director Fanboy':'Christopher Nolan Fanboy','Jack of All Trades Hybrid':'Jack-of-All-Trades Hybrid','Boomer Nostalgia Hangout':'Boomer Nostalgia','Film Bro Swords and Sandals':'Film Bro / Swords & Sandals Bro'};
   const expected={level:a.level,tier:a.tier,build:expectNames[a.build]||a.build};
   report.push({person:a.id,films:a.films,expected,actual,match:actual.tier===expected.tier&&actual.build===expected.build&&(expected.level==null||actual.level===expected.level)});
   if(a.id%8===0)console.log('picker checked',a.id,'/',anchors.length);
  }
  fs.writeFileSync(path.join(dir,'all-source-top4-picker-results.json'),JSON.stringify(report,null,2));
  console.log(JSON.stringify({total:report.length,matched:report.filter(x=>x.match).length,mismatches:report.filter(x=>!x.match)},null,2));
  ws.close();
 } finally {browser.kill();server.close();}
})().catch(e=>{console.error(e);process.exit(1)});
