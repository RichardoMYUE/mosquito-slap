# 听不见就量：每一声的响度、峰值、亮度、长短；编码后和原稿比对；5 个拍击两两的差别
import pickle,numpy as np,os; D=os.path.dirname(os.path.abspath(__file__)); C=pickle.load(open(D+'/wav/clips.pkl','rb')); SR=44100
def info(x): S=np.abs(np.fft.rfft(x*np.hanning(len(x))))**2; f=np.fft.rfftfreq(len(x),1/SR); e=np.sqrt(np.convolve(x*x,np.ones(882)/882,'same')); c=np.cumsum(S)/S.sum(); return len(x)/SR,np.abs(x).max(),20*np.log10(e.max()),(S*f).sum()/S.sum(),f[np.searchsorted(c,.1)],f[np.searchsorted(c,.9)],np.argmax(np.abs(x))/SR
print('名字            时长  峰值  最响dB  重心Hz  10%~90%Hz     峰在')
for k,x in C.items(): i=info(x); print(f'{k:14s} {i[0]:5.2f} {i[1]:5.2f} {i[2]:6.1f} {i[3]:7.0f}  {i[4]:5.0f}~{i[5]:5.0f}  {i[6]:.3f}')
