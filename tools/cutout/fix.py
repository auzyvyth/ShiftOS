import sys, numpy as np
from PIL import Image, ImageFilter, ImageEnhance
from scipy import ndimage as nd
src,mbin,out=sys.argv[1:4]
im=Image.open(src).convert('RGB'); W,H=im.size
m=np.fromfile(mbin,dtype=np.float32).reshape(1024,1024); m=(m-m.min())/(m.max()-m.min()+1e-9)
a=np.asarray(Image.fromarray((m*255).astype(np.uint8)).resize((W,H),Image.BICUBIC)).astype(np.float32)/255
# 1) holes: anything enclosed by the car becomes car
solid=nd.binary_fill_holes(a>0.5)
a=np.where(solid&(a<=0.5),1.0,a)
# 2) harden the soft edge: below .45 gone, above .7 solid, smooth between (2px feather kept)
t=np.clip((a-0.45)/0.25,0,1); a=t*t*(3-2*t)
# anything the SOLID car encloses is car (glass seen through to a pale wall reads half see-through)
a=np.where(nd.binary_fill_holes(a>0.9),1.0,a)
# keep only the biggest SOLID piece plus its soft edge (a faint bridge must not attach a building)
lab,n=nd.label(a>0.5)
if n>1:
    sizes=nd.sum(np.ones_like(a),lab,range(1,n+1)); keep=1+int(np.argmax(sizes))
    near=nd.binary_dilation(lab==keep,iterations=4); a=np.where(near,a,0)
A=Image.fromarray((a*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8))
o=im.copy(); o.putalpha(A); o.save(out)
