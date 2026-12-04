"""Prepare the compact public display dataset from the verified analytical outputs."""
import argparse
import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
TEXT = {"name", "phase", "style", "situation", "match_date", "league"}

def read_table(path):
    def convert(key, raw):
        if key in TEXT:
            return raw
        if raw == "":
            return None
        value = float(raw)
        return int(value) if value.is_integer() else value
    with path.open(encoding="utf-8-sig", newline="") as stream:
        return [{key: convert(key, value) for key, value in row.items()} for row in csv.DictReader(stream)]

def prepare(folder, *, all_matches=False):
    data = {"rr": {}, "matches": {}, "summary": json.loads((folder/"summary.json").read_text(encoding="utf-8"))}
    data.update(json.loads((folder/'scouting_scope.json').read_text(encoding='utf-8')))
    data['scatter'] = {}
    for role in ("batters", "bowlers"):
        views = json.loads((folder/(role+'_scouting.json')).read_text(encoding='utf-8'))
        data['scatter'][role] = views['scatter']
        original = read_table(folder/f"{role}.csv")
        fields = ("player_id", "name", "rank", "score", "peer", "usual", "uplift", "se", "positive",
                  "n", "games", "runs", "wickets", "legal", "ordinary_n", "ipl_n", "phase", "style",
                  "situation", "last_season", "first_n", "distinct_seasons", "test_n")
        fields += tuple(k for k in original[0] if k.endswith(("_rank", "_score")))
        fields += ('pressure_rate','ordinary_rate','pressure_dot_pct','ordinary_dot_pct')
        data[role] = []
        for row in original:
            profile = views['players'][str(row['player_id'])]
            data[role].append({**{key: row[key] for key in fields},
                               **{k:v for k,v in profile.items() if k!='context'}})
        data["rr"][role] = read_table(folder/f"{role}_rr.csv")
        matches = read_table(folder/f"{role}_match_evidence.csv")
        examples = []
        for p in original[:12]:
            rows = sorted((m for m in matches if m["id"] == p["player_id"]), key=lambda m: (m["peer_surplus"], m["match_id"]))
            if rows:
                selected = [(row, "Pressure match") for row in rows] if all_matches else [
                    (rows[0], "Lowest surplus"), (rows[-1], "Highest surplus")]
                for row, label in selected:
                    context=views['players'][str(p['player_id'])]['context'][str(row['match_id'])]
                    examples.append({**row, "example": label, "opponent":context[0], "outcome":context[1], "innings":context[2]})
        data["matches"][role] = examples
    data['match_scope'] = 'all' if all_matches else 'examples'
    with (folder.parent/'experiments'/'comparisons.csv').open(encoding='utf-8', newline='') as stream:
        keys=('test_year','paired','correlation','delta','delta_low','delta_high','adjusted_delta_low','adjusted_delta_high','match_delta_low','match_delta_high')
        data['experiments']=[{**{k:row[k] for k in ('role','method')},
                              **{k:float(row[k]) if row[k] else None for k in keys}}
                             for row in csv.DictReader(stream)]
    return data

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--results", type=Path, default=ROOT.parent/"project"/"results")
    parser.add_argument("--output", type=Path, default=ROOT/"src"/"data.js")
    args = parser.parse_args()
    payload = json.dumps(prepare(args.results), ensure_ascii=True, separators=(",", ":"), allow_nan=False)
    args.output.write_text("export default "+payload+";\n", encoding="utf-8")
    print("Prepared derived leaderboard, phase statistics and 48 selected match illustrations.")
