"""Reproduce SupeRR Selector rankings from the private competition data pack."""
import argparse
import json
from pathlib import Path
import numpy as np
import pandas as pd
from scouting import role_views


def load_data(folder):
    def read(name):
        return pd.read_csv(folder / (name + '.csv'), keep_default_na=False, low_memory=False)
    deliveries = read('ball_by_ball')
    matches = read('matches').merge(read('competitions'), on='comp_id', validate='m:1')
    roster = read('competition_team_player_mapping')
    scope = matches.comp_name.str.fullmatch(r'IPL 20\d\d') | matches.match_format.eq('T20I')
    m = matches[scope].copy()
    m['league'] = np.where(m.match_format.eq('T20I'), 'T20I', 'IPL')
    b = deliveries[deliveries.innings.isin([1, 2])].merge(
        m[['match_id','comp_id','match_date','league','home_team_id','home_team','away_team','win_team_id','knock_out']], on='match_id', validate='m:1')
    b = b.sort_values(['match_id','innings','innings_ball_num'])
    assert not b.duplicated(['match_id','innings','innings_ball_num']).any()
    b['legal'] = ~b.extras_type.isin(['wide','Overstep','other'])
    b['total'] = b.runs + b.extras1_runs + b.extras_2_runs
    g = b.groupby(['match_id','innings'])
    innings = g.agg(r=('total','sum'), w=('is_wicket','sum'), n=('legal','sum'), team=('batting_team_id','first'))
    a = m.set_index('match_id').join(innings.xs(1,level=1).add_prefix('first_')).join(innings.xs(2,level=1).add_prefix('second_'))
    margin = a.result.str.extract(r'(?i)(\d+)\s*(runs?|wickets?|wkts?)\b')
    target_win = a.second_r > a.first_r
    win_record = pd.to_numeric(a.win_team_id,errors='coerce').eq(a.second_team)
    runs_win = margin[1].str.lower().str.startswith('run').fillna(False)
    margin_ok = np.where(runs_win, a.first_r-a.second_r, 10-a.second_w) == pd.to_numeric(margin[0])
    length_ok = ((a.first_n==120)|(a.first_w==10)) & (a.first_n<=120) & (a.second_n<=120) & (target_win|(a.second_n==120)|(a.second_w==10))
    ordinary = (a[['revised_target','first_inn_revised_overs','second_inn_revised_overs']]=='').all(axis=1) & ~a.result.str.contains('D/L|DLS|Duckworth|rain|no result|abandoned|tied|super over|one over eliminator',case=False)
    complete_overs = b[b.overid < g.overid.transform('max')].groupby(['match_id','innings','overid']).legal.sum()
    suspect = set(complete_overs[complete_overs!=6].index.get_level_values(0))
    anomalies = b.extras_type.eq('Penalty') | (b.extras_type.eq('None') & ((b.extras1_runs!=0)|(b.extras_2_runs!=0)))
    suspect.update(b.loc[anomalies,'match_id'])
    included = a[ordinary & a.second_r.notna() & (target_win==win_record) & (a.first_r!=a.second_r) & margin_ok & length_ok & ~a.index.isin(suspect)]
    z=b[b.match_id.isin(included.index)].copy()
    g=z.groupby(['match_id','innings'])
    z['used']=g.legal.cumsum()-z.legal.astype(int)
    z['down']=g.is_wicket.cumsum()-z.is_wicket.astype(int)
    z['score_before']=g.total.cumsum()-z.total
    z['left']=120-z.used
    z['need']=1+z.match_id.map(included.first_r)-z.score_before
    z['rrr']=6*z.need/z.left
    assert z.left.between(1,120).all() and z.down.between(0,9).all() and (z[z.innings==2].need>0).all()
    z['phase']=np.select([z.used<36,z.used<90],['Powerplay','Middle'],default='Death')
    z['wband']=np.select([z.down<3,z.down<6],['0-2','3-5'],default='6-9')
    z['year']=pd.to_numeric(z.match_date.str[:4])
    z['bat_out']=z.dismissed_player_id.astype(str).eq(z.striker_id.astype(str)) & z.is_wicket
    z['credit']=z.dismissal_type.isin(['Caught','LBW','Bowled','Stump','Hit Wicket'])
    z['charge']=z.runs+z.extras1_runs.where(~z.legal,0)
    for idcol,teamcol in [('striker_id','batting_team_id'),('bowler_id','bowling_team_id')]:
        seen=z[['comp_id',teamcol,idcol]].drop_duplicates().set_axis(['comp_id','team_id','player_id'],axis=1)
        assert seen.merge(roster[['comp_id','team_id','player_id']],how='left',indicator=True)._merge.eq('both').all()
    teams=read('teams')
    rr=teams[teams.team_name.eq('Rajasthan Royals')][['comp_id','team_id']].drop_duplicates()
    assert len(rr)==5
    for prefix,col in [('bat','batting_team_id'),('bowl','bowling_team_id')]:
        rr_keys=set(zip(rr.comp_id,rr.team_id))
        z['rr_'+prefix]=[(comp,team) in rr_keys for comp,team in zip(z.comp_id,z[col])]
    stats={'listed':len(matches),'all_events':len(deliveries),'all_observed_matches':deliveries.match_id.nunique(),'scope_observed':b.match_id.nunique(),'clean':len(included),'clean_ipl':int((included.league=='IPL').sum()),'events':len(z),'legal_balls':int(z.legal.sum()),'training_matches':z[z.year<2026].match_id.nunique(),'test_matches':z[z.year==2026].match_id.nunique(),'first_date':z.match_date.min(),'last_date':z.match_date.max()}
    return z,roster,stats


def pressure(z,strict=False):
    chase=z.innings.eq(2)
    live=(~chase)|z.rrr.between(4,18)
    squeeze=live & (((z.used<60)&(z.down>=3+strict)) | (z.used.between(60,89)&(z.down>=5+strict)))
    setting=(~chase)&(z.used>=90)&((z.down>=7+strict)|(8*z.used/6-z.score_before>=8+4*strict))
    rate=chase&(z.used>=48)&z.rrr.between(9+strict,16-strict)
    finish=chase&(z.left<=24-6*strict)&z.rrr.between(5+strict,16-strict)
    return np.select([squeeze,setting,rate,finish],['Wicket squeeze','Setting a target','Chase rate','Close finish'],default='Ordinary')


def role_data(z,role,strict=False,wicket_scale=1.):
    z=z.copy()
    z['situation']=pressure(z,strict)
    z['p']=z.situation.ne('Ordinary')
    wicket=wicket_scale*np.select([z.phase=='Powerplay',z.phase=='Middle'],[8.,7.],default=4.)
    if role=='batters':
        z['value']=z.runs-wicket*z.bat_out
        z=z[z.extras_type.ne('wide')].copy()
        z['id']=z.striker_id
        z['name']=z.striker_name
        z['style']=z.batting_type
        z['runs_metric']=z.runs
        z['wickets_metric']=z.bat_out.astype(int)
    else:
        z['value']=wicket*z.credit-z.charge
        z['id']=z.bowler_id
        z['name']=z.bowler_name
        z['style']=z.bowling_type
        z['runs_metric']=z.charge
        z['wickets_metric']=z.credit.astype(int)
    return z


def residuals(z,reference):
    # Exclude the focal player's observations at every level, including in validation.
    def aggregate(keys):
        return reference.groupby(keys).value.agg(['sum','count'])
    def lookup(table,keys):
        return z[keys].merge(table.reset_index(),on=keys,how='left',validate='m:1')[['sum','count']].fillna(0).to_numpy()
    individual=lookup(aggregate(['id']),['id'])
    mean=(reference.value.sum()-individual[:,0])/(len(reference)-individual[:,1])
    for keys in [['league','innings','phase','p'],['league','innings','phase','p','wband','pace_or_spin']]:
        peer=lookup(aggregate(keys),keys)-lookup(aggregate(keys+['id']),keys+['id'])
        mean=(peer[:,0]+60*mean)/(peer[:,1]+60)
    z=z.copy()
    z['residual']=z.value-mean
    return z


def scores(z,minima=(80,10,80),weight=.75,remove_best=False):
    p=z[z.p]
    matches=p.groupby(['id','match_id']).residual.agg(['sum','size']).reset_index()
    if remove_best:
        best=matches.loc[matches.groupby('id')['sum'].idxmax(),['id','match_id']]
        z=z.merge(best.assign(drop=1),on=['id','match_id'],how='left').loc[lambda v:v['drop'].isna()]
        return scores(z,minima,weight)
    h=p.groupby('id').agg(n=('residual','size'),total=('residual','sum'),games=('match_id','nunique'),runs=('runs_metric','sum'),wickets=('wickets_metric','sum'),legal=('legal','sum'))
    o=z[~z.p].groupby('id').agg(ordinary_n=('residual','size'),ordinary_total=('residual','sum'),ordinary_runs=('runs_metric','sum'),ordinary_legal=('legal','sum'))
    h=h.join(o).dropna()
    h=h[(h.n>=minima[0])&(h.games>=minima[1])&(h.ordinary_n>=minima[2])].copy()
    h['peer']=6*h.total/(h.n+60)
    h['usual']=6*h.ordinary_total/(h.ordinary_n+60)
    h['uplift']=h.peer-h.usual
    matches=matches[matches.id.isin(h.index)].copy()
    means=h.total/h.n
    matches['ss']=(matches['sum']-matches['size']*matches.id.map(means))**2
    h['se']=6*np.sqrt(matches.groupby('id').ss.sum()*h.games/(h.games-1))/(h.n+60)
    h['positive']=matches['sum'].gt(0).groupby(matches.id).mean()
    h['score']=weight*h.peer+(1-weight)*h.uplift-.5*h.se
    h['name']=h.index.map(z.drop_duplicates('id').set_index('id').name)
    h=h.sort_values(['score','n','name'],ascending=[False,False,True])
    h['rank']=np.arange(1,len(h)+1)
    for key in ['phase','style','situation']:
        h[key]=p.groupby('id')[key].agg(lambda s:s.mode().iloc[0])
    h['ipl_n']=p[p.league=='IPL'].groupby('id').size().reindex(h.index,fill_value=0)
    h['distinct_seasons']=p.groupby('id').year.nunique()
    h['first_n']=p[p.innings==1].groupby('id').size().reindex(h.index,fill_value=0)
    h['last_season']=p.groupby('id').year.max()
    return h


def analyse(z,role,out):
    sample=role_data(z,role)
    full=residuals(sample,sample)
    main=scores(full)
    strict=role_data(z,role,True)
    ipl=sample[sample.league=='IPL']
    tests={'strict':scores(residuals(strict,strict)),'drop_best':scores(full,remove_best=True),
           'ipl':scores(residuals(ipl,ipl)),'equal_weight':scores(full,weight=.5)}
    for scale,key in [(.75,'lower_wicket'),(1.25,'higher_wicket')]:
        alt=role_data(z,role,wicket_scale=scale)
        tests[key]=scores(residuals(alt,alt))
    training=sample[sample.year<2026]
    trained=scores(residuals(training,training))
    heldout=sample[sample.year==2026]
    evaluated=scores(residuals(heldout,training),minima=(20,4,20))
    tests.update(train=trained,test=evaluated)
    for k,h in tests.items():
        main[k+'_rank']=h['rank']; main[k+'_score']=h['score']
    main['test_n']=evaluated['n']
    pairs=trained[['score']].join(evaluated[['peer']],how='inner')
    top=trained.head(10).index.intersection(evaluated.index)
    stability={'eligible':len(main),'train_eligible':len(trained),'test_eligible':len(evaluated),'paired':len(pairs),
               'correlation':pairs.score.rank().corr(pairs.peer.rank()),'testable_training_top10':len(top),
               'positive_test':int(evaluated.loc[top,'peer'].gt(0).sum()),
               'sensitivity':{k:len(main.index[:10].intersection(v.index[:10])) for k,v in tests.items() if k not in ['train','test']}}
    extra=role_views(full,main,trained,evaluated,role)
    (out/(role+'_scouting.json')).write_text(json.dumps(extra),encoding='utf-8')
    main.to_csv(out/(role+'.csv'),index_label='player_id',float_format='%.9f')
    cases=full[(full.id.isin(main.index[:12]))&full.p].groupby(['id','name','match_id','match_date','league']).agg(opportunities=('value','size'),runs=('runs_metric','sum'),wickets=('wickets_metric','sum'),peer_surplus=('residual','sum')).reset_index()
    cases.to_csv(out/(role+'_match_evidence.csv'),index=False,float_format='%.4f')
    team=full[full.p & (full.year>=2025) & full['rr_bat' if role=='batters' else 'rr_bowl']]
    team.groupby('phase').agg(opportunities=('residual','size'),games=('match_id','nunique'),edge_per_six=('residual',lambda x:6*x.mean())).to_csv(out/(role+'_rr.csv'),float_format='%.4f')
    return stability


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('data_pack',type=Path)
    parser.add_argument('--out',type=Path,default=Path('results'))
    args=parser.parse_args(); args.out.mkdir(parents=True,exist_ok=True)
    z,roster,stats=load_data(args.data_pack)
    rr=roster[(roster.comp_name=='IPL 2026') & (roster.team_name=='Rajasthan Royals')]
    profile={'rr_roster':rr[['player_id','player_name']].drop_duplicates().to_dict('records'),
             'knockout_pressure':int(((pressure(z)!='Ordinary') & z.knock_out.astype(str).eq('1')).sum())}
    (args.out/'scouting_scope.json').write_text(json.dumps(profile),encoding='utf-8')
    z[['match_id']].drop_duplicates().sort_values('match_id').to_csv(args.out/'cohort.csv',index=False)
    scenarios=pd.crosstab(pd.Series(pressure(z),index=z.index),z.innings)
    stats['scenarios']={k:[int(x) for x in row] for k,row in scenarios.iterrows()}
    for role in ['batters','bowlers']:
        stats[role]=analyse(z,role,args.out)
    (args.out/'summary.json').write_text(json.dumps(stats,indent=2,default=lambda x:x.item()),encoding='utf-8')
    print(json.dumps(stats,indent=2,default=lambda x:x.item()))


if __name__=='__main__':
    main()
