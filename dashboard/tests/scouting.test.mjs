import test from 'node:test';
import assert from 'node:assert/strict';
import data from '../src/data.js';
import {weightedBoard} from '../src/players.js';

for (const role of ['batters','bowlers']) {
  const rows=data[role];
  test(role+' slider reproduces published and equal-weight ranks',()=>{
    for(const [weight,key] of [[75,'rank'],[50,'equal_weight_rank']]){
      for(const p of weightedBoard(rows,weight)) assert.equal(p.custom_rank,p[key]);
    }
    if(role==='bowlers'){
      const above=(weight)=>weightedBoard(rows,weight).find(p=>[4722,2878].includes(p.player_id)).player_id;
      assert.equal(above(75),4722); assert.equal(above(74),2878);
    }
  });
  test(role+' sample counts, rates and chronological consistency',()=>{
    for(const p of rows){
      for(const counts of [p.situations,p.phases]) assert.equal(Object.values(counts).reduce((a,b)=>a+b,0),p.n);
      assert.ok(Math.abs(p.pressure_rate-(role==='batters'?100*p.runs/p.n:6*p.runs/p.legal))<1e-8);
      for(const v of [p.pressure_dot_pct,p.ordinary_dot_pct]) assert.ok(v>=0&&v<=100);
      if(!p.timeline)continue;
      assert.equal(p.timeline.length,p.games);
      assert.equal(p.timeline.filter(([,v])=>v>0).length,Math.round(p.games*p.positive));
      assert.deepEqual(p.timeline.map(x=>x[0]),p.timeline.map(x=>x[0]).sort());
    }
  });
  test(role+' paired rank scatter reproduces the report correlation',()=>{
    const pairs=data.scatter[role],mean=(pairs.length+1)/2;
    assert.equal(pairs.length,data.summary[role].paired);
    const sum=fn=>pairs.reduce((a,p)=>a+fn(p),0);
    const r=sum(p=>(p[1]-mean)*(p[2]-mean))/Math.sqrt(sum(p=>(p[1]-mean)**2)*sum(p=>(p[2]-mean)**2));
    assert.ok(Math.abs(r-data.summary[role].correlation)<1e-10);
  });
}
