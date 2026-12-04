/* Analytical views use the published results. The lab evaluates a hypothetical
   pre-delivery state with the same mutually exclusive rules as rank_players.py. */

const scenarios = [
  { name: 'Wicket squeeze', definition: 'At least 3 wickets are down before 60 legal balls, or at least 5 are down after 60–89 balls. In a chase, the team must also need 4–18 runs per over.', preset: { innings: 1, runs: 22, wickets: 3, used: 23, target: 161 } },
  { name: 'Setting a target', definition: 'After at least 90 legal balls, the team batting first has lost 7 or more wickets or is at least 8 runs behind a pace of 8 runs per over.', preset: { innings: 1, runs: 112, wickets: 4, used: 90, target: 161 } },
  { name: 'Chase rate', definition: 'After at least 48 legal balls, the chasing team needs 9–16 runs per over. Check the wicket squeeze first.', preset: { innings: 2, runs: 72, wickets: 2, used: 60, target: 172 } },
  { name: 'Close finish', definition: 'With 24 or fewer legal balls left, the chasing team needs 5–16 runs per over. If the chase-rate rule already applies, keep that label.', preset: { innings: 2, runs: 148, wickets: 4, used: 102, target: 169 } }
];
const beforeWicket = { innings: 1, runs: 22, wickets: 2, used: 22, target: 161 };
const ordinaryText = 'The score before this ball meets none of the four pressure rules.';
const fmt = n => Number(n).toLocaleString('en-US');
const sign = n => (n >= 0 ? '+' : '−') + Math.abs(n).toFixed(2);
const escape = text => String(text).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
const roleName = key => key === 'batters' ? 'Batters' : 'Bowlers';
const between = (n,low,high) => n >= low && n <= high;

export function classifyPressure({innings, runs, wickets, used, target}) {
  const inputs = innings === 2 ? [runs,wickets,used,target] : [runs,wickets,used];
  if (![1,2].includes(innings) || !inputs.every(Number.isSafeInteger) || runs < 0 ||
      !between(wickets,0,10) || !between(used,0,120) || (innings === 2 && target < 1)) {
    return { label: 'Check the inputs', reason: 'Use whole numbers. Runs must be zero or more, wickets must be 0–10 and legal balls must be 0–120. In a chase, enter a target of at least 1.', matches: [] };
  }
  const left = 120 - used;
  if (wickets === 10 || left === 0 || (innings === 2 && runs >= target)) {
    return { label: 'Innings complete', reason: 'The innings has ended.', left, matches: [] };
  }
  const chasing = innings === 2;
  const required = chasing ? (target-runs)*6/left : null;
  const deficit = 8*used/6-runs;
  const conditions = [
    (!chasing || between(required,4,18)) && ((used<60 && wickets>=3) || (between(used,60,89) && wickets>=5)),
    !chasing && used>=90 && (wickets>=7 || deficit>=8),
    chasing && used>=48 && between(required,9,16),
    chasing && left<=24 && between(required,5,16)
  ];
  const matches = scenarios.filter((s,i) => conditions[i]).map(s => s.name);
  const reasons = [
    `With ${used} balls used, ${wickets} wickets are down.${chasing ? ' The team needs between 4 and 18 runs per over.' : ''}`,
    `Batting first with ${used} balls used, ${wickets>=7 ? wickets+' wickets are down' : 'the score is '+deficit.toFixed(1)+' runs behind a pace of 8 per over'}.`,
    `The chase needs ${required?.toFixed(2)} runs per over after ${used} balls.`,
    `The chase needs ${required?.toFixed(2)} runs per over with ${left} balls left.`
  ];
  return { label: matches[0] || 'Ordinary', reason: matches.length ? reasons[conditions.indexOf(true)] : ordinaryText, matches, left, required, deficit };
}

const sensitivity = [
  { key:'strict', title:'Stricter pressure rules', short:'Stricter pressure', desc:'Require one more wicket for a wicket squeeze. Late in the first innings, require a 12-run gap or eight wickets down. A chase now needs 10–15 runs per over for chase rate, or 6–15 with 18 balls left or fewer for a close finish.' },
  { key:'drop_best', title:'Remove best pressure match', short:'Best match removed', desc:'Leave out the whole match in which each player did best against peers under pressure. Keep the original comparison figures and check who still has enough chances to qualify.' },
  { key:'ipl', title:'IPL-only evidence', short:'IPL only', desc:'Use only IPL matches to calculate the comparison figures and rankings. A player needs enough IPL chances in both pressure and ordinary play to qualify.' },
  { key:'equal_weight', title:'Give both comparisons equal weight', short:'Equal weights', desc:'Give 50% each to performance against peers and change from the player’s ordinary level. The original split is 75% and 25%. Keep the same deduction for uncertainty.' },
  { key:'lower_wicket', title:'Wicket values reduced by 25%', short:'Wickets −25%', desc:'Count each wicket as worth 25% fewer runs in every phase. Recalculate the comparison figures and rankings.' },
  { key:'higher_wicket', title:'Wicket values increased by 25%', short:'Wickets +25%', desc:'Count each wicket as worth 25% more runs in every phase. Recalculate the comparison figures and rankings.' }
];

function heading(label,title,paragraph) {
  return `<header class="ri-heading"><div class="ri-kicker">${label}</div><h1>${title}</h1><p>${paragraph}</p></header>`;
}
function textButton(route, label) {
  return `<button type="button" class="ri-link" data-ri-route="${route}">${label} <span aria-hidden="true">↗</span></button>`;
}
function bindLinks(root, ctx) {
  root.querySelectorAll('[data-ri-route]').forEach(el => el.addEventListener('click', () => ctx.go(el.dataset.riRoute)));
}
function metric(label,value,small='') {
  return `<div class="ri-metric"><span>${label}</span><strong>${value}</strong>${small ? `<small>${small}</small>` : ''}</div>`;
}
function lab(root,ctx) {
  const inputs = [
    ['runs','Runs scored',0,undefined],['wickets','Wickets lost',0,10],
    ['used','Legal balls used',0,120],['target','Chase target',1,undefined]
  ];
  root.innerHTML = heading('Pressure lab','Read the game before the ball','Enter the score, wickets and balls used to see whether the next delivery counts as pressure. Each innings has 120 legal balls.')+
    `<div class="ri-lab-layout"><section class="ri-card ri-lab-input"><div class="ri-card-head"><h2>Try a match situation</h2><button class="ri-small-btn" data-ri-reset type="button">Reset</button></div>
    <div class="ri-choice" role="group" aria-label="Innings"><button type="button" data-ri-innings="1">Batting first</button><button type="button" data-ri-innings="2">Chasing</button></div>
    <div class="ri-input-grid">${inputs.map(([key,label,min,max])=>`<label data-ri-field="${key}"><span>${label}</span><input aria-label="${label}" inputmode="numeric" type="number" step="1" min="${min}" ${max==null?'':'max="'+max+'"'} data-ri-input="${key}"></label>`).join('')}</div>
    <div class="ri-liveout" aria-live="polite" data-ri-result></div></section>
    <section class="ri-card"><div class="ri-kicker">Rule order</div><h2>When does pressure begin?</h2><p class="ri-sub">Choose a rule to try its example. If two rules fit the same ball, use the first one in this list.</p>
    <div class="ri-rules">${scenarios.map((s,i)=>`<button type="button" class="ri-rule" data-ri-scenario="${i}"><span class="ri-rule-n">0${i+1}</span><span><b>${s.name}</b><small>${s.definition}</small></span></button>`).join('')}</div></section></div>
    <section class="ri-card ri-card-gap"><div class="ri-kicker">Observed match · 9 April 2023</div><h2>Punjab’s third wicket changes the next delivery</h2>
    <div class="ri-timeline"><button type="button" data-ri-example="before"><span>Before Jansen bowls</span><strong>22/2</strong><small>22 legal balls used · ordinary</small></button><span class="ri-arrow" aria-hidden="true">→</span><button type="button" data-ri-example="after"><span>After Jitesh Sharma is caught</span><strong>22/3</strong><small>23 legal balls used · wicket squeeze</small></button></div>
    <p>Punjab were 22/2 when Jansen began his run-up. His ball was ordinary. The catch made it 22/3, so the next delivery was the first one that counted as a wicket squeeze.</p></section>`;
  let state = {...beforeWicket};
  function drawInputs() {
    for (const [key] of inputs) root.querySelector(`[data-ri-input="${key}"]`).value=Number.isFinite(state[key]) ? state[key] : '';
    root.querySelector('[data-ri-field="target"]').hidden=state.innings!==2;
    root.querySelectorAll('[data-ri-innings]').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.riInnings)===state.innings));
    drawResult();
  }
  function drawResult() {
    const r=classifyPressure(state);
    root.querySelectorAll('[data-ri-scenario]').forEach((b,i)=>b.classList.toggle('ri-active-rule',r.label===scenarios[i].name));
    const info=state.innings===2&&r.required!=null ? `<span>Required rate <b>${r.required.toFixed(2)}</b> / over</span>` : '';
    const overlap=r.matches.length>1 ? `<p class="ri-note">This also fits ${escape(r.matches.slice(1).join(' and '))}. We use the first matching rule.</p>` : '';
    root.querySelector('[data-ri-result]').innerHTML=`<div class="ri-kicker">Next delivery</div><h3>${r.label}</h3><p>${r.reason}</p>
      <div class="ri-live-meta">${r.left!=null?`<span><b>${r.left}</b> legal balls left</span>`:''}${info}</div>${overlap}`;
  }
  root.querySelectorAll('[data-ri-input]').forEach(input=>input.addEventListener('input',()=>{
    state[input.dataset.riInput]=input.value===''?NaN:input.valueAsNumber;drawResult();
  }));
  root.querySelectorAll('[data-ri-innings]').forEach(b=>b.addEventListener('click',()=>{state.innings=Number(b.dataset.riInnings);drawInputs();}));
  root.querySelectorAll('[data-ri-scenario]').forEach(b=>b.addEventListener('click',()=>{state={...scenarios[Number(b.dataset.riScenario)].preset};drawInputs();}));
  root.querySelectorAll('[data-ri-example]').forEach(b=>b.addEventListener('click',()=>{state=b.dataset.riExample==='before'?{...beforeWicket}:{...scenarios[0].preset};drawInputs();}));
  root.querySelector('[data-ri-reset]').addEventListener('click',()=>{state={...beforeWicket};drawInputs();});
  drawInputs();
}

const phases=['Powerplay','Middle','Death'];
function playerButton(p,role){
  return `<button type="button" class="ri-link" data-scout-id="${p.player_id}" data-scout-role="${role}">${escape(p.name)} ↗</button>`;
}
function squadList(data){
  const rows=data.rr_roster.map(member=>{
    const cells=['batters','bowlers'].map(role=>{
      const p=data[role].find(row=>row.player_id===member.player_id);
      return p?`<td><button class="ri-link" data-scout-id="${p.player_id}" data-scout-role="${role}">#${p.rank} of ${data[role].length} ↗</button></td>`:'<td>—</td>';
    });
    return `<tr><th>${escape(member.player_name)}</th>${cells.join('')}</tr>`;
  });
  return `<details class="ri-card ri-card-gap"><summary>See all ${rows.length} players on RR’s 2026 roster</summary><p>A dash means the player did not qualify in that role. These are full-sample player ranks.</p><div class="ri-table-wrap"><table class="ri-move-table"><thead><tr><th>2026 squad member</th><th>Batting</th><th>Bowling</th></tr></thead><tbody>${rows.join('')}</tbody></table></div></details>`;
}
function phaseWatch(data,phase){
  const roster=new Set(data.rr_roster.map(p=>p.player_id));
  const renderGroup=(role,incumbent)=>{
    const pool=data[role].filter(p=>(incumbent?roster.has(p.player_id):p.rank<=10&&!roster.has(p.player_id)) && p.phases[phase]>=30);
    const picks=pool.sort((a,b)=>b.phase_edge[phase]-a.phase_edge[phase]).slice(0,2);
    return picks.length?picks.map(p=>`<tr><th>${playerButton(p,role)}</th><td>${incumbent?'RR 2026':'Outside RR 2026'}</td><td>#${p.rank}</td><td>${p.phases[phase]}</td><td>${sign(p.phase_edge[phase])}</td></tr>`).join(''):'';
  };
  const roles=['batters','bowlers'];
  return roles.map(role=>`<h4>${roleName(role)} · ${phase}</h4><div class="ri-table-wrap"><table class="ri-move-table"><thead><tr><th>Player</th><th>Roster</th><th>Report rank</th><th>Phase balls</th><th>Vs peers / six</th></tr></thead><tbody>${renderGroup(role,true)+renderGroup(role,false)||'<tr><td colspan="5">No player reached 30 pressure balls in this phase.</td></tr>'}</tbody></table></div>`).join('');
}
const phaseNotes={
  Powerplay:'RR’s bowlers were close to other bowlers in overs 1–6. They bowled 122 deliveries under pressure here, fewer than in either of the later phases.',
  Middle:'RR’s biggest bowling gap came in overs 7–15. Look for bowlers who can break partnerships or slow the scoring here. RR’s batters did best against their peers in these overs.',
  Death:'RR’s batters and bowlers both fell behind peers in overs 16–20. Review finishers who can keep scoring after a wicket and bowlers who can limit runs in the final overs.'
};
function squad(root,ctx) {
  const rr=ctx.data.rr;
  const roleRow=(role,phase)=>rr[role].find(r=>r.phase===phase);
  function cell(r) {
    const state=r.edge_per_six > .2?'favourable':r.edge_per_six < -.2?'adverse':'neutral';
    const label=state==='neutral'?'Near peers':state==='adverse'?'Below peers':'Above peers';
    return `<td><div class="ri-heat ${state}" tabindex="0" data-hint="${label}. ${r.games} distinct matches."><strong>${sign(r.edge_per_six)}</strong><span>${fmt(r.opportunities)} chances</span><small>${label}</small></div></td>`;
  }
  root.innerHTML=heading('Rajasthan Royals · IPL matches checked, 2025–26','Where could Rajasthan Royals improve?','Compare RR with other players in similar situations. A positive number means RR did better, whether batting or bowling. The figures count the run value of wickets too.')+
    `<div class="ri-squad-layout"><section class="ri-card"><div class="ri-card-head"><h2>Pressure results by phase</h2><span class="ri-unit">Adjusted runs per six chances</span></div>
    <table class="ri-heat-table"><thead><tr><th scope="col">Phase</th><th scope="col">RR batting</th><th scope="col">RR bowling</th></tr></thead>
    <tbody>${phases.map(phase=>`<tr><th scope="row">${phase}<small>Overs ${phase==='Powerplay'?'1–6':phase==='Middle'?'7–15':'16–20'}</small></th>${cell(roleRow('batters',phase))}${cell(roleRow('bowlers',phase))}</tr>`).join('')}</tbody></table>
    <p class="ri-sub">These are RR’s averages from the matches shown. “Near peers” means within 0.20 adjusted runs per six chances of the comparison group. One match can count in several phases.</p></section>
    <section class="ri-card"><div class="ri-kicker">What RR could look for</div><h2>Choose a phase</h2><div class="ri-choice ri-phase-choice" role="group" aria-label="Phase interpretation">${phases.map(s=>`<button type="button" data-ri-phase="${s}">${s}</button>`).join('')}</div>
    <div data-ri-insight aria-live="polite"></div><div class="ri-link-row">${textButton('batters','Explore batting')}${textButton('bowlers','Explore bowling')}</div></section></div>
    <p class="ri-disclosure">These past results suggest roles for RR to review. Auction registration, player availability, prices and the 2027 squad still need separate checks.</p>`;
  function draw(phase) {
    root.querySelectorAll('[data-ri-phase]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.riPhase===phase));
    root.querySelector('[data-ri-insight]').innerHTML=`<h3>${phase==='Middle'?'Middle overs':phase==='Death'?'Death overs':'Powerplay'}</h3><p>${phaseNotes[phase]}</p><div class="ri-metrics">${['batters','bowlers'].map(role=>metric(role==='batters'?'Batting vs peers':'Bowling vs peers',sign(roleRow(role,phase).edge_per_six),roleRow(role,phase).games+' matches')).join('')}</div>`;
  }
  root.querySelectorAll('[data-ri-phase]').forEach(b=>b.addEventListener('click',()=>draw(b.dataset.riPhase)));
  const watch=document.createElement('section');watch.className='ri-card ri-card-gap';
  root.append(watch);root.insertAdjacentHTML('beforeend',squadList(ctx.data));
  function showWatch(phase){
    watch.innerHTML='<h2>RR players and others to watch</h2><p>For each role, compare up to two eligible RR squad members with two outside players from the report’s top ten. Within each group, the strongest phase results come first. Each player faced or bowled at least 30 pressure balls in that phase. The measure gives the peer average the weight of 60 extra balls.</p>'+phaseWatch(ctx.data,phase)+'<p>Jofra Archer was already in RR’s 2026 squad. Check his release status before treating him as an auction target. RR’s powerplay batting figure covers just 67 pressure balls across five matches.</p>';
  }
  root.addEventListener('click',e=>{
    const phase=e.target.closest('[data-ri-phase]');if(phase)showWatch(phase.dataset.riPhase);
    const pick=e.target.closest('[data-scout-id]');if(pick){ctx.state.playerId=Number(pick.dataset.scoutId);ctx.go(pick.dataset.scoutRole);}
  });
  draw('Middle');showWatch('Middle');bindLinks(root,ctx);
}

function rankScatter(rows,index,role){
  const n=rows.length, avg=(n+1)/2;
  const sum=f=>rows.reduce((v,row)=>v+f(row),0);
  const corr=sum(r=>(r[1]-avg)*(r[index]-avg))/Math.sqrt(sum(r=>(r[1]-avg)**2)*sum(r=>(r[index]-avg)**2));
  const points=rows.map(r=>{
    const x=50+212*(r[1]-1)/(n-1),y=27+138*(r[index]-1)/(n-1);
    const tip=escape(r[0]+' · earlier rank '+r[1]+' · 2026 rank '+r[index]);
    return `<circle cx="${x}" cy="${y}" r="4" tabindex="0" data-hint="${tip}" aria-label="${tip}"><title>${tip}</title></circle>`;
  }).join('');
  return `<figure class="sc-plot"><figcaption>${roleName(role)} <strong>${corr.toFixed(2)}</strong> · ${n} paired players</figcaption><svg viewBox="0 0 300 202" role="group" aria-label="${role} rank comparison"><g fill="none" stroke="#55647a"><path d="M50 27V165H262"/><path stroke-dasharray="3 5" d="M50 27L262 165"/></g><g fill="currentColor" font-size="11"><text x="40" y="31" text-anchor="end">1</text><text x="40" y="167" text-anchor="end">${n}</text><text x="48" y="180">1</text><text x="253" y="180">${n}</text><text x="154" y="197" text-anchor="middle">2022–25 rank</text><text transform="translate(15 98) rotate(-90)" text-anchor="middle">2026 rank</text></g><g fill="${role==='batters'?'#fa86b5':'#70d7c2'}" opacity=".85">${points}</g></svg></figure>`;
}

const methodSteps=[
  ['Read the match data','Use the organisers’ records to link each delivery to a match, team and player ID. The dashboard shows checked results from those records.'],
  ['Check the scorecards','Replay the scoring and check it against each completed IPL or T20I scorecard. Leave out matches with a revised target, a tie, incomplete innings or scores that do not add up.'],
  ['Mark the pressure balls','Read the score, wickets and legal balls already used. For a chase, include the target. Apply the four rules in order before looking at what happens on the next delivery.'],
  ['Give runs and wickets to the right player','A batter earns runs off the bat and loses points when dismissed on strike. A bowler gains points for wickets credited to them and loses points for runs conceded, including wide and no-ball penalties. Run-outs earn the bowler no wicket points. Each wicket is worth 8 runs in the powerplay, 7 in the middle and 4 at the death.'],
  ['Find similar players','Compare batters with other batters and bowlers with other bowlers. Start with the average for that role, then match the league, innings, phase and pressure status. Also match the number of wickets down (0–2, 3–5 or 6–9) and pace or spin. Leave the player being scored out of every average.'],
  ['Compare pressure and ordinary play','For each chance, subtract what similar players averaged from the player’s result. Add these differences separately for pressure and ordinary play. For each group, multiply the total by six and divide by the number of chances plus 60.'],
  ['Allow for uncertainty','Group pressure results by match because balls in the same match share conditions. Use the variation between matches to estimate uncertainty, called the standard error. Subtract half of that estimate from the score.'],
  ['Rankings','Rank qualifying players by their full score before rounding. If scores tie exactly, give the higher rank to the player with more pressure chances, then use alphabetical order.'],
  ['Try other rules and test a later season','Repeat the rankings with different pressure rules, matches, weights and wicket values. In a separate check, build the rankings from 2022–25 and see how those players did in 2026.']
];
export function experimentPanel(data){
  const rows=data.experiments;
  if(!rows?.length)return '';
  const methods=[['original','Report score'],['pressure_only_60','Pressure only; 60 balls'],['learned_with_improvement','Learned shrinkage + improvement'],['learned_pressure_only','Learned pressure only'],['learned_lower_bound','Learned cautious score']];
  const find=(role,year,method)=>rows.find(r=>r.role===role&&r.test_year===year&&r.method===method);
  const number=x=>x==null?'No rank':x.toFixed(3), signed=x=>(x>=0?'+':'')+x.toFixed(3);
  const best=find('bowlers',2026,'learned_lower_bound');
  return `<section class="ri-card ri-card-gap ri-experiments"><div class="ri-kicker">Testing other scoring choices</div><h2>Did a different formula help?</h2><p>Bowling showed promise; batting remained weak in 2026. These tests did not establish a reliably better replacement.</p><div class="ri-experiment-scroll"><table class="ri-experiment-table"><caption>Rank agreement with later performance: 1 means the same order; 0 means little connection.</caption><thead><tr><th scope="col">Score</th>${['Batters','Bowlers'].map(role=>[2025,2026].map(year=>`<th scope="col">${role}<br>${year}</th>`).join('')).join('')}</tr></thead><tbody>${methods.map(([key,label])=>`<tr><th scope="row">${label}</th>${['batters','bowlers'].map(role=>[2025,2026].map(year=>`<td>${number(find(role,year,key)?.correlation)}</td>`).join('')).join('')}</tr>`).join('')}</tbody></table></div><p class="ri-experiment-result">Largest 2026 bowling gain: <strong>${signed(best.delta)}</strong>. Its 95% range is <strong>${signed(best.delta_low)} to ${signed(best.delta_high)}</strong>, which includes zero.</p><details class="ri-more"><summary>How fair was this comparison?</summary><p>Each formula used the same players: 46 batters / 63 bowlers in 2025 and 49 / 44 in 2026. Peer standards and shrinkage were learned only from earlier seasons. Pressure rules, eligibility and the later outcome stayed fixed. Shrinkage pulls uncertain estimates towards zero.</p><p>The range above comes from 10,000 paired player resamples, holding the fitted model fixed. A separate shared-match check also left the 2026 gains uncertain. Learned pressure-only bowling improved the 2025 test even after allowing for four comparisons. The earliest fit, using 2022–23, gave no meaningful learned pressure-only bowling rank for the 2024 test.</p><p>No alternative met the declared replacement rule across the three years. This does not prove the report order is best. The 2026 data had already been examined, so these are exploratory checks, not a fresh final test. Full results and limitations are on report pages 9–10.</p></details></section>`;
}
function compactCopy(root){
  root.querySelectorAll('.ri-card > p').forEach(p=>{
    const text=p.textContent.trim();
    if(text.length<240||p.classList.contains('ri-experiment-result'))return;
    const first=text.match(/^([\s\S]*?[.!?])\s+(?=[A-Z])/);
    if(!first||text.length-first[0].length<60)return;
    const block=document.createElement('div');block.className='ri-readmore';
    block.innerHTML='<p>'+escape(first[1])+'</p><details class="ri-more"><summary>Read more</summary><p>'+escape(text.slice(first[0].length))+'</p></details>';
    p.replaceWith(block);
  });
}
function method(root,ctx) {
  const s=ctx.data.summary;
  root.innerHTML=heading('Methodology & trust','How the rankings are built','Rank batters and bowlers separately. First ask how a player did against others in the same situation. Then ask how much better or worse the player did under pressure than on ordinary balls.')+
    `<section class="ri-card ri-formula-card"><div class="ri-kicker">Historical pressure score</div><div class="ri-formula" aria-label="Final score equals 0.75 times H plus 0.25 times H minus O in parentheses, minus 0.50 times SE"><span>0.75 × H</span> + <span>0.25 × (H − O)</span> − <span>0.50 × SE</span></div><p>A score of +1.00 means one adjusted run per six chances on this scale. It includes runs, the value of wickets and a deduction for uncertainty. A batting chance is any ball faced except a wide. A bowling chance is any delivery, including a wide or no-ball.</p>
    <dl class="ri-terms"><div><dt>H</dt><dd>Adjusted runs above or below similar players on pressure balls</dd></div><div><dt>O</dt><dd>The same measure on ordinary balls</dd></div><div><dt>H − O</dt><dd>How much the player gained or lost under pressure compared with ordinary play</dd></div><div><dt>SE</dt><dd>Standard error, based on how results vary from match to match</dd></div></dl></section>
    <div class="ri-method-layout ri-card-gap"><section class="ri-card"><div class="ri-kicker">Step by step</div><h2>From a scorecard to a ranking</h2><div class="ri-steps">${methodSteps.map(([name,body],i)=>`<details ${i===4?'open':''}><summary><span>0${i+1}</span>${name}</summary><p>${body}</p></details>`).join('')}</div></section>
    <div class="ri-stack"><section class="ri-card"><h2>Who qualifies?</h2><div class="ri-metrics">${metric('Pressure chances','80')}${metric('Pressure matches','10')}${metric('Ordinary chances','80')}</div><p>A player must meet all three minimums. This gives us ${s.batters.eligible} batters and ${s.bowlers.eligible} bowlers.</p></section>
    <section class="ri-card"><h2>Why add 60 chances?</h2><p>A few balls can make a small group look unusually strong or weak. When finding the peer average, we give the broader group the weight of 60 extra chances. When scoring a player, we add 60 chances at the peer level (zero difference). Larger samples depend more on what the player actually did.</p></section>
    <section class="ri-card"><h2>Data coverage</h2><dl class="ri-list">${[['Fixtures listed',s.listed],['IPL/T20I matches with deliveries',s.scope_observed],['Matches that passed checks',s.clean],['IPL / T20I',s.clean_ipl+' / '+(s.clean-s.clean_ipl)],['Legal balls included',s.legal_balls]].map(([label,x])=>`<div><dt>${label}</dt><dd>${typeof x==='number'?fmt(x):x}</dd></div>`).join('')}</dl><p class="ri-sub">22 January 2022 through 1 November 2026. The organisers’ data covers only the matches in their pack.</p></section></div></div>
    <section class="ri-card ri-card-gap"><h2>Did earlier ranks carry into 2026?</h2><p>Each dot is one player with enough data in both periods. Rank 1 is best on each axis. A dot on the diagonal kept the same rank within this group.</p><label>2026 measure <select data-scatter-choice><option value="2">Pressure performance against peers (report test)</option><option value="3">Full scoring formula (score vs score)</option></select></label><div class="sc-scatter" data-scatter></div></section>
    <section class="ri-card ri-card-gap"><h2>What counted as pressure?</h2><table class="ri-move-table"><thead><tr><th>Rule</th><th>First innings</th><th>Chase</th><th>Total</th></tr></thead><tbody>${Object.entries(s.scenarios).filter(([k])=>k!=='Ordinary').map(([name,[a,b]])=>`<tr><th>${escape(name)}</th><td>${fmt(a)}</td><td>${fmt(b)}</td><td>${fmt(a+b)}</td></tr>`).join('')}</tbody></table><p>All ten selected bowlers conceded fewer runs per over on pressure balls. These players and situations are a selected sample. Comparing each bowler with others facing similar conditions helps separate the player’s contribution from the situation.</p><p>Only ${fmt(ctx.data.knockout_pressure)} of 53,385 pressure deliveries were in knockout matches (2.9%). We left stage and venue out of the scoring groups because splitting by both would leave fewer comparable balls in each group.</p></section>
    <div class="ri-link-row ri-card-gap">${textButton('lab','Explore the pressure rules')}${textButton('validation','See the 2026 test')}</div>`;
  root.querySelector('.ri-formula-card').insertAdjacentHTML('afterend',experimentPanel(ctx.data));
  compactCopy(root);
  const choice=root.querySelector('[data-scatter-choice]');
  function plot(){root.querySelector('[data-scatter]').innerHTML=['batters','bowlers'].map(role=>rankScatter(ctx.data.scatter[role],Number(choice.value),role)).join('');}
  choice.onchange=plot;plot();
  bindLinks(root,ctx);
}

function validation(root,ctx) {
  const data=ctx.data,s=data.summary;
  const roles=['batters','bowlers'];
  root.innerHTML=heading('Testing the rankings','Which findings hold up?','The 2022–25 batting order barely lined up with performance in 2026. The link was stronger for bowlers, though still limited. See how much the top ten changes when we change the rules.')+
    `<section class="ri-card"><div class="ri-card-head"><h2>Did the earlier rankings carry over to 2026?</h2><span class="ri-unit">${s.training_matches} earlier matches · ${s.test_matches} matches in 2026</span></div>
    <div class="ri-holdout">${roles.map(role=>`<div><span>${roleName(role)} · rank correlation (Spearman)</span><strong>${s[role].correlation.toFixed(2)}</strong><p>${s[role].paired} players had enough data in both periods. Of the earlier top ten, <b>${s[role].positive_test} of ${s[role].testable_training_top10}</b> with enough 2026 data beat similar players under pressure that year.</p></div>`).join('')}</div>
    <p class="ri-sub">A correlation of +1 would mean the orders matched exactly. A value near 0 means little link between them. A value of −1 would mean the two orders were reversed. We kept the 2022–25 peer averages fixed and compared the earlier score with each player’s 2026 result against peers under pressure. The 2026 test required 20 pressure chances across at least four matches and 20 ordinary chances.</p></section>
    <div class="ri-val-layout ri-card-gap"><section class="ri-card"><div class="ri-kicker">Alternative assumptions</div><h2>Who stays in the top ten?</h2><p class="ri-sub">Choose a rule to see how the original top ten changes. Each bar shows how many of the ten players keep a place under that rule.</p><div class="ri-matrix-head"><span>Test</span><span>Batters</span><span>Bowlers</span></div><div class="ri-matrix">${sensitivity.map(item=>`<button class="ri-matrix-row" type="button" data-ri-test="${item.key}"><span>${item.short}</span>${roles.map(role=>{const value=s[role].sensitivity[item.key];return `<span class="ri-mini" title="${value} of 10 retained (${10*value}%)"><b>${value}/10</b><i style="--retained:${value*10}%"></i></span>`}).join('')}</button>`).join('')}</div></section>
    <section class="ri-card" data-ri-test-panel><div class="ri-card-head"><h2>Where each player ranks</h2><button type="button" class="ri-small-btn" data-ri-reset>Reset</button></div><div class="ri-choice" role="group" aria-label="Rank movement role">${roles.map(role=>`<button type="button" data-ri-role="${role}">${roleName(role)}</button>`).join('')}</div><div data-ri-moves aria-live="polite"></div></section></div>
    <section class="ri-card ri-card-gap"><h2>What would RR check before bidding?</h2>
    <p><strong>Jos Buttler.</strong> He ranks fourth overall and first using IPL matches only. Under stricter pressure rules he ranks 21st. His 2026 score put him 41st of 68 batters on 43 pressure balls.</p>
    <p><strong>Mustafizur Rahman.</strong> Check recent form before using him in the last five overs. He ranks 21st under stricter rules and 36th using IPL matches only, the lowest IPL-only rank among the eight selected bowlers who qualified. His last pressure spell in the data was in 2025.</p>
    <p><strong>IPL batting watchlist.</strong> Hendricks, Dhir, Chapman, Babar and Neesham each fell short of 80 IPL pressure balls. Dhir faced 77 of his 124 pressure balls in the IPL.</p></section>
    <p class="ri-disclosure">These checks use past matches. Some players had few chances, and opponents can differ in strength even in the same league. Use the rankings to choose players for a closer look before checking current form and auction availability.</p>`;
  root.querySelector('.ri-card').insertAdjacentHTML('afterend',experimentPanel(data));
  compactCopy(root);
  let role='batters',selected=sensitivity[0];
  function draw() {
    root.querySelectorAll('[data-ri-test]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.riTest===selected.key));
    root.querySelectorAll('[data-ri-role]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.riRole===role));
    const n=s[role].sensitivity[selected.key];
    const cell=p=>{
      const alt=p[selected.key+'_rank'];
      const diff=alt==null?null:p.rank-alt;
      return `<tr><th scope="row">${escape(p.name)}</th><td>${p.rank}</td><td>${alt==null?'—':alt}</td><td class="${diff>0?'ri-up':diff<0?'ri-down':''}">${diff==null?'Too few chances':diff>0?'↑ '+diff:diff<0?'↓ '+Math.abs(diff):'Same'}</td></tr>`;
    };
    root.querySelector('[data-ri-moves]').innerHTML=`<h3>${selected.title}</h3><p>${selected.desc}</p><div class="ri-retained"><strong>${n*10}%</strong> of the original ${role==='batters'?'batting':'bowling'} top ten kept a place</div><div class="ri-table-wrap"><table class="ri-move-table"><thead><tr><th>Player</th><th>Report</th><th>Test</th><th>Change</th></tr></thead><tbody>${data[role].slice(0,10).map(cell).join('')}</tbody></table></div>`;
  }
  root.querySelectorAll('[data-ri-role]').forEach(b=>b.addEventListener('click',()=>{role=b.dataset.riRole;draw();}));
  root.querySelectorAll('[data-ri-test]').forEach(b=>b.addEventListener('click',()=>{selected=sensitivity.find(item=>item.key===b.dataset.riTest);draw();}));
  root.querySelector('[data-ri-reset]').addEventListener('click',()=>{selected=sensitivity[0];role='batters';draw();});
  draw();
}

export function renderResearch(container,route,ctx) {
  const render={ lab, squad, method, validation }[route];
  if (!render) throw new Error('Unknown research route: '+route);
  const root=document.createElement('div');
  root.className='ri-research';
  container.replaceChildren(root);
  render(root,ctx);
}
