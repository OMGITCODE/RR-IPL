"""Build the Unstop PDF from the ranking outputs. Run from any directory."""
from pathlib import Path
import argparse
import json
import io
from html import escape
import pandas as pd
from matplotlib.figure import Figure
import reportlab
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Paragraph

ROOT=Path(__file__).resolve().parent
arg=argparse.ArgumentParser(description=__doc__)
arg.add_argument('--results',type=Path,default=ROOT/'results')
arg.add_argument('--pdf',type=Path,default=ROOT/'SupeRR_Selector_Report.pdf')
arg.add_argument('--experiments',type=Path,default=ROOT/'experiments')
arg.add_argument('--dashboard-url', default='https://omgupta-rajasthan-royals.vercel.app/Omgupta_rajasthan_royals/')
args=arg.parse_args()
out=args.results
stats=json.loads((out/'summary.json').read_text())
bat=pd.read_csv(out/'batters.csv')
bowl=pd.read_csv(out/'bowlers.csv')
experiments=pd.read_csv(args.experiments/'comparisons.csv')
priors=json.loads((args.experiments/'priors.json').read_text())
decision=json.loads((args.experiments/'decision.json').read_text())
assert not any(d['replace_ranking'] for d in decision.values()), 'Review the player selections before rebuilding.'
fonts=Path(reportlab.__file__).parent/'fonts'
for name,file in [('Body','Vera.ttf'),('Strong','VeraBd.ttf')]:
    pdfmetrics.registerFont(TTFont(name,str(fonts/file)))

paper='#FCFBF8'; ink='#142541'; gray='#46566A'; magenta='#98104F'; teal='#006357'; light='#EDE9E3'; rose='#F7E7EF'; green='#E6F1EC'; white='#FFFFFF'
W,H=612,792
L,R=40,572
c=canvas.Canvas(str(args.pdf),pagesize=(W,H),pageCompression=1)
c.setTitle('Who delivers under pressure? | SupeRR Selector Season 2')
c.setAuthor('SupeRR Selector | Round 1 analysis')
def box(x,y,w,h,fill):
    c.setFillColor(HexColor(fill)); c.rect(x,H-y-h,w,h,stroke=0,fill=1)
def line(x1,y,x2,color=light):
    c.setStrokeColor(HexColor(color)); c.setLineWidth(.65);c.line(x1,H-y,x2,H-y)
def label(x,y,s,size=10,col=ink,bold=False,align='left'):
    c.setFont('Strong' if bold else 'Body',size); c.setFillColor(HexColor(col))
    getattr(c,{'left':'drawString','right':'drawRightString','center':'drawCentredString'}[align])(x,H-y,str(s))
def para(x,y,w,s,size=10.6,leading=15,col=gray,bold=False):
    p=Paragraph(escape(s),ParagraphStyle('p',fontName='Strong' if bold else 'Body',fontSize=size,leading=leading,textColor=HexColor(col),spaceAfter=0))
    _,h=p.wrap(w,780);p.drawOn(c,x,H-y-h);return y+h
def page(section,title,sub):
    box(0,0,W,H,paper);box(L,28,22,3,magenta)
    label(L+30,34,'RAJASTHAN ROYALS   /   SUPERR SELECTOR S2',8,ink,True)
    label(R,34,section.upper(),8,magenta,True,'right')
    label(L,87,title,25,ink,True)
    return para(L,103,R-L,sub,11,16)+15
def end(n):
    line(L,753,R)
    label(L,771,'IPL 2027   /   ROUND 1 SCOUTING REPORT',8,gray,True)
    label(R,771,f'{n:02d}  /  10',8,gray,True,'right');c.showPage()
def h2(y,s):
    label(L,y,s,15,ink,True)
def note(y,head,body,color=green,h=68):
    box(L,y,R-L,h,color);label(L+14,y+21,head,11.4,ink,True)
    endy=para(L+14,y+28,R-L-28,body,10.2,14)
    assert endy<y+h+1, (head,endy,y+h)
def entry(y,tag,body):
    label(L,y,tag,10.6,teal,True)
    return para(L,y+8,R-L,body,10.1,14.1)
def fmt(x):return f'{x:+.2f}'
def num(n): return f'{n:,}'

# 1. Lead with the decision and its strongest counterevidence.
page('Selection brief','Who delivers under pressure?',
     'Who would you trust after early wickets or when a chase gets tight? These rankings compare players who faced similar situations, then check how often each player did well.')
for i,(row,kind,desc) in enumerate([(bat.iloc[0],'TOP BATTER','He scored 281 runs from 159 balls under pressure. He beat similar batters in 9 of 10 matches. All ten were T20 internationals.'),
                                    (bowl.iloc[0],'TOP BOWLER','He took 14 wickets in 168 balls under pressure. All came in the IPL. His most recent pressure spell in this data was in 2024.')]):
    x=L+i*273;box(x,168,259,142,rose if i==0 else green)
    label(x+13,191,kind,8.5,magenta if i==0 else teal,True)
    label(x+13,222,row['name'],17.6,ink,True)
    para(x+13,239,231,desc,10.3,15)
para(L,316,R-L,'IPL watchlist: Hendricks, Dhir, Chapman, Babar and Neesham made the batting top ten, but none had the 80 IPL pressure balls needed to qualify for an IPL-only rank.',9.7,13,ink)
h2(368,'Why Rashid Khan gets the last bowling spot')
para(L,379,R-L,'Mohit led by a whisker against similar bowlers and improved more from his usual level. Rashid had 81 pressure matches to Mohit’s 22. Only after taking off points for uncertainty did Rashid move ahead, by 0.0028.',10.2,14.2)
xs=[L,245,333,416,509]
for x,s in zip(xs,['Bowler','Vs others','Vs usual','Taken off','Score']):label(x,437,s,8.5,gray,True)
for i,r in enumerate(bowl.iloc[9:11].itertuples()):
    y=465+i*31;line(L,y-18,R)
    for j,(x,s) in enumerate(zip(xs,[r.name,f'{r.peer:+.3f}',fmt(r.uplift),f'{.5*r.se:.3f}',f'{r.score:.4f}'])): label(x,y,s,11,teal if i==0 else gray,j==0)
para(L,513,R-L,'The score gives 75% weight to how a player does against others and 25% to improvement from their usual level. With equal weights, Mohit moves up to sixth and Rashid drops to fifteenth. Page 5 shows the full calculation.',10.3,15)
note(590,'Where Rajasthan Royals (RR) could look first','In the 2025–26 IPL matches we studied, RR’s bowlers fell behind similar bowlers by 0.95 runs per six balls in the middle overs and 0.82 in the last five. These figures count both wickets and runs.',h=82)
para(L,685,R-L,'These are scouting leads, not proven clutch players. Pages 9 and 10 test alternative scores. Before bidding, check release status, registration, fitness, availability and price.',9.5,13)
url=args.dashboard_url
label(L,736,'Open the dashboard',9.1,gray,True)
link_name='Omgupta_rajasthan_royals'
link_x=L+113
label(link_x,736,link_name,9.5,teal,True)
c.linkURL(url,(link_x,H-740,link_x+pdfmetrics.stringWidth(link_name,'Strong',9.5),H-723),relative=0)
end(1)

# 2. Reconstruct the game state before evaluating the delivery.
page('Pressure definition','Read the game before the ball',
     'Look at the score just before a delivery. How many wickets have fallen? How many legal balls are left? In a chase, how fast must the team score?')
rules=[
('Wicket squeeze','The team has lost at least 3 wickets before 60 legal balls, or at least 5 with 60 to 89 balls used. In a chase, the team must also need 4–18 runs per over.','26,860'),
('Setting a target','After at least 90 legal balls, the side batting first has lost 7 wickets or more, or is at least 8 runs behind a pace of 8 per over. For example, after 15 overs, 112 qualifies.','8,092'),
('Chase rate','After at least 48 legal balls, the chasing team needs 9–16 runs per over. This picks up a tough chase even when the final overs are still some way off.','16,309'),
('Close finish','With 24 or fewer legal balls left, the chasing side needs 5–16 runs per over. If the ball already meets a rule above, it keeps that earlier label.','2,124')]
y=169
for head,body,count in rules:
    label(L,y,head,13,ink,True);label(R,y,count+' events',10,teal,True,'right')
    para(L,y+9,R-L-6,body,10,14);line(L,y+47,R);y+=62
h2(432,'A wicket can change the label for the next ball')
para(L,445,R-L,'Sunrisers Hyderabad vs Punjab Kings, 9 April 2023. Punjab were 22/2 after 22 legal balls. Marco Jansen then dismissed Jitesh Sharma. The wicket ball started at 22/2 and counted as ordinary. The next ball started at 22/3 and counted as pressure.',10.7,15)
note(500,'Who gets credit for a pressure wicket?','Later in the same match, Punjab were 63/3 after 52 balls when Mayank Markande dismissed Sam Curran. Three wickets had already fallen, so Markande gets credit for a wicket under pressure.',h=62)
h2(588,'Pressure balls play differently from ordinary balls')
# Preserve the statistics table in the user's selected report PDF.
pressure_summary=[
    ('Ordinary','123,283','9.15','0.32','20.1','35.5'),
    ('Wicket squeeze','26,018','7.08','0.28','12.5','39.1'),
    ('Setting a target','7,692','9.04','0.57','17.6','34.0'),
    ('Chase rate','15,437','9.68','0.42','19.3','28.9'),
    ('Close finish','2,012','9.79','0.40','19.5','27.4'),
    ('All pressure','51,159','8.27','0.37','15.6','34.8')]
positions=[L,290,360,430,506,572]
for i,(x,title) in enumerate(zip(positions,['Situation','Legal balls','Runs / over','Wkts / over','Boundary %','Dot ball %'])):
    label(x,606,title,8,gray,True,'left' if i==0 else 'right')
line(L,611,R)
for row_index,row in enumerate(pressure_summary):
    y=626+row_index*14.5
    total=row_index in (0,5)
    for column,(x,value) in enumerate(zip(positions,row)):
        label(x,y,value,9.2,teal if total and column else ink,total,'left' if column==0 else 'right')
para(L,716,R-L,'Pressure overs score 0.9 fewer runs per over and lose more wickets. Squeezes bring slow scoring and many dots; collapses while setting a target lose wickets fastest. We checked the rules top to bottom and used the first match: 53,385 of 182,217 deliveries (29.3%) are pressure. We chose 8 per over as a fixed first-innings benchmark.',8.6,11.4)
end(2)

# 3 and 4. Same ordering as results and form, with separate evidence and use.
notes={
768:'RR could study how he starts a chase. His ten matches all came in T20 internationals, exactly the minimum.',
37052:'A middle-order option after early wickets. He ranked first in the 2026 test across 94 balls under pressure.',
1699:'RR could study how he attacks after a wicket. His record includes 516 IPL balls under pressure.',
813:'An opener for fast chases. First in the IPL-only test, but 21st under stricter rules and 41st of 68 batters in 2026.',
3374:'A left-hander who could rebuild an innings. All 300 balls he faced under pressure came in internationals.',
2485:'A model for keeping wickets in a chase. He got out four times in 129 balls under pressure, all outside the IPL.',
2756:'A domestic option to rebuild the middle order after early losses. All 255 balls under pressure came in the IPL.',
4260:'RR could study how he lifts the scoring rate in the middle. He faced 491 IPL balls under pressure.',
6288:'An opener who can bat into the middle of a chase. Only 12 of his balls under pressure came when batting first.',
3323:'A left-hander to consider after early wickets. He improved from his usual level, but faced only 14 IPL balls under pressure.',
6683:'A legspinner to look at for middle-over wickets. Check his recent form because his last pressure spell here was in 2024.',
2382:'A seamer who could break a middle-order partnership. He also ranked fifth in the separate 2026 test.',
3298:'Already in RR’s 2026 squad; check release status. His pace could help in the last five overs. The 2026 test covered 136 pressure balls.',
781:'An example of how spin can limit runs in the middle. All 543 of his balls under pressure came in the IPL.',
4373:'Check recent form for the last five overs. He last bowled under pressure here in 2025. He was 21st under stricter rules and 36th in IPL-only play, lowest of the eight selected bowlers who qualified.',
5939:'A seam-bowling all-rounder who could cover the middle overs. He beat similar bowlers in half his pressure matches.',
25048:'A fast option for the middle overs. His last pressure spell here was in 2023, so RR should look at recent footage.',
5979:'RR could study his middle-over spin. All 298 of his balls under pressure came in T20 internationals.',
1566:'A pace option for tough spells, including the last five overs. He bowled 199 of his 209 pressure balls in the IPL.',
4722:'A middle-over spin option with pressure spells in 81 matches. He ranked first of 76 bowlers in the 2026 test over 236 pressure balls.'}
for idx,(data,role) in enumerate([(bat,'Batters'),(bowl,'Bowlers')]):
    isbat=idx==0
    page('Ordered selections',f'{role} under pressure',
         ('Runs and outs count only when the batter was on strike under pressure.' if isbat else 'Runs and wickets count only when the bowler was bowling under pressure.')+' “Beat peers” is the share of pressure matches in which the player did better than others facing similar conditions.')
    hs=['Rank / player','Score','Balls','Games','Runs / '+('outs' if isbat else 'wkts'),'Beat peers']
    pos=[L,259,322,372,429,524]
    for x,t in zip(pos,hs):label(x,162,t,8,gray,True)
    for i,r in enumerate(data.head(10).itertuples()):
        y=173+i*54
        if i%2==0:box(L-4,y-1,R-L+8,53,'#F1F1EC')
        label(L,y+15,f'{r.rank:02d}',9,magenta,True)
        label(L+23,y+15,r.name,10.8,ink,True)
        for x,t in zip(pos[1:],[f'{r.score:.3f}',num(r.n),r.games,f'{r.runs:,} / {r.wickets}',f'{r.positive:.0%}']):label(x,y+15,t,9.4,teal if x==pos[1] else ink,x==pos[1])
        bottom=para(L+23,y+21,R-L-26,notes[r.player_id],8.9,11.8)
        assert bottom<=y+52,(r.name,bottom)
    para(L,721,R-L,('Batting balls include no-balls. Wides are left out.' if isbat else 'Bowling balls include wides and no-balls.')+' The score values runs and wickets together per six balls counted. A higher score is better.',8.4,11)
    end(3+idx)

# 5. Method including an explicit formula, shrinkage and eligible population.
page('Methods','How we scored each player',
     'We count both runs and wickets. If a bowler’s pressure figure (H) is +1, they saved about one extra run of value per six balls compared with similar bowlers.')
entry(170,'1. Check which matches we can use','The pack listed 883 fixtures. Of 867 with ball records, 837 were IPL or T20I matches. We left out revised targets, ties, abandoned or incomplete games, and games where the scores did not match. That left 762 matches (350 IPL and 412 T20I) and 174,442 legal balls.')
entry(257,'2. Give each player credit for their part','A batter earns the runs they hit and loses the wicket value if they get out on strike. For a bowler, subtract runs conceded from the value of wickets taken (caught, bowled, LBW, stumped or hit wicket). Count wides and no-balls against the bowler. Leave out byes and leg-byes.')
entry(358,'3. Find players facing similar conditions','We value a wicket at 8 runs in overs 1–6, 7 in overs 7–15 and 4 in overs 16–20. Compare players by competition, innings, overs, pressure, wickets down (0–2, 3–5 or 6–9), and pace or spin. Leave the player out of their own comparison. Give the broader group’s average the weight of 60 balls so a tiny group cannot set the standard alone.')
entry(464,'4. Compare pressure play with ordinary play','For each ball, subtract what similar players usually achieve. Add the differences separately for pressure (H) and ordinary play (O). For each total, multiply by 6 and divide by the number of balls counted plus 60. This brings small samples closer to zero. H minus O tells us how much the player improved under pressure.')
note(554,'Final score = 0.75 × H + 0.25 × (H − O) − 0.50 × SE','SE measures how uncertain H is across matches. We take half of SE off the score. To qualify, players need 80 balls under pressure over at least 10 matches, plus 80 ordinary balls. This gives 126 batters and 154 bowlers.',h=90)
para(L,669,R-L,'The score gives more weight to beating players in the same situation than to improving from a personal starting point. We rank using the full scores before rounding. For an exact tie, we use the larger pressure sample, then the player’s name in alphabetical order.',10.1,14.5)
end(5)

# 6. Actual validation, reported including unfavorable outcomes.
page('Checking the rankings','Did the order hold up in 2026?',
     'We ranked players using 632 matches from 2022–25. Then we kept the same standards and checked how the players did in 130 separate matches in 2026.')
figure=Figure(figsize=(7.39,3.12),facecolor=paper)
axes=figure.subplots(1,2)
figure.subplots_adjust(left=.09,right=.98,bottom=.22,top=.77,wspace=.31)
for ax,key,title,color in zip(axes,['batters','bowlers'],['Batters','Bowlers'],[magenta,teal]):
    paired=json.loads((out/(key+'_scouting.json')).read_text(encoding='utf-8'))['scatter']
    ranks=pd.DataFrame(paired,columns=['name','earlier','later','later_score'])
    agreement=ranks.earlier.corr(ranks.later)
    assert len(ranks)==stats[key]['paired']
    assert abs(agreement-stats[key]['correlation'])<1e-9
    n=len(ranks)
    ax.set_facecolor(paper)
    ax.plot([1,n],[1,n],color=gray,linewidth=.8,linestyle=(0,(4,4)),alpha=.7)
    ax.scatter(ranks.earlier,ranks.later,s=22,color=color,alpha=.78,edgecolors=paper,linewidths=.4)
    ax.set(xlim=(0,n+1),ylim=(n+1,0),xlabel='2022-25 score rank',ylabel='2026 pressure rank')
    ax.set_title(f'{title} | {n} players\nRank agreement {agreement:.2f}',loc='left',fontsize=10.5,fontweight='bold',color=ink,pad=9)
    ticks=[1,10,20,30,40,n]
    ax.set_xticks(ticks)
    ax.set_yticks(ticks)
    ax.tick_params(labelsize=8,colors=gray,length=0,pad=4)
    ax.xaxis.label.set(color=ink,fontsize=9)
    ax.yaxis.label.set(color=ink,fontsize=9)
    ax.grid(color=light,linewidth=.5)
    ax.set_axisbelow(True)
    for spine in ax.spines.values():
        spine.set_color(light)
chart=io.BytesIO()
figure.savefig(chart,format='png',dpi=240,facecolor=paper)
chart.seek(0)
c.drawImage(ImageReader(chart),L,H-158-225,width=R-L,height=225)
para(L,390,R-L,'Each dot is one player with enough data in both periods. Both axes rank only those players. Left and top mean stronger ranks. The dashed line means the same rank. The 2026 axis uses pressure performance against similar players.',9.4,13)
para(L,435,R-L,'The 2026 test required 20 pressure balls in 4 matches and 20 ordinary balls. Of the earlier top ten who qualified, 4 of 6 batters and 1 of 4 bowlers beat their peers.',9.4,13)
h2(484,'How many players kept their top-ten places?')
for x,t in [(L,'What we changed'),(407,'Batters'),(496,'Bowlers')]:label(x,506,t,9,gray,True)
changes=[('strict','Use stricter rules for pressure'),('drop_best','Remove each player’s best pressure match'),('ipl','Use IPL matches only'),('equal_weight','Give equal weight to beating others and improving'),('lower_wicket','Reduce the value of a wicket by 25%'),('higher_wicket','Increase the value of a wicket by 25%')]
for i,(k,t) in enumerate(changes):
    y=528+i*20;line(L,y-14,R);label(L,y,t,9.4)
    for x,role in [(407,'batters'),(496,'bowlers')]:label(x,y,str(stats[role]['sensitivity'][k])+' / 10',10,teal,True)
para(L,643,R-L,'Rank agreement (Spearman correlation) is 1 for identical orders and near 0 for little connection. The batting ranks carried over poorly. Bowling held up a little better. Pitch, opponents, selection and small samples can all affect the result.',9.4,13)
para(L,694,R-L,'Buttler is fourth overall and first in IPL-only play, yet 21st under stricter rules and 41st of 68 batters on 43 pressure balls in 2026. These conflicts make recent match footage important before any auction decision.',9.4,13,ink)
end(6)

page('Scouting decisions','Who gets the last spot?',
     'The tenth and eleventh players are close in both lists. A small change to how we define pressure or weigh improvement can switch their order.')
entry(170,'Batting   /   Jimmy Neesham or Mohammad Nabi?','Neesham is tenth at 1.1745 and Nabi is eleventh at 1.1322. Both improved by about 2.7 runs per six balls from ordinary play (+2.69 and +2.70). Neesham did better against other batters under pressure (+1.12 vs +1.02), enough to cover his larger deduction. With stricter rules, Nabi ranks 14th and Neesham 16th.')
entry(264,'Bowling   /   Rashid Khan or Mohit Sharma?','Mohit edged Rashid against similar bowlers (+1.270 vs +1.269) and led by 0.2295 points before the uncertainty deduction. The deduction cost Mohit 0.2323 points more, giving Rashid tenth place by 0.0028. Rashid had 81 pressure matches to Mohit’s 22. He also ranked first of 76 bowlers on 236 pressure balls in the separate 2026 test.')
h2(378,'Where did Rajasthan need help?')
para(L,393,R-L,'These are RR’s actual averages against similar IPL players in 2025–26. Each figure counts runs and wickets per six balls under pressure. A positive number favours RR. Team figures use the full average without a 60-ball adjustment.',10.2,14.7)
for x,t in [(L,'Innings phase'),(240,'RR batting'),(413,'RR bowling')]:label(x,454,t,9,gray,True)
rrb=pd.read_csv(out/'batters_rr.csv').set_index('phase'); rro=pd.read_csv(out/'bowlers_rr.csv').set_index('phase')
for i,p in enumerate(['Powerplay','Middle','Death']):
    y=479+24*i;line(L,y-16,R);label(L,y,p,10)
    for x,d in [(240,rrb),(413,rro)]:label(x,y,f'{d.loc[p,"edge_per_six"]:+.2f}   ({int(d.loc[p,"opportunities"])} balls)',9.4)
note(552,'Which footage should RR watch first?','Look at batters finishing an innings and bowlers taking wickets in the middle overs. RR also fell behind with the ball in the last five overs. For players with little recent IPL evidence, watch a current innings or spell in the same role before making a decision.',h=89)
para(L,663,R-L,'We used the Rajasthan Royals Round 1 brief and the supplied IPL and T20I ball, match, team and player records through 1 November 2026. Auction registration, prices and 2027 availability still need checking.',9.4,13.4)
label(L,727,'The project includes the scoring code, full rankings and match-by-match checks.',8.3,gray)
end(7)
page('Player evidence','How did players do on ordinary balls?',
     'H shows runs above or below similar players per six pressure balls. O gives the same measure on ordinary balls. H minus O is the change. The final columns give ranks in two extra tests.')
for block,(df,role) in enumerate([(bat,'BATTERS'),(bowl,'BOWLERS')]):
    top=168+block*241; label(L,top,role,10,magenta,True)
    columns=[L,227,302,353,414,463,521]
    for x,title in zip(columns,['Rank / player','Usual balls','H','O','H − O','Strict¹','Drop²']):label(x,top+22,title,8,gray,True)
    for i,r in enumerate(df.head(10).itertuples()):
        y=top+42+i*18.6
        if i%2==0:box(L-3,y-12,R-L+6,18.5,'#F1F1EC')
        vals=[f'{r.rank:02d}   {r.name}',f'{int(r.ordinary_n):,}',fmt(r.peer),fmt(r.usual),fmt(r.uplift),
              '—' if pd.isna(r.strict_rank) else str(int(r.strict_rank)),'—' if pd.isna(r.drop_best_rank) else str(int(r.drop_best_rank))]
        for j,(x,v) in enumerate(zip(columns,vals)):label(x,y,v,8.7,ink,j==0)
para(L,651,R-L,'¹ Strict raises each wicket-squeeze limit by one. When batting first, the side must be 12 runs behind the eight-per-over pace or lose 8 wickets late. In a chase, the side must need 10–15 per over after 48 balls, or 6–15 with at most 18 balls left. A dash means too few qualifying balls or matches.',9,12.7)
para(L,707,R-L,'² Drop removes each player’s best match against peers under pressure. We keep the same comparison standard and rank players who still qualify. Pages 3 and 4 give the final order.',9,12.7)
end(8)

# 9-10. Independent scoring experiments; final selections remain unchanged.
methods=[('original','Original score'),('pressure_only_60','Pressure only; keep 60'),
         ('learned_with_improvement','Learned shrinkage + improvement'),
         ('learned_pressure_only','Learned shrinkage; pressure only'),
         ('learned_lower_bound','Learned shrinkage; cautious score')]
def result(role, method, year=2026):
    return experiments[(experiments.role==role)&(experiments.method==method)&(experiments.test_year==year)].iloc[0]
def decimal(value):
    return 'No rank' if pd.isna(value) else f'{value:.3f}'
page('Score audit / 3 Dec 2026','Did a different score help?',
     'We reran the original analysis and reproduced both 2026 results exactly. Then we changed only the final score. The pressure rules, peer groups and player eligibility stayed the same.')
note(164,'Decision: keep the submitted order as a scouting watchlist',
     'No alternative showed enough repeatable evidence to replace the order on pages 3 and 4. Bowling had promising gains. Batting remained close to zero in the 2026 test.',h=76)
for x,t in [(L,'Score tested'),(365,'Batters'),(443,'Bowlers'),(R,'Beat peers*')]:
    label(x,263,t,8.7,gray,True,'right' if x==R else 'left')
for i,(method,name) in enumerate(methods):
    y=287+i*23;line(L,y-15,R)
    a,b=result('batters',method),result('bowlers',method)
    label(L,y,name,9.0,ink,i==0)
    label(365,y,decimal(a.correlation),10,magenta,True)
    label(443,y,decimal(b.correlation),10,teal,True)
    label(R,y,f'{int(a.positive_top10)}/{int(a.testable_top10)} | {int(b.positive_top10)}/{int(b.testable_top10)}',9.0,ink,False,'right')
para(L,391,R-L,'Rank agreement: 0 means little connection; 1 means the same order. Every version uses the same 49 batters and 44 bowlers. *Among its earlier top ten who qualified in 2026; batters | bowlers. Untested players are not counted as successes or failures.',9,12.5)

figure=Figure(figsize=(7.39,2.7),facecolor=paper)
axes=figure.subplots(1,2)
figure.subplots_adjust(left=.23,right=.98,bottom=.25,top=.80,wspace=.35)
plot_labels=['Pressure; 60','Learned + uplift','Learned pressure','Cautious learned']
for ax,role,title,color in zip(axes,['batters','bowlers'],['Batters','Bowlers'],[magenta,teal]):
    rows=[result(role,m) for m,_ in methods[1:]]
    values=[r.delta for r in rows]
    errors=[[r.delta-r.delta_low for r in rows],[r.delta_high-r.delta for r in rows]]
    ax.set_facecolor(paper)
    ax.axvline(0,color=gray,linewidth=.8,linestyle='--')
    ax.errorbar(values,range(4),xerr=errors,fmt='o',color=color,elinewidth=1.7,capsize=3,markersize=4)
    ax.set_yticks(range(4),plot_labels if role=='batters' else ['']*4)
    ax.set_ylim(3.6,-.6)
    ax.set_xlim(-.30,.25)
    ax.set_xticks([-.2,0,.2],['-0.2','0','+0.2'])
    ax.set_title(title,loc='left',color=ink,fontsize=11,fontweight='bold')
    ax.set_xlabel('Change from original',fontsize=9,color=ink)
    ax.tick_params(labelsize=8.4,length=0,colors=gray)
    for spine in ax.spines.values():spine.set_color(light)
chart=io.BytesIO();figure.savefig(chart,format='png',dpi=240,facecolor=paper);chart.seek(0)
c.drawImage(ImageReader(chart),L,H-444-194,width=R-L,height=194)
para(L,642,R-L,'Dots show the change in 2026 rank agreement. Lines show 95% ranges from 10,000 paired player resamples. All cross zero: each apparent gain or loss could be noise. These ranges hold the fitted model fixed.',9.3,13)
best=result('bowlers','learned_lower_bound')
para(L,698,R-L,f'The largest 2026 bowling gain was {best.delta:+.3f}, with a range from {best.delta_low:+.3f} to {best.delta_high:+.3f}. This does not prove the original score is best; it means the replacement is not yet established.',9.3,13,ink)
end(9)

page('Score audit / earlier seasons','What held up across seasons?',
     'Before each test year, we used only earlier seasons to learn the peer standards and shrinkage. Shrinkage pulls uncertain player estimates towards zero; stronger shrinkage gives small samples less influence.')
label(L,177,'SCORE TESTED',8,gray,True)
for x,t in zip([302,350,398,460,508,556],['BAT 24','BAT 25','BAT 26','BOWL 24','BOWL 25','BOWL 26']):label(x,177,t,7.4,gray,True,'right')
short=['Original','Pressure only; 60','Learned + improvement','Learned pressure only','Learned cautious score']
for i,((method,_),name) in enumerate(zip(methods,short)):
    y=201+i*24;line(L,y-15,R);label(L,y,name,9,ink,i==0)
    for x,(role,year) in zip([302,350,398,460,508,556],[(r,y) for r in ['batters','bowlers'] for y in [2024,2025,2026]]):
        label(x,y,decimal(result(role,method,year).correlation),8.7,magenta if role=='batters' else teal,False,'right')
para(L,309,R-L,'Paired players: batters 38 / 46 / 49; bowlers 49 / 63 / 44. Training began in 2022. “No rank” means the earlier bowling data could not separate player skill from match noise: the model gave every player the same pressure estimate.',9,12.6)

h2(370,'What changed, and what did not?')
entry(393,'A promising bowling result, with limits',
      'Learned pressure-only scoring improved 2025 agreement from -0.012 to 0.127. Its improvement range stayed above zero even after allowing for four comparisons. But the 2026 range crossed zero, and the 2024 model could not rank players.')
entry(477,'We did not confirm a fixed shrinkage value',
      f'The earlier-only fit used about {priors["batters_2026"]["pressure"]["k"]:.0f} extra balls for batters and {priors["bowlers_2026"]["pressure"]["k"]:.0f} for bowlers in the 2026 test. These differ from the quoted 345 / 884. The exact estimator matters. No 2026 outcomes were used to fit these values.')
entry(561,'Why we kept the order',
      'Before running this audit, we required gains in all three tests, a positive adjusted player-resample range in 2026, a positive match-resample range, and a gain with the raw outcome. No alternative passed. This is a conservative decision rule, not proof that all methods are equal.')
para(L,650,R-L,'Limits: 2026 had already been examined, so this is exploratory. Player resamples assume independent players. Shared-match resamples check match dependence but hold training and peer estimates fixed. Neither captures every source of uncertainty. More testable top-ten players is better coverage, not proof of better scouting.',9,12.6)
para(L,716,R-L,'Full formulas, both resampling checks, all alternative orders and repeat instructions are in project/experiments. Treat personal improvement as descriptive evidence; this data does not establish a stable clutch trait.',8.7,12)
end(10)
c.save()
