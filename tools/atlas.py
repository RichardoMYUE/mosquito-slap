# 贴图集：钟面、手机屏、照片、被子花纹。画成 1024×1024，供烘焙和游戏共用
import sys, math, random; from PIL import Image, ImageDraw, ImageFont, ImageFilter
OUT=sys.argv[1]; K=2; A=Image.new('RGB',(1024*K,1024*K),'#ffffff'); d=ImageDraw.Draw(A); F=lambda s,b=True: ImageFont.truetype('C:/Windows/Fonts/'+('msyhbd.ttc' if b else 'msyh.ttc'),int(s*K))
def sub(w,h,bg): im=Image.new('RGB',(w*K,h*K),bg); return im,ImageDraw.Draw(im)
def put(im,x,y): A.paste(im,(int(x*K),int(y*K)))
S=lambda *v:[q*K for q in v]
# 钟面 3:17（指针是模型）
im,g=sub(256,256,'#fff8e6'); g.ellipse(S(4,4,252,252),fill='#fffdf4',outline='#e8d9b8',width=6*K)
for i in range(60):
    a=i*math.pi/30; r0=108 if i%5 else 98; g.line([K*(128+r0*math.sin(a)),K*(128-r0*math.cos(a)),K*(128+114*math.sin(a)),K*(128-114*math.cos(a))],fill='#3a2f45',width=(2 if i%5 else 6)*K)
for n,(x,y) in {12:(128,50),3:(206,128),6:(128,206),9:(50,128)}.items(): g.text((x*K,y*K),str(n),font=F(38),fill='#3a2f45',anchor='mm')
g.ellipse(S(118,118,138,138),fill='#e2483d'); put(im,0,0)
def phone(crack):
    im,g=sub(128,256,'#1a2350')
    for y in range(256*K): t=y/(256*K); g.line([0,y,128*K,y],fill=(int(40+120*t),int(60+50*t),int(140+60*t)))
    g.ellipse(S(-40,170,170,330),fill='#ffcf8a'); g.text((64*K,62*K),'03:17',font=F(36),fill='#ffffff',anchor='mm'); g.text((64*K,92*K),'还有 4 小时起床',font=F(12),fill='#ffffff',anchor='mm')
    if crack:
        im=Image.blend(im,Image.new('RGB',im.size,'#0c0f1e'),.35); g=ImageDraw.Draw(im); random.seed(5); cx,cy=46,150
        for x0,w,c in ((0,14,'#38ff9a'),(96,7,'#ff3fa4'),(108,4,'#4af0ff')): g.rectangle(S(x0,0,x0+w,256),fill=c)
        for i in range(15):
            a=i*math.pi*2/15+random.random()*.3; x,y=cx,cy; r=0
            while r<230: r+=random.uniform(14,34); a+=random.uniform(-.28,.28); nx,ny=cx+(r)*math.cos(a),cy+r*math.sin(a); g.line(S(x,y,nx,ny),fill='#f4fbff',width=int(1.6*K)); x,y=nx,ny
        for r in (14,30,52,80):
            p=[(cx+r*random.uniform(.8,1.2)*math.cos(t*math.pi/8),cy+r*random.uniform(.8,1.2)*math.sin(t*math.pi/8)) for t in range(16)]; g.line([(a*K,b*K) for a,b in p+[p[0]]],fill='#dcecff',width=int(1.3*K))
    return im
put(phone(0),256,0); put(phone(1),384,0)
# 照片：主人抱着枕头笑的全家福（只有一个人）
im,g=sub(205,256,'#9fd6ea'); g.rectangle(S(0,170,205,256),fill='#8fcf7a'); g.ellipse(S(140,18,190,68),fill='#ffe27a'); g.ellipse(S(-30,140,110,240),fill='#7cc06a'); g.rounded_rectangle(S(52,170,154,280),30*K,fill='#dfe8fb')
for i in range(5): g.rectangle(S(60+i*20,172,68+i*20,256),fill='#4f74c9')
g.ellipse(S(52,72,154,184),fill='#f4b993')
for x,y,r in ((66,74,24),(92,60,28),(122,62,27),(144,80,22)): g.ellipse(S(x-r,y-r,x+r,y+r),fill='#4a3040')
g.arc(S(72,112,94,134),200,340,fill='#3a2030',width=5*K); g.arc(S(112,112,134,134),200,340,fill='#3a2030',width=5*K); g.chord(S(80,132,126,168),0,180,fill='#8a2f3c'); g.ellipse(S(94,126,112,144),fill='#ee9a80'); put(im,512,0)
# 被子：星星月亮
im,g=sub(512,512,'#6f93d8'); random.seed(3)
for j in range(9):
    for i in range(8):
        x=32+i*64+(32 if j%2 else 0); y=30+j*57
        if (i+j)%2:
            pts=[(x+(15 if k%2==0 else 6.5)*math.sin(k*math.pi/5),y-(15 if k%2==0 else 6.5)*math.cos(k*math.pi/5)) for k in range(10)]; g.polygon([(a*K,b*K) for a,b in pts],fill='#ffe59a')
        else: g.ellipse(S(x-14,y-14,x+14,y+14),fill='#f7fbff'); g.ellipse(S(x-7,y-17,x+19,y+9),fill='#6f93d8')
put(im,0,512)
# 条纹睡衣、台灯瓷座、杯子、花盆
for i in range(16): d.rectangle(S(512+i*32,512,512+i*32+32,544),fill='#dfe8fb'); d.rectangle(S(512+i*32+4,512,512+i*32+15,544),fill='#4f74c9')
for y in range(256):
    t=1-y/256; c='#2fa39a'
    if .42<t<.60: c='#f7efe0'
    if .485<t<.535: c='#ffb32e'
    if t<.10 or .80<t: c='#24867f'
    d.rectangle(S(520,560+y,552,561+y),fill=c)
d.rectangle(S(560,556,688,692),fill='#f6f8ff'); d.rectangle(S(560,604,688,640),fill='#ffb32e'); d.rectangle(S(560,598,688,601),fill='#ffb32e'); d.rectangle(S(560,643,688,646),fill='#ffb32e'); d.ellipse(S(610,606,638,638),fill='#fff6e2'); d.ellipse(S(619,603,645,631),fill='#ffb32e')
d.rectangle(S(696,556,824,692),fill='#d9693f'); d.rectangle(S(696,556,824,596),fill='#e87b4d'); d.rectangle(S(696,596,824,600),fill='#b04f2c')
for o,c in ((0,'#fff0d8'),(14,'#ffc24a')):
    z=[(696+i*10.8,640+o-(9 if i%2 else -9)) for i in range(13)]; d.line([(a*K,b*K) for a,b in z],fill=c,width=int(5*K),joint='curve')
d.rectangle(S(832,556,960,692),fill='#6e2630'); d.rounded_rectangle(S(842,570,950,674),14*K,fill='#fffdf4'); d.rectangle(S(842,619,950,625),fill='#6e2630')
for i in range(1,5): d.rectangle(S(842+i*21.6-2,570,842+i*21.6+2,674),fill='#c9a7a0')
A=A.resize((1024,1024),Image.LANCZOS); A.save(OUT+'/atlas.png'); open(OUT+'/atlas.raw','wb').write(A.tobytes())
