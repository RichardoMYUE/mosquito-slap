// 灰盒试玩：每隔 0.75 秒点一次蚊子，前五拍逐帧拼图；另跑 300 局量节奏和约束
import { serve, launch } from './cdp.mjs'; import path from 'node:path'; const R = path.resolve(import.meta.dirname, '..'), O = path.join(R, 'tools/out/grey');
const srv = await serve(R), b = await launch({ gpu: true }), p = await b.page({ width: 360, height: 780, dpr: 1 }); await p.goto(srv.url + 'tools/greybox/index.html?seed=4');
await p.ev('__tick(16.667,30)'); await p.shot(O + '/00.png'); let k = 1; const pts = [0.05, 0.1, 0.15, 0.2, 0.25, 0.32, 0.42, 0.75];
for (let i = 0; i < 6; i++) { await p.ev('sim.tap(sim.bug.x+20,sim.bug.y+10)'); let now = 0; for (const t of pts) { await p.ev(`__tick(1000/120,${Math.round((t - now) * 120)})`); now = t; await p.shot(`${O}/${String(k++).padStart(2, '0')}.png`); } }
console.log(p.logs.join('\n') || '无报错'); await b.close(); srv.close();
