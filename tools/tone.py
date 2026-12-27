# 把线性光照变成屏幕颜色（和游戏着色器同一条曲线）。python tone.py view.f32 宽 高 输出.png 台灯亮度
import sys,numpy as np; from PIL import Image
f,w,h,o=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),sys.argv[4]; L=float(sys.argv[5]) if len(sys.argv)>5 else 1.; M=float(sys.argv[6]) if len(sys.argv)>6 else 1.
a=np.fromfile(f,'<f4').reshape(h,w,6); x=(a[...,:3]*M+a[...,3:]*L)*1.0
def tone(x): return np.clip((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0,1)**(1/2.2)
Image.fromarray((tone(x)*255).astype('u1')).save(o)
