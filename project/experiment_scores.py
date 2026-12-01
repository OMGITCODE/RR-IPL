"""Compare scoring variants using frozen earlier-season peers and later outcomes.

Run with the original Data Pack. No ranking outputs are overwritten.
Learn shrinkage only from each training period, and keep the evaluation target fixed.
"""
import argparse
import hashlib
import json
import platform
from pathlib import Path

import numpy as np
import pandas as pd
import scipy
from scipy.stats import rankdata

from rank_players import load_data, role_data, residuals, scores


ROOT = Path(__file__).resolve().parent
METHODS = ['original', 'pressure_only_60', 'learned_with_improvement',
           'learned_pressure_only', 'learned_lower_bound']
GRID = [0, 30, 60, 120, 240, 345, 600, 884, 1200]
SEED = 20261203


def aggregates(frame, ordinary=False):
    rows = frame[~frame.p if ordinary else frame.p]
    matches = rows.groupby(['id', 'match_id']).residual.agg(['sum', 'size']).reset_index()
    players = matches.groupby('id').agg(total=('sum', 'sum'), n=('size', 'sum'), games=('match_id', 'size'))
    players['raw'] = 6 * players.total / players.n
    matches['square'] = (matches['sum'] - matches['size'] * matches.id.map(players.total / players.n)) ** 2
    players['variance'] = 36 * matches.groupby('id').square.sum() * players.games / (players.games - 1) / players.n**2
    return players, matches


def fit_prior(aggregate, ids):
    """Zero-centred normal prior, method-of-moments common ball-equivalent K.

    Match-cluster variances estimate observation noise. With no positive estimated
    between-player variance the posterior mean is zero for every player.
    """
    rows = aggregate.loc[ids]
    noise = float((rows.variance * rows.n).mean())
    signal = max(0., float(rows.raw.var(ddof=1) - rows.variance.mean()))
    k = noise / signal if signal > 0 else None
    return {'k': k, 'noise': noise, 'signal': signal, 'players': len(rows)}


def learned_mean(rows, prior):
    if prior['k'] is None:
        return rows.raw * 0
    return rows.raw * rows.n / (rows.n + prior['k'])


def variants(frame, base):
    pressure, _ = aggregates(frame)
    ordinary, _ = aggregates(frame, True)
    pressure_prior = fit_prior(pressure, base.index)
    ordinary_prior = fit_prior(ordinary, base.index)
    hp = learned_mean(pressure.loc[base.index], pressure_prior)
    op = learned_mean(ordinary.loc[base.index], ordinary_prior)
    # Original-style SE rescales with the learned pressure denominator.
    sampling_se = np.sqrt(pressure.loc[base.index].variance)
    factor = hp * 0 if pressure_prior['k'] is None else base.n / (base.n + pressure_prior['k'])
    adjusted_se = sampling_se * factor
    posterior_sd = hp * 0 if pressure_prior['k'] is None else np.sqrt(pressure_prior['noise'] / (base.n + pressure_prior['k']))
    board = base[['name', 'n', 'games', 'rank', 'peer', 'usual', 'uplift', 'se', 'last_season', 'ipl_n']].copy()
    board['original'] = base.score
    board['pressure_only_60'] = base.peer - .5 * base.se
    board['learned_with_improvement'] = hp - .25 * op - .5 * adjusted_se
    board['learned_pressure_only'] = hp
    # 95% one-sided posterior lower bound, conditional on the fitted prior.
    board['learned_lower_bound'] = hp - 1.6448536269514722 * posterior_sd
    board['learned_peer'] = hp
    board['learned_usual'] = op
    board['learned_posterior_sd'] = posterior_sd
    board['pressure_raw'] = pressure.loc[base.index, 'raw']
    for k in GRID:
        board[f'k_{k}'] = pressure.loc[base.index, 'raw'] * base.n / (base.n + k)
    return board, {'pressure': pressure_prior, 'ordinary': ordinary_prior}


def correlation(a, b):
    if pd.Series(np.asarray(a)).nunique() < 2 or pd.Series(np.asarray(b)).nunique() < 2:
        return float('nan')
    return float(pd.Series(np.asarray(a)).corr(pd.Series(np.asarray(b)), method='spearman'))


def row_correlations(a, b):
    a = rankdata(a, axis=1)
    b = rankdata(b, axis=1)
    a -= a.mean(axis=1, keepdims=True)
    b -= b.mean(axis=1, keepdims=True)
    denominator = np.sqrt((a*a).sum(axis=1) * (b*b).sum(axis=1))
    return np.divide((a*b).sum(axis=1), denominator,
                     out=np.full(len(a), np.nan), where=denominator > 0)


def interval(values, confidence=.95):
    finite = np.asarray(values)[np.isfinite(values)]
    if not len(finite):
        return [float('nan'), float('nan')]
    return np.quantile(finite, [(1-confidence)/2, (1+confidence)/2]).tolist()


def evaluate(role, year, board, later, test_frame, folder, repeats):
    ids = board.index.intersection(later.index)
    joined = board.loc[ids].copy()
    joined['future_peer'] = later.loc[ids, 'peer']
    joined['future_raw'] = 6 * later.loc[ids, 'total'] / later.loc[ids, 'n']
    joined['future_usual'] = later.loc[ids, 'usual']
    joined['future_uplift'] = later.loc[ids, 'uplift']
    joined['future_n'] = later.loc[ids, 'n']
    joined['future_games'] = later.loc[ids, 'games']
    joined.to_csv(folder / f'{role}_{year}_paired.csv', index_label='player_id')
    rng = np.random.default_rng(SEED + year + (role == 'bowlers'))
    draws = rng.integers(0, len(ids), size=(repeats, len(ids)))
    target = joined.future_peer.to_numpy()
    baseline = row_correlations(joined.original.to_numpy()[draws], target[draws])
    # Shared match weights preserve dependence between players in the same test match.
    p = test_frame[test_frame.p & test_frame.id.isin(ids)]
    match = p.groupby(['match_id', 'id']).residual.agg(['sum', 'size'])
    sums = match['sum'].unstack('id', fill_value=0).reindex(columns=ids, fill_value=0).to_numpy()
    counts = match['size'].unstack('id', fill_value=0).reindex(columns=ids, fill_value=0).to_numpy()
    weights = rng.exponential(size=(repeats, len(sums)))
    weighted_target = 6 * (weights @ sums) / (weights @ counts + 60)
    fixed_original = np.broadcast_to(joined.original.to_numpy(), weighted_target.shape)
    baseline_match = row_correlations(fixed_original, weighted_target)
    rows = []
    for method in METHODS:
        predicted = joined[method].to_numpy()
        sampled = row_correlations(predicted[draws], target[draws])
        match_sampled = row_correlations(np.broadcast_to(predicted, weighted_target.shape), weighted_target)
        top = board.sort_values([method, 'n', 'name'], ascending=[False, False, True]).head(10)
        tested = top.index.intersection(later.index)
        defined = board[method].nunique() > 1
        lo, hi = interval(sampled - baseline)
        ml, mh = interval(match_sampled - baseline_match)
        # Four alternatives to baseline: Bonferroni 98.75% intervals within role/year.
        adjusted_lo, adjusted_hi = interval(sampled - baseline, .9875)
        rows.append({'role': role, 'test_year': year, 'method': method, 'paired': len(ids),
                     'ranking_defined': defined,
                     'correlation': correlation(predicted, target),
                     'raw_target_correlation': correlation(predicted, joined.future_raw),
                     'delta': correlation(predicted, target) - correlation(joined.original, target),
                     'rho_low': interval(sampled)[0], 'rho_high': interval(sampled)[1],
                     'delta_low': lo, 'delta_high': hi, 'adjusted_delta_low': adjusted_lo,
                     'adjusted_delta_high': adjusted_hi,
                     'match_delta_low': ml, 'match_delta_high': mh,
                     'testable_top10': len(tested) if defined else None,
                     'positive_top10': int(later.loc[tested, 'peer'].gt(0).sum()) if defined else None,
                     'positive_paired': int((target > 0).sum()),
                     'mean_future_peer_top10': float(later.loc[tested, 'peer'].mean()) if defined else None})
    carry = {'role': role, 'test_year': year, 'paired': len(ids),
             'pressure': correlation(joined.peer, joined.future_peer),
             'ordinary': correlation(joined.usual, joined.future_usual),
             'uplift': correlation(joined.uplift, joined.future_uplift),
             'ordinary_to_future_pressure': correlation(joined.usual, joined.future_peer)}
    grid = [{'role': role, 'test_year': year, 'k': k,
             'correlation': correlation(joined[f'k_{k}'], target)} for k in GRID]
    return rows, carry, grid


def run(data_pack, output, repeats):
    output.mkdir(parents=True, exist_ok=True)
    plan = {
        'seed': SEED, 'bootstrap_repeats': repeats,
        'methods': METHODS, 'years': [2024, 2025, 2026],
        'target': 'Unchanged held-out peer H with denominator n+60. Also show unshrunk target sensitivity.',
        'prior': 'Training-only method of moments. sigma2=mean(n*cluster_variance); tau2=max(0,var(raw)-mean(cluster_variance)); K=sigma2/tau2. Fit pressure and ordinary separately on eligible training players.',
        'lower_bound': 'Learned H minus 1.644853627*sqrt(sigma2/(n+K)); conditional 95% one-sided normal posterior bound.',
        'zero_signal': 'If estimated signal variance is zero, K is infinite and all pressure posterior means and SDs are zero. A constant score has no rank correlation or meaningful top ten; report those as missing, never use sample-size tie breaks to imply skill.',
        'decision_rule': 'Replace a role ranking only if the same alternative improves rho in every rolling year, its 2026 paired-player 98.75% delta interval is positive, its 2026 shared-match 95% delta interval is positive, and its raw-target improvement is positive.',
        'limitations': '2026 was already inspected in the earlier submission. These are exploratory diagnostics, not a fresh confirmatory holdout. Player bootstrap treats players as independent; match bootstrap conditions on training predictions and fixed peer estimates. No bootstrap refits priors. The common-ball prior approximates unequal player noise. More top-ten players qualifying for a test does not establish better skill prediction.',
    }
    (output/'protocol.json').write_text(json.dumps(plan, indent=2), encoding='utf-8')
    frame, _, coverage = load_data(data_pack)
    assert set(frame.year.unique()) == {2022, 2023, 2024, 2025, 2026}
    results, priors, carryovers, grids = [], {}, [], []
    submitted = json.loads((ROOT/'results'/'summary.json').read_text())
    for role in ['batters', 'bowlers']:
        sample = role_data(frame, role)
        for year in plan['years']:
            training = sample[sample.year < year]
            testing = sample[sample.year == year]
            assert training.year.max() < testing.year.min()
            train_residuals = residuals(training, training)
            test_residuals = residuals(testing, training)
            original = scores(train_residuals)
            later = scores(test_residuals, minima=(20, 4, 20))
            board, prior = variants(train_residuals, original)
            board.to_csv(output/f'{role}_{year}_training.csv', index_label='player_id')
            rows, carry, grid = evaluate(role, year, board, later, test_residuals, output, repeats)
            if year == 2026:
                assert abs(rows[0]['correlation']-submitted[role]['correlation']) < 1e-10
                assert rows[0]['testable_top10'] == submitted[role]['testable_training_top10']
                assert rows[0]['positive_top10'] == submitted[role]['positive_test']
            results.extend(rows)
            priors[f'{role}_{year}'] = prior
            carryovers.append(carry)
            grids.extend(grid)
            print(role, year, [(r['method'], round(r['correlation'], 4)) for r in rows], flush=True)
        full = residuals(sample, sample)
        original = scores(full)
        expected = pd.read_csv(ROOT/'results'/f'{role}.csv').set_index('player_id')
        assert original.index.equals(expected.index)
        assert np.allclose(original.score, expected.score, rtol=0, atol=1e-8)
        board, prior = variants(full, original)
        priors[f'{role}_full'] = prior
        for method in METHODS:
            board[method+'_rank'] = board.sort_values([method,'n','name'], ascending=[False,False,True])[method].reset_index().reset_index().set_index('id')['index'] + 1
        board.to_csv(output/f'{role}_full.csv', index_label='player_id')
    table = pd.DataFrame(results)
    table.to_csv(output/'comparisons.csv', index=False)
    pd.DataFrame(carryovers).to_csv(output/'carryover.csv', index=False)
    pd.DataFrame(grids).to_csv(output/'shrinkage_grid.csv', index=False)
    (output/'priors.json').write_text(json.dumps(priors, indent=2), encoding='utf-8')
    conclusions = {}
    for role in ['batters','bowlers']:
        passing = []
        for method in METHODS[1:]:
            rows = table[(table.role==role)&(table.method==method)]
            later = rows[rows.test_year==2026].iloc[0]
            raw_base = table[(table.role==role)&(table.method=='original')&(table.test_year==2026)].iloc[0].raw_target_correlation
            if (rows.delta>0).all() and later.adjusted_delta_low>0 and later.match_delta_low>0 and later.raw_target_correlation>raw_base:
                passing.append(method)
        conclusions[role] = {'passing_methods': passing, 'replace_ranking': bool(passing)}
    (output/'decision.json').write_text(json.dumps(conclusions,indent=2),encoding='utf-8')
    digest = lambda path: hashlib.sha256(path.read_bytes()).hexdigest()
    manifest = {
        'run_label': 'Independent scoring audit, 3 December 2026',
        'python': platform.python_version(), 'numpy': np.__version__,
        'pandas': pd.__version__, 'scipy': scipy.__version__, 'coverage': coverage,
        'baseline_reproduced': 'Both 2026 correlations and top-ten counts exactly; all 280 full-sample scores within 1e-8 and all player IDs in identical order.',
        'input_sha256': {p.name: digest(p) for p in sorted(data_pack.glob('*.csv'))},
        'code_sha256': {p.name: digest(p) for p in [Path(__file__), ROOT/'rank_players.py', ROOT/'scouting.py']},
        'unchanged_rankings_sha256': {p.name: digest(p) for p in [ROOT/'results'/'batters.csv', ROOT/'results'/'bowlers.csv']},
    }
    (output/'run_manifest.json').write_text(json.dumps(manifest,indent=2),encoding='utf-8')
    print(json.dumps(conclusions), flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('data_pack', type=Path)
    parser.add_argument('--output', type=Path, default=ROOT/'experiments')
    parser.add_argument('--resamples', type=int, default=10000)
    args = parser.parse_args()
    run(args.data_pack, args.output, args.resamples)
