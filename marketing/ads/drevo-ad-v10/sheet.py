import sys,os
from PIL import Image,ImageDraw
d=sys.argv[1];labels=sys.argv[2].split(',');cols=int(sys.argv[3]) if len(sys.argv)>3 else 7;w=270
fs=sorted(f for f in os.listdir(d) if f.endswith('.png'));h=480
S=Image.new('RGB',(cols*w,((len(fs)+cols-1)//cols)*(h+16)),'white');dr=ImageDraw.Draw(S)
for i,f in enumerate(fs):
  im=Image.open(os.path.join(d,f)).convert('RGB').resize((w,h));x,y=(i%cols)*w,(i//cols)*(h+16);S.paste(im,(x,y+16));dr.text((x+3,y+2),labels[i],fill='black')
S.save(d+'.png')
