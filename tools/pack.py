# 烘焙结果 → 游戏资源：背景两层 JPG、影子图集、模型二进制、零件表
import json,struct,sys,os,numpy as np; from PIL import Image
B='out/bake/'; G='../game/assets/'; os.makedirs(G,exist_ok=True); S=2.0; rng=np.random.default_rng(1)
w,h=map(int,open(B+'bg.txt').read().split()); a=np.fromfile(B+'bg.f32','<f4').reshape(h,w,6); moon,lamp=a[...,:3],a[...,3:].copy()
names=['lamp','cup','clock','frame','pot','shelf','curtain','pendant']; sh={}
for n in names:
    r=np.fromfile(B+f'sh_{n}.raw','u1').reshape(780,360,2)/255.; g=np.asarray(Image.fromarray((r[...,1]*255).astype('u1')).resize((w,h),Image.BICUBIC))/255.; lamp*=g[...,None]; sh[n]=r[...,0]
def enc(x,f,size=(900,1950)):
    y=np.clip(x/S,0,1)**(1/2.2); ch=[np.asarray(Image.fromarray(y[...,i].astype('f4')).resize(size,Image.LANCZOS)) for i in range(3)]; y=np.stack(ch,-1)*255+rng.uniform(-.5,.5,(size[1],size[0],1)); Image.fromarray(np.clip(np.round(y),0,255).astype('u1')).save(G+f,quality=90,subsampling=0,optimize=True)
enc(moon,'room-moon.jpg'); enc(lamp,'room-lamp.jpg')
# 影子：每样东西裁出有影子的部分，拼进一张灰度图
tiles=[]
for n in names:
    m=sh[n]<.965; ys,xs=np.where(m.any(1))[0],np.where(m.any(0))[0]; x0,x1,y0,y1=max(0,xs[0]-3),min(360,xs[-1]+4),max(0,ys[0]-3),min(780,ys[-1]+4); t=np.clip((sh[n][y0:y1,x0:x1]-.02)/.94,0,1); tiles.append((n,x0,y0,x1-x0,y1-y0,t))
AW=768; order=sorted(tiles,key=lambda t:-t[4]); x=y=row=0; pos={}
for t in order:
    if x+t[3]>AW: x=0; y+=row; row=0
    pos[t[0]]=(x,y); x+=t[3]; row=max(row,t[4])
AH=(y+row+3)//4*4; im=np.ones((AH,AW))
for n,x0,y0,tw,th,t in tiles: px,py=pos[n]; im[py:py+th,px:px+tw]=t
Image.fromarray((im*255).astype('u1')).save(G+'shadow.jpg',quality=88,optimize=True)
# 模型：交错存放拆成一段一段的平面存放，JS 直接切片就能用
J=json.load(open(B+'models.json')); nv=J['verts']; v=np.frombuffer(open(B+'models.vb','rb').read(),'u1').reshape(nv,24); ib=open(B+'models.ib','rb').read()
# 简化网格时偶尔会留下小破口：沿着破口边走一圈，用扇形补上
def patch(J,ib):
    P=v[:,0:8].copy().view('<i2').reshape(nv,4)[:,:3]; I=np.frombuffer(ib,'<u2'); out=[]; at=0
    for p in J['parts']:
        t=I[p['i']:p['i']+p['c']].reshape(-1,3).tolist(); add=[]
        if (p['o'],p['n']) in {('bug','head'),('bug','belly'),('face','head'),('arm','fist')}:
            key=lambda q:tuple(P[q]); edge={}
            for r in t:
                k=[key(q) for q in r]
                if len(set(k))<3: continue
                for i in range(3): edge.setdefault((k[i],k[(i+1)%3]),(r[i],r[(i+1)%3]))
            nxt={b:(a,e) for (a,b),e in edge.items() if (b,a) not in edge}   # 反着走：补上去的面朝外
            while nxt:
                s0=next(iter(nxt)); loop=[]; c=s0
                while c in nxt: a,e=nxt.pop(c); loop.append(e[1]); c=a
                for i in range(1,len(loop)-1): add.append([loop[0],loop[i],loop[i+1]])
            print('补破口',p['o'],p['n'],len(add),'个三角')
        t+=add; p['i']=at; p['c']=len(t)*3; at+=len(t)*3; out+=t
    J['index']=at; return np.array(out,'<u2').tobytes()
ib=patch(J,ib)
open(G+'models.bin','wb').write(v[:,0:8].tobytes()+v[:,8:12].tobytes()+v[:,12:16].tobytes()+v[:,16:20].tobytes()+v[:,20:24].tobytes()+ib)
sh_js={n:[x0/360,y0/780,tw/360,th/780,pos[n][0]/AW,pos[n][1]/AH,tw/AW,th/AH] for n,x0,y0,tw,th,t in tiles}
f=lambda q: [round(e,4) for e in q]
open('../game/view/parts.js','w',encoding='utf8',newline='\n').write('// 由 tools/pack.py 生成：每个零件的名字、索引范围、支点和大小\nexport const VERTS = %d, INDEX = %d;\nexport const PARTS = [\n%s\n];\nexport const SHADOW = %s;\n'%(nv,J['index'],'\n'.join("  { o: '%s', n: '%s', s: %d, i: %d, c: %d, p: %s, b: %s },"%(p['o'],p['n'],p['s'],p['i'],p['c'],json.dumps(p['p']),json.dumps(p['b'])) for p in J['parts']),json.dumps({k:f(v) for k,v in sh_js.items()})))
Image.open(B+'atlas.png').convert('RGB').save(G+'atlas.jpg',quality=90,subsampling=0,optimize=True)
for n in sorted(os.listdir(G)): print(n,os.path.getsize(G+n)//1024,'KB')
print(AW,AH,nv,J['index']//3,len(J['parts']))
