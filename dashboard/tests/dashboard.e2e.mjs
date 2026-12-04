// Browser checks. Run with a static server URL; CHROME_BIN can select a browser.
import {spawn} from 'node:child_process';
import {mkdtemp,mkdir,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import data from '../src/data.js';

const base=process.argv[2];
if(!base)throw Error('Pass the dashboard URL, including its named folder.');
const screenshots=process.argv[3];
if(screenshots)await mkdir(screenshots,{recursive:true});
const profile=await mkdtemp(path.join(tmpdir(),'superr-browser-'));
const chrome=spawn(process.env.CHROME_BIN||'C:/Program Files/Google/Chrome/Application/chrome.exe',
 ['--headless=new','--no-first-run','--disable-extensions','--disable-sync','--disable-gpu',
 '--disable-background-networking','--remote-debugging-pipe','--user-data-dir='+profile],
 {windowsHide:true,stdio:['ignore','ignore','pipe','pipe','pipe']});
chrome.on('error',error=>{console.error(error);process.exit(1);});
chrome.stderr.on('data',chunk=>{if(chunk.toString().includes('ERROR'))process.stderr.write(chunk);});
let next=0,buffer='',loaded;
const replies=new Map(),requests=[],errors=[];
chrome.stdio[4].on('data',chunk=>{
 buffer+=chunk.toString();
 for(let end;(end=buffer.indexOf('\0'))>=0;){
  const message=JSON.parse(buffer.slice(0,end));buffer=buffer.slice(end+1);
  if(message.method==='Page.loadEventFired')loaded?.();
  if(message.method==='Network.requestWillBeSent')requests.push(message.params.request.url);
  if(message.method==='Runtime.exceptionThrown')errors.push(message.params.exceptionDetails);
  const pending=replies.get(message.id);
  if(pending){replies.delete(message.id);message.error?pending.reject(Error(message.error.message)):pending.resolve(message.result);}
 }
});
function send(method,params={},sessionId){const id=++next;return new Promise((resolve,reject)=>{const timeout=setTimeout(()=>{replies.delete(id);reject(Error('Browser command timed out: '+method));},12000);replies.set(id,{resolve:value=>{clearTimeout(timeout);resolve(value);},reject:error=>{clearTimeout(timeout);reject(error);}});chrome.stdio[3].write(JSON.stringify({id,method,params,sessionId})+'\0');});}
const timer=setTimeout(()=>{chrome.kill();process.exit(1);},55000);
try{
 const {targetId}=await send('Target.createTarget',{url:'about:blank'});
 const {sessionId}=await send('Target.attachToTarget',{targetId,flatten:true});
 const page=(method,params)=>send(method,params,sessionId);
 await page('Page.enable');await page('Runtime.enable');await page('Network.enable');
 const evaluate=async expression=>{const r=await page('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true,userGesture:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;};
 const check=async expression=>assert.ok(await evaluate(expression),expression);
 const wait=async expression=>{for(let i=0;i<80;i++){if(await evaluate(expression))return;await new Promise(r=>setTimeout(r,50));}throw Error('Timed out: '+expression);};
 const click=selector=>evaluate('document.querySelector('+JSON.stringify(selector)+').click()');
 const go=async hash=>{const ready=new Promise(resolve=>loaded=resolve);const navigation=await page('Page.navigate',{url:base+'#'+hash});if(navigation.errorText)throw Error(navigation.errorText);if(navigation.loaderId)await ready;await wait("document.querySelector('main h1')!==null");};
 const hash=async value=>{await evaluate('location.hash='+JSON.stringify(value));await new Promise(r=>setTimeout(r,100));};
 const screenshot=async name=>{if(!screenshots)return;await evaluate('Promise.all(document.getAnimations().map(a=>a.finished.catch(()=>{})))');const image=await page('Page.captureScreenshot',{format:'png'});await writeFile(path.join(screenshots,name+'.png'),Buffer.from(image.data,'base64'));};
 await page('Emulation.setDeviceMetricsOverride',{width:390,height:850,deviceScaleFactor:1,mobile:true});
 await go('overview');await new Promise(r=>setTimeout(r,600));
 await check("document.querySelector('video').preload==='none' && !document.querySelector('video').getAttribute('src') && !document.querySelector('video source')");
 assert.equal(requests.filter(u=>u.includes('journey.mp4')).length,0,'Video must not load before Play');
 assert.equal(requests.filter(u=>/\/data\.js(?:\?|$)/.test(u)).length,0,'Overview must not fetch the full scouting dataset');
 await check("document.querySelector('meta[property=\"og:image\"]').content.endsWith('/share-preview.png')");
 await click('[data-play-journey]');await wait("document.querySelector('video').getAttribute('src')?.includes('journey.mp4')");
 await new Promise(r=>setTimeout(r,500));assert.ok(requests.some(u=>u.includes('journey.mp4')));
 await hash('batters');await wait("document.querySelectorAll('.pi-player-card').length===10");
 assert.ok(requests.some(u=>/\/data\.js(?:\?|$)/.test(u)),'Opening rankings loads the full dataset');
 await check("getComputedStyle(document.querySelector('.pi-table-scroll')).display==='none' && getComputedStyle(document.querySelector('.pi-mobile-cards')).display==='grid'");
 assert.deepEqual(await evaluate("[...document.querySelectorAll('.pi-card-open')].map(e=>+e.dataset.player)"),data.batters.slice(0,10).map(p=>p.player_id));
 await evaluate("document.querySelector('.pi-mobile-cards').scrollIntoView()");await screenshot('mobile-cards');
 await click('.pi-player-card .pi-caveat summary');await check("document.querySelector('.pi-player-card .pi-caveat').open");
 await click('.pi-mobile-cards [data-player="768"]');await wait("location.hash==='#batters/768' && document.querySelector('dialog[open]')");
 await evaluate("navigator.clipboard.writeText=async text=>{window.copiedPlayerLink=text}");
 await click('[data-copy-player]');await wait("window.copiedPlayerLink?.endsWith('#batters/768')");
 await evaluate('history.back()');await wait("location.hash==='#batters' && !document.querySelector('dialog[open]')");
 await evaluate('history.forward()');await wait("location.hash==='#batters/768' && document.querySelector('dialog[open]')");
 const ready=new Promise(resolve=>loaded=resolve);await page('Page.reload');await ready;await wait("document.querySelector('dialog[open] h2')?.textContent==='Reeza Hendricks'");
 await click('.pi-dismiss');await wait("!document.querySelector('dialog[open]')");
 await hash('bowlers/999999');await wait("document.querySelector('[role=alert]')?.textContent.includes('not in this list')");
 await hash('bowlers');await wait("document.querySelector('.pi-header h1')?.textContent==='Bowler rankings'");
 await click('[data-view="ranges"]');await check("document.querySelectorAll('.pi-range-row').length===11 && document.querySelector('.pi-ranges').textContent.includes('Mohit Sharma')");
 await evaluate("document.querySelector('.pi-ranges').scrollIntoView()");await screenshot('mobile-ranges');
 await click('[data-view="list"]');await check("document.querySelectorAll('.pi-player-card').length===10");
 await evaluate("const input=document.querySelector('input[type=search]');input.value='4722';input.dispatchEvent(new Event('input'))");
 await check("document.querySelectorAll('.pi-player-card').length===1 && document.querySelector('.pi-card-open').dataset.player==='4722'");
 await hash('method');await wait("document.querySelectorAll('.ri-experiment-table tbody tr').length===5");
 const displayed=await evaluate("[...document.querySelectorAll('.ri-experiment-table tbody td')].map(x=>x.textContent)");
 const methods=['original','pressure_only_60','learned_with_improvement','learned_pressure_only','learned_lower_bound'];
 assert.deepEqual(displayed,methods.flatMap(method=>['batters','bowlers'].flatMap(role=>[2025,2026].map(year=>data.experiments.find(x=>x.method===method&&x.role===role&&x.test_year===year).correlation.toFixed(3)))));
 await evaluate("document.querySelector('.ri-experiments').scrollIntoView()");await screenshot('mobile-experiments');
 await hash('validation');await wait("document.querySelectorAll('.ri-experiment-table tbody tr').length===5");
 for(const route of ['overview','batters','bowlers','compare','lab','squad','method','validation']){await hash(route);await check('document.documentElement.scrollWidth<=innerWidth+1');}
 await page('Emulation.setDeviceMetricsOverride',{width:1440,height:940,deviceScaleFactor:1,mobile:false});
 await hash('bowlers');await check("getComputedStyle(document.querySelector('.pi-mobile-cards')).display==='none' && getComputedStyle(document.querySelector('.pi-table-scroll')).display!=='none'");
 await evaluate("document.querySelector('.pi-panel').scrollIntoView()");await screenshot('desktop-board');
 assert.ok((await evaluate("document.querySelector('.pi-main-table tbody tr').getBoundingClientRect().height"))<90,'Warning tags should not expand rows by default');
 await click('[data-view="ranges"]');await evaluate("document.querySelector('.pi-ranges').scrollIntoView()");await screenshot('desktop-ranges');
 await go('bowlers/4722');await wait("document.querySelector('dialog h2')?.textContent==='Rashid Khan'");
 await check("document.querySelector('dialog').textContent.includes('Player ID 4722')");
 await screenshot('desktop-player');
 assert.deepEqual(errors,[],'No uncaught browser exceptions');
 console.log('PASS: lazy video, mobile cards, warning notes, exact report order, ranges, search, player copy links, reload/back/forward, invalid IDs, experiment values, responsive pages and no browser errors.');
}finally{clearTimeout(timer);await send('Browser.close').catch(()=>{});}
