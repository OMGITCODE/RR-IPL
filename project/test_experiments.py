"""Small mathematical checks plus saved-result consistency checks."""
import unittest
from pathlib import Path

import numpy as np
import pandas as pd

from experiment_scores import aggregates, fit_prior, learned_mean, correlation, interval, row_correlations


class ExperimentChecks(unittest.TestCase):
    def test_match_noise_uses_matches_not_independent_balls(self):
        # Two perfectly clustered matches: [1, 1] and [0, 0].
        sample = pd.DataFrame({'id': [1]*4, 'match_id': [1, 1, 2, 2],
                               'p': [True]*4, 'residual': [1., 1., 0., 0.]})
        players, _ = aggregates(sample)
        self.assertEqual(players.loc[1, 'raw'], 3.)
        self.assertEqual(players.loc[1, 'variance'], 9.)

    def test_prior_and_unidentifiable_skill(self):
        rows = pd.DataFrame({'raw': [-2., 2.], 'variance': [1., 1.], 'n': [100, 100]})
        prior = fit_prior(rows, rows.index)
        self.assertAlmostEqual(prior['k'], 100/7)
        np.testing.assert_allclose(learned_mean(rows, prior), [-1.75, 1.75])
        rows['raw'] = 0.
        zero = fit_prior(rows, rows.index)
        self.assertIsNone(zero['k'])
        self.assertTrue(learned_mean(rows, zero).eq(0).all())
        self.assertTrue(np.isnan(correlation([0, 0, 0], [1, 2, 3])))
        self.assertTrue(np.isnan(interval([np.nan, np.nan])).all())

    def test_resample_ranks_include_ties(self):
        values = np.array([[1., 1., 3.], [3., 2., 1.]])
        target = np.array([[1., 1., 3.], [1., 2., 3.]])
        np.testing.assert_allclose(row_correlations(values, target), [1., -1.])

    def test_saved_baseline_and_missing_rank_handling(self):
        root = Path(__file__).resolve().parent
        table = pd.read_csv(root/'experiments'/'comparisons.csv')
        self.assertEqual(len(table), 30)
        for role, expected in [('batters', .008673469387755102), ('bowlers', .26807610993657505)]:
            row = table[(table.role == role)&(table.method == 'original')&(table.test_year == 2026)].iloc[0]
            self.assertAlmostEqual(row.correlation, expected, places=12)
            original = pd.read_csv(root/'results'/f'{role}.csv').set_index('player_id')
            full = pd.read_csv(root/'experiments'/f'{role}_full.csv').set_index('player_id')
            self.assertEqual(original.index.tolist(), full.index.tolist())
            np.testing.assert_allclose(original.score, full.original, atol=1e-8, rtol=0)
            self.assertEqual(original['rank'].tolist(), full.original_rank.tolist())
        unavailable = table[(table.role=='bowlers')&(table.test_year==2024)&table.method.isin(['learned_pressure_only','learned_lower_bound'])]
        self.assertEqual(len(unavailable), 2)
        self.assertTrue(unavailable.correlation.isna().all())
        self.assertTrue(unavailable.testable_top10.isna().all())
        self.assertTrue(unavailable.positive_top10.isna().all())


if __name__ == '__main__':
    unittest.main()
