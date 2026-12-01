"""Audit the public dataset against the competition results and the submitted report."""
import argparse
import csv
import json
import math
from pathlib import Path
from pypdf import PdfReader

ROOT = Path(__file__).resolve().parent
p = argparse.ArgumentParser(description=__doc__)
p.add_argument("--results", type=Path, default=ROOT.parent/"project"/"results")
p.add_argument("--report", type=Path, default=ROOT/"src"/"report.pdf")
p.add_argument("--data", type=Path, default=ROOT/"src"/"data.js")
args = p.parse_args()
d = json.loads(args.data.read_text(encoding="utf-8").removeprefix("export default ").strip().removesuffix(";"))
report = PdfReader(args.report)
expected = {"batters":[5,8,5,8,10,9],"bowlers":[5,8,6,7,9,9]}
tests = ["strict","drop_best","ipl","equal_weight","lower_wicket","higher_wicket"]
for index, role in enumerate(("batters","bowlers")):
    with (args.results/f"{role}.csv").open(encoding="utf-8-sig", newline="") as f:
        original=list(csv.DictReader(f))
    rows=d[role]
    assert len(rows)==len(original)==(126,154)[index]
    for n,(row,source) in enumerate(zip(rows,original),1):
        assert row["rank"]==n and row["player_id"]==int(source["player_id"]) and row["name"]==source["name"]
        for key in ("score","peer","usual","uplift","se","positive","n","games","runs","wickets","ipl_n","ordinary_n","legal"):
            assert row[key]==float(source[key])
        assert 0<=row["positive"]<=1 and math.isclose(row["score"],.75*row["peer"]+.25*row["uplift"]-.5*row["se"],abs_tol=2e-9)
        assert row["n"]>=80 and row["games"]>=10 and row["ordinary_n"]>=80
    text=report.pages[2+index].extract_text()
    offsets=[text.index(row["name"]) for row in rows[:10]]
    assert offsets==sorted(offsets) and all(f"{row['score']:.3f}" in text for row in rows[:10])
    assert all(rows[i]["score"]>=rows[i+1]["score"] for i in range(len(rows)-1))
    for test,n in zip(tests,expected[role]):
        assert sum(1 for row in rows[:10] if row[test+"_rank"] is not None and row[test+"_rank"]<=10)==d["summary"][role]["sensitivity"][test]==n
    with (args.results/f"{role}_match_evidence.csv").open(encoding="utf-8-sig",newline="") as f:
        evidence=list(csv.DictReader(f))
    for row in rows[:12]:
        sample=[v for v in evidence if int(v["id"])==row["player_id"]]
        displayed=[v for v in d["matches"][role] if v["id"]==row["player_id"]]
        assert sorted(v["peer_surplus"] for v in displayed)==[min(float(v["peer_surplus"]) for v in sample),max(float(v["peer_surplus"]) for v in sample)]
    assert len(d["matches"][role])==24
    phases={r["phase"]:(r["opportunities"],round(r["edge_per_six"],2)) for r in d["rr"][role]}
    assert phases==({"Powerplay":(67,.47),"Middle":(597,.64),"Death":(230,-.89)} if index==0 else {"Powerplay":(122,-.14),"Middle":(679,-.95),"Death":(256,-.82)})
s=d["summary"]
assert s==json.loads((args.results/"summary.json").read_text(encoding="utf-8"))
assert [s[k] for k in ("listed","scope_observed","clean","clean_ipl","legal_balls","training_matches","test_matches")]==[883,837,762,350,174442,632,130]
pressure=sum(sum(v) for k,v in s["scenarios"].items() if k!="Ordinary")
assert pressure==53385 and round(100*pressure/s["events"],1)==29.3 and s["last_date"]=="2026-11-01"
assert [[s[k]["paired"],round(s[k]["correlation"],2),s[k]["positive_test"],s[k]["testable_training_top10"]] for k in ("batters","bowlers")]==[[49,.01,4,6],[44,.27,1,4]]
print("PASS: 280 player identities and scores; report order and rounding; 48 match examples; all six phase cells, holdout and sensitivity results.")
