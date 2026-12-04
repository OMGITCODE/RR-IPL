// Historical rankings and same-role comparisons. Sorting never changes a source rank.
const TESTS = [
  ['official', 'Report ranking'], ['strict', 'Tighter pressure rules'],
  ['drop_best', 'Remove best match'], ['ipl', 'IPL only'],
  ['equal_weight', 'Give both comparisons equal weight'], ['lower_wicket', 'Wickets worth 25% less'],
  ['higher_wicket', 'Wickets worth 25% more']
];
const PALETTE = ['var(--teal)', 'var(--pink)', '#e9b974'];
const esc = x => String(x ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const number = n => Number(n).toLocaleString('en-IN');
const signed = (n, p=2) => (n >= 0 ? '+' : '−') + Math.abs(n).toFixed(p);
const pct = n => (100*n).toFixed(1).replace(/\.0$/, '') + '%';
const selected = (a,b) => String(a) === String(b) ? ' selected' : '';
function styleLabel(style) {
  const names = {RHB:'Right-handed', LHB:'Left-handed', 'Left-arm Chinaman':'Left-arm wrist spin',
    'Right-arm Leg-Break':'Right-arm leg spin', 'Right-arm offbreak':'Right-arm off spin'};
  return names[style] || style;
}
const option = (v,label,current) => '<option value="'+esc(v)+'"'+selected(v,current)+'>'+esc(label)+'</option>';
const rankKey = s => s === 'official' ? 'rank' : s+'_rank';
const scoreKey = s => s === 'official' ? 'score' : s+'_score';
const rankText = value => value == null ? 'Too few chances' : '#'+value;
const shortRole = role => role === 'batters' ? 'Batter' : 'Bowler';
const rowCount = n => number(n)+' '+(n===1?'player':'players');
const signedTip = (s,n) => esc(s+' · '+signed(n,3)+' adjusted runs per six chances');

function comparisonKeys(role) {
  return [
    ['score','Report score',x=>x.toFixed(4)], ['peer','Against peers under pressure (H)',signed],
    ['usual','Against peers on ordinary balls (O)',signed], ['uplift','Change under pressure (H − O)',signed],
    ['se','SE of pressure performance',x=>x.toFixed(3)],
    ['n','Pressure chances',number], ['ordinary_n','Ordinary chances',number],
    ['games','Pressure matches',number], ['positive','Matches above peers',pct],
    ['runs',role==='batters'?'Pressure runs':'Runs conceded',number],
    ['wickets',role==='batters'?'Times the batter got out':'Wickets credited to the bowler',number],
    ['ipl_n','IPL pressure chances',number], ['last_season','Latest season under pressure',String]
  ];
}

function chartBars(title, rows, unit, className='') {
  const max=Math.max(.05,...rows.map(r=>Math.abs(r.value)));
  return '<section class="pi-chart '+className+'"><h3>'+esc(title)+'</h3><p class="pi-note">'+esc(unit)+'</p><div class="pi-bars">'+rows.map((r,i)=>{
    const width=48*Math.abs(r.value)/max, left=r.value<0?50-width:50;
    return '<div class="pi-bar-row"><div class="pi-bar-name">'+esc(r.name)+'</div><div class="pi-bar-track" tabindex="0" data-pi-tip="'+signedTip(r.name,r.value)+'" aria-label="'+signedTip(r.name,r.value)+'"><i style="left:'+left+'%;width:'+width+'%;background:'+(r.color||PALETTE[i%3])+'"></i></div><b>'+signed(r.value,3)+'</b></div>';
  }).join('')+'</div></section>';
}

function performanceChart(players) {
  const rows=players.flatMap((p,i)=>[{name:p.name+' · pressure',value:p.peer,color:PALETTE[i]}, {name:p.name+' · ordinary',value:p.usual,color:'var(--muted)'}]);
  return chartBars('Pressure and ordinary performance',rows,'The bars show runs above or below similar players per six chances. The calculation gives wickets a run value. Longer bars to the right are better.');
}

function activateTooltips(root) {
  const tip=document.createElement('div');
  tip.className='pi-tooltip';tip.hidden=true;tip.setAttribute('role','tooltip');root.append(tip);
  function display(target) {
    if(!target){tip.hidden=true;return;}
    tip.textContent=target.dataset.piTip;tip.hidden=false;
    const box=target.getBoundingClientRect();
    const width=tip.offsetWidth;
    tip.style.left=Math.min(innerWidth-width-10,Math.max(10,box.left+box.width/2-width/2))+'px';
    tip.style.top=(box.top>tip.offsetHeight+12?box.top-tip.offsetHeight-7:box.bottom+7)+'px';
  }
  root.addEventListener('pointerover',e=>display(e.target.closest('[data-pi-tip]')));
  root.addEventListener('pointerout',e=>{if(!e.relatedTarget?.closest?.('[data-pi-tip]'))display(null);});
  root.addEventListener('focusin',e=>display(e.target.closest('[data-pi-tip]')));
  root.addEventListener('focusout',()=>display(null));
  root.addEventListener('scroll',()=>display(null),true);
}

function positiveMatchBar(p) {
  const tip=Math.round(p.positive*p.games)+' of '+p.games+' pressure matches where this player did better than similar players';
  return '<div class="pi-percent" tabindex="0" data-pi-tip="'+esc(tip)+'" aria-label="'+esc(tip)+'"><span>'+pct(p.positive)+'</span><i><b style="width:'+100*p.positive+'%"></b></i></div>';
}

function scoreMetric(p,role) {
  if(role==='batters') return [number(p.runs),'Pressure runs'];
  return [p.legal>0?(6*p.runs/p.legal).toFixed(2):'—','Pressure economy'];
}

function detailMarkup(p, role, ctx, tab) {
  const bat=role==='batters';
  if(tab==='tests') return '<div class="pi-inset"><h3>How the player ranks under each rule</h3><p class="pi-note">Compare each test with the report rank. “Too few chances” means the player did not have enough records for that test.</p><div class="pi-test-list">'+TESTS.map(([key,label])=>{
    let rank=p[rankKey(key)],delta=rank==null?null:p.rank-rank;
    return '<div><span>'+esc(label)+'</span><b>'+rankText(rank)+'</b><small>'+ (delta==null?'Too little data':delta===0?'No change':(delta>0?'Up ':'Down ')+Math.abs(delta))+'</small></div>';
  }).join('')+'</div></div>';
  if(tab==='matches') {
    const rows=(ctx.data.matches[role]||[]).filter(r=>+r.id===+p.player_id).sort((a,b)=>b.match_date.localeCompare(a.match_date));
    if(!rows.length) return '<div class="pi-empty"><h3>Match detail unavailable</h3><p>Match examples cover the top 12 batters and top 12 bowlers. Open Performance to see this player’s results across all qualifying matches.</p></div>';
    const allMatches=ctx.data.match_scope==='all';
    const title=allMatches?'All pressure matches':'Best and worst pressure matches';
    const scope=allMatches?'All '+rows.length+' qualifying pressure matches, latest first.':'These are the highest and lowest totals across '+p.games+' pressure matches.';
    const labels={'Highest surplus':'Best match','Lowest surplus':'Worst match','Pressure match':'Pressure match'};
    return timeline(p)+'<div class="pi-inset"><h3>'+title+'</h3><p class="pi-note">'+scope+' The last column compares what the player did with what similar players usually did on the same chances. A positive total means the player did better. It includes the run value of wickets.</p><div class="pi-scroll"><table class="pi-evidence"><thead><tr><th>Match example</th><th>Date / league</th><th>Chances</th><th>Runs</th><th>'+(bat?'Outs':'Wkts')+'</th><th>Runs above/below peers</th></tr></thead><tbody>'+rows.map(r=>'<tr><td>'+esc(labels[r.example])+'</td><td>'+esc(r.match_date)+' · '+esc(r.league)+'<small>'+esc(r.opponent)+' · '+r.outcome+' · '+(bat?(r.innings===1?'Batted first':'Chased'):(r.innings===1?'Bowled first':'Defended a target'))+'</small>'+'</td><td>'+r.opportunities+'</td><td>'+r.runs+'</td><td>'+r.wickets+'</td><td>'+signed(r.peer_surplus)+'</td></tr>').join('')+'</tbody></table></div></div>';
  }
  const metrics=[
    ['Usual pressure role',observedRole(p)],
    ['Batting first / chasing innings',number(p.first_n)+' / '+number(p.n-p.first_n)+' pressure chances'],
    ['Change under pressure',signed(p.uplift)],['Points taken off for uncertainty',(p.se*.5).toFixed(3)],
    ['Ordinary chances',number(p.ordinary_n)],[bat?'Pressure runs':'Runs conceded',number(p.runs)],
    [bat?'Times the batter got out':'Wickets credited to the bowler',number(p.wickets)],
    ['Matches above peers',Math.round(p.positive*p.games)+' / '+p.games],
    ['Share of pressure chances in IPL',pct(p.ipl_n/p.n)],['Latest season under pressure',p.last_season],
    ['2026 test rank',p.test_rank==null?'Too few chances':rankText(p.test_rank)+' of '+ctx.data.summary[role].test_eligible],
    ['Pressure balls in the 2026 test',p.test_n==null?'No qualifying test sample':number(p.test_n)],
    ['Most frequent situation',p.situation],['Most frequent phase',p.phase],
    [bat?'Batting style':'Bowling style',styleLabel(p.style)],
    ...(bat?[]:[['Legal pressure balls',number(p.legal)],['Pressure economy',scoreMetric(p,role)[0]]])
  ];
  return cricketPanel(p,bat)+performanceChart([p])+'<div class="pi-player-stability"><h3>How often did the player beat peers?</h3>'+positiveMatchBar(p)+'<p class="pi-note">'+number(p.n)+' pressure chances across '+p.games+' matches. Players need at least 80 pressure chances across at least 10 matches, plus 80 chances on ordinary balls.</p></div><dl class="pi-metric-grid">'+metrics.map(([l,v])=>'<div><dt>'+esc(l)+'</dt><dd>'+esc(v)+'</dd></div>').join('')+'</dl>'+(bat?'':'<p class="pi-note pi-calc">Pressure economy = 6 × '+number(p.runs)+' runs conceded / '+number(p.legal)+' legal balls. Economy counts legal balls. The scouting score also counts wides and no-balls.</p>');
}

function observedRole(p) {
  if(!p.slots)return p.type||'Unrecorded';
  const [low,usual,high]=p.slots;
  const label=usual<=2?'Opener':usual<=3?'Top order':usual<=5?'Middle order':usual<=7?'Lower middle order':'Lower order';
  return label+' · most balls at No. '+usual+' (range '+low+'–'+high+')';
}

export function caveatLabels(p, ctx, role) {
  const tags=[];
  if(!p.ipl_n)tags.push('No IPL pressure balls');
  else if(p.ipl_rank==null)tags.push('Too few IPL chances');
  if(p.last_season<2026)tags.push('Last seen '+p.last_season);
  if(p.rank<=10 && p.strict_rank>10)tags.push('Strict rules: #'+p.strict_rank);
  if(p.rank<=10 && p.strict_rank==null)tags.push('Too few strict-rule chances');
  if(p.rank<=10 && p.test_rank!=null)tags.push('2026: #'+p.test_rank+' of '+ctx.data.summary[role].test_eligible);
  if(ctx.data.rr_roster.some(r=>r.player_id===p.player_id))tags.push('RR 2026 squad · check release');
  return tags;
}
function caveats(p,ctx,role){
  const tags=caveatLabels(p,ctx,role);
  return tags.length?'<details class="pi-caveat" title="'+esc(tags.join(' · '))+'"><summary aria-label="'+tags.length+' evidence notes for '+esc(p.name)+'"><span aria-hidden="true">!</span><small>'+tags.length+'</small></summary><ul>'+tags.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul></details>':'';
}
export function pressureRange(p){
  return {low:p.peer-p.se,high:p.peer+p.se};
}
function uncertaintyRows(players){
  if(!players.length)return '<p class="pi-empty">No players match these filters.</p>';
  const low=Math.min(0,...players.map(p=>pressureRange(p).low)),high=Math.max(0,...players.map(p=>pressureRange(p).high));
  const span=Math.max(.01,high-low),left=x=>4+92*(x-low)/span;
  return '<p class="pi-range-help">Pressure performance against peers (H), with one standard error on each side. These are not ranges for the final score or 95% confidence intervals.</p><div class="pi-range-list">'+players.map(p=>{
    const r=pressureRange(p),label=p.name+' · H '+signed(p.peer)+' · range '+signed(r.low)+' to '+signed(r.high)+' · '+p.games+' matches';
    return '<button type="button" class="pi-range-row" data-player="'+p.player_id+'" aria-label="'+esc(label)+'"><span><b>'+esc(p.name)+'</b><small>Report #'+p.rank+' · '+p.games+' matches</small></span><span class="pi-range-track" aria-hidden="true"><i class="pi-range-zero" style="left:'+left(0)+'%"></i><i class="pi-range-line" style="left:'+left(r.low)+'%;width:'+(left(r.high)-left(r.low))+'%"></i><i class="pi-range-dot" style="left:'+left(p.peer)+'%"></i></span><span class="pi-range-value">'+signed(p.peer)+'<small>'+signed(r.low)+' to '+signed(r.high)+'</small></span></button>';
  }).join('')+'</div><p class="pi-range-help">A wide range means a less precise estimate. Overlap alone is not a statistical test. Small rank gaps deserve a closer look.</p>';
}

function cricketPanel(p,bat) {
  const rate=bat?'Strike rate':'Economy';
  const row=(name,a,b)=>'<tr><th>'+name+'</th><td>'+a+'</td><td>'+b+'</td></tr>';
  const mix=Object.entries(p.situations).sort((a,b)=>b[1]-a[1]).map(([name,n])=>'<li>'+esc(name)+' <b>'+n+' · '+pct(n/p.n)+'</b></li>').join('');
  return '<section class="pi-inset"><h3>Pressure vs ordinary balls</h3><table class="pi-evidence"><thead><tr><th>Measure</th><th>Pressure</th><th>Ordinary</th></tr></thead><tbody>'+
    row(rate,p.pressure_rate.toFixed(2),p.ordinary_rate.toFixed(2))+row('Dot balls',p.pressure_dot_pct.toFixed(1)+'%',p.ordinary_dot_pct.toFixed(1)+'%')+'</tbody></table><p class="pi-note">'+
    (bat?'Strike rate is runs off the bat per 100 non-wide deliveries.':'Economy is runs charged per six legal balls, including wide and no-ball penalties.')+
    ' A dot is a legal ball on which the team scored zero.</p><h3>How uncertain is the pressure figure?</h3><p>Against peers: <b>'+signed(p.peer,2)+'</b> runs per six chances. One standard error either side gives <b>'+signed(p.peer-p.se,2)+' to '+signed(p.peer+p.se,2)+'</b>. This describes variation across matches in the pressure figure H. The final score uses a separate deduction of half this SE.</p><h3>Pressure situations faced</h3><ul class="sc-mix">'+mix+'</ul></section>';
}

function timeline(p) {
  if(!p.timeline?.length)return '';
  const series=p.timeline, m=Math.max(1,...series.map(x=>Math.abs(x[1]))),step=560/series.length;
  const bars=series.map(([date,value],i)=>{
    const height=Math.max(1,Math.abs(value)*54/m);
    const tip=date+' · '+signed(value,2)+' runs vs peers';
    return '<rect tabindex="0" aria-label="'+tip+'" data-pi-tip="'+tip+'" x="'+(i*step+1)+'" y="'+(value>=0?58-height:58)+'" width="'+Math.max(1,step-2)+'" height="'+height+'" fill="'+(value>0?'#71d7bf':value<0?'#ef8b9e':'#abb6c6')+'"><title>'+tip+'</title></rect>';
  }).join('');
  return '<section class="pi-inset"><h3>Every pressure match</h3><p>'+series.filter(x=>x[1]>0).length+' of '+series.length+' matches above peers. Each bar is one match, earliest first. Up is better for both roles.</p><svg viewBox="0 0 560 116" role="group" aria-label="Total runs above or below peers by match"><path d="M0 58H560" stroke="#7c889c"/>'+bars+'</svg><div class="sc-ends"><span>'+series[0][0]+'</span><span>'+series.at(-1)[0]+'</span></div></section>';
}

export function weightedBoard(players, percent) {
  const w=percent/100;
  const board=players.map(p=>({...p,custom_score:w*p.peer+(1-w)*(p.peer-p.usual)-.5*p.se}));
  board.sort((a,b)=>b.custom_score-a.custom_score||b.n-a.n||a.name.localeCompare(b.name));
  return board.map((p,i)=>({...p,custom_rank:i+1}));
}

function weightControl() {
  return '<section class="sc-weight"><div><strong>Try your own scoring weights</strong><p>Give more weight to beating peers or to improving on ordinary play. The wicket values and uncertainty deduction stay fixed.</p></div><label>Weight on beating peers <input type="range" data-weight aria-label="Weight on beating peers" min="0" max="100" step="1" value="75"></label><output data-weight-label>75% peers · 25% improvement</output><button class="pi-pill" data-weight-reset type="button">Restore 75 / 25</button><div data-weight-result aria-live="polite"></div></section>';
}

function showProfile(root, role, p, ctx) {
  const dialog=document.createElement('dialog');dialog.className='pi-dialog';dialog.setAttribute('aria-label',p.name+' pressure profile');
  const start=document.activeElement;
  dialog.innerHTML='<div class="pi-dialog-head"><div class="pi-eyebrow">Report '+shortRole(role).toLowerCase()+' rank '+p.rank+'</div><button class="pi-dismiss" aria-label="Close player profile">×</button><h2>'+esc(p.name)+'</h2><p>'+esc(styleLabel(p.style))+' · '+esc(observedRole(p))+' · Player ID '+p.player_id+'</p></div><div class="pi-facts">'+[[p.score.toFixed(3),'Report score'],[number(p.n),'Pressure chances'],[p.games,'Pressure matches']].map(([v,l])=>'<div><strong>'+v+'</strong><small>'+l+'</small></div>').join('')+'</div><div class="pi-detail-nav"><div>'+[['performance','Performance'],['matches','Match evidence'],['tests','Rank tests']].map(([k,l])=>'<button type="button" data-profile-tab="'+k+'" aria-pressed="'+(k==='performance')+'">'+l+'</button>').join('')+'</div><button type="button" class="pi-pill" data-profile-compare>Compare player</button></div><div class="pi-detail-body"></div>';
  root.append(dialog);activateTooltips(dialog);
  ctx.profileOpened?.(role,p);
  dialog.querySelector('.pi-detail-nav').insertAdjacentHTML('afterend','<div class="pi-share"><button type="button" class="pi-pill" data-copy-player>Copy player link</button><span role="status" data-share-status></span><input data-share-link aria-label="Player link" readonly hidden></div>');
  dialog.querySelector('[data-copy-player]').onclick=async()=>{
    const link=new URL(location.protocol==='file:'?'https://omgupta-rajasthan-royals.vercel.app/Omgupta_rajasthan_royals/':location.href);
    link.hash=role+'/'+p.player_id;
    const field=dialog.querySelector('[data-share-link]'),status=dialog.querySelector('[data-share-status]');
    try{await navigator.clipboard.writeText(link.href);status.textContent='Player link copied.';field.hidden=true;}
    catch{field.value=link.href;field.hidden=false;field.focus();field.select();status.textContent='Copy the selected link.';}
  };
  const body=dialog.querySelector('.pi-detail-body');
  body.innerHTML=detailMarkup(p,role,ctx,'performance');
  dialog.querySelector('.pi-dismiss').onclick=()=>dialog.close();
  dialog.addEventListener('click',e=>{
    const tab=e.target.closest('[data-profile-tab]');
    if(tab) {
      dialog.querySelectorAll('[data-profile-tab]').forEach(el=>el.setAttribute('aria-pressed',el===tab));
      body.innerHTML=detailMarkup(p,role,ctx,tab.dataset.profileTab);
    }
    if(e.target.closest('[data-profile-compare]')){
      const other=ctx.data[role].find(v=>v.player_id!==p.player_id);
      ctx.state.compareRole=role;ctx.state.compareIds=[p.player_id,other.player_id];
      dialog.close();ctx.go('compare');
    }
    if(e.target===dialog){
      const box=dialog.getBoundingClientRect();
      if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)dialog.close();
    }
  });
  dialog.addEventListener('close',()=>{dialog.remove();ctx.profileClosed?.(role,p);if(start?.isConnected)start.focus({preventScroll:true});},{once:true});
  dialog.showModal();dialog.querySelector('.pi-dismiss').focus();
}

function columns(role,scenario) {
  const bat=role==='batters';
  return [
    [rankKey(scenario),scenario==='official'?'Rank':'Test rank',n=>'#'+n],
    ['name','Player',String],...(!bat?[['style','Style',String]]:[]),
    [scoreKey(scenario),scenario==='official'?'Score':'Test score',n=>n.toFixed(3)],
    ['n',bat?'Pressure chances':'Pressure deliveries',number],['games','Matches',number],
    ['runs',bat?'Runs':'Runs conceded',number],['wickets',bat?'Outs':'Wickets',number],
    ['positive','Matches above peers',pct],['ipl_n','IPL chances',number],['last_season','Last season',String]
  ];
}

export function renderPlayers(container,role,ctx) {
  const all=ctx.data[role],bat=role==='batters';
  const state={scenario:'official',scope:'top',query:'',style:'all',sort:'rank',dir:1,page:0,compare:[],view:'list'};
  let weight=75;
  const styles=Array.from(new Set(all.map(p=>p.style))).filter(Boolean).sort();
  const root=document.createElement('section');root.className='pi pi-board';container.replaceChildren(root);
  root.innerHTML='<header class="pi-header"><div><p class="pi-eyebrow">Pressure rankings / '+shortRole(role)+'s</p><h1>'+shortRole(role)+' rankings</h1><p>Open a name to see what earned the player a place. Change the scoring rules to see who moves up or down.</p></div><div class="pi-head-stat"><strong>'+all.length+'</strong><span>eligible '+role+'</span></div></header><div class="pi-board-toolbar"><div class="pi-scope" aria-label="Ranking scope"><button type="button" data-scope="top" aria-pressed="true">Top 10</button><button type="button" data-scope="all" aria-pressed="false">All eligible</button></div><span class="pi-hairline"></span><label class="pi-control"><span>Ranking</span><select data-scenario aria-label="Ranking scenario">'+TESTS.map(([k,l])=>option(k,l,'official')).join('')+'</select></label><label class="pi-control"><span>'+ (bat?'Batting':'Bowling')+' style</span><select data-style aria-label="Filter player style">'+option('all','All styles','all')+styles.map(s=>option(s,styleLabel(s),'all')).join('')+'</select></label><button type="button" class="pi-reset">Reset</button></div><article class="pi-panel"><div class="pi-table-title"><div><div class="pi-eyebrow" data-rank-caption></div><h2>Player leaderboard</h2><p class="pi-note">A higher score is better. '+(bat?'A chance is a ball faced, excluding wides.':'A chance is a delivery bowled, including wides and no-balls.')+' Each pink line shows the uncertainty in pressure performance (H). A longer line means a larger standard error within this role. “Matches above peers” counts matches where a player beat similar players.</p></div><label class="pi-find"><span aria-hidden="true">⌕</span><input type="search" aria-label="Search all eligible '+role+'" placeholder="Search name or player ID"></label></div><p class="pi-alt-note" hidden></p><div class="pi-scroll"><table class="pi-main-table"><thead></thead><tbody></tbody></table></div><div class="pi-table-foot"><span data-row-count></span><div class="pi-pages"></div></div></article><div class="pi-selection"><span data-chosen>Choose 2–3 players to compare.</span><button class="pi-action" type="button" data-compare disabled>Compare players <span aria-hidden="true">→</span></button></div>';
  root.querySelector('.pi-board-toolbar').insertAdjacentHTML('afterend',weightControl());
  root.querySelector('.pi-table-title .pi-note').outerHTML='<div class="pi-note">Rank is a scouting starting point. Open a player to check the evidence.<details class="pi-more"><summary>How to read these figures</summary><p>A higher score is better. “Above peers” means the share of pressure matches where the player beat similar players. H is performance against peers under pressure; its range shows one standard error on either side. The final score includes an extra deduction for uncertainty.</p></details></div>';
  root.querySelector('.pi-scroll').classList.add('pi-table-scroll');
  root.querySelector('.pi-table-scroll').insertAdjacentHTML('beforebegin','<div class="pi-view-tools"><div class="pi-switch" aria-label="Leaderboard view"><button type="button" data-view="list" aria-pressed="true">Report order</button><button type="button" data-view="ranges" aria-pressed="false">Pressure ranges</button></div><label class="pi-mobile-sort">Sort players <select data-mobile-sort aria-label="Sort players"></select></label></div>');
  root.querySelector('.pi-table-scroll').insertAdjacentHTML('afterend','<div class="pi-mobile-cards"></div><div class="pi-ranges" hidden></div>');
  root.querySelector('[data-scenario]').insertAdjacentHTML('beforeend','<option value="custom">My scoring weights</option>');
  const slider=root.querySelector('[data-weight]');
  function setWeight(value){weight=+value;slider.value=value;state.scenario=weight===75?'official':'custom';root.querySelector('[data-scenario]').value=state.scenario;state.sort=rankKey(state.scenario);state.dir=1;state.page=0;draw();}
  slider.oninput=()=>setWeight(slider.value);
  root.querySelector('[data-weight-reset]').onclick=()=>setWeight(75);
  const table=root.querySelector('table'), pageSize=20, input=root.querySelector('input[type=search]');
  function draw(){
    const rk=rankKey(state.scenario), sk=scoreKey(state.scenario), cols=columns(role,state.scenario);
    const query=state.query.trim().toLowerCase();
    const active=state.scenario==='custom'?weightedBoard(all,weight):all;
    root.querySelector('[data-weight-label]').textContent=weight+'% peers · '+(100-weight)+'% improvement';
    const cutoff=state.view==='ranges'?11:10;
    const rows=active.filter(p=>p[rk]!=null&&(state.scope==='all'||p[rk]<=cutoff)&&(state.style==='all'||p.style===state.style)&&(!query||p.name.toLowerCase().includes(query)||String(p.player_id)===query));
    rows.sort((a,b)=>{const av=a[state.sort],bv=b[state.sort];return (typeof av==='string'?av.localeCompare(bv):av-bv)*state.dir||a.rank-b.rank;});
    const pageCount=Math.max(1,Math.ceil(rows.length/pageSize));
    state.page=Math.min(state.page,pageCount-1);
    const pageRows=rows.slice(state.page*pageSize,(state.page+1)*pageSize);
    root.querySelector('[data-rank-caption]').textContent=state.scenario==='official'?'Report rankings':state.scenario==='custom'?'Your weights · '+weight+'% peers':'Test ranking';
    const note=root.querySelector('.pi-alt-note');note.hidden=state.scenario==='official';
    note.textContent='The test changes the rank and score. The other columns still show the original match figures. Rank numbers can skip because the table shows only players who qualified for the original rankings.';
    table.querySelector('thead').innerHTML='<tr><th class="pi-tick"><span class="pi-sr">Compare</span></th>'+cols.map(([k,l])=>'<th scope="col"'+(state.sort===k?' aria-sort="'+(state.dir>0?'ascending':'descending')+'"':'')+'><button type="button" data-sort="'+esc(k)+'" aria-label="Sort by '+esc(l)+'">'+esc(l)+'<i aria-hidden="true">'+(state.sort===k?(state.dir>0?' ↑':' ↓'):' ↕')+'</i></button></th>').join('')+'</tr>';
    const maxScore=Math.max(.05,...pageRows.map(p=>Math.abs(p[sk])));
    const maxSE=Math.max(...all.map(v=>v.se));
    table.querySelector('tbody').innerHTML=pageRows.map(p=>'<tr><td class="pi-tick"><input type="checkbox" data-choose="'+p.player_id+'" aria-label="Compare '+esc(p.name)+'" '+(state.compare.includes(p.player_id)?'checked':state.compare.length>=3?'disabled':'')+'></td>'+cols.map(([k,l,fmt])=>{
      if(k==='name')return '<td class="pi-name"><div class="pi-name-wrap"><button type="button" data-player="'+p.player_id+'">'+esc(p.name)+'</button>'+caveats(p,ctx,role)+'</div>'+(state.scenario!=='official'?'<small>Report #'+p.rank+'</small>':'')+'</td>';
      if(k===sk)return '<td class="pi-score"><strong>'+fmt(p[k])+'</strong><span class="pi-scoreline" tabindex="0" aria-label="Score '+p[k].toFixed(4)+'" data-pi-tip="'+esc(p.name+' · score '+p[k].toFixed(4))+'"><i style="width:'+Math.abs(p[k])/maxScore*100+'%"></i></span><small>H '+signed(p.peer)+' ± '+p.se.toFixed(2)+'</small></td>';
      if(k===rk)return '<td class="pi-rank">'+fmt(p[k])+'</td>';
      if(k==='style')return '<td class="pi-style">'+esc(styleLabel(p[k]))+'</td>';
      return '<td>'+esc(fmt(p[k]))+'</td>';
    }).join('')+'</tr>').join('')||'<tr><td class="pi-empty" colspan="'+(cols.length+1)+'">No eligible players match these filters. Reset to return to the report’s top ten.</td></tr>';
    root.querySelector('.pi-mobile-cards').innerHTML=pageRows.map(p=>'<article class="pi-player-card"><button class="pi-card-open" type="button" data-player="'+p.player_id+'"><span class="pi-card-rank">#'+p[rk]+'</span><span><strong>'+esc(p.name)+'</strong><small>'+esc(observedRole(p))+'</small></span><span class="pi-card-open-label" aria-hidden="true">View</span></button><dl><div><dt>'+(state.scenario==='official'?'Report score':'Test score')+'</dt><dd>'+p[sk].toFixed(3)+'</dd></div><div><dt>Matches</dt><dd>'+p.games+'</dd></div><div><dt>Above peers</dt><dd>'+pct(p.positive)+'</dd></div></dl><p class="pi-card-range">Pressure H: '+signed(p.peer)+' ± '+p.se.toFixed(2)+' <span>(one SE)</span></p><div class="pi-card-foot">'+caveats(p,ctx,role)+'<label><input type="checkbox" data-choose="'+p.player_id+'" '+(state.compare.includes(p.player_id)?'checked':state.compare.length>=3?'disabled':'')+'> Compare '+esc(p.name)+'</label></div></article>').join('')||'<p class="pi-empty">No players match these filters.</p>';
    const inRanges=state.view==='ranges';
    root.querySelector('.pi-table-scroll').hidden=inRanges;root.querySelector('.pi-mobile-cards').hidden=inRanges;
    root.querySelector('.pi-ranges').hidden=!inRanges;
    if(inRanges)root.querySelector('.pi-ranges').innerHTML=(state.scope==='top'?'<p class="pi-range-help"><b>Top ten plus the next candidate.</b> The extra player helps you judge the cutoff; the report still selects ten.</p>':'')+uncertaintyRows(pageRows);
    root.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===state.view));
    root.querySelector('[data-mobile-sort]').innerHTML=[[rk,'Rank',1],[sk,'Score',-1],['games','Matches',-1],['positive','Above peers',-1],['name','Name',1]].map(([k,label,d])=>option(k+'|'+d,label,state.sort+'|'+state.dir)).join('');
    root.querySelector('[data-row-count]').textContent=rowCount(rows.length)+(rows.length>pageSize?' · '+(state.page*pageSize+1)+'–'+Math.min(rows.length,(state.page+1)*pageSize):'');
    root.querySelector('.pi-pages').innerHTML=pageCount<=1?'':'<button type="button" data-page-step="-1" '+(!state.page?'disabled':'')+'>Previous</button><span>'+(state.page+1)+' / '+pageCount+'</span><button type="button" data-page-step="1" '+(state.page===pageCount-1?'disabled':'')+'>Next</button>';
    root.querySelectorAll('[data-scope]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.scope===state.scope));
    root.querySelector('[data-compare]').disabled=state.compare.length<2;
    root.querySelector('[data-chosen]').textContent=state.compare.length?state.compare.map(id=>all.find(p=>p.player_id===id).name).join('  /  '):'Choose 2–3 players to compare.';
  }
  input.oninput=()=>{state.query=input.value;if(input.value.trim())state.scope='all';state.page=0;draw();};
  root.querySelector('[data-style]').onchange=e=>{state.style=e.target.value;state.page=0;draw();};
  root.querySelector('[data-mobile-sort]').onchange=e=>{const [key,direction]=e.target.value.split('|');state.sort=key;state.dir=Number(direction);state.page=0;draw();};
  root.querySelector('[data-scenario]').onchange=e=>{state.scenario=e.target.value;if(state.scenario!=='custom'){weight=75;slider.value=75;}state.sort=rankKey(state.scenario);state.dir=1;state.page=0;draw();};
  root.addEventListener('change',e=>{const el=e.target.closest('[data-choose]');if(el){const id=+el.dataset.choose;state.compare=el.checked?[...state.compare,id]:state.compare.filter(n=>n!==id);draw();}});
  root.addEventListener('click',e=>{
    const el=e.target.closest('button');if(!el)return;
    if(el.dataset.view){state.view=el.dataset.view;state.page=0;draw();}
    else if(el.dataset.scope){state.scope=el.dataset.scope;state.page=0;state.query='';input.value='';draw();}
    else if(el.dataset.sort){const k=el.dataset.sort;state.dir=state.sort===k?-state.dir:[rankKey(state.scenario),'style','name'].includes(k)?1:-1;state.sort=k;state.page=0;draw();}
    else if(el.dataset.player)showProfile(root,role,all.find(p=>p.player_id===+el.dataset.player),ctx);
    else if(el.dataset.pageStep){state.page+=+el.dataset.pageStep;draw();}
    else if(el.matches('.pi-reset'))renderPlayers(container,role,ctx);
    else if(el.hasAttribute('data-compare')){ctx.state.compareRole=role;ctx.state.compareIds=state.compare.slice();ctx.go('compare');}
  });
  draw();activateTooltips(root);
  if(ctx.state.playerId!=null){const p=all.find(v=>String(v.player_id)===String(ctx.state.playerId));delete ctx.state.playerId;if(p)showProfile(root,role,p,ctx);else root.insertAdjacentHTML('afterbegin','<p class="pi-alt-note" role="alert">That player ID is not in this list. Search by name or choose a player below.</p>');}
}

const cutoffIds={batters:[3323,1107],bowlers:[4722,2878]};
function decisionBrief(players,role) {
  const ids=cutoffIds[role],pair=ids.map(id=>players.find(p=>p.player_id===id));
  if(pair.some(p=>!p))return '';
  const [a,b]=pair,bat=role==='batters';
  const text=bat
    ? a.name+' beat similar batters by '+signed(a.peer)+' adjusted runs per six pressure chances. '+b.name+' managed '+signed(b.peer)+'. Both improved by about the same amount under pressure ('+signed(a.uplift)+' and '+signed(b.uplift)+'). That advantage puts '+a.name+' ahead even after he loses more points for uncertainty ('+(.5*a.se).toFixed(3)+' against '+(.5*b.se).toFixed(3)+'). With stricter pressure rules, '+b.name+' ranks '+rankText(b.strict_rank)+' and '+a.name+' ranks '+rankText(a.strict_rank)+'.'
    : b.name+' edged '+a.name+' against similar bowlers ('+signed(b.peer,3)+' vs '+signed(a.peer,3)+') and improved more on his usual game. Rashid had '+a.games+' pressure matches to Mohit’s '+b.games+'. The smaller uncertainty deduction was the only reason Rashid finished ahead: he lost '+(.5*a.se).toFixed(3)+' points and Mohit lost '+(.5*b.se).toFixed(3)+'. Rashid also placed first over '+a.test_n+' pressure balls in the 2026 test. With equal weight on beating peers and improving on ordinary play, Mohit moves to '+rankText(b.equal_weight_rank)+' and Rashid to '+rankText(a.equal_weight_rank)+'.';
  return '<article class="pi-decision"><div><p class="pi-eyebrow">'+(bat?'Batting':'Bowling')+' · report order at 75% peers</p><h2>'+esc(a.name)+' takes tenth place</h2><p>'+esc(text)+'</p></div><div class="pi-margin"><strong>'+signed(a.score-b.score,4)+'</strong><small>Lead over eleventh place</small><span>75% against peers<br>25% change from ordinary play</span></div></article>';
}

export function renderCompare(container,ctx){
  let role=ctx.state.compareRole==='batters'?'batters':'bowlers';
  const requested=(ctx.state.compareIds||[]).map(Number);
  let ids=[...new Set(requested)].filter(id=>ctx.data[role].some(p=>p.player_id===id)).slice(0,3);
  if(ids.length<2)ids=[...cutoffIds[role]];
  const root=document.createElement('section');root.className='pi pi-studio';container.replaceChildren(root);
  root.innerHTML='<header class="pi-header"><div><p class="pi-eyebrow">Scouting decisions</p><h1>Compare players</h1><p>Pick up to three batters or three bowlers. To see why a player made the top ten, choose one of the last-place comparisons.</p></div></header><div class="pi-brief-tools"><div class="pi-scope"><button type="button" data-compare-role="batters">Batters</button><button type="button" data-compare-role="bowlers">Bowlers</button></div><div class="pi-preset"><button type="button" data-cutoff="batters">Last batting place</button><button type="button" data-cutoff="bowlers">The close call · Rashid vs Mohit</button></div></div><div class="pi-comparators"></div><div class="pi-report"></div>';
  root.querySelector('.pi-comparators').insertAdjacentHTML('afterend',weightControl());
  const slider=root.querySelector('[data-weight]');
  function drawWeights(){
    const weight=+slider.value,board=weightedBoard(ctx.data[role],weight).filter(p=>ids.includes(p.player_id));
    root.querySelector('[data-weight-label]').textContent=weight+'% peers · '+(100-weight)+'% improvement';
    const closeCall=role==='bowlers' && cutoffIds.bowlers.every(id=>ids.includes(id));
    root.querySelector('[data-weight-result]').innerHTML=board.map(p=>'<span><b>#'+p.custom_rank+' '+esc(p.name)+'</b> '+p.custom_score.toFixed(4)+'</span>').join('')+
      (closeCall?'<p class="sc-crossing">At 75% Rashid finishes ahead. Move the slider one point left to 74% and Mohit passes him.</p>':'');
  }
  slider.oninput=drawWeights;root.querySelector('[data-weight-reset]').onclick=()=>{slider.value=75;drawWeights()};
  const selectors=root.querySelector('.pi-comparators'), body=root.querySelector('.pi-report');
  function draw(){
    ctx.state.compareRole=role;ctx.state.compareIds=ids.slice();drawWeights();
    const all=ctx.data[role],players=ids.map(id=>all.find(p=>p.player_id===id));
    root.querySelectorAll('[data-compare-role]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.compareRole===role));
    root.querySelectorAll('[data-cutoff]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.cutoff===role && ids.length===2 && ids.every((id,i)=>id===cutoffIds[role][i])));
    selectors.innerHTML='<div class="pi-chooser-grid">'+players.map((p,i)=>'<label class="pi-picker" style="--player-color:'+PALETTE[i]+'"><span>Player '+(i+1)+'</span><select aria-label="Comparison player '+(i+1)+'" data-pick="'+i+'">'+all.filter(v=>v.player_id===p.player_id||!ids.includes(v.player_id)).map(v=>option(v.player_id,'#'+v.rank+' · '+v.name,p.player_id)).join('')+'</select><small>'+number(p.n)+' pressure chances · '+p.games+' matches</small></label>').join('')+'</div><div class="pi-chooser-actions"><button type="button" class="pi-pill" data-count>'+(ids.length===2?'+ Add a third player':'Remove third player')+'</button><button type="button" class="pi-reset" data-compare-reset>Reset comparison</button></div>';
    const headers=players.map(p=>'<th scope="col">'+esc(p.name)+'</th>').join('');
    const rows=comparisonKeys(role).map(([key,l,fmt])=>'<tr><th scope="row">'+esc(l)+'</th>'+players.map(p=>'<td>'+esc(fmt(p[key]))+'</td>').join('')+'</tr>').join('');
    const tests=TESTS.map(([key,l])=>'<tr><th scope="row">'+esc(l)+'</th>'+players.map(p=>'<td>'+rankText(p[rankKey(key)])+'</td>').join('')+'</tr>').join('');
    body.innerHTML=decisionBrief(players,role)+'<div class="pi-charts-grid">'+performanceChart(players)+chartBars('Change from ordinary play',players.map((p,i)=>({name:p.name,value:p.uplift,color:PALETTE[i]})),'This is the pressure bar minus the ordinary bar, in adjusted runs per six chances. A positive number means the player gained ground against peers under pressure.')+'</div><section class="pi-panel pi-comparison-section"><div class="pi-table-title"><h2>Player figures side by side</h2></div><div class="pi-scroll"><table class="pi-evidence"><thead><tr><th>Figures used in the report</th>'+headers+'</tr></thead><tbody>'+rows+'</tbody></table></div></section><details class="pi-panel pi-test-details" open><summary>How ranks change</summary><div class="pi-scroll"><table class="pi-evidence"><thead><tr><th>Scoring rule</th>'+headers+'</tr></thead><tbody>'+tests+'</tbody></table></div></details>';
  }
  root.addEventListener('change',e=>{
    if(e.target.matches('[data-pick]')){ids[+e.target.dataset.pick]=+e.target.value;draw();}
  });
  root.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.dataset.compareRole||b.dataset.cutoff){role=b.dataset.compareRole||b.dataset.cutoff;ids=[...cutoffIds[role]];slider.value=75;draw();}
    else if(b.hasAttribute('data-count')){ids=ids.length===2?[...ids,ctx.data[role].find(p=>!ids.includes(p.player_id)).player_id]:ids.slice(0,2);draw();}
    else if(b.hasAttribute('data-compare-reset')){ids=[...cutoffIds[role]];slider.value=75;draw();}
  });
  draw();activateTooltips(root);
}
