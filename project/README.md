# SupeRR Selector · Round 1

Rajasthan Royals want to know who they can trust in a difficult T20 match. This project ranks batters and bowlers separately. A player earns most of the score by doing well against others who faced similar situations. The rest rewards improvement on the player’s usual game. Results that vary widely from match to match lower the final score.

## Independent scoring audit - 3 December 2026

We reran five scoring versions against 2024, 2025 and 2026. The original results reproduced exactly. Learned pressure-only scoring improved the 2025 bowling test and showed promising 2026 gains, but those later gains were uncertain; the earliest learned bowling model could not rank players. Batting remained weak in 2026. No alternative met the declared rule for changing the final selections.

**The submitted order is unchanged and should be treated as a scouting watchlist.** Read [the experiment findings](experiments/README.md) for the comparisons, uncertainty, fitting method and repeat instructions. Pages 9-10 of the report give the judge-facing summary. The original scoring formula below describes the submitted order, not a proven ability to perform better under pressure year after year.

## Open the dashboard or fill in Unstop

The dashboard uses player cards on phones, expandable evidence notes and shareable player profiles. **Pressure ranges** makes uncertainty visible without changing the entry order. The Method and Validation pages include the alternative-scoring experiments; expand their explanations for the limits. The online journey video loads only after Play. The offline HTML includes the video inside the file, so its download size remains larger.

- Open the public dashboard [Omgupta_rajasthan_royals](https://omgupta-rajasthan-royals.vercel.app/Omgupta_rajasthan_royals/). Use its address in the dashboard field on Unstop.
- Use **form/Unstop_Entry_Sheet.md** for the twenty names in order, their player IDs, reserve choices and the final checks. Upload **SupeRR_Selector_Report.pdf** in the report field. The optional personal draft is in **form/Share_Your_Journey.txt**.
- For offline review, open **SupeRR_Dashboard.html** in a browser. On either leaderboard, choose a player and open **Matches** for the green/red consistency chart and the full match table. Charts and match tables cover the first twelve players in each role. Open **What RR needs** for RR's 27-player roster and the comparison with outside players by phase. The downloaded page contains its data, styling and scripts, so these views work without an internet connection.
- On **How we ranked players**, the two charts compare earlier ranks with 2026 pressure performance. Page 6 of the PDF also includes this chart. The slider on the leaderboards and **Compare players** lets you change the weight on beating peers.

All twenty names and IDs match the competition roster. You confirmed that Reeza Hendricks and Mayank Markande appear in the live dropdown search. Rashid Khan appears in the screenshots. His name matches two IDs in the data. Our bowler is the Afghanistan player, **4722**. Check the remaining seventeen names in the live dropdowns.

## Run the analysis yourself

The ranking CSVs include `pressure_rate` and `ordinary_rate`. For batters these are runs off the bat per 100 non-wide deliveries. For bowlers they are runs charged per six legal balls. The two dot percentages count legal balls with zero runs for the team. All four columns use the same match checks and pressure rules as the report.

`scouting.py` produces the player role summaries, match chart data and paired ranks for the Method page when the main analysis runs. The displayed batting slot is the position with the most pressure balls faced. The 2026 RR roster comes from the supplied competition mapping. On the squad page, each phase figure is six times the total runs above peers divided by the phase opportunity count plus 60.

`build_dashboard.py` reads those scouting files through `dashboard_data.py` and embeds the bundled interface in `dashboard/` into `dashboard.template.html`. Running the build command below refreshes the standalone HTML from the supplied results. All of these files are included in this project ZIP. Keep the PDF beside the HTML for the **Read the report** link.

Use Python 3.11 or later. From this folder, replace the example path below with the location of your competition Data Pack. The project includes the calculated results. To repeat the calculations, you also need the original data pack.

```powershell
python -m pip install -r requirements.txt
python rank_players.py "C:\path\to\Data Pack" --out results
python verify_results.py "C:\path\to\Data Pack" --results results
python form_kit.py "C:\path\to\Data Pack" --results results --out form
python experiment_scores.py "C:\path\to\Data Pack"
python -m unittest test_experiments.py
python build_report.py --results results --pdf SupeRR_Selector_Report.pdf
python build_dashboard.py --results results --output SupeRR_Dashboard.html
```

The code reads deliveries, matches, competitions, teams and the competition player roster. It checks who actually batted or bowled using the deliveries. You can use the playing XI file to check team listings. Repeated names in that file do not add balls to a player’s record.

If you change the data or rules, review the report’s written examples and player notes before exporting it. If you use a different player in the form, update the report to match.

## Find the numbers

| File | What it tells you |
|---|---|
| results/batters.csv and results/bowlers.csv | Every qualifying player in score order, with names, IDs, runs, dismissals, comparison scores and ranks under the other rules. The order uses the full score before rounding. |
| results/*_match_evidence.csv | One row for each pressure match played by each of the top twelve batters and bowlers. See how much the player contributed in that match. |
| results/*_scouting.json | Player match timelines, opponents and results, role summaries, phase and pressure counts, and paired ranks for the 2026 charts. |
| results/scouting_scope.json | RR's 2026 roster and the count of pressure deliveries in knockout matches. |
| results/*_rr.csv | How RR batted and bowled under pressure in each phase of the 2025–26 IPL matches we checked. |
| results/cohort.csv | IDs of the matches that passed the scorecard checks. |
| results/summary.json | Match counts, types of pressure, the separate 2026 check and the number of top-ten players who stayed in under each change of rules. |
| form/entry_validation.csv | The player ID, sample size and dropdown checks for each required form field. |

### Read a player’s row

| Column | Meaning |
|---|---|
| n, games | How many deliveries counted as pressure opportunities and how many different matches they came from. A wide counts for the bowler only. |
| ordinary_n | How many deliveries counted when the game was outside the pressure rules. |
| peer, usual | How far the player finished above or below players in similar situations, under pressure and in ordinary play. Both use run-equivalents per six opportunities. A run-equivalent is a scoring unit that gives wickets a value in runs. |
| uplift | Pressure advantage minus ordinary advantage. A positive value means the player's advantage grew under pressure. |
| positive | Share of pressure matches in which the player did better than expected. A value of 0.75 means three quarters of those matches. |
| ipl_n, first_n | Pressure opportunities in the IPL and pressure opportunities in the first innings. |
| wickets | For a batter, the number of times the striker was dismissed. For a bowler, wickets credited to the bowler. |

A blank alternative rank means the player had too little data to qualify for that test.

## How the scores work

1. **Check each match.** Read the deliveries in order. Add runs off the bat and extras to rebuild the team score. Wides and the pack’s “Overstep” and “other” entries do not advance the legal-ball count. This gives six legal balls in every checked non-final over that contained an “other” entry. Check overs, wickets, winner, margin and innings length. Leave out games with unresolved scores, unusual penalty entries or a revised target.
2. **Check the state before the ball.** Page 2 of the report gives the pressure rules. In a chase, the target is one more than the first team’s total. Assign the first rule that fits. This counts each pressure delivery once, even when two rules could fit.
3. **Give runs and wickets a value.** For batters, use runs off the bat and subtract a cost when the striker is out. For bowlers, count runs off the bat and the main wide or no-ball penalty against them. Add a reward for a credited wicket. A wicket is worth 8 runs in the powerplay, 7 in the middle overs and 4 at the death. A run-out at the non-striker’s end changes the team scorecard without counting as a striker dismissal or a bowler’s wicket. The pack does not identify the detailed type of the second extras field on illegal balls, so those extras stay outside the bowler’s runs.
4. **Find a fair comparison.** Compare each player with others from the same league, innings, phase and pressure group. Then compare more closely by wickets lost and pace or spin. Leave the player out of every comparison group. For small groups, give the broader group’s average the weight of 60 extra observations. For a group with total value S and N opportunities, the expected value is (S + 60 × broader average) / (N + 60).
5. **Score performance across matches.** For each delivery, subtract what other players were expected to do from what happened. Add those differences across all N pressure opportunities to get T. The pressure advantage H is 6 × T / (N + 60). Use the same steps for ordinary play to get O. The formula is 0.75 × H + 0.25 × (H − O) − 0.50 × SE. SE measures how much uncertainty comes from different match results. For anyone repeating the calculation, let G and n be the total difference and opportunity count for one match, and M the number of pressure matches. Then SE = 6 × sqrt[M/(M−1) × sum((G−nT/N)²)] / (N+60).
6. **Check enough matches and test a later season.** A player needs at least 80 pressure opportunities in ten pressure matches and 80 ordinary opportunities. Learn the comparison averages from 2022–25 matches and use them to score separate 2026 matches. For this shorter check, use 20 pressure opportunities in four matches and 20 ordinary opportunities. Spearman’s rank correlation compares the original ranking with the 2026 order of pressure performance.
7. **See which picks change.** Recheck the rankings with tighter pressure rules, each player’s best match removed, IPL games alone, equal weight on pressure performance and personal improvement, or a wicket worth 25% more or less. Removing the best match removes that player’s ordinary deliveries from the same game too. Reuse the original comparison averages for the best-match and equal-weight tests. Recalculate the averages for the other tests. Page 6 gives the results and page 8 gives the tighter pressure rules.

A separate check recalculated all 280 player scores and positions. Past ranks did a poor job of predicting the 2026 order, especially for batters. These results help RR choose whose match footage to review. Recent form, release status, auction registration and price still need separate checks.
