"""Create the private form-entry guide and identity checks from the historical rankings."""
import argparse
import csv
from pathlib import Path
import pandas as pd

VISIBLE={'Rashid Khan','Abdul Samad','Haider Ali','Basil Hameed','Muhammad Farooq','Bashir Ahmad',
         'Mahendra Singh Dhoni','Piyush Chawla','Ishant Sharma','Nathan Bracken','Virat Kohli','Faf du Plessis',
         'Wriddhiman Saha','Rohit Sharma','Shikhar Dhawan','Dinesh Karthik','Pradeep Sangwan','Ravindra Jadeja',
         'Amit Mishra','Dwayne Bravo'}
DASHBOARD_URL = 'https://omgupta-rajasthan-royals.vercel.app/Omgupta_rajasthan_royals/'
CONFIRMED_SEARCH={'Reeza Hendricks','Mayank Markande'}
JOURNEY=('The hardest call was the last bowling spot. Mohit Sharma edged Rashid Khan against similar bowlers '
         '(+1.270 vs +1.269) and improved more on his usual game. Rashid had 81 pressure matches to Mohit’s 22. '
         'His smaller uncertainty deduction gave him tenth place by just 0.0028 points. I kept Rashid after '
         'checking the 2026 test too: he ranked first of 76 bowlers over 236 pressure balls.')

def generate(data,results,folder,dashboard_url=DASHBOARD_URL):
    folder.mkdir(parents=True,exist_ok=True)
    roster=pd.read_csv(data/'competition_team_player_mapping.csv')
    mapping=roster[['player_id','player_name']].drop_duplicates()
    rolechecks=[]; frames=[]
    for role,field in [('batters','Batsman'),('bowlers','Bowler')]:
        df=pd.read_csv(results/(role+'.csv'))
        selection=df.head(10)
        assert len(selection)==10 and selection.player_id.is_unique and selection.name.is_unique
        assert selection['rank'].tolist()==list(range(1,11))
        for r in selection.itertuples():
            pid=int(r.player_id)
            assert not mapping[(mapping.player_id==pid)&(mapping.player_name==r.name)].empty
            same=mapping[mapping.player_name==r.name].player_id.tolist()
            evidence='Spelling seen in screenshot. Player ID hidden.' if r.name in VISIBLE else 'Search the live form. Name is outside the screenshots.'
            if r.name in CONFIRMED_SEARCH:
                evidence='Name confirmed by user live-form search. Player ID hidden.'
            rolechecks.append({'field':f'{field} {r.rank}','name_to_search':r.name,'player_id':pid,
                               'pressure_opportunities':r.n,'pressure_matches':r.games,'ordinary_opportunities':int(r.ordinary_n),
                               'form_evidence':evidence,'dataset_ids_with_same_name':' / '.join(map(str,same))})
        frames.append(df)
    with (folder/'entry_validation.csv').open('w',encoding='utf-8-sig',newline='') as f:
        w=csv.DictWriter(f,fieldnames=rolechecks[0]);w.writeheader();w.writerows(rolechecks)
    a,b=frames
    lines=['# Unstop entry sheet','',
           'Enter one name per dropdown. Row 1 is the first choice in each list. Upload **SupeRR_Selector_Report.pdf** in **Upload Your Report**. The batting list is on page 3 and the bowling list is on page 4.','',
           '| Batsman field | Name to search | Player ID | Bowler field | Name to search | Player ID |',
           '|---|---|---:|---|---|---:|']
    for ra,rb in zip(a.head(10).itertuples(),b.head(10).itertuples()):
        lines.append(f'| Batsman {ra.rank} | {ra.name} | {ra.player_id} | Bowler {rb.rank} | {rb.name} | {rb.player_id} |')
    lines+=['','## How to check the names','',
        'All 20 names and IDs match the competition data. Each list has ten different players. Every player had at least 80 chances under pressure across at least 10 matches, plus 80 chances in ordinary play. You confirmed that **Reeza Hendricks** and **Mayank Markande** appear when searched in the live form. **Rashid Khan** is visible in the screenshots. Search the other 17 names to check their spelling and availability.','',
        'For **Bowler 10**, choose the Rashid Khan who played for Afghanistan and Gujarat Titans (ID **4722**). The data also list a Nepal player called Rashid Khan (ID **20172**). The screenshot shows only the name. If two choices have the same name and neither shows a team or ID, the label alone cannot tell you which to pick.','',
        '## If you cannot find a player','',
        'Try the surname before counting a player as missing. If the player really is unavailable, note the field and name. Move the next players in that list up one place. Fill the last spot with the highest-ranked unused player you can confirm in the dropdown. Change the report to match the new order before you upload it.','',
        '- The next batter is **Mohammad Nabi** (rank 11, ID 1107). The next bowler is **Mohit Sharma** (rank 11, ID 2878). Search for them first if you need a reserve.',
        '- If you have to use a name visible in the screenshots, the highest-ranked unused batters shown are **Rashid Khan** (rank 16, check ID 4722) and **Virat Kohli** (rank 19, ID 47). The highest-ranked unused bowler shown is **Ravindra Jadeja** (rank 37, ID 152). Kohli and Jadeja each have a unique name in the roster.',
        '- The live search returned Hendricks and Markande, confirming that it reaches beyond the 20 names shown in the screenshots.','',
        '## Dashboard link','',
        f'Open [Omgupta_rajasthan_royals]({dashboard_url}). Copy the address below into the optional dashboard field.','',
        f'`{dashboard_url}`','',
        '## Share Your Journey','',JOURNEY,'',
        '## Before submitting','',
        '- [ ] Check each dropdown name and confirm which Rashid Khan you are selecting.',
        '- [ ] Read the two close decisions on page 7. Check that both lists in the form match pages 3 and 4.',
        '- [ ] Upload the PDF and paste the dashboard address in its own field.',
        '- [ ] Read the optional journey draft and use it if it reflects your experience.','']
    (folder/'Unstop_Entry_Sheet.md').write_text('\n'.join(lines),encoding='utf-8')
    (folder/'Share_Your_Journey.txt').write_text(JOURNEY+'\n',encoding='utf-8')
    assert len(VISIBLE)==20
    for df,want in [(a,7),(b,4)]:
        assert df.name.isin(VISIBLE).sum()==want
    print('20 form fields and data-pack identities checked.')

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('data_pack',type=Path)
    p.add_argument('--results',type=Path,default=Path('results'));p.add_argument('--out',type=Path,default=Path('form'))
    p.add_argument('--dashboard-url', default=DASHBOARD_URL, help='Public address to copy into Unstop')
    args=p.parse_args();generate(args.data_pack,args.results,args.out,args.dashboard_url)
