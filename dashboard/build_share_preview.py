"""Draw the dashboard's social preview from its branding and verified coverage."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from matplotlib import get_data_path

root = Path(__file__).resolve().parent
fonts = Path(get_data_path())/'fonts'/'ttf'
def font(size, bold=False):
    return ImageFont.truetype(str(fonts/('DejaVuSans-Bold.ttf' if bold else 'DejaVuSans.ttf')), size)

img=Image.new('RGB',(1200,630),'#0a101d')
d=ImageDraw.Draw(img)
pink='#f58bb5'; teal='#78d7c5'; ink='#f3f4f8'; muted='#afbdcf'
d.rounded_rectangle((42,35,1158,595),radius=26,fill='#111c2e',outline='#34435b',width=2)
d.rectangle((74,67,112,73),fill=pink)
d.text((130,55),'SUPERR SELECTOR  /  SEASON 2',font=font(24,True),fill=ink)
d.text((74,124),'Who delivers',font=font(67,True),fill=ink)
d.text((74,204),'under pressure?',font=font(67,True),fill=pink)
d.text((77,302),'Rajasthan Royals • IPL 2027 scouting',font=font(29),fill=ink)
d.text((77,348),'Compare players. Check the evidence.',font=font(25),fill=muted)
for x,n,label in [(78,'762','T20 matches'),(433,'280','eligible players'),(789,'20','scouting picks')]:
    d.rounded_rectangle((x,416,x+331,519),radius=12,fill='#19283d')
    d.text((x+20,430),n,font=font(36,True),fill=teal)
    d.text((x+20,477),label,font=font(18),fill=ink)
d.text((78,550),'OM GUPTA',font=font(18,True),fill=ink)
d.text((780,550),'Student scouting project',font=font(18),fill=muted)
img.save(root/'src'/'share-preview.png',optimize=True)
print('Saved 1200 x 630 social preview.')
