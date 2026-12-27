// 节奏和约束：程序代玩 N 局，量飞行距离/时长、躲法不重复、第一次坏台灯、能连着拍、区域不出界
import { createSim } from '../game/core/sim.js'; import { seeded, itemGap } from '../game/core/rules.js'; import { CONFIG as C } from '../game/core/config.js';
const N = +(process.argv[2] || 2000); const o = { 局: N, 最远一跳: 0, 最长飞行: 0, 躲法重复: 0, 首样不是台灯: 0, 出界: 0, 重复坏: 0, 拍空没坏: 0 }; const dodge = {}, near = [], count = {}, land = {}; const o2 = {}; let rounds = [], onBroken = 0, all = 0;
for (let i = 0; i < N; i++) {
  const s = createSim(seeded(i + 1)), r = seeded(i + 999); let last = '', next = 0.2 + r(), from = null, t0 = 0, mode = 'rest', n = 0;
  while (s.phase === 'play' && n++ < 1e5) {
    s.update(1 / 120); for (const e of s.events.splice(0)) { if (e.type === 'dodge') { all++; dodge[e.id] = (dodge[e.id] || 0) + 1; if (e.id === last) o.躲法重复++; last = e.id; } if (e.type === 'break') { near.push(itemGap(e.id, e.x, e.y)); count[e.id] = (count[e.id] || 0) + 1; if (e.n === 1 && e.id !== 'lamp') o.首样不是台灯++; } if (e.type === 'land') { land[e.on] = (land[e.on] || 0) + 1; } }
    const b = s.bug; if (b.to !== o2.to) { o2.to = b.to; mode = ''; } if (b.mode !== mode) { if (b.mode !== 'rest') { t0 = s.time; from = b.from; o.最远一跳 = Math.max(o.最远一跳, Math.hypot(b.to.x - from.x, b.to.y - from.y)); } else if (mode) o.最长飞行 = Math.max(o.最长飞行, s.time - t0); mode = b.mode; }
    if (b.mode === 'rest' && (b.x < 50 || b.x > 600 || b.y < 236 || b.y > 1220)) o.出界++;
    if (s.time >= next) { s.tap(b.x + (r() - .5) * 100, b.y + (r() - .5) * 100); next = s.time + 0.3 + r() * 0.8; }
  }
  if (new Set(s.broken).size !== s.broken.length) o.重复坏++; if (s.broken.length !== s.misses) o.拍空没坏++; rounds.push(s.taps);
}
near.sort((a, b) => a - b); const q = f => Math.round(near[Math.floor(near.length * f)]); console.log({ ...o, 平均拍数: rounds.reduce((a, b) => a + b) / N, 坏的东西离落点: { 中位: q(.5), p90: q(.9), 最远: q(.9999) } }); console.log('躲法', dodge); console.log('各样坏掉的比例', Object.fromEntries(Object.entries(count).map(([k, v]) => [k, +(v / N).toFixed(2)]))); console.log('躲开后落在', land);
