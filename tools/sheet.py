# 拼图：python sheet.py 输出.png 每行几张 缩放 图片...
import sys; from PIL import Image
o,n,k=sys.argv[1],int(sys.argv[2]),float(sys.argv[3]); I=[Image.open(f).convert('RGB') for f in sys.argv[4:]]; w,h=[int(v*k) for v in I[0].size]; r=(len(I)+n-1)//n; S=Image.new('RGB',(w*n,h*r))
for i,m in enumerate(I): S.paste(m.resize((w,h),Image.LANCZOS),(i%n*w,i//n*h))
S.save(o)
