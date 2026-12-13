import json,numpy as np
from scipy import signal
import pyloudnorm as pyln
SR=48000;x=np.load('mix.npy').astype(np.float64);D=json.load(open('cues.json'));C=D['cues'];S=D['sect']
m=x.mean(1)
f,P=signal.welch(m,SR,nperseg=8192);tot=P.sum()
print('bands %',{n:round(100*P[(f>=a)&(f<b)].sum()/tot,1) for a,b,n in [(20,60,'sub'),(60,250,'bass'),(250,2000,'mids'),(2000,6000,'pres'),(6000,20000,'air')]})
# phone speaker model: 4th-order HP 350 Hz, LP 14k, +4 dB bump at 2.5k, mono
ph=signal.sosfilt(signal.butter(4,350/(SR/2),'high',output='sos'),m);ph=signal.sosfilt(signal.butter(2,14000/(SR/2),'low',output='sos'),ph)
ph=ph+.6*signal.sosfilt(signal.butter(2,[1800/(SR/2),3500/(SR/2)],'band',output='sos'),ph)
M=pyln.Meter(SR)
secs={'hook':(0,S['prob']),'problem':(S['prob'],S['turn']),'turn':(S['turn'],S['reveal']),'ch1':(S['ch'][0],S['ch'][1]),'ch2':(S['ch'][1],S['ch'][2]),'ch3':(S['ch'][2],S['cta']),'cta':(S['cta'],S['logo']),'final':(S['logo'],S['end'])}
Lp=M.integrated_loudness(np.stack([ph,ph],1))
print('full LUFS / phone LUFS (rel to phone whole):')
for k,(a,b) in secs.items():
    i,j=int(a*SR),int(b*SR);print(f'  {k:8s} {M.integrated_loudness(x[i:j]):6.1f}   phone {M.integrated_loudness(np.stack([ph[i:j]]*2,1))-Lp:+5.1f}')
st=np.load('stems.npy').astype(np.float64).mean(2) if True else None
mus,sfx,wet=st
def rms(v,a,b): s=v[int(a*SR):int(b*SR)];return 20*np.log10(np.sqrt((s**2).mean())+1e-9)
# prominence of each SFX cue: SFX peak-window (60 ms) vs music in same window, both in 1-8k band (where clicks live)
bp=lambda v:signal.sosfilt(signal.butter(2,[800/(SR/2),8000/(SR/2)],'band',output='sos'),v)
mb,sb=bp(mus),bp(sfx)
out={}
for c in C:
    a=c['t'];d=rms(sb,a,a+.06)-rms(mb,a,a+.06);out.setdefault(c['type'],[]).append(round(d,1))
print('SFX over music (dB, 0.8-8k, 60ms) per type: ',{k:(min(v),round(float(np.median(v)),1),max(v)) for k,v in out.items()})
L,R=x[:,0],x[:,1];print('LR corr',round(np.corrcoef(L,R)[0,1],3))
