import {renderPlayers,renderCompare} from './players.js';
import {renderResearch} from './research.js';

const routes={
  overview:['Overview','overview'],batters:['Batter rankings','bat'],bowlers:['Bowler rankings','ball'],
  compare:['Compare players','compare'],lab:['Try the pressure rules','lab'],squad:['What RR needs','squad'],method:['How we ranked players','method'],validation:['How we tested the rankings','validation']
};
const symbols={
  overview:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  bat:'<path d="m5 20 3-1 9-10-4-4L4 15v3zM15 7l5-5 2 2-5 5"/>',
  ball:'<circle cx="12" cy="12" r="8.5"/><path d="M5.5 6.2c5 1 8.8 6 11.8 12M8.5 4.2c5.1 2.5 9.1 7 11.4 12.5" stroke-dasharray="2 2"/>',
  compare:'<path d="M6 4v16M18 4v16M3 9l3-4 3 4M15 15l3 4 3-4M10 12h4"/>',
  lab:'<path d="M9 3h6m-5 0v6L4.5 18a1.8 1.8 0 0 0 1.6 2.8h12a1.8 1.8 0 0 0 1.5-2.8L14 9V3M8 15h8"/>',
  squad:'<path d="M12 2.8 20 6v6c0 5-4 7.8-8 9.2C8 19.8 4 17 4 12V6zM8.5 12l2.5 2.5 4.5-5"/>',
  method:'<path d="M4 4h6l2 1 2-1h6v15h-6l-2 1-2-1H4zM12 5v15"/>',
  validation:'<path d="M3 6h5m-5 6h9m-9 6h6m4-5 3 3 5-7"/>',
  menu:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>',
  right:'<path d="M4 12h15m-6-6 6 6-6 6"/>',
  file:'<path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6m-6 4h6"/>'
};
function icon(key){return '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+symbols[key]+'</svg>'}
const main=document.getElementById('workspace'),nav=document.getElementById('navigation');
const fmt=n=>n.toLocaleString('en-US'),esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sections=[['Rankings',['overview','batters','bowlers','compare']],['How it works',['lab','squad','method','validation']]];
nav.innerHTML=sections.map(([label,items])=>'<div class="nav-group"><div class="nav-label">'+label+'</div>'+items.map(key=>'<a class="nav-item" title="'+routes[key][0]+'" href="#'+key+'">'+icon(routes[key][1])+'<span>'+routes[key][0]+'</span></a>').join('')+'</div>').join('');
const embedded=document.getElementById('dataset')||document.getElementById('overview-data');
const overviewData=embedded?JSON.parse(embedded.textContent):null;
let fullData=document.getElementById('dataset')?overviewData:null;
const ctx={data:fullData,state:{},go};
const toggle=document.getElementById('toggle-nav'),shade=document.getElementById('shade'),mobile=matchMedia('(max-width: 820px)');
toggle.innerHTML=icon('menu');
function closeNav(){document.body.classList.remove('menu-open');shade.hidden=true;toggle.setAttribute('aria-expanded',String(!mobile.matches&&!document.body.classList.contains('collapsed')))}
toggle.onclick=()=>{if(mobile.matches){const on=document.body.classList.toggle('menu-open');shade.hidden=!on;toggle.setAttribute('aria-expanded',String(on))}else{document.body.classList.toggle('collapsed');closeNav()}};
shade.onclick=closeNav;mobile.addEventListener('change',closeNav);document.addEventListener('keydown',e=>{if(e.key==='Escape')closeNav()});closeNav();
function go(name){if(!Object.hasOwn(routes,name))return;if(location.hash==='#'+name)render();else location.hash=name}
function navButton(route,title,style='outline'){return '<a class="action '+style+'" href="#'+route+'">'+title+icon('right')+'</a>'}
const journeyVideo = new URL('./journey.mp4', import.meta.url).href;
const journeyPoster = new URL('./journey-poster.jpg', import.meta.url).href;

function hero(){
  return `<section class="ov-hero">
    <div class="hero-text">
      <div class="overline"><i></i>RAJASTHAN ROYALS · IPL 2027 AUCTION</div>
      <h1>WHO DELIVERS<br>UNDER <em>PRESSURE?</em></h1>
      <p>When wickets fall early or a chase gets tight, who still scores runs or takes wickets? We compared players facing similar situations across 762 T20 matches.</p>
      <div class="actions">${navButton('batters','See batter rankings','primary')}${navButton('bowlers','See bowler rankings')}
        <a class="text-action" href="#method">How we ranked players ↗</a>
        <a class="text-action" href="#lab">Try a pressure situation ↗</a>
      </div>
    </div>
    <figure class="hero-video">
      <figcaption id="journey-heading"><strong>My SupeRR Selector journey</strong><span>1 min 46 sec · narrated video</span></figcaption>
      <div class="video-stage"><video playsinline preload="none" poster="${esc(journeyPoster)}" aria-labelledby="journey-heading" width="1080" height="1920"></video>
      <button type="button" class="video-play" data-play-journey><span aria-hidden="true">▶</span> Play my journey<span class="video-size">Video loads when you press play · 6.9 MB</span></button></div>
      <p class="video-status" role="status"></p>
    </figure>
  </section>`;
}
function kpi(n,label,caption,tip){
  return '<div class="metric" tabindex="0" data-hint="'+esc(tip)+'"><small>'+label+'</small><strong>'+n+'</strong><p>'+caption+'</p></div>';
}
function overview(){
  const data=overviewData||fullData,s=data.summary;
  const pressured=Object.entries(s.scenarios).filter(([name])=>name!=='Ordinary').reduce((n,[,a])=>n+a[0]+a[1],0);
  const share=(100*pressured/s.events).toFixed(1);
  const best=data.batters[0],bowler=data.bowlers[0],topCons=data.bowlers.slice(0,10).reduce((a,b)=>a.positive>b.positive?a:b);
  const leaders=[['batters',best,'Batter',best.games+' matches under pressure · '+best.ipl_n+' IPL balls in that sample'],['bowlers',bowler,'Bowler',bowler.wickets+' wickets in '+bowler.n+' deliveries under pressure']];
  const colors=['#e96d9f','#74d5c5','#8a9bd9','#d3ad73'];
  const meanings = {'Wicket squeeze':'Early wickets lost', 'Chase rate':'A chase needs quick runs', 'Setting a target':'Pressure batting first', 'Close finish':'A tight finish'};
  const cats=['Wicket squeeze','Chase rate','Setting a target','Close finish'].map((name,i)=>{const count=s.scenarios[name].reduce((a,b)=>a+b,0);return {name:meanings[name],count,color:colors[i],percent:100*count/pressured}});
  const exp=leaders.map(([role,p,kind,mini])=>'<button class="leader" data-player="'+p.player_id+'" data-role="'+role+'"><span class="leader-meta"><span class="tiny-mark">'+icon(routes[role][1])+'</span>'+kind+' / rank 01</span><span class="leader-name">'+esc(p.name)+'</span><span class="leader-bottom"><span>'+mini+'</span><b>'+p.score.toFixed(3)+'</b></span></button>').join('');
  main.innerHTML='<div class="overview">'+hero()+'<section aria-label="Historical data coverage" class="metrics">'+kpi(fmt(s.clean),'Matches used',fmt(s.listed)+' fixtures listed','These IPL and T20 international matches passed the scorecard checks and used the standard 20-over format.')+kpi(fmt(s.clean_ipl)+'<span> / </span>'+fmt(s.clean-s.clean_ipl),'IPL / T20I matches',fmt(s.legal_balls)+' legal balls','We used 350 IPL matches and 412 T20 internationals. Legal balls exclude wides and no-balls.')+kpi(fmt(pressured),'Deliveries under pressure',share+'% of all deliveries','Before 53,385 of the 182,217 recorded deliveries, the score met a pressure rule. These counts include wides and no-balls.')+kpi(s.batters.eligible+'<span> / </span>'+s.bowlers.eligible,'Batters / bowlers ranked','At least 10 pressure matches','Each player had at least 80 chances under pressure across 10 or more matches, plus at least 80 chances in ordinary play.')+'</section>'+
  '<div class="ov-section-head"><div><span class="overline muted">PLAYER RANKINGS</span><h2>Who came first?</h2></div><a class="text-action" href="#compare">Compare players ↗</a></div><div class="ov-grid"><div class="leaders">'+exp+'</div><article class="mix"><div class="mix-title"><div><span class="overline muted">MATCH CONTEXT</span><h3>When did pressure show up?</h3></div><span class="small-num">'+fmt(pressured)+' events</span></div><div class="mix-bar">'+cats.map(k=>'<span tabindex="0" data-hint="'+k.name+' · '+fmt(k.count)+' events ('+k.percent.toFixed(1)+'%)" style="background:'+k.color+';flex:'+k.count+'"></span>').join('')+'</div><div class="mix-key">'+cats.map(k=>'<div><i style="background:'+k.color+'"></i><span>'+k.name+'</span><b>'+k.percent.toFixed(1)+'%</b></div>').join('')+'</div><a class="text-action" href="#lab">Try the four pressure rules ↗</a></article></div>'+
  '<section class="ov-insights"><div class="ov-section-head"><div><span class="overline muted">SELECTION NOTES</span><h2>What should RR look at next?</h2></div></div><div class="note-grid"><a href="#compare" id="cutoff-story"><small>THE LAST BOWLING SPOT</small><strong>Rashid Khan or Mohit Sharma?</strong><p>They bowled about equally well in similar pressure situations. Rashid had 81 matches to judge him on and Mohit had 22. The score took more points off Mohit for uncertainty.</p><span>Compare their scores ↗</span></a><a href="#bowlers" id="consistent"><small>MOST CONSISTENT TOP-TEN BOWLER</small><strong>'+esc(topCons.name)+' · '+(100*topCons.positive).toFixed(1)+'%</strong><p>He beat the bowling average for similar situations in '+Math.round(topCons.positive*topCons.games)+' of '+topCons.games+' matches. That was the highest share among the ten selected bowlers.</p><span>See his match results ↗</span></a><a href="#squad"><small>RAJASTHAN ROYALS / 2025–26</small><strong>RR could use a middle-overs bowler</strong><p>In overs 7–15, RR’s batting was worth 0.64 runs more than other teams in similar situations per six chances. Its bowling was worth 0.95 runs less. Both figures include the value of wickets.</p><span>See the numbers by over ↗</span></a></div></section></div>';
  main.querySelectorAll('[data-player]').forEach(b=>b.onclick=()=>{ctx.state.playerId=Number(b.dataset.player);go(b.dataset.role)});
  main.querySelector('[data-play-journey]').onclick=async e=>{
    const button=e.currentTarget,video=main.querySelector('video'),status=main.querySelector('.video-status');
    button.hidden=true;video.controls=true;video.src=journeyVideo;
    try{await video.play();}catch{
      if(status.isConnected)status.textContent='Use the video’s Play button to start. If it cannot load, check your connection.';
    }
  };
  main.querySelector('#cutoff-story').onclick=()=>{ctx.state.compareRole='bowlers';ctx.state.compareIds=[4722,2878]};
  main.querySelector('#consistent').onclick=()=>{ctx.state.playerId=topCons.player_id};
}
ctx.profileOpened=(role,p)=>{
  const hash='#'+role+'/'+p.player_id;
  if(location.hash!==hash)history.pushState({superrProfile:true},'',hash);
  document.title=p.name+' · '+routes[role][0]+' · Omgupta_rajasthan_royals';
};
ctx.profileClosed=(role,p)=>{
  if(location.hash!=='#'+role+'/'+p.player_id)return;
  if(history.state?.superrProfile)history.back();
  else{history.replaceState(null,'','#'+role);document.title=routes[role][0]+' · Omgupta_rajasthan_royals';}
};
let renderId=0;
async function render(){
  const activeRender=++renderId;
  const [key='overview',playerId]=location.hash.slice(1).split('/'),route=Object.hasOwn(routes,key)?key:'overview';
  if(!fullData&&(route!=='overview'||!overviewData)){
    main.innerHTML='<p role="status">Loading match evidence…</p>';
    try{fullData=(await import('./data.js')).default;ctx.data=fullData;}
    catch{
      if(activeRender!==renderId)return;
      main.innerHTML='<p role="alert">The match data could not load.</p><button class="action" type="button">Try again</button>';
      main.querySelector('button').onclick=()=>location.reload();
      return;
    }
    if(activeRender!==renderId)return;
  }
  if((route==='batters'||route==='bowlers')&&playerId!=null)ctx.state.playerId=playerId;
  closeNav();document.title=routes[route][0]+' · Omgupta_rajasthan_royals';document.getElementById('current').textContent=routes[route][0];
  nav.querySelectorAll('a').forEach(a=>a.hash==='#'+route?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
  if(route==='overview')overview();else if(route==='batters'||route==='bowlers')renderPlayers(main,route,ctx);else if(route==='compare')renderCompare(main,ctx);else renderResearch(main,route,ctx);
  window.scrollTo({top:0,behavior:'instant'});main.classList.remove('enter');void main.offsetWidth;main.classList.add('enter');
}
window.addEventListener('hashchange',render);
const tip=document.createElement('div');
tip.className='global-tip';tip.hidden=true;tip.id='global-tip';tip.setAttribute('role','tooltip');document.body.append(tip);
let activeHint=null;
function hint(target){
  if(activeHint)activeHint.removeAttribute('aria-describedby');
  activeHint=target;
  if(!target){tip.hidden=true;return}
  tip.textContent=target.dataset.hint;tip.hidden=false;target.setAttribute('aria-describedby',tip.id);
  const box=target.getBoundingClientRect();
  tip.style.left=Math.max(8,Math.min(box.left,innerWidth-tip.offsetWidth-8))+'px';
  tip.style.top=(box.bottom+tip.offsetHeight+10<innerHeight?box.bottom+6:Math.max(4,box.top-tip.offsetHeight-6))+'px';
}
document.addEventListener('pointerover',e=>hint(e.target.closest('[data-hint]')));
document.addEventListener('focusin',e=>hint(e.target.closest('[data-hint]')));
document.addEventListener('focusout',()=>hint(null));
document.addEventListener('keydown',e=>{if(e.key==='Escape')hint(null)});
window.addEventListener('scroll',()=>hint(null),{passive:true});
render();
// Page-view statistics only on the published host; local/offline copies stay offline.
if(location.hostname==='omgupta-rajasthan-royals.vercel.app'){
  window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments);};
  const analytics=document.createElement('script');analytics.defer=true;analytics.src='/_vercel/insights/script.js';document.head.append(analytics);
}
