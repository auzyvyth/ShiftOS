import json,numpy as np,matplotlib;matplotlib.use('Agg');import matplotlib.pyplot as plt
from scipy import signal
import pyloudnorm as pyln
SR=48000;x=np.load('mix.npy').astype(np.float64);D=json.load(open('cues.json'));C=D['cues'];S=D['sect']
m=x.mean(1);N=len(m);t=np.arange(N)/SR
# short-term loudness (3s window, 0.25 hop) + momentary RMS
meter=pyln.Meter(SR,block_size=0.4)
hop=int(.1*SR);win=int(.4*SR);ts=[];lm=[]
for i in range(0,N-win,hop):
    seg=x[i:i+win]
    try: l=meter.integrated_loudness(seg)
    except Exception: l=-70
    ts.append((i+win/2)/SR);lm.append(max(l,-60))
fig,ax=plt.subplots(3,1,figsize=(22,13),gridspec_kw={'height_ratios':[1,1.6,1]})
ax[0].plot(ts,lm,lw=1.2);ax[0].set_ylabel('momentary LUFS');ax[0].set_ylim(-45,-5);ax[0].grid(alpha=.3)
f,tt,Sx=signal.spectrogram(m,SR,nperseg=2048,noverlap=1536)
ax[1].pcolormesh(tt,f,10*np.log10(Sx+1e-12),shading='auto',vmin=-120,vmax=-40,cmap='magma');ax[1].set_yscale('symlog',linthresh=200);ax[1].set_ylim(30,20000);ax[1].set_ylabel('Hz')
col={'tap':'c','key':'c','bubble':'y','flood':'y','pop':'lime','stamp':'r','hit':'w','final':'w','chapter':'orange','zoomin':'m','zoomout':'m','comment':'b','whoosh':'g','line':'g'}
for c in C:
    for a in ax[:2]: a.axvline(c['t'],color=col.get(c['type'],'grey'),lw=.6,alpha=.7)
for k,v in S.items():
    if isinstance(v,list):
        for q in v: ax[0].axvline(q,color='k',lw=1.5)
    elif k not in('beat',): ax[0].axvline(v,color='k',lw=1.5);ax[0].text(v,-7,k,fontsize=9)
# onsets (spectral flux) vs cues
f2,t2,Z=signal.stft(m,SR,nperseg=1024,noverlap=768);mag=np.abs(Z);flux=np.maximum(0,np.diff(mag,axis=1)).sum(0);flux/=flux.max()
ax[2].plot(t2[1:],flux,lw=.7);ax[2].set_ylabel('onset flux')
for c in C: ax[2].axvline(c['t'],color=col.get(c['type'],'grey'),lw=.6,alpha=.6)
for a in ax: a.set_xlim(0,S['end']);a.set_xticks(np.arange(0,S['end']+1,2))
plt.tight_layout();plt.savefig('audio_overview.png',dpi=70)
# zoom plots on key moments
fig,ax=plt.subplots(2,3,figsize=(22,8))
for a,(t0,t1,name) in zip(ax.flat,[(0,3.6,'hook'),(3.1,9.7,'problem'),(9.5,15.5,'turn+reveal'),(15.5,22.5,'ch1 groove'),(33,37.5,'typing/taps'),(62.5,69.6,'cta+final')]):
    i0,i1=int(t0*SR),int(t1*SR);f,tt,Sx=signal.spectrogram(m[i0:i1],SR,nperseg=1024,noverlap=896)
    a.pcolormesh(tt+t0,f,10*np.log10(Sx+1e-12),shading='auto',vmin=-120,vmax=-40,cmap='magma');a.set_yscale('symlog',linthresh=200);a.set_ylim(30,20000);a.set_title(name)
    for c in C:
        if t0<=c['t']<=t1:a.axvline(c['t'],color=col.get(c['type'],'grey'),lw=.8,alpha=.8)
plt.tight_layout();plt.savefig('audio_zoom.png',dpi=65)
# spectrum balance (long-term average, 1/3 octave), mono compat, crest
f,P=signal.welch(m,SR,nperseg=8192);bands=[(20,60,'sub'),(60,250,'bass'),(250,2000,'mids'),(2000,6000,'presence'),(6000,20000,'air')]
tot=P.sum();print('band energy %:',{n:round(100*P[(f>=a)&(f<b)].sum()/tot,1) for a,b,n in bands})
L,Rr=x[:,0],x[:,1];print('LR correlation',round(np.corrcoef(L,Rr)[0,1],3),'mono-sum loss dB',round(10*np.log10(((L+Rr)/2).var()/((L.var()+Rr.var())/2)),2))
print('crest dB',round(20*np.log10(np.abs(m).max()/m.std()),1))
for name,(a,b) in {'hook':(0,S['prob']),'problem':(S['prob'],S['turn']),'turn':(S['turn'],S['reveal']),'ch1':(S['ch'][0],S['ch'][1]),'ch2':(S['ch'][1],S['ch'][2]),'ch3':(S['ch'][2],S['cta']),'cta':(S['cta'],S['logo']),'final':(S['logo'],S['end'])}.items():
    seg=x[int(a*SR):int(b*SR)];print(f'{name:8s} LUFS {pyln.Meter(SR).integrated_loudness(seg):6.1f}')
# discontinuity check: sample-to-sample jumps far above local level
d=np.abs(np.diff(m));thr=np.percentile(d,99.99);print('max jump',round(d.max(),4),'99.99pct',round(thr,4))
# alignment check: nearest onset peak to each transient cue
pk,_=signal.find_peaks(flux,height=.06,distance=3);pt=t2[1:][pk]
errs=[]
for c in C:
    if c['type'] in('tap','key','bubble','pop','stamp','hit','final','comment'):
        j=np.argmin(np.abs(pt-c['t']));errs.append((c['type'],round(c['t'],3),round((pt[j]-c['t'])*1000)))
print('onset-vs-cue ms (type,t,err):',errs)
