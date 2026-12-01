"""Extra scouting views, calculated on the same deliveries as the rankings."""
import pandas as pd


def role_views(full, main, trained, tested, role):
    batter = role == 'batters'
    flags = full.assign(dot=(full.legal & full.total.eq(0)))
    stats = flags.groupby(['id', 'p']).agg(dots=('dot', 'sum'), balls=('legal', 'sum'))
    for under_pressure, prefix in [(True, 'pressure'), (False, 'ordinary')]:
        group = stats.xs(under_pressure, level='p')
        main[prefix+'_dot_pct'] = 100 * group.dots / group.balls
        runs = main['runs' if under_pressure else 'ordinary_runs']
        balls = main[('n' if batter else 'legal') if under_pressure else ('ordinary_n' if batter else 'ordinary_legal')]
        main[prefix+'_rate'] = (100 if batter else 6) * runs / balls
    p = full[full.p & full.id.isin(main.index)]
    details = {}
    for pid, balls in p.groupby('id'):
        item = {'situations':balls.situation.value_counts().to_dict(),
                'phases':balls.phase.value_counts().to_dict()}
        phases=balls.groupby('phase').residual.agg(['sum','size'])
        item['phase_edge']=(6*phases['sum']/(phases['size']+60)).round(6).to_dict()
        if batter:
            slots = pd.to_numeric(balls.batting_order,errors='coerce')
            slots = slots[slots.between(1,11)]
            if len(slots):
                item['slots'] = [int(slots.min()),int(slots.mode().iloc[0]),int(slots.max())]
        else:
            item['type'] = str(balls.pace_or_spin.mode().iloc[0])
        if pid in main.head(12).index:
            # Only the date and contribution are needed for the public timeline.
            item['timeline'] = []
            item['context'] = {}
            for mid, match in balls.groupby('match_id'):
                first = match.iloc[0]
                own = first.batting_team_id if batter else first.bowling_team_id
                opponent = first.away_team if own == first.home_team_id else first.home_team
                item['timeline'].append([first.match_date,round(float(match.residual.sum()),6)])
                item['context'][str(mid)] = [opponent, 'Won' if int(own)==int(first.win_team_id) else 'Lost',
                                             int(first.innings)]
            item['timeline'].sort(key=lambda pair:pair[0])
        details[str(pid)] = item
    paired = trained[['name','score']].join(tested[['peer','score']].rename(columns={'score':'later_score'}),how='inner')
    positions = paired[['score','peer','later_score']].rank(ascending=False)
    scatter = [[row['name'],*positions.loc[pid].tolist()] for pid,row in paired.iterrows()]
    return {'players':details,'scatter':scatter}
