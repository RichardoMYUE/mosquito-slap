// 规则测试：node tests/rules.test.mjs    只跑数学和流程，不需要浏览器
import assert from 'node:assert/strict';
import { CONFIG as C } from '../game/core/config.js';
import { quickRound, seeded, titleOf, lossLine, hitRadius, chanceOf } from '../game/core/rules.js';
import { createSim } from '../game/core/sim.js';
const ok = (name, f) => { const r = f(); console.log('通过  ' + name + (r ? '：' + r : '')); }, step = (s, t) => { for (let i = 0; i < Math.round(t * 60); i++) s.update(1 / 60); };
const slapUntil = (s, n) => { while (s.phase === 'play' && s.taps < n) { s.tap(s.bug.x, s.bug.y); step(s, .4); } }, never = f => { const c = [...C.hit.chance]; C.hit.chance.fill(0); try { return f(); } finally { C.hit.chance.splice(0, 15, ...c); } };

ok('命中率表就是需求里的 15 个数', () => assert.deepEqual(C.hit.chance, [0, 0, 0, 0, 0, .05, .10, .15, .22, .30, .40, .50, .65, .80, 1]));
ok('10 万局', () => {
  const rng = seeded(20260315), N = 100000, h = Array(16).fill(0), t = {}; let sum = 0; for (let i = 0; i < N; i++) { const n = quickRound(rng); h[n]++; sum += n; const k = titleOf(n); t[k] = (t[k] || 0) + 1; }
  let exact = 0, live = 1; for (let n = 1; n <= 15; n++) { exact += n * live * chanceOf(n); live *= 1 - chanceOf(n); }
  assert.equal(h.slice(1, 6).reduce((a, b) => a + b), 0, '前 5 次不能命中'); assert.ok(h[15] > 0 && live === 0, '第 15 次必中'); assert.ok(Math.abs(sum / N - exact) < .03 && Math.abs(sum / N - 9.9) < .05);
  return `平均 ${(sum / N).toFixed(3)} 次拍中（按概率表算是 ${exact.toFixed(3)}），前 5 次命中 0 局，最多 15 次；分布 ${h.slice(6).map((v, i) => `${i + 6}:${(v / N * 100).toFixed(1)}%`).join(' ')}；称号 ${Object.entries(t).map(([k, v]) => `${k} ${(v / N * 100).toFixed(1)}%`).join('、')}`;
});
ok('带动作的完整流程 3000 局，结果和纯数学一致', () => {
  let sum = 0, early = 0; for (let r = 0; r < 3000; r++) { const s = createSim(seeded(r * 7 + 3)); slapUntil(s, 99); assert.equal(s.phase, 'caught'); assert.equal(s.broken.length, s.misses, '每次拍空坏一样'); assert.equal(new Set(s.broken).size, s.broken.length, '不重复坏'); assert.equal(s.broken[0], 'lamp'); assert.equal(s.taps, s.misses + 1); if (s.taps < 6) early++; sum += s.taps; }
  assert.equal(early, 0); assert.ok(Math.abs(sum / 3000 - 9.9) < .15); return `平均 ${(sum / 3000).toFixed(2)} 次`;
});
ok('判定圈约为蚊子的 1.8 倍', () => { assert.ok(Math.abs(hitRadius * 2 / C.mosquito.size - 1.8) < 1e-9); const s = createSim(seeded(1)); assert.equal(s.tap(s.bug.x + hitRadius - 1, s.bug.y), true); const q = createSim(seeded(1)); assert.equal(q.tap(q.bug.x + hitRadius + 1, q.bug.y), false); });
ok('点远处：不计次、不坏东西、不提高概率', () => { const s = createSim(seeded(2)); for (let i = 0; i < 60; i++) { const far = s.bug.x > 330 ? s.bug.x - 260 : s.bug.x + 260; assert.equal(s.tap(far, s.bug.y + 200), false); step(s, .4); } assert.equal(s.taps, 0); assert.equal(s.misses, 0); assert.equal(s.broken.length, 0); assert.equal(s.far, 60); assert.equal(s.phase, 'play'); });
ok('点下去当场定中不中：判定在动画之前，之后不会变', () => { for (let r = 0; r < 400; r++) { const s = createSim(seeded(r)); while (s.phase === 'play') { s.tap(s.bug.x, s.bug.y); const fixed = s.slap.hit; for (let i = 0; i < 24; i++) { s.update(1 / 60); if (s.phase === 'play') assert.equal(s.slap.hit, fixed); } assert.equal(s.phase === 'caught', fixed); } } });
ok('14 样全部能坏，一样不重复', () => never(() => { for (let r = 0; r < 200; r++) { const s = createSim(seeded(r + 50)); slapUntil(s, 14); assert.equal(new Set(s.broken).size, 14); assert.equal(s.broken.length, 14); } }));
ok('连续两次躲法不同，六种都出现', () => never(() => { const seen = new Set(); let last = ''; const s = createSim(seeded(9)); for (let i = 0; i < 300; i++) { s.tap(s.bug.x, s.bug.y); step(s, .4); assert.notEqual(s.dodge, last); last = s.dodge; seen.add(last); } assert.equal(seen.size, C.dodges.length); }));
ok('称号边界', () => { const w = { 6: '运气不错', 7: '运气不错', 8: '拆迁队', 10: '拆迁队', 11: '蚊子没事，家没了', 13: '蚊子没事，家没了', 14: '跟它耗上了', 15: '跟它耗上了' }; for (const n in w) assert.equal(titleOf(+n), w[n]); });
ok('损失清单最多 4 样', () => { const all = Object.keys(C.items); for (let n = 1; n <= 14; n++) { const l = lossLine(all.slice(0, n)); assert.ok(l.names.length <= 4); assert.equal(l.more, n > 4 ? n : 0); } });
ok('重开后全部清零', () => { const s = createSim(seeded(77)); slapUntil(s, 99); s.reset(); assert.deepEqual([s.phase, s.taps, s.misses, s.far, s.broken.length, s.queue, s.slap.on, s.bug.perch, s.bedAt], ['play', 0, 0, 0, 0, null, false, C.mosquito.start, -1]); for (let i = 0; i < 5; i++) { s.tap(s.bug.x, s.bug.y); step(s, .4); assert.equal(s.phase, 'play', '重开后前 5 次仍不命中'); } });
ok('节奏：两拍间隔 ≤ 0.4 秒，提前点立刻接上，飞行 ≤ 0.35 秒', () => never(() => { assert.ok(C.slap.cycle <= .4 && C.mosquito.flight <= .35 && C.mosquito.maxHop <= 360); const s = createSim(seeded(4)); s.tap(s.bug.x, s.bug.y); step(s, .1); s.tap(s.bug.x, s.bug.y); let t = .1; while (s.taps < 2) { s.update(1 / 60); t += 1 / 60; } assert.ok(t <= .4); return `接上下一拍用了 ${t.toFixed(3)} 秒`; }));
ok('蚊子位置始终在中间区域、一次不飞过半屏', () => never(() => { let lo = 1e9, hi = -1e9, far = 0; for (let r = 0; r < 60; r++) { const s = createSim(seeded(r + 300)); let px = null; for (let i = 0; i < 1500; i++) { if (i % 47 === 0) s.tap(s.bug.x, s.bug.y); s.update(1 / 60); if (s.bug.mode === 'rest') { lo = Math.min(lo, s.bug.x); hi = Math.max(hi, s.bug.x); if (px && (px[0] !== s.bug.perch)) far = Math.max(far, Math.hypot(s.bug.x - px[1], s.bug.y - px[2])); px = [s.bug.perch, s.bug.x, s.bug.y]; } } } assert.ok(lo >= 60 && hi <= 612, `${lo}-${hi}`); assert.ok(far <= 372); return `停留 x ${lo.toFixed(0)}–${hi.toFixed(0)}，最远一跳 ${far.toFixed(0)} px`; }));
console.log('规则测试全部通过');
