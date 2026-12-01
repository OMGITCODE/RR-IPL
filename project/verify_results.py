"""Independent standard-library replay of both full-sample rankings."""
import argparse
import csv
import math
from collections import Counter, defaultdict
from pathlib import Path

def rows(path):
    with path.open(encoding='utf-8-sig',newline='') as file:
        yield from csv.DictReader(file)

def replay(data,results):
    matches={r['match_id']:r for r in rows(data/'matches.csv')}
    comp={r['comp_id']:r['comp_name'] for r in rows(data/'competitions.csv')}
    cohort={r['match_id'] for r in rows(results/'cohort.csv')}
    states=defaultdict(lambda:[0,0,0])
    moments=defaultdict(Counter)
    summarized=defaultdict(Counter)
    for r in rows(data/'ball_by_ball.csv'):
        mid,inn=r['match_id'],int(r['innings'])
        if mid not in cohort or inn>2:continue
        st=states[mid,inn];used,lost,score=st
        league='IPL' if comp[matches[mid]['comp_id']].startswith('IPL ') else 'T20I'
        remaining=120-used
        required=6*(states[mid,1][2]+1-score)/remaining if inn==2 else 0
        squeeze=((used<60 and lost>=3) or (60<=used<90 and lost>=5)) and (inn==1 or 4<=required<=18)
        setting=inn==1 and used>=90 and (lost>=7 or 8*used/6-score>=8)
        chase=inn==2 and ((used>=48 and 9<=required<=16) or (remaining<=24 and 5<=required<=16))
        p=squeeze or setting or chase
        phase=0 if used<36 else 1 if used<90 else 2
        cost=(8,7,4)[phase];runs=int(r['runs']);extra1=int(r['extras1_runs'])
        illegal=r['extras_type'] in ('other','Overstep','wide')
        wicket=r['is_wicket'].lower()=='true'
        for role in ('batters','bowlers'):
            bat=role=='batters'
            if bat and r['extras_type']=='wide':continue
            pid=int(r['striker_id'] if bat else r['bowler_id'])
            value=(runs-cost*(wicket and r['dismissed_player_id']==r['striker_id'])) if bat else (cost*(r['dismissal_type'] in ('Caught','Bowled','LBW','Hit Wicket','Stump'))-runs-extra1*illegal)
            coarse=(league,inn,phase,p)
            fine=coarse+((0 if lost<3 else 1 if lost<6 else 2),r['pace_or_spin'])
            for cell in ((),coarse,fine):
                for owner in (None,pid):
                    cc=moments[(role,cell,owner)];cc['n']+=1;cc['v']+=value
            item=summarized[(role,pid,mid,fine)];item['n']+=1;item['v']+=value
        st[0]+=int(not illegal);st[1]+=int(wicket);st[2]+=runs+extra1+int(r['extras_2_runs'])
    holdings=defaultdict(lambda:defaultdict(lambda:[0.,0]))
    for (role,pid,mid,fine),item in summarized.items():
        mean=0.
        for cell in ((),fine[:4],fine):
            all_obs=moments[role,cell,None]; person=moments[role,cell,pid]
            prior=60 if cell else 0
            mean=(all_obs['v']-person['v']+prior*mean)/(all_obs['n']-person['n']+prior)
        bucket=holdings[role,pid][(fine[3],mid)];bucket[0]+=item['v']-item['n']*mean;bucket[1]+=item['n']
    for role in ('batters','bowlers'):
        calculated={}
        for (category,pid),groups in holdings.items():
            if category!=role:continue
            high=[v for (flag,_),v in groups.items() if flag]
            low=[v for (flag,_),v in groups.items() if not flag]
            n=sum(v[1] for v in high);o=sum(v[1] for v in low);m=len(high)
            if n<80 or o<80 or m<10:continue
            ph=sum(v[0] for v in high); h=6*ph/(n+60); norm=6*sum(v[0] for v in low)/(o+60)
            err=6*math.sqrt(m/(m-1)*sum((sur-num*ph/n)**2 for sur,num in high))/(n+60)
            calculated[pid]=(.75*h+.25*(h-norm)-.5*err,n,m)
        expected=list(rows(results/(role+'.csv')))
        assert len(calculated)==len(expected)
        for rank,row in enumerate(expected,1):
            pid=int(row['player_id']); score,n,m=calculated[pid]
            assert abs(score-float(row['score']))<1e-7 and n==int(row['n']) and m==int(row['games'])
            assert rank==int(row['rank'])
        assert sorted(calculated,key=lambda k:-calculated[k][0])==[int(r['player_id']) for r in expected]
        print(f'{role}: all {len(expected)} positions, scores and pressure samples reproduced.')
if __name__=='__main__':
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('data_pack',type=Path);a.add_argument('--results',type=Path,default=Path('results'))
    args=a.parse_args();replay(args.data_pack,args.results)
