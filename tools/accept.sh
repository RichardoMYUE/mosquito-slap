# 官方自检：对刚打好的 ZIP 跑。A=推荐流点按（像素比 1、2 各一遍），cold=详情页单独冷启动；并行
CLI="$LOCALAPPDATA/Programs/douyin-interact-bridge-cli/douyin-interact-bridge-cli.exe"; R="D:/抖音小站/这只蚊子打不着"; ZIP="$R/game/.douyin-interact-bridge-cli/douyin-interact-content.zip"; OUT="$R/tools/out/accept"; rm -rf "$OUT"; mkdir -p "$OUT"
( "$CLI" preview "$ZIP" --json --no-open --port 0 --selftest-browser auto --actions "$R/tools/accept/A.json" --evidence "$OUT/A" > "$OUT/A.json" 2> "$OUT/A.err"; echo "A exit $?" ) &
( "$CLI" preview "$ZIP" --json --no-open --port 0 --selftest-browser auto --scene detail --evidence "$OUT/cold" > "$OUT/cold.json" 2> "$OUT/cold.err"; echo "cold exit $?" ) & wait
PYTHONIOENCODING=utf-8 python - "$OUT" <<'P'
import json,glob,os,sys
for f in sorted(glob.glob(sys.argv[1]+'/*.json')):
    try: d=json.load(open(f,encoding='utf8'))
    except Exception as e: print(os.path.basename(f),'JSON 解析失败',e,open(f.replace('.json','.err'),encoding='utf8').read()[-600:]); continue
    s=d.get('selftest') or {}; print(os.path.basename(f),'ok=',d.get('ok'),{k:s.get(k) for k in('startup','round_trip','actions','error')},'运行错误',len((d.get('report')or{}).get('errors')or[]),(d.get('message') or d.get('error') or '') if not d.get('ok') else '')
    for r in s.get('pixel_ratio_runs') or []: a=r.get('actions'); a=a if isinstance(a,list) else (r.get('steps') or []); print('   DPR',r.get('pixel_ratio') or r.get('dpr'),[(q.get('id'),q.get('status'),q.get('error_code')) for q in a if isinstance(q,dict)],{k:v for k,v in r.items() if isinstance(v,(str,int,float,bool))})
P
