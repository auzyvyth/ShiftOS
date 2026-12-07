import sys, numpy as np
from PIL import Image
im=Image.open(sys.argv[1]).convert('RGB').resize((1024,1024),Image.BILINEAR)
a=np.asarray(im).astype(np.float32); m=max(1.0,a.max())
x=(a/m-0.5).transpose(2,0,1).copy(); x.tofile(sys.argv[2])
