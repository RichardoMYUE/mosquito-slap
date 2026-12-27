# 封面：底图缩到 1080×1920，压暗左下角，写标题。标题放左侧偏下，右上角留空；裁成 3:4 也完整
import pathlib, math
from PIL import Image, ImageDraw, ImageFont, ImageFilter
R=pathlib.Path(__file__).resolve().parent; im=Image.open(R/'out/cover-raw.png').convert('RGB').resize((1080,1920),Image.LANCZOS)
sh=Image.new('L',(1080,1920),0); d=ImageDraw.Draw(sh); d.ellipse((-420,1130,900,2000),fill=150); im=Image.composite(Image.new('RGB',im.size,(12,14,52)),im,sh.filter(ImageFilter.GaussianBlur(150)))
def font(s): f=ImageFont.truetype('C:/Windows/Fonts/NotoSansSC-VF.ttf',s); f.set_variation_by_axes([900]); return f
def line(t,size,top,bot,ang,xy):
    f=font(size); w=int(f.getlength(t))+160; h=int(size*1.5); S=2; big=Image.new('RGBA',(w*S,h*S)); f2=font(size*S); D=ImageDraw.Draw(big); at=(80*S,int(size*.02)*S)
    D.text((at[0],at[1]+10*S),t,font=f2,fill=(23,20,62),stroke_width=26*S,stroke_fill=(23,20,62)); D.text(at,t,font=f2,fill='white',stroke_width=11*S,stroke_fill='white')
    m=Image.new('L',big.size); ImageDraw.Draw(m).text(at,t,font=f2,fill=255); g=Image.new('RGBA',big.size); G=ImageDraw.Draw(g); y0,y1=int(size*.3)*S,int(size*1.2)*S
    for y in range(big.size[1]): k=min(1,max(0,(y-y0)/(y1-y0))); G.line((0,y,big.size[0],y),fill=tuple(int(a+(b-a)*k) for a,b in zip(top,bot))+(255,))
    big.paste(g,(0,0),m); big=big.rotate(ang,expand=True,resample=Image.BICUBIC).resize((0,0) if 0 else (int(big.size[0]*0+big.rotate(0).size[0]/S),int(big.size[1]/S)),Image.LANCZOS) if 0 else big.resize((w,h),Image.LANCZOS).rotate(ang,expand=True,resample=Image.BICUBIC); im.paste(big,xy,big)
line('这只蚊子',176,(35,32,86),(35,32,86),4,(-26,1160)); line('打不着',228,(255,214,58),(255,120,32),4,(-20,1322))
im.save(R.parent/'封面.png'); im.crop((0,240,1080,1680)).save(R/'out/cover34.png'); print(im.size)
