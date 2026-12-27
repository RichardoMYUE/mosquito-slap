import json,os,numpy as np,sys; from scipy.io import wavfile; D=os.path.dirname(os.path.abspath(__file__)); SR=44100; L=json.load(open(D+'/wav/log.json')); W={k:wavfile.read(f'{D}/wav/{k}.wav')[1].astype(float)/32767 for k in('first','rest','buzz')}; W={k:(v if v.ndim==2 else np.stack([v,v],1)) for k,v in W.items()}
end=max(l['t'] for l in L)+2; N=int(end*SR); out=np.zeros((N,2)); hum=np.zeros((N,2)); stops={l['stop']:l['t'] for l in L if 'stop' in l}
for l in L:
    if 'buf' not in l: continue
    b=W[l['buf']]; i0=int(l['t']*SR)
    if l['loop']:
        n1=int(stops.get(l['id'],end)*SR); g=np.zeros(N); r=np.ones(N); cg=l['gain']; k=[(q['t'],q['g']) for q in L if q.get('id')==l['id'] and 'g' in q]; rr=[(q['t'],q['r']) for q in L if q.get('id')==l['id'] and 'r' in q]
        for a,v in k: g[int(a*SR):]=v
        for a,v in rr: r[int(a*SR):]=v
        pos=np.cumsum(r[i0:n1])/SR%2.0; idx=((l['off']+pos)*SR).astype(int); hum[i0:n1]+=b[idx]*g[i0:n1,None]
    else:
        n=int(l['dur']*SR/l['rate']); idx=(l['off']*SR+np.arange(n)*l['rate']).astype(int); s=b[np.minimum(idx,len(b)-1)]*l['gain']; e=int(stops.get(l['id'],1e9)*SR); n=min(n,N-i0,max(0,e-i0)); out[i0:i0+n]+=s[:n]
M=(out+hum)*1.12; wavfile.write(D+'/wav/mix.wav',SR,(np.clip(M,-1,1)*32767).astype(np.int16)); pk=np.abs(M).max(1); print('峰值 %.2f  超过 1 的样本 %.4f%%  嗡嗡峰值 %.2f'%(pk.max(),(pk>1).mean()*100,np.abs(hum).max()*1.12))
c=[l['t'] for l in L if 'mark' in l]
if c:
    c=c[0]; print('拍中前后每 0.1 秒的响度(dB):',' '.join('%d'%(20*np.log10(np.sqrt((M[int((c+k*.1)*SR):int((c+k*.1+.1)*SR)]**2).mean())+1e-6)) for k in range(-6,16)))
