# Independent scoring experiments - 3 December 2026

**Decision: keep the submitted player order as a scouting watchlist.** The experiments found promising bowling improvements, but no replacement met the declared evidence rule. This does not prove that the original formula is best. The data does not establish a stable ability to rise under pressure, especially for batters.

The original analysis was rerun from the supplied competition data. Both published 2026 correlations, both top-ten success counts, all 280 full-sample scores and all 280 positions reproduced. No cleaning rule, pressure rule, wicket value, peer group or eligibility threshold changed. Only the final player score changed.

## What happened in 2026?

Rank agreement is Spearman correlation. Zero means little connection, one means identical order. All five versions were evaluated on the **same 49 batters and 44 bowlers**, against the same later pressure measure.

| Score | Batters | Bowlers | Earlier top ten who beat peers in 2026: batters / bowlers |
|---|---:|---:|---|
| Original | 0.009 | 0.268 | 4 of 6 / 1 of 4 |
| Drop personal improvement; keep 60-ball shrinkage and original deduction | 0.020 | 0.279 | 6 of 8 / 2 of 6 |
| Learned shrinkage + personal improvement | 0.025 | 0.200 | 6 of 7 / 1 of 4 |
| Learned shrinkage; pressure only | 0.024 | 0.310 | 6 of 7 / 2 of 6 |
| Learned shrinkage; cautious lower bound | 0.029 | 0.337 | 6 of 7 / 2 of 6 |

The denominator counts players with enough 2026 data. Players without enough data are neither successes nor failures. Among all paired players, 35 of 49 batters and 20 of 44 bowlers beat peers. More top-ten players qualifying for a test shows better coverage, not necessarily better selection. These are top tens chosen **before 2026**, not the final 2022-26 lists.

The largest bowling change was **+0.068**, but its paired-player 95% range was **-0.068 to +0.205**. For learned pressure only, the change was **+0.042**, with a range of **-0.079 to +0.168**. Both include zero. Every alternative's 2026 change range includes zero, including in the separate shared-match check. A higher point estimate alone is not enough to call the new ranking better.

The original correlations themselves have wide 95% player-resample ranges: batters **-0.277 to +0.291**, bowlers **-0.014 to +0.525**. The often-quoted uncertainty of roughly 0.15 is closer to a standard error than a 95% range. We calculated paired differences directly rather than comparing separate error bars.

## Did gains repeat in earlier tests?

| Score | Bat 2024 | Bat 2025 | Bat 2026 | Bowl 2024 | Bowl 2025 | Bowl 2026 |
|---|---:|---:|---:|---:|---:|---:|
| Original | 0.082 | 0.263 | 0.009 | -0.002 | -0.012 | 0.268 |
| Pressure only; 60 | 0.045 | 0.264 | 0.020 | 0.014 | 0.062 | 0.279 |
| Learned + improvement | 0.093 | 0.263 | 0.025 | -0.169 | -0.075 | 0.200 |
| Learned pressure only | 0.082 | 0.232 | 0.024 | No rank | 0.127 | 0.310 |
| Learned cautious score | 0.101 | 0.243 | 0.029 | No rank | 0.121 | 0.337 |

Paired samples are 38 / 46 / 49 batters and 49 / 63 / 44 bowlers. Training starts in 2022 and ends the year before each test.

- **Batting:** small 2026 changes do not establish useful prediction. Learned pressure-only scoring also loses ground in 2025.
- **Bowling:** removing improvement with fixed shrinkage increases agreement in all three years, but the 2026 gain is uncertain. Learned pressure-only scoring has a credible 2025 gain under these conditional checks: +0.139, with a multiplicity-adjusted player range of +0.021 to +0.259. That finding does not establish an advantage across seasons.
- **Early bowling failure:** the 2022-23 sample gave zero estimated between-player signal variance. Learned pressure-only scores were all zero, so there was no meaningful ranking for the 2024 test. We report missing values, not a fake top ten obtained from tie-breaks. Keeping the improvement term in that case ranks players from their ordinary-play term and performs poorly.

## How the five scores were built

The original pressure value is `H60 = 6*T/(n+60)` and the ordinary value is `O60`. `T` is the player's total above-peer value. Each player needs 80 pressure opportunities in 10 matches plus 80 ordinary opportunities in training. The later test uses 20 pressure opportunities in 4 matches plus 20 ordinary opportunities.

For learned shrinkage, start from the unshrunk value `raw = 6*T/n`. Estimate its noise from differences between matches:

```text
v_i = 36 * M/(M-1) * sum((G_m - n_m*T/n)^2) / n^2
sigma2 = mean(n_i * v_i)
tau2 = max(0, sample_variance(raw_i) - mean(v_i))
K = sigma2 / tau2
learned_H = raw * n/(n+K)
```

Fit pressure and ordinary priors separately, using only eligible players in the training period. The model uses a zero-centred normal prior and a common ball-equivalent noise estimate. This is an approximation: actual player noise varies. `tau2=0` means infinite shrinkage and identical pressure estimates. It is a limitation of this estimator and sample, not proof that bowling skill does not exist.

| Version | Formula |
|---|---|
| Original | `H60 - 0.25*O60 - 0.5*SE60` |
| Pressure only; 60 | `H60 - 0.5*SE60` |
| Learned + improvement | `learned_H - 0.25*learned_O - 0.5*sqrt(v)*n/(n+K)` |
| Learned pressure only | `learned_H` |
| Learned cautious score | `learned_H - 1.644853627*sqrt(sigma2/(n+K))` |

The cautious score is a model-based **95% one-sided posterior lower bound**, conditional on the fitted prior. Its uncertainty differs from the original match-based SE. The five variants reproduce the proposed design categories; the latter versions change more than one component, so their gains cannot all be assigned to shrinkage alone.

For the 2026 test, the pressure shrinkage values learned from 2022-25 are **447 balls for batters and 1,604 for bowlers**. Full 2022-26 fits give **336 and 1,383**, respectively; those full-sample fits are used only to describe alternative final orders, never to evaluate 2026. The quoted external values of 345 and 884 and the external revised top tens are **not reproduced by this estimator**. “Data-chosen shrinkage” is not a fully specified method, and its exact fitting rule matters. See `priors.json` for every fit. We cannot conclude that most original differences are noise from these point estimates alone.

`carryover.csv` measures earlier-to-later agreement separately for the original pressure, ordinary and improvement values, using matched eligible players. In 2026 these are **0.014 / 0.189 / 0.069 for batters**, and **0.267 / -0.040 / 0.041 for bowlers**. These do not reproduce all quoted external values either. Personal improvement is useful descriptive evidence, but it does not show strong repeatability here. No claim of a causal pressure effect follows from this observational comparison.

## Fair comparison and uncertainty

- Freeze peer estimates using training seasons. Exclude the focal player from its own peer group. Never use later outcomes to fit shrinkage.
- Use the same held-out target `6*T_future/(n_future+60)` for every version. Also check the unshrunk target; the main conclusion stays the same.
- Use 10,000 paired player bootstrap draws per test. Every version and the baseline use the same draws; rerank within each draw, including ties. Report both 95% ranges and 98.75% ranges to allow for four comparisons within each role/year.
- Separately use 10,000 shared test-match exponential-weight resamples, preserving common match weights across players. Recompute held-out pressure values with the fixed 60-ball denominator adjustment. This checks dependence arising from the same matches.
- Both checks condition on fitted peer estimates, training scores and eligibility. Neither refits training priors or captures uncertainty from pressure definitions or player availability. Player resampling assumes independent players. Treat the ranges as conditional diagnostics.

Before executing this audit, the decision rule was written to `protocol.json`: replace a role ranking only if the same method gains in all three rolling tests, the 2026 adjusted player range and shared-match range both exclude zero on the positive side, and the raw-target change is positive. No method passes. This deliberately conservative rule is not a claim of statistical equivalence.

The 2026 data had already been examined in the earlier submission. These tests are **exploratory**, even though the audit rule was recorded before this run. The displayed correction is within role/year; it does not correct every possible analysis. Fresh future-season validation would be needed before claiming a general improvement. The fixed shrinkage grid is a diagnostic, not a tuning search whose best 2026 setting can be called validated.

## Repeat and inspect

From the `project` folder:

```powershell
python -m pip install -r requirements.txt
python experiment_scores.py "C:\path\to\Data Pack"
python -m unittest test_experiments.py
python build_report.py --pdf SupeRR_Selector_Report.pdf
```

The experiment command leaves `results/` and the final form selections untouched. It writes:

- `comparisons.csv`: all 30 comparisons, uncertainty ranges and top-ten coverage.
- `*_training.csv` and `*_paired.csv`: every score, player ID and held-out outcome for each test year.
- `*_full.csv`: alternative full-sample scores and ranks, clearly separate from the submission lists. Sort a `*_rank` column to inspect an alternative top ten.
- `priors.json`, `carryover.csv`, `shrinkage_grid.csv`: fit details and sensitivity checks.
- `protocol.json`, `decision.json`, `run_manifest.json`: rules, decision, reproducibility checks, software versions and file hashes. The raw data is not included.

Report pages 9-10 summarise this audit. Pages 3-4 and the Unstop entry sheet retain the submitted order. The audit strengthens the limitations and the evidence trail; it does not claim to have discovered a reliable new top ten.
