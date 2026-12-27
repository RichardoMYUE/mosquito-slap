# 查每个零件的破口（只被一个三角面用到的边）和翻面的三角面
import json,numpy as np
from collections import Counter
J=json.load(open('out/bake/models.json',encoding='utf8')); nv=J['verts']; vb=np.frombuffer(open('out/bake/models.vb','rb').read(),'u1').reshape(nv,24); P=vb[:,0:8].copy().view('<i2').reshape(nv,4)[:,:3]/4000.; N=vb[:,8:12].copy().view('i1')[:,:3]/127.; I=np.frombuffer(open('out/bake/models.ib','rb').read(),'<u2').reshape(-1,3)
for p in J['parts']:
    a=p['i']; t=I[a//3:(a+p['c'])//3]; key={}; w=np.array([[key.setdefault(tuple(np.round(P[v]*4000).astype(int)),len(key)) for v in r] for r in t]); t=t[(w[:,0]!=w[:,1])&(w[:,1]!=w[:,2])&(w[:,0]!=w[:,2])]; w=w[(w[:,0]!=w[:,1])&(w[:,1]!=w[:,2])&(w[:,0]!=w[:,2])]
    c=Counter(); [c.update([tuple(sorted((r[k],r[(k+1)%3]))) for k in range(3)]) for r in w.tolist()]; open_=sum(1 for v in c.values() if v==1); multi=sum(1 for v in c.values() if v>2)
    fn=np.cross(P[t[:,1]]-P[t[:,0]],P[t[:,2]]-P[t[:,0]]); s=(fn*N[t].sum(1)).sum(1); fl=int((s<0).sum())
    if (fl or multi or open_) and p['o'] in('bug','face','hand','arm','hair','pillow','lamp','trophy','clock','pot','cup','pendant'): print(p['o'],p['n'],'三角',len(t),'破口边',open_,'多面共边',multi,'翻面',fl)
