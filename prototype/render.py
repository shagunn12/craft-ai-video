"""Render the prototype from real ElevenLabs character timestamps (no network calls)."""
from pathlib import Path
import sys, json, math, re, subprocess
sys.path.insert(0,str(Path(__file__).parent/'vendor'))
import imageio_ffmpeg
from PIL import Image, ImageDraw, ImageFont
ROOT=Path(__file__).parent
OUT=ROOT/'output'
W,H,FPS=1080,1920,30
BG='#F6F2E9'; INK='#183C42'; MUTED='#667B7C'; ORANGE='#D95635'; AQUA='#75C9CD'; BLUE='#258B9D'; LINE='#DFE4DE'
fonts={}
def font(size,bold=False,serif=False):
 key=(size,bold,serif)
 if key not in fonts:
  name=('Georgia Bold.ttf' if bold else 'Georgia.ttf') if serif else ('Arial Bold.ttf' if bold else 'Arial.ttf')
  fonts[key]=ImageFont.truetype('/System/Library/Fonts/Supplemental/'+name,size)
 return fonts[key]
def text(d,pos,s,size=30,fill=INK,bold=False,serif=False,anchor=None):
 d.text(pos,s,font=font(size,bold,serif),fill=fill,anchor=anchor)
def ease(x):
 x=max(0,min(1,x)); return x*x*(3-2*x)
def molecule(d,x,y,r=15,color=BLUE):
 d.ellipse((x-r,y-r,x+r,y+r),fill=color)
 d.ellipse((x-r*.3,y-r*.6,x+r*.2,y-r*.1),fill='#BFE8E7')
def arrow(d,x,y,xx,yy,color=ORANGE,width=5):
 d.line((x,y,xx,yy),fill=color,width=width)
 a=math.atan2(yy-y,xx-x)
 d.polygon([(xx,yy),(xx-18*math.cos(a-.5),yy-18*math.sin(a-.5)),(xx-18*math.cos(a+.5),yy-18*math.sin(a+.5))],fill=color)
def puddle(d,t,shrink=0):
 d.rounded_rectangle((88,625,992,1340),radius=42,fill='#E9ECE4')
 # Architectural paving lines keep the diagram grounded.
 for y in [880,1040,1200]: d.line((90,y,990,y),fill='#D2D9D0',width=3)
 for x in [230,540,850]: d.line((x,625,x,1340),fill='#D2D9D0',width=3)
 d.ellipse((190,881,890,1161),outline='#9CABA4',width=4)
 rx=350*(1-.48*shrink); ry=140*(1-.48*shrink)
 d.ellipse((540-rx,1021-ry,540+rx,1021+ry),fill=AQUA,outline=BLUE,width=5)
 for i in range(3):
  rr=35+((t*17+i*39)%130)
  d.arc((540-rr*1.7,1021-rr*.5,540+rr*1.7,1021+rr*.5),195,335,fill='#BCE3DE',width=4)
 # Sun icon.
 d.ellipse((775,685,863,773),fill='#E8AC4A')
 for a in range(0,360,45):
  r=math.radians(a);d.line((819+58*math.cos(r),729+58*math.sin(r),819+76*math.cos(r),729+76*math.sin(r)),fill='#E8AC4A',width=5)
 if shrink:
  for i in range(8):
   p=(t*.32+i*.17)%1
   x=330+i*58+math.sin(p*5+i)*16;y=952-p*240
   molecule(d,x,y,7+4*(1-p),BLUE)
  text(d,(130,1240),'Earlier water level',28,MUTED)
  d.line((395,1257,850,1165),fill=MUTED,width=2)
 else:
  text(d,(540,1220),'A puddle on sealed ground',30,INK,anchor='mm')
def surface(d,t,local,escape_at,vapour_at):
 d.rounded_rectangle((88,625,992,1340),radius=42,fill='#E7EEEA')
 d.rounded_rectangle((89,960,991,1339),radius=40,fill='#B4DDD7')
 d.rectangle((89,960,991,1030),fill='#B4DDD7')
 points=[(x,960+math.sin(x/65+t*2)*6) for x in range(90,993,4)]
 d.line(points,fill=BLUE,width=5)
 text(d,(130,684),'AIR',26,MUTED,True)
 text(d,(130,1268),'LIQUID WATER',26,INK,True)
 for i in range(28):
  x=140+(i%7)*130+math.sin(t*2+i*2)*14
  y=1030+(i//7)*58+math.cos(t*2.4+i)*12
  molecule(d,x,y,13)
 if local>escape_at:
  for i in range(6):
   p=max(0,(local-escape_at-i*.56))
   if p==0:continue
   travel=(p%4)/4
   x=300+i*93+math.sin(travel*4+i)*22;y=1020-travel*310
   molecule(d,x,y,14,ORANGE)
  arrow(d,811,960,811,810)
  text(d,(790,770),'escape',28,ORANGE,True,anchor='mm')
 if local>vapour_at:
  text(d,(390,816),'WATER VAPOUR',25,INK,True,anchor='mm')
def takeaway(d,t):
 d.rounded_rectangle((88,625,992,1340),radius=42,fill='#E7EEEA')
 for i in range(12):molecule(d,210+(i%4)*44+math.sin(t+i)*3,960+(i//4)*43+math.cos(t+i)*3,13)
 for i in range(9):molecule(d,680+(i%3)*85+math.sin(t+i)*13,818+(i//3)*105+math.cos(t+i)*12,13,ORANGE)
 arrow(d,435,1007,604,1007)
 text(d,(280,1165),'LIQUID',29,INK,True,anchor='mm')
 text(d,(766,1165),'VAPOUR',29,INK,True,anchor='mm')
 text(d,(540,1275),'Same water. A different form.',32,INK,anchor='mm')
def load(gender):
 data=json.loads((OUT/(gender+'-alignment.json')).read_text())
 a=data.get('normalized_alignment') or data['alignment'];s=''.join(a['characters'])
 starts=a['character_start_times_seconds'];ends=a['character_end_times_seconds']
 words=[{'text':m.group(),'start':starts[m.start()],'end':ends[m.end()-1]} for m in re.finditer(r'\S+',s)]
 groups=[];group=[]
 for word in words:
  if group and (len(' '.join(w['text'] for w in group))+len(word['text'])+1>31 or len(group)>=6):groups.append(group);group=[]
  group.append(word)
  if word['text'][-1] in '.?!':groups.append(group);group=[]
 if group:groups.append(group)
 def cue(phrase):
  i=s.lower().index(phrase.lower());return starts[i]
 scenes=[0,cue('Its molecules'),cue('As more molecules'),cue('The water is still')]
 return groups,scenes,ends[-1]+.65,{'escape':cue('Some escape')-scenes[1],'vapour':cue('water vapour')-scenes[1]}

def draw(t,groups,scenes,duration,cues):
 im=Image.new('RGB',(W,H),BG);d=ImageDraw.Draw(im)
 d.ellipse((72,88,98,114),fill=ORANGE)
 text(d,(116,82),'craft',38,INK,True)
 text(d,(218,91),'AI VIDEO',21,MUTED,True)
 text(d,(1008,100),'EVERYDAY SCIENCE',23,MUTED,True,anchor='rm')
 d.line((72,153,1008,153),fill='#D7DDD5',width=2)
 idx=max(i for i,v in enumerate(scenes) if t>=v)
 local=t-scenes[idx]
 labels=['A SMALL QUESTION','LOOK A LITTLE CLOSER','THE BIG PICTURE','NOW YOU KNOW']
 titles=[['Where does','a puddle go?'],['Small molecules.','Constant motion.'],['Little by little,','the puddle shrinks.'],['It didn’t vanish.','It evaporated.']]
 text(d,(76,214),f'0{idx+1}  /  {labels[idx]}',25,ORANGE,True)
 for j,line in enumerate(titles[idx]):
  size=85 if len(line)>17 else 96
  text(d,(72,290+j*119),line,size,INK,True,True)
 subtitles=['The everyday magic of evaporation.','From the water surface into the air.','Fewer molecules remain in the liquid.','Liquid water becomes water vapour.']
 text(d,(76,548),subtitles[idx],31,MUTED)
 if idx==0:puddle(d,t)
 elif idx==1:surface(d,t,local,cues['escape'],cues['vapour'])
 elif idx==2:puddle(d,t,ease(local/3))
 else:takeaway(d,t)
 # Captions use actual speech timestamps; active word is highlighted.
 current=next((g for i,g in enumerate(groups) if g[0]['start']<=t<(groups[i+1][0]['start'] if i+1<len(groups) else duration)),None)
 if current:
  lines=[[]]
  for w in current:
   trial=' '.join(x['text'] for x in lines[-1]+[w])
   if d.textlength(trial,font=font(49,True))>820:lines.append([])
   lines[-1].append(w)
  caption_width=max(d.textlength(' '.join(w['text'] for w in line),font=font(49,True)) for line in lines)+64
  caption_height=100+(len(lines)-1)*68
  d.rounded_rectangle(((W-caption_width)/2,1610-caption_height/2,(W+caption_width)/2,1610+caption_height/2),radius=22,fill=INK)
  y=1610-(len(lines)-1)*34
  for line in lines:
   widths=[d.textlength(w['text'],font=font(49,True)) for w in line];space=d.textlength(' ',font=font(49,True))
   x=(W-sum(widths)-space*(len(line)-1))/2
   for w,ww in zip(line,widths):
    active=w['start']<=t<=w['end']
    if active:d.rounded_rectangle((x-6,y-35,x+ww+6,y+29),radius=9,fill='#F0B96C')
    text(d,(x,y-3),w['text'],49,INK if active else '#FFFFFF',True,anchor='lm')
    x+=ww+space
   y+=68
 text(d,(72,1794),'A LITTLE CURIOSITY. A CLEARER WORLD.',22,MUTED,True)
 text(d,(1008,1794),f'{min(int(t),int(duration)):02d} / {int(duration):02d}',22,MUTED,anchor='ra')
 d.rounded_rectangle((72,1850,1008,1858),radius=4,fill='#DCE2D9')
 d.rounded_rectangle((72,1850,72+max(8,936*t/duration),1858),radius=4,fill=ORANGE)
 return im

def main(gender):
 groups,scenes,duration,cues=load(gender)
 ff=imageio_ffmpeg.get_ffmpeg_exe()
 output=OUT/('puddle-'+gender+'-v2.mp4')
 frames=math.ceil(duration*FPS)
 cmd=[ff,'-y','-loglevel','error','-f','rawvideo','-vcodec','rawvideo','-pix_fmt','rgb24','-s','1080x1920','-r',str(FPS),'-i','-','-i',str(OUT/(gender+'.mp3')),'-c:v','libx264','-preset','fast','-crf','20','-pix_fmt','yuv420p','-c:a','aac','-b:a','192k','-af','apad','-t',str(frames/FPS),'-movflags','+faststart',str(output)]
 with (OUT/(gender+'-render.log')).open('w') as log:
  p=subprocess.Popen(cmd,stdin=subprocess.PIPE,stderr=log)
  for n in range(frames):
   im=draw(n/FPS,groups,scenes,duration,cues)
   p.stdin.write(im.tobytes())
   if n%150==0:print(gender,n,'/',frames,flush=True)
  p.stdin.close()
  if p.wait():raise RuntimeError('Encoding failed; see render log')
 # Export SRT alongside the burned-in captions.
 def tc(t):
  ms=round(t*1000);return f'{ms//3600000:02d}:{ms//60000%60:02d}:{ms//1000%60:02d},{ms%1000:03d}'
 (OUT/(gender+'.srt')).write_text('\n\n'.join(f"{i+1}\n{tc(g[0]['start'])} --> {tc(g[-1]['end'])}\n"+' '.join(w['text'] for w in g) for i,g in enumerate(groups))+'\n')
 (OUT/(gender+'-timeline.json')).write_text(json.dumps({'duration':frames/FPS,'scene_starts':scenes,'captions':groups},indent=2))
 draw(scenes[1]+4,groups,scenes,duration,cues).save(OUT/(gender+'-poster.jpg'))
 print('Created',output,'duration',frames/FPS,flush=True)
if __name__=='__main__':
 for gender in sys.argv[1:] or ['male','female']:
  if (OUT/(gender+'.mp3')).exists():main(gender)
