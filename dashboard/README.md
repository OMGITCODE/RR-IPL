# SupeRR Intelligence

Open [Omgupta_rajasthan_royals](https://omgupta-rajasthan-royals.vercel.app/Omgupta_rajasthan_royals/) to see the 10 batters and 10 bowlers picked for Rajasthan Royals.

Start with **Compare players** and choose the last bowling spot. Rashid Khan and Mohit Sharma bowled about equally well in similar pressure situations, but Rashid had 81 matches to judge him on and Mohit had 22. Open **Try the pressure rules** to see why a delivery can count as pressure as early as the fourth over.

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
