# Rajasthan Royals

SupeRR Selector Season 2 project for Rajasthan Royals' IPL 2027 auction scouting. It compares how batters and bowlers perform under pressure against players facing similar situations.

[Open the live dashboard](https://omgupta-rajasthan-royals.vercel.app/Omgupta_rajasthan_royals/)

## Explore the project

- [Final report](project/SupeRR_Selector_Report.pdf) with ten batters, ten bowlers, the methodology and validation results.
- [Entry sheet](project/form/Unstop_Entry_Sheet.md) with the ranked selections and player identity checks.
- [Analysis code and results](project/README.md), including match evidence and RR's squad comparisons.
- [Dashboard source](dashboard/README.md) with mobile player cards, shareable profiles, pressure-performance ranges, a scoring-weight slider and match consistency charts.
- [Journey video](dashboard/src/journey.mp4), also available on the dashboard's front page.

The results use supplied IPL and T20 international records through 1 November 2026. The original competition data pack is needed to rerun the analysis. The included derived results allow the dashboard to run immediately.

On the leaderboards, choose **Pressure ranges** to see uncertainty around each player's pressure performance. The extra eleventh player in this view helps explain close cutoffs; the submitted top tens and report order stay the same. The Method and Validation pages show the 2025 and 2026 scoring experiments. Player profiles have a **Copy player link** button, and the journey video loads only after Play. The public link includes a social preview card and aggregate Vercel visitor statistics.

## Scoring audit - 3 December 2026

An independent rerun reproduced the original results and compared five scores in the 2024, 2025 and 2026 tests. Learned pressure-only scoring showed promising bowling gains, but no alternative met the declared rule for replacing the submitted order. Batting remained weak in the 2026 test. The final selections remain a scouting watchlist, not proof of a lasting clutch ability.

Read the [experiment findings and repeat instructions](project/experiments/README.md). The updated report adds two pages of comparisons and uncertainty charts. All alternative scores, player IDs, test outcomes, resampling ranges and fitted shrinkage values are included. The raw competition data remains outside this repository.

## Run the dashboard

Use Node.js 20 or later and Python 3.11 or later. From the repository folder, run the following commands.

```sh
cd dashboard
node build.mjs
python -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Open `http://127.0.0.1:8000/Omgupta_rajasthan_royals/`.

To review offline, download the repository, extract it and open `project/SupeRR_Dashboard.html`. It includes the data and journey video. Keep its PDF beside the HTML for the report link.

## Check the results

The dashboard checks run from its folder with `node --test tests/research.test.mjs tests/scouting.test.mjs`. The analysis README explains how to reproduce the calculations using the competition data pack.

These rankings support further scouting. The 2026 test showed weak agreement with earlier ranks, especially for batters. Player pages show sample sizes, recent coverage and IPL-specific limitations. Auction availability, release status, fitness and prices need separate checks.
