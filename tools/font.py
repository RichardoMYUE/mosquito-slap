# 从思源黑体（开源授权 OFL）取最粗的字重，只留游戏里真正用到的字。改了文案要重跑。
import re,pathlib; from fontTools.ttLib import TTFont; from fontTools.varLib.instancer import instantiateVariableFont; from fontTools import subset
R=pathlib.Path(__file__).resolve().parent.parent/'game'; ch=set(map(chr,range(32,127)))
for p in [R/'core/config.js',R/'core/rules.js',R/'view/hud.js']:
    for m in re.findall(r"'([^'\n]*)'|`([^`\n]*)`",p.read_text('utf8')): ch|=set(m[0]+m[1])
ch|=set('，。、！？：“”·×'); f=instantiateVariableFont(TTFont('C:/Windows/Fonts/NotoSansSC-VF.ttf'),{'wght':900}); o=subset.Options(); o.layout_features=['kern']; o.name_IDs=['*']; s=subset.Subsetter(o); s.populate(text=''.join(ch)); s.subset(f); (R/'fonts').mkdir(exist_ok=True); f.save(R/'fonts/Game.ttf'); print(len(ch),'字',(R/'fonts/Game.ttf').stat().st_size//1024,'KB')
