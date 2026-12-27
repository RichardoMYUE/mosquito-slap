# 离线做全部音效 → wav/first.wav rest.wav buzz.wav + game/audio/map.js。用法：python synth.py
# 玻璃、瓷片的底子剪自 BigSoundBank 的真录音（CC0），其余全部由这里的代码合成；游戏运行时只播放成品。
import os,json,warnings,numpy as np; from scipy.io import wavfile; from scipy.signal import butter,sosfiltfilt,resample_poly,fftconvolve,lfilter
from math import gcd
D=os.path.dirname(os.path.abspath(__file__)); SR=44100; TAU=2*np.pi; G=np.random.default_rng(317)
def rec(i):
    with warnings.catch_warnings(): warnings.simplefilter('ignore'); r,x=wavfile.read(f'{D}/rec/{i}.wav')
    d=x.dtype; x=x.astype(np.float64)/(32768 if d==np.int16 else 2147483648 if d==np.int32 else 1); x=x if x.ndim==1 else x.mean(1); g=gcd(r,SR); return x if r==SR else resample_poly(x,SR//g,r//g)
X={i:rec(i) for i in '0148 0387 0771 1121 1122 1335'.split()}
T=lambda d: np.arange(int(round(d*SR)))/SR
def filt(x,hp=None,lp=None,o=2):
    if hp: x=sosfiltfilt(butter(o,hp,'high',fs=SR,output='sos'),x)
    if lp: x=sosfiltfilt(butter(o,lp,'low',fs=SR,output='sos'),x)
    return x
norm=lambda x,p=1.: x/(np.abs(x).max()+1e-9)*p
def fade(x,ms=30,a=.4): x=x.copy(); n=min(len(x),int(ms*SR/1000)); x[-n:]*=np.linspace(1,0,n)**1.5; k=max(2,int(a*SR/1000)); x[:k]*=np.linspace(0,1,k); return x
def lay(d,*L):
    x=np.zeros(int(d*SR))
    for at,s,g in L: i=int(at*SR); n=min(len(s),len(x)-i); x[i:i+n]+=s[:n]*g if n>0 else 0
    return x
def noise(d,lo,hi,dec,att=.0005): t=T(d); return norm(filt(G.standard_normal(len(t)+4000),lo,hi)[2000:2000+len(t)])*np.exp(-t/dec)*np.minimum(1,t/att)
def cut(i,a,n,rate=1.,hp=120,lp=None):  # 录音号、起点毫秒、时长毫秒、变速（<1 更低沉，像厚瓷片）
    s=X[i][int(a*SR/1000):int((a+n)*SR/1000)]; s=filt(fade(s,min(60,n*.35),.8),hp,lp); s=resample_poly(s,100,int(round(rate*100))) if rate!=1 else s; return norm(s)
def modal(d,fs,ds,am=None,bend=0): t=T(d); am=am or [1/(k+1)**.6 for k in range(len(fs))]; return norm(sum(a*np.sin(TAU*f*(t+bend*(1-np.exp(-t*30))/30)+k)*np.exp(-t/q) for k,(f,q,a) in enumerate(zip(fs,ds,am))))
def thump(d,f0,f1,dec,k=28): t=T(d); f=f1+(f0-f1)*np.exp(-t*k); return norm(np.tanh(2.6*np.sin(TAU*np.cumsum(f)/SR)*np.exp(-t/dec))*np.exp(-t/dec*.5)*np.minimum(1,t/.0015))   # 压出泛音，小喇叭也听得见低音
def boing(d,f0,wob,rate,dec,drop=.25): # 弹簧“啵嘤”
    t=T(d); f=f0*(1-drop*t/d)*(1+wob*np.exp(-t*2.2)*np.sin(TAU*rate*t)); p=TAU*np.cumsum(f)/SR; return norm((np.sin(p)+.45*np.sin(2.76*p)+.25*np.sin(5.4*p)*np.exp(-t*9))*np.exp(-t/dec)*np.minimum(1,t/.003))
def sweep(d,f0,f1,shape=1.,harm=(1,.35,.12)): t=T(d); u=(t/d)**shape; f=f0*(f1/f0)**u; p=TAU*np.cumsum(f)/SR; return norm(sum(a*np.sin((k+1)*p) for k,a in enumerate(harm)))
def swish(d,f0,f1,q=.9,peak=.5):  # 扫频风声
    n=int(d*SR); x=G.standard_normal(n+2000); y=np.zeros(n); t=np.arange(n)/n; f=f0*(f1/f0)**t; lp=bp=0.
    for i in range(n): w=2*np.sin(np.pi*min(f[i],9000)/SR); lp+=w*bp; hp=x[i]-lp-q*bp; bp+=w*hp; y[i]=bp
    return norm(y*np.where(t<peak,(t/peak)**1.6,((1-t)/(1-peak))**1.4))
def reson(x,f,bw): r=np.exp(-np.pi*bw/SR); return lfilter([1-r],[1,-2*r*np.cos(TAU*f/SR),r*r],x)
def voice(d,f0,F0,F1,env,breath=.05,sh=1.):  # 小小的人声：声门脉冲 + 三个共振峰（F0→F1 是开头和结尾的口型）
    t=T(d); u=t/d; f=np.interp(u,np.linspace(0,1,len(f0)),f0); ph=np.cumsum(f)/SR; src=2*((ph%1)**2)-(ph%1)-.17; src=np.diff(src,prepend=0)*6+breath*G.standard_normal(len(t)); n=6; out=np.zeros(len(t)); w=len(t)//n+1
    for s in range(n+1):
        m=np.clip(1-np.abs(np.arange(len(t))/w-s),0,1); a=min(1,s/n); y=sum(g*reson(src,(p+(q-p)*a)*sh,b) for p,q,b,g in zip(F0,F1,(90,120,180),(1,.75,.4))); out+=y*m
    return norm(out*np.interp(u,np.linspace(0,1,len(env)),env))
def creak(d,r0,r1,f=(620,1480,2600)): t=T(d); f0=np.interp(t/d,[0,1],[r0,r1])*(1+.12*np.sin(TAU*7*t)); p=np.cumsum(f0)/SR; k=np.diff(np.floor(p),prepend=0)*(.6+.4*G.random(len(t))); return norm(sum(reson(k,q,140) for q in f)*np.sin(np.pi*np.minimum(1,t/d*1.02))**.5)
IR=(lambda t: norm(filt(G.standard_normal(len(t)),220,5200)*np.exp(-t/.055)))(T(.28)); IR/=np.sqrt((IR**2).sum())
def room(x,w=.16,tail=.12): y=np.r_[x,np.zeros(int(tail*SR))]; return y+w*fftconvolve(y,IR)[:len(y)]      # 统一加一点小卧室的混响
def patter(d,t0,t1,n,lo,hi,dec,seed,pw=2.): # 一阵碎屑噼里啪啦落下来
    r=np.random.default_rng(seed); x=np.zeros(int(d*SR))
    for _ in range(n): a=t0+(t1-t0)*r.random()**1.3; f=lo*(hi/lo)**r.random(); s=norm(reson(np.r_[r.standard_normal(60),np.zeros(1800)],f,f*.16+80))*np.exp(-T(1860/SR)/dec); i=int(a*SR); m=min(len(s),len(x)-i); x[i:i+m]+=s[:m]*(.1+.9*r.random()**pw)
    return norm(x)
knock=lambda f=300,d=.10: lay(.25,(0,modal(.2,[f,f*1.62,f*2.71,f*4.1],[.040,.03,.02,.012],[.55,1,.8,.5]),.9),(0,noise(.03,800,5000,.006),.5))
def slap(body,snap,dec,seed):  # 手掌拍下去：脆的“啪” + 一点厚度
    global G; G=np.random.default_rng(seed); return norm(lay(.26,(0,noise(.2,snap,9500,dec),1.),(.0035,noise(.2,snap*.7,6500,dec*1.7),.7),(0,noise(.2,500,2200,dec*2.6),1.15),(0,modal(.12,[body*7.2,body*11.5,body*17],[.016,.011,.007]),.55),(0,thump(.2,body*2.6,body*1.35,.022),.42)))
C={}; first=[]
for i,(b,s,q) in enumerate([(118,1500,.013),(104,1250,.017),(132,1800,.012),(96,1050,.020),(124,1400,.015)]): C[f'slap{i}']=room(slap(b,s,q,40+i),.13)
C['splat']=fade(norm(lay(.20,(0,slap(108,1500,.013,40),1.),(.004,noise(.1,500,2600,.020),.55),(.012,sweep(.07,900,240)*np.exp(-T(.07)/.03),.30))),60)   # 真拍中的那一下：同样的一拍，更实、更干，后面什么都没有
C['pat']=room(norm(lay(.16,(0,noise(.1,250,1800,.014),.8),(0,modal(.12,[430,760,1240],[.016,.011,.007]),.7),(0,thump(.14,210,120,.02),.3))),.12)
for i,(a,b,d) in enumerate([(420,1500,.13),(520,1900,.12)]): C[f'whoosh{i}']=fade(swish(d,a,b,.8,.72),15,2)
for i,(a,b,d) in enumerate([(900,2700,.15),(1150,3300,.14),(780,2300,.17)]): t=T(d); C[f'dodge{i}']=fade(norm(sweep(d,a,b,.55,(1,.25,.1))*np.sin(np.pi*np.minimum(1,t/d*1.0))**.7*.55+swish(d,a*1.6,b*1.7,.6,.3)*.6),20,2)
E=lambda a,n,r=1.: cut('0771',a,n,r)
C['lamp']=room(norm(lay(1.15,(0,cut('0148',358,430,.86),1.),(.004,cut('1122',120,400,.72),.65),(.03,cut('0148',799,480,.80),.55),(0,thump(.25,210,90,.07),.6),*[(a,norm(np.sign(np.sin(TAU*100*T(q)))*.4+G.standard_normal(int(round(q*SR))))*np.linspace(1,.2,int(round(q*SR))),.20) for a,q in ((.04,.03),(.09,.05),(.21,.04))],(.62,knock(210),.40),(.80,knock(230),.16),(.30,E(2005,520),.30))),.14)
first+=list(C)
C['cup']=room(norm(lay(1.35,(0,cut('1335',95,300,.72),.75),(0,knock(420),.6),(.17,knock(360),.75),(.31,knock(390),.35),(.42,knock(400),.18),(.05,noise(.35,500,5200,.10,.03),.42),*[(a,sweep(.05,f,f*2.1,1.,(1,.2,0))*np.sin(np.pi*T(.05)/.05)**.8,.34) for a,f in ((.12,620),(.20,840),(.29,560),(.82,900),(1.08,1040),(1.24,860))])),.14)
bell=lambda f,d: modal(.9,[f,f*2.01,f*2.98,f*4.27,f*5.41],[d,d*.7,d*.5,d*.3,d*.2],[1,.7,.55,.35,.25])
C['clock']=room(norm(lay(1.35,(0,noise(.06,1200,8000,.010),.7),(0,bell(1870,.16),.65),(.035,bell(2260,.14),.5),*[(.02+k*.052,bell((1870,2260)[k%2],.07),.34*.86**k) for k in range(7)],(.05,boing(.9,260,.30,11,.26),.62),(.12,boing(.8,390,.26,14,.18),.35),(.62,bell(2450,.07),.30),(.80,knock(1500),.30),(.72,knock(1900),.26),(.95,knock(1700),.20),(1.06,knock(2100),.12))),.12)
C['frame']=room(norm(lay(1.05,(0,cut('0387',49,300,1.12),.85),(.01,cut('1121',110,340,1.25),.35),(.10,creak(.12,60,110),.22),(.28,creak(.12,110,70),.18),(.63,knock(190),.95),(.64,E(203,420),.50),(.80,knock(210),.3))),.14)
C['pot']=room(norm(lay(.95,(0,cut('0148',1081,300,.52,90,5200),.95),(.004,cut('0148',358,420,.50,90,4200),.9),(0,thump(.3,170,75,.08),.8),(.03,noise(.4,300,2600,.09,.01),.45),(.30,noise(.3,200,1500,.06,.004),.6),(.20,patter(.7,0,.55,22,700,2600,.02,5),.4))),.14)
bz=lambda f,d: norm(np.sign(np.sin(TAU*f*T(d)))*(.7+.3*np.sin(TAU*f*1.5*T(d))))
C['phone']=room(norm(lay(1.25,(0,cut('0771',2173,220,1.25),1.),(.002,cut('1335',35,58,1.3),.8),(0,knock(700),.5),*[(a,filt(bz(f,q),300,5200),.17) for a,f,q in ((.13,880,.04),(.20,1320,.03),(.25,660,.06),(.35,1760,.02),(.40,990,.05),(.76,1320,.03),(.82,740,.07),(1.0,1760,.02))],(.563,knock(520),.6),(.57,E(3886,180,1.2),.35))),.12)
book=lambda f: lay(.25,(0,thump(.2,f*2,f,.045),1.),(0,noise(.12,250,2200,.022),.7),(.012,noise(.1,900,4200,.03),.25))
C['shelf']=room(norm(lay(2.25,(0,noise(.05,700,6000,.008),.8),(0,knock(240),.8),(.01,creak(.24,42,95),.55),*[(a,book(f),g) for a,f,g in ((.64,105,.7),(.72,130,.62),(.88,96,.75),(.96,140,.6),(1.14,112,.7),(1.24,125,.6),(1.87,88,.9))])),.15)
rod=lambda f: modal(.6,[f,f*2.76,f*5.4,f*8.9],[.14,.10,.06,.03],[.6,1,.7,.35])
C['curtain']=room(norm(lay(1.05,(0,knock(330),.6),(.01,rod(520),.55),*[(.03+k*.045,rod(2100+190*(k%3)),.20) for k in range(8)],(.02,swish(.55,500,1900,.9,.75),.95),(.56,noise(.3,120,1100,.07,.006),.95))),.12)
C['pillow']=room(norm(lay(.95,(0,noise(.4,90,1300,.07,.003),1.),(0,thump(.3,130,62,.09),.9),*[(.05+k*.055,noise(.05,1500,6500,.014,.008),.24*.88**k) for k in range(13)])),.10)
C['face']=room(norm(lay(.75,(0,slap(110,1300,.018,77),1.),(.07,voice(.42,[235,300,250,170],(820,1250,2700),(430,860,2400),[0,1,1,.7,0],.04,1.05),.85))),.10)
C['bed']=room(norm(lay(1.45,(0,noise(.12,500,7000,.012),1.),(.022,noise(.10,400,5000,.014),.7),(.05,noise(.10,300,4000,.012),.6),(0,knock(150),.9),(.14,thump(.5,120,46,.14),1.),(.14,knock(110),.8),(.16,boing(1.1,150,.34,8,.32),.62),(.30,boing(.9,210,.30,9.5,.22),.36),(.05,creak(.5,30,64,(380,900,1700)),.42))),.16)
C['wall']=room(norm(lay(1.45,(0,noise(.25,250,6000,.030),1.),(.02,cut('0387',49,170,.42,60,3000),.9),(0,thump(.5,105,48,.12),1.),(.03,noise(.9,90,700,.26,.02),.6),(.12,patter(1.2,0,1.0,60,450,2600,.02,11),.75))),.16)
C['ceiling']=room(norm(lay(1.9,(0,noise(.2,300,5000,.022),.8),(0,thump(.4,95,50,.10),.8),(.04,creak(.3,28,52,(300,820,1500)),.35),(.05,noise(1.4,70,900,.42,.12),.65),*[(a,lay(.3,(0,thump(.25,170,78,.05),1.),(0,noise(.2,300,3000,.028),.8)),g) for a,g in ((.55,.85),(.63,.7),(.72,.9),(.80,.6),(.88,.75),(1.02,.45))],(.35,patter(1.4,0,1.2,80,500,3200,.016,12),.6),(.6,noise(1.2,1800,7000,.35,.15),.10))),.16)
dong=lambda f: modal(1.3,[f,f*1.51,f*2.42,f*3.37,f*4.6,f*6.1],[.34,.26,.18,.12,.08,.05],[1,.75,.8,.5,.35,.25])
wob=lambda x,r,k,d: x*(1+k*np.exp(-T(len(x)/SR)/d)*np.sin(TAU*r*T(len(x)/SR)))
C['pendant']=room(norm(lay(2.05,(0,noise(.05,1500,9000,.008),.7),*[(a,norm(G.standard_normal(int(round(q*SR)))),.20) for a,q in ((.01,.03),(.06,.02),(.10,.03))],(.02,sweep(.42,1500,560,1.,(1,.15,0))*np.linspace(.15,1,int(round(.42*SR))),.16),(.462,wob(dong(415),10.5,.55,.5),1.),(.462,noise(.05,900,6000,.009),.8),(.47,cut('1122',120,300,1.1),.35),*[(.72+k*.15,sweep(.09,1500,2300,.7,(1,.1,0))*np.sin(np.pi*T(.09)/.09)**.8,.13*.88**k) for k in range(7)])),.13)
C['yell']=C['face'] if False else fade(room(voice(.30,[210,260,200],(700,1150,2600),(520,1000,2500),[0,1,.8,0],.05,1.05),.1),30)
# 嘲讽：又尖又小的蚊子嗓
he=lambda f,g=1.: lay(.13,(0,noise(.05,1800,7000,.018,.006),.20),(.022,voice(.10,[f,f*1.08,f*.86],(640,2300,3300),(560,2100,3200),[0,1,.8,0],.06,1.25),g))
C['taunt_laugh']=room(norm(lay(.80,*[(k*.112,he(f),g) for k,(f,g) in enumerate(((760,.8),(880,1.),(810,.95),(740,.9),(680,.8),(620,.65)))])),.08)
C['taunt_rub']=room(norm(lay(.62,*[(k*.092,filt(sweep(.075,*(p if k%2 else p[::-1]),1.,(1,.5,.3))*np.sin(np.pi*T(.075)/.075)+.5*noise(.075,2200,7000,.05,.02),500,None),.9-.06*k) for k,p in enumerate(((1500,2100),)*6)])),.06)
C['taunt_look']=room(norm(lay(.40,(0,voice(.28,[560,600,760,1080],(420,1900,2900),(720,2100,3100),[0,.8,1,.9,0],.04,1.25),1.))),.08)
C['taunt_butt']=room(norm(lay(.62,*[(k*.115,boing(.16,(420,520)[k%2],.35,17,.07,-.35),.9-.08*k) for k in range(5)])),.06)
C['taunt_dance']=room(norm(lay(.85,*[(k*.125,voice(.105,[f,f],(760,1500,2900),(700,1400,2800),[0,1,.9,0],.03,1.25),1.) for k,f in enumerate((784,659,880,784,659,784))])),.08)
C['taunt_lounge']=room(norm(lay(.62,(0,voice(.52,[620,860,800,520,400],(520,1300,2800),(760,1350,2900),[0,.7,1,.7,0],.10,1.2),1.))),.10)
C['hang']=room(norm(lay(.45,(0,knock(170),1.),(0,thump(.3,140,72,.07),.8),(.16,knock(185),.35),(.27,knock(190),.15))),.18)
C['stamp']=room(norm(lay(.9,(0,knock(260),.8),(.0,modal(.85,[1568,2349,3136,4699],[.22,.18,.12,.08],[1,.6,.4,.2]),.45),(.07,modal(.8,[2093,3136,4186],[.24,.16,.10],[1,.5,.3]),.42))),.16)
C['ding']=room(norm(lay(.75,(0,modal(.7,[1047,2094,3141],[.20,.12,.07],[1,.35,.15]),1.),(.075,modal(.65,[1568,3136],[.24,.12],[1,.3]),.9))),.16)
C['paper']=room(norm(lay(1.5,(0,noise(.12,1200,8500,.03,.01),.9),*[(.16+k*.115,noise(.09,900,6000,.025,.02),.42+.2*(k%3==0)) for k in range(11)])),.10)
C['button']=room(norm(lay(.20,(0,sweep(.07,520,980,.7,(1,.2,0))*np.exp(-T(.07)/.05),1.),(0,noise(.02,900,5000,.004),.4))),.08)
chirp=lambda f: lay(.24,*[(k*.052,np.sin(TAU*f*T(.036))*np.sin(np.pi*T(.036)/.036)**1.2,1.-.12*k) for k in range(4)])
C['cricket']=room(norm(lay(1.7,(0,chirp(4350),1.),(.62,chirp(4350),.8),(1.22,chirp(4250),.9))),.16)
# 响度：按“短时最响的 60 毫秒”对齐，各类给不同目标
def loud(x): y=filt(x,300,None,1); n=int(.06*SR); return np.sqrt(np.convolve(y*y,np.ones(n)/n,'same').max())
GOAL={'slap':.26,'splat':.26,'pat':.14,'whoosh':.13,'dodge':.13,'taunt':.14,'cricket':.05,'paper':.09,'button':.13,'yell':.14,'ding':.15,'stamp':.17,'hang':.18}
for k in C: g=next((v for q,v in GOAL.items() if k.startswith(q)),.23); x=filt(C[k],110,15200); x=x*g/loud(x); m=np.abs(x).max(); C[k]=fade(np.tanh(x/.68)*.68 if m>.68 else x,40,.3)
tab={}
for no,(f,keys) in enumerate((('first',first),('rest',[k for k in C if k not in first]))):
    x=[np.zeros(int(.05*SR)),np.r_[.6*np.ones(40),np.zeros(int(.25*SR)-40)]]; at=.30
    for k in keys: n=len(C[k]); tab[k]=[round(at,4),round(n/SR,3),no]; x+= [C[k],np.zeros(int(.06*SR))]; at+=n/SR+int(.06*SR)/SR
    x=np.concatenate(x); assert np.abs(x).max()<=.70; wavfile.write(f'{D}/wav/{f}.wav',SR,(x*32767).astype(np.int16)); print(f,round(len(x)/SR,2),'秒',len(keys),'段')
# 嗡嗡：两秒一个循环，首尾严丝合缝；左右声道分开放两段，运行时靠两段各自的音量定左右位置；第三段是贴着耳朵的
L=2.0; t=np.arange(int(L*SR))/SR; per=lambda f,a,p=0: a*np.sin(TAU*round(f*L)/L*t+p)
def wing(f0,lp,rough):
    dev=per(5.5,.018)+per(8.5,.012,1)+per(1.5,.022,2); ph=TAU*np.cumsum(round(f0*L)/L*(1+dev-dev.mean()))/SR; s=sum(np.sin(k*ph+k*k*.7)/k**.85*np.exp(-(k*f0/lp)**2) for k in range(1,18)); am=1+per(23,.16)+per(11.5,.14,1)+per(3,.10,2); n=np.fft.irfft(np.fft.rfft(G.standard_normal(len(t)))*(lambda f:np.exp(-((f-2600)/1500)**2))(np.fft.rfftfreq(len(t),1/SR)),len(t)); return norm(s*am+rough*norm(n)*(1+.5*np.sin(ph)))
far=wing(468,2300,.16)*.55; near=norm(wing(468,4200,.22)+.5*wing(234,1200,.0))*.68; pad=int(.08*SR); ring=lambda x: np.r_[x[-pad:],x,x[:pad]]; Z=np.zeros(pad); segs=[(ring(far),0),(0,ring(far)),(ring(near)*.9,ring(near)*.9)]; Ls=[np.zeros(int(.05*SR)),np.r_[.6*np.ones(40),np.zeros(int(.25*SR)-40)]]; Rs=[a.copy() for a in Ls]; at=.30; bz3=[]
for a,b in segs: n=len(a) if not np.isscalar(a) else len(b); Ls+=[a if not np.isscalar(a) else np.zeros(n),np.zeros(int(.05*SR))]; Rs+=[b if not np.isscalar(b) else np.zeros(n),np.zeros(int(.05*SR))]; bz3.append(round(at+.08,5)); at+=n/SR+int(.05*SR)/SR
x=np.stack([np.concatenate(Ls),np.concatenate(Rs)],1); wavfile.write(f'{D}/wav/buzz.wav',SR,(x*32767).astype(np.int16)); print('buzz',round(len(x)/SR,2),'秒 接缝误差',float(abs(far[0]-far[-1])))
open(f'{D}/../../game/audio/map.js','w',encoding='utf8',newline='\n').write('// 由 tools/audio/synth.py 生成：[起点秒, 时长秒, 第几个文件]\nexport const FILES = ["first", "rest", "buzz"];\nexport const LOOP = '+json.dumps({'at':bz3,'len':L})+';\nexport const SFX = '+json.dumps(tab).replace('], ','],\n  ')+';\n')
import pickle; pickle.dump(C,open(f'{D}/wav/clips.pkl','wb'))
