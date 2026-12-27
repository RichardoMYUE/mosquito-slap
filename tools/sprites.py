# 贴片图集：灰尘、羽毛、火花、裂缝、掌印……全部用代码画，没有外来素材
import math,random,json,numpy as np; from PIL import Image,ImageDraw,ImageFilter
K=4; T={}
def new(w,h): im=Image.new('RGBA',(w*K,h*K),(0,0,0,0)); return im,ImageDraw.Draw(im)
S=lambda *v:[q*K for q in v]
def done(name,im): T[name]=im.resize((im.width//K,im.height//K),Image.LANCZOS)
def arr(name,a): T[name]=Image.fromarray((np.clip(a,0,1)*255).astype('u1'))
def grid(n,m=None): m=m or n; y,x=np.mgrid[0:m,0:n]; return (x+.5)/n*2-1,(y+.5)/m*2-1
def rgba(a,c=(1,1,1)): return np.dstack([np.full_like(a,c[0]),np.full_like(a,c[1]),np.full_like(a,c[2]),a])
x,y=grid(128); r=np.hypot(x,y); arr('soft',rgba(np.clip(1-r,0,1)**1.6)); arr('glow',rgba(np.exp(-r*r*5)*np.clip((1-r)*4,0,1)))
x,y=grid(256); r=np.hypot(x,y); arr('ring',rgba(np.exp(-((r-.86)/.055)**2)*np.clip((1-r)*20,0,1)+np.clip(.25*(r/.86)**6*(r<.86),0,1)))
def puff(name,seed):
    random.seed(seed); im,g=new(128,128); cs=[(64+34*math.cos(i*1.05+seed),66+30*math.sin(i*1.05+seed),random.uniform(20,29)) for i in range(6)]+[(64,64,34)]
    for a,b,q in cs: g.ellipse(S(a-q,b-q+3,a+q,b+q+3),fill=(176,184,206,255))
    for a,b,q in cs: g.ellipse(S(a-q+2,b-q,a+q-3,b+q-5),fill=(236,238,246,255))
    done(name,im.filter(ImageFilter.GaussianBlur(5)))
puff('puff',1); puff('puff2',4)
def feather(name,bend):
    im,g=new(128,56); up,dn,mid=[],[],[]
    for i in range(41):
        t=i/40; cx=8+t*112; cy=28+bend*math.sin(t*3.1)*10; w=17*math.sin(math.pi*min(1,t*.86+.14))**.75*(1 if t>.12 else t/.12); mid.append((cx,cy)); up.append((cx+w*.25,cy-w)); dn.append((cx+w*.25,cy+w*.86))
    g.polygon([tuple(S(*p)) for p in up+dn[::-1]],fill=(250,250,255,255))
    for i in range(6,38,3):
        a,b=mid[i],up[i]; g.line(S(a[0],a[1],b[0]+4,b[1]),fill=(202,210,230,255),width=3); b=dn[i]; g.line(S(a[0],a[1],b[0]+4,b[1]),fill=(202,210,230,255),width=3)
    for i in (12,22,29): b=up[i]; g.polygon([tuple(S(b[0]-3,b[1]-3)),tuple(S(b[0]+3,b[1]-3)),tuple(S(mid[i][0],mid[i][1]-5))],fill=(0,0,0,0))
    g.line([tuple(S(*p)) for p in mid],fill=(186,194,216,255),width=int(1.8*K)); done(name,im)
feather('fea1',1); feather('fea2',-1.1)
im,g=new(96,96); g.polygon([tuple(S(48+(44 if i%2==0 else 9)*math.sin(i*math.pi/4),48-(44 if i%2==0 else 9)*math.cos(i*math.pi/4))) for i in range(8)],fill=(255,255,255,255)); done('spark',im)
im,g=new(96,96); g.polygon([tuple(S(48+(42 if i%2==0 else 19)*math.sin(i*math.pi/5),50-(42 if i%2==0 else 19)*math.cos(i*math.pi/5))) for i in range(10)],fill=(255,205,60,255),outline=(160,96,20,255),width=4*K); done('star',im)
im,g=new(48,64); g.ellipse(S(8,24,40,58),fill=(150,212,250,255)); g.polygon([tuple(S(24,3)),tuple(S(39,36)),tuple(S(9,36))],fill=(150,212,250,255)); g.ellipse(S(15,34,22,46),fill=(240,250,255,255)); done('drop',im)
x,y=grid(128,32); arr('streak',rgba(np.clip(1-np.abs(y),0,1)**1.5*np.clip(1-np.abs(x),0,1)**.7))
# 掌印
im,g=new(224,224); W=(255,255,255,255)
g.rounded_rectangle(S(62,108,158,196),36*K,fill=W)
for cx,cy,a,l in ((74,108,-.30,62),(98,98,-.10,80),(122,98,.07,82),(146,108,.26,68),(158,160,.95,56)):
    dx,dy=math.sin(a),-math.cos(a); g.line(S(cx,cy,cx+dx*l,cy+dy*l),fill=W,width=24*K)
    for q in (0,l): g.ellipse(S(cx+dx*q-12,cy+dy*q-12,cx+dx*q+12,cy+dy*q+12),fill=W)
a=np.asarray(im.filter(ImageFilter.GaussianBlur(3*K)).resize((224,224),Image.LANCZOS)).astype(float)/255; x,y=grid(224); n=np.asarray(Image.fromarray((np.random.default_rng(2).random((28,28))*255).astype('u1')).resize((224,224),Image.BICUBIC))/255.; arr('hand',rgba(np.clip(a[...,3]*1.15,0,1)*(.72+.38*n)))
# 不规则的洞
def blob(cx,cy,r,seed,n=22,j=.22,sq=1):
    random.seed(seed); return [(cx+r*(1+random.uniform(-j,j))*math.cos(i*2*math.pi/n),cy+sq*r*(1+random.uniform(-j,j))*math.sin(i*2*math.pi/n)) for i in range(n)]
def cracks(g,cx,cy,r0,r1,n,seed,col,w0):
    random.seed(seed)
    for i in range(n):
        a=i*2*math.pi/n+random.uniform(-.2,.2); q=r0; px,py=cx+q*math.cos(a),cy+q*math.sin(a); R=r1*random.uniform(.62,1); k=0
        while q<R:
            q+=random.uniform(12,24); a+=random.uniform(-.30,.30); X,Y=cx+q*math.cos(a),cy+q*math.sin(a); w=w0*(1-(q-r0)/(R-r0+1))+.8; g.line(S(px+1,py+2,X+1,Y+2),fill=(150,166,210,150),width=int(w*K*.8)); g.line(S(px,py,X,Y),fill=col,width=int(w*K)); k+=1
            if k in (2,4) and random.random()<.8:
                b=a+random.choice((-1,1))*random.uniform(.6,1.1); g.line(S(X,Y,X+math.cos(b)*random.uniform(16,38),Y+math.sin(b)*random.uniform(16,38)),fill=col,width=int(w*K*.55))
            px,py=X,Y
im,g=new(448,448); cracks(g,224,224,60,222,13,5,(24,26,56,255),7)
pts=blob(224,224,104,7); m=Image.new('L',im.size,0); ImageDraw.Draw(m).polygon([tuple(S(*p)) for p in pts],fill=255)
br=Image.new('RGBA',im.size,(58,52,78,255)); b=ImageDraw.Draw(br); random.seed(9)
for j in range(-1,17):
    for i in range(-1,9):
        X=i*62+(31 if j%2 else 0)+3; Y=j*28+2; c=random.uniform(.82,1.12); b.rounded_rectangle(S(X,Y,X+56,Y+23),4*K,fill=(int(150*c),int(78*c),int(82*c),255)); b.line(S(X+4,Y+2,X+52,Y+2),fill=(int(186*c),int(112*c),int(112*c),255),width=2*K)
sh=Image.new('RGBA',im.size,(12,12,34,255)); e=m.filter(ImageFilter.GaussianBlur(12*K)); br=Image.composite(br,sh,e.point(lambda v:min(255,int(max(0,v-90)*2.1))))
rim=Image.new('RGBA',im.size,(0,0,0,0)); ImageDraw.Draw(rim).polygon([tuple(S(224+(p[0]-224)*1.12,224+(p[1]-224)*1.12)) for p in blob(224,224,104,7)],fill=(214,218,230,255)); im.alpha_composite(rim); im.paste(br,(0,0),m); done('crack',im)
im,g=new(512,256); cracks(g,256,128,96,250,12,15,(40,40,62,255),6); pts=blob(256,128,1,8); pts=[(256+(p[0]-256)*150,128+(p[1]-128)*82) for p in pts]
rim=[(256+(p[0]-256)*1.09,128+(p[1]-128)*1.12) for p in pts]; g.polygon([tuple(S(*p)) for p in rim],fill=(206,204,206,255)); m=Image.new('L',im.size,0); ImageDraw.Draw(m).polygon([tuple(S(*p)) for p in pts],fill=255); br=Image.new('RGBA',im.size,(18,16,30,255)); b=ImageDraw.Draw(br)
for j in range(12): b.rectangle(S(0,j*24+4,512,j*24+15),fill=(122,88,66,255)); b.rectangle(S(0,j*24+4,512,j*24+6),fill=(160,120,92,255))
im.paste(br,(0,0),m); done('hole',im)
im,g=new(256,256); random.seed(4); P=[]
for i in range(26): a=i*2*math.pi/26; q=(random.uniform(104,124) if i%2==0 else random.uniform(62,74)); P.append(tuple(S(128+q*math.cos(a),128+q*math.sin(a))))
g.polygon(P,fill=(255,255,255,255)); done('burst',im)
im,g=new(64,32); g.polygon([tuple(S(*p)) for p in ((2,18),(14,6),(58,3),(62,12),(40,26),(10,29))],fill=(196,140,92,255)); g.line(S(8,18,56,9),fill=(150,98,60,255),width=2*K); done('wood',im)
im,g=new(48,48); g.polygon([tuple(S(*p)) for p in ((6,16),(22,4),(42,12),(44,32),(24,44),(8,36))],fill=(226,228,236,255)); g.polygon([tuple(S(*p)) for p in ((8,36),(24,44),(44,32),(30,28))],fill=(158,164,186,255)); done('chip',im)
im,g=new(48,48); g.polygon([tuple(S(*p)) for p in blob(24,24,18,3,12)],fill=(96,62,48,255)); g.ellipse(S(14,12,24,20),fill=(132,92,72,255)); done('dirt',im)
im,g=new(96,96); 
for k in range(4):
    a=k*math.pi/2+math.pi/4; cx,cy=48+20*math.cos(a),48+20*math.sin(a); d=(math.cos(a),math.sin(a)); n=(-d[1],d[0]); g.line(S(cx+n[0]*20+d[0]*12,cy+n[1]*20+d[1]*12,cx,cy)+S(cx-n[0]*20+d[0]*12,cy-n[1]*20+d[1]*12),fill=(240,58,48,255),width=9*K,joint='curve')
done('anger',im)
im,g=new(96,112); g.line(S(14,18,80,18)+S(18,92)+S(84,92),fill=(255,255,255,255),width=15*K,joint='curve'); done('zz',im)
# 点按提示：一只小手
im,g=new(192,224); o=(30,34,70,255); w=(255,255,255,255)
def fing(q,c):
    g.rounded_rectangle(S(74-q,20-q,106+q,130+q),(16+q)*K,fill=c); g.rounded_rectangle(S(102-q,76-q,130+q,140+q),(14+q)*K,fill=c); g.rounded_rectangle(S(126-q,84-q,152+q,146+q),(13+q)*K,fill=c); g.rounded_rectangle(S(148-q,94-q,172+q,152+q),(12+q)*K,fill=c); g.rounded_rectangle(S(74-q,104-q,172+q,190+q),(30+q)*K,fill=c); g.line(S(44,112,84,160),fill=c,width=int((26+2*q)*K)); g.ellipse(S(44-13-q,112-13-q,44+13+q,112+13+q),fill=c); g.rounded_rectangle(S(88-q,176-q,164+q,212+q),(8+q)*K,fill=c)
fing(6,o); fing(0,w); g.line(S(104,88,104,120),fill=(190,198,222,255),width=3*K); g.line(S(128,96,128,122),fill=(190,198,222,255),width=3*K); g.line(S(150,104,150,126),fill=(190,198,222,255),width=3*K); g.rounded_rectangle(S(88,186,164,212),8*K,fill=(255,179,46,255)); done('tap',im)
x,y=grid(256); r=np.hypot(x,y); th=np.arctan2(y,x); arr('rays',rgba(np.clip(.5+.5*np.cos(th*14),0,1)**1.4*np.clip(1-r,0,1)**.9*np.clip(r*4,0,1)))
# 拼图，边缘颜色外扩，避免缩小时出黑边
W=H=1024; A=Image.new('RGBA',(W,H),(0,0,0,0)); R={}; sky=np.zeros(W,int)
for n,t in sorted(T.items(),key=lambda e:(-e[1].height,-e[1].width)):
    w,h=t.width+6,t.height+6; X=min(range(0,W-w+1,2),key=lambda q:(sky[q:q+w].max(),q)); Y=sky[X:X+w].max(); sky[X:X+w]=Y+h; assert Y+h<=H,(n,Y+h)
    A.paste(t,(X+3,Y+3)); R[n]=[(X+3)/W,(Y+3)/H,t.width/W,t.height/H]
print('用到的高度',sky.max()); a=np.asarray(A).astype('f4'); rgb,al=a[...,:3]*(a[...,3:]>8),(a[...,3]>8).astype('f4')
for _ in range(8):
    n=np.zeros_like(rgb); w=np.zeros_like(al)
    for dx,dy in ((1,0),(-1,0),(0,1),(0,-1)): n+=np.roll(rgb*al[...,None],(dy,dx),(0,1)); w+=np.roll(al,(dy,dx),(0,1))
    f=(al==0)&(w>0); rgb[f]=n[f]/w[f][:,None]; al[f]=1
a[...,:3]=np.where(a[...,3:]>8,a[...,:3],rgb); Image.fromarray(a.astype('u1')).save('../game/assets/sprites.png',optimize=True)
open('../game/view/sprites.js','w',encoding='utf8',newline='\n').write('// 由 tools/sprites.py 生成：每个贴片在图集里的位置（左、上、宽、高）\nexport const SPR = %s;\n'%json.dumps({k:[round(q,5) for q in v] for k,v in R.items()}))
bgc=Image.new('RGBA',(W,H),(60,72,120,255)); bgc.alpha_composite(Image.open('../game/assets/sprites.png')); bgc.convert('RGB').save('out/sprites_view.png')
import os; print(os.path.getsize('../game/assets/sprites.png')//1024,'KB')
