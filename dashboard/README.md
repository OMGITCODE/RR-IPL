# SupeRR Intelligence

Open [Omgupta_rajasthan_royals](https://omgupta-rajasthan-royals.vercel.app/Omgupta_rajasthan_royals/) to see the 10 batters and 10 bowlers picked for Rajasthan Royals.

Start with **Compare players** and choose the last bowling spot. Rashid Khan and Mohit Sharma bowled about equally well in similar pressure situations, but Rashid had 81 matches to judge him on and Mohit had 22. Open **Try the pressure rules** to see why a delivery can count as pressure as early as the fourth over.

## Explore and share

- Phones show a compact player card with rank, score, matches and the share above peers. Tap the name for a full profile. The small **!** badge expands the evidence notes; on desktop, hovering also reveals them.
- **Pressure ranges** shows H plus or minus one match-based standard error. The top-ten view includes the next candidate to make close cutoffs visible. These are not 95% intervals, ranges for the final score, or statistically established tiers. The submitted order is unchanged.
- **How we ranked players** and **How we tested the rankings** include the 2025 and 2026 scoring experiments. A gain on one test does not prove a better ranking. Expand the explanation for the shared samples and limitations.
- Use **Copy player link** in a profile to share a direct address, such as [Rashid Khan](https://omgupta-rajasthan-royals.vercel.app/Omgupta_rajasthan_royals/#bowlers/4722). Reload, Back and Forward preserve the player route. Social services get the dashboard's common preview card; URL fragments do not create a separate player preview.
- The journey video has no media source until Play is pressed. The poster loads first; the 6.9 MB video does not download on the initial visit.
- The published host uses Vercel Web Analytics for aggregate visitor and page-view statistics. It does not identify whether a visitor is a judge or recruiter. Offline and local previews do not load analytics. View statistics in the project's Vercel Analytics tab; hash-based player profiles are not counted as distinct page paths.

Open Graph and Twitter card tags use the public 1200 x 630 preview. To regenerate that asset, install Pillow and Matplotlib, then run `python build_share_preview.py`. After publishing, social services may retain an older cached card for a while.

For browser checks, start the local server below and run `node tests/dashboard.e2e.mjs http://127.0.0.1:8000/Omgupta_rajasthan_royals/`. Set `CHROME_BIN` if Chrome is not at its default Windows location. These checks cover video requests, mobile cards, deep links, navigation, uncertainty and displayed experiment values.

## Run the dashboard on your computer

You need Node.js 20 or later to build the site. The commands below use Python 3.11 or later to open a local copy. Run them in the folder that contains `build.mjs`.

```sh
node --test tests/research.test.mjs tests/scouting.test.mjs
node build.mjs
python -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Open http://127.0.0.1:8000/Omgupta_rajasthan_royals/ in your browser. The site includes its charts, data and report.

## Where the numbers come from

The analysis project provides the scores for 126 batters and 154 bowlers. Open a player to see scoring rates, dot balls, role and pressure situations. Use the slider on either leaderboard or in Compare players to test another split between beating peers and improving on ordinary play. The dashboard uses those scores at full precision and shows three decimal places. Try a different set of rules to see which players move up or down. A missing rank means that the player did not have enough data for that test.

For each of the first twelve players in each role, the chart shows one contribution per pressure match in date order. Two examples include the opponent, innings and team result. We show the matches where the player's total contribution under pressure was furthest above and furthest below what other players achieved in similar situations. The percentage of matches above that benchmark uses all the player's qualifying matches.

For a check on the rankings, we set aside the 2026 matches. The earlier batting order told us very little about who would do well in 2026. The link was stronger for bowlers, but still weak. The dashboard shows the full test results under **How we tested the rankings**.

## Check the data yourself

The source ZIP includes the data needed to run the website. To rebuild that data from the separate analysis project, replace `/path/to/results` below with its `results` folder. The check compares player IDs, scores, sample sizes and rank order against the files and report.

```sh
python prepare_data.py --results /path/to/results
python -m pip install pypdf
python verify_data.py --results /path/to/results
node build.mjs
```

## Publish your own copy

Run `node build.mjs` and upload the contents of `dist` to a static website host. The production ZIP already contains these files. It includes both a home page and the named folder `Omgupta_rajasthan_royals`. Keep the folders together when uploading.

On Netlify, choose **Deploy manually** and drop in the extracted production folder. With Cloudflare Pages direct upload, upload the production ZIP and choose **Deploy**. Open the named address while signed out, click a player and open the PDF to check your published copy.
