// 舞台：把玩法状态变成画面和声音。推荐流和详情页共用这一个舞台，进度天然接得上。
import { CONFIG as C } from '../core/config.js';
import { createSim } from '../core/sim.js';
import { createWorld, ID } from './world.js';
import { createFx } from './fx.js';
import { createBug } from './bug.js';
import { createHand } from './hand.js';
import { createRoom } from './break.js';
import { createHud, loadFont } from './hud.js';
import { SPR } from './sprites.js';
import { m4, trs, mul, W, P2, clamp, mix, step, back, spring, easeIn, easeOut } from './mat.js';
export async function createStage(canvas, audio, rng) {
  const world = await createWorld(canvas); await Promise.race([loadFont(), new Promise(r => setTimeout(r, 1500))]);
  const K = C.caught, fx = createFx(world), hud = createHud(world), bug = createBug(world), hand = createHand(world), room = createRoom(world, fx), sim = createSim(rng), U = world.U, M = m4(), trophy = { x: 325, y: 700, s: 0, a: 0 };
  let now = 0, shakeT = 9, shakeA = 0, frozen = 0, capT = -1, paperAt = null, flash = 0, hintA = 0, trailOn = 0, lookAt = [0, 0, 3], stuck = false, bangs = 0, quality = 1, dry = false; const st = { C, sim, world, fx, bug, hand, room, hud, perf: { frames: 0 }, ready: false };
  U.uPrintUv.value.set(...SPR.hand); const TR = ['gold', 'mat', 'plate'].map(n => ID['trophy.' + n]); TR.forEach((i, k) => world.info(i, 1, 1, 0, [.12, .75, .2][k])); for (const k of ['bug.', 'wing.']) for (const n in ID) if (n.startsWith(k)) world.info(ID[n], 1, 1, 0, k === 'bug.' ? .30 : 0);
  const shake = k => { shakeT = 0; shakeA = k; };

  function restart() { sim.reset(); room.reset(); hand.hide(); capT = -1; frozen = 0; paperAt = null; stuck = false; bangs = 0; world.paper.visible = false; world.show('trophy', false); world.show('bug', true); world.show('wing', true); trophy.s = 0; hintA = 0; hud.open = false; world.glory = 0; fx.glory = null; sim.events.length = 0; audio.reset(); }
  const HIT = { lamp: 1.25, wall: 1.3, ceiling: 1.2, bed: 1.35, pendant: 1.2, shelf: 1.1 };
  function on(e) {
    const p = W(e.x ?? 0, e.y ?? 0, (e.z ?? 0) + .1);
    switch (e.type) {
      case 'swing': audio.play('whoosh', e.x, e.valid ? .5 : .25); break;
      case 'dodge': trailOn = 1; audio.play('dodge', e.x, .5); break;
      case 'slam': fx.hit(p[0], p[1], p[2], .92); fx.dust(p[0], p[1] - .4, p[2] + .2, 5, .22); shake(HIT[sim.slap.item] ? 1 : .8); audio.slap(e.x, sim.misses); if (sim.slap.item !== 'face') room.person.jolt(.9); break;
      case 'pat': fx.dust(p[0], p[1], p[2] + .4, 3, .13); audio.play('pat', e.x, .32); break;
      case 'break': room.start(e.id, e.x, e.y); audio.breakItem(e.id, C.items[e.id].at[0][0]); hud.foresee(sim); break;
      case 'taunt': audio.play('taunt_' + e.id, sim.bug.x, .40); break;
      case 'land': trailOn = 0; fx.many(3, () => ({ spr: 'puff', x: bug.pos[0] + fx.R(-.2, .2), y: bug.pos[1] - .9, z: bug.pos[2], vx: fx.R(-1.4, 1.4), vy: .4, k: 4, s0: .05, s1: .12, life: .3, al: .5 })); break;
      case 'flyby': audio.play('near', e.x, .7); break;
      case 'caught': capT = 0; frozen = K.freeze; trailOn = 0; { const q = W(sim.bug.x, sim.bug.y, sim.bug.z + .02); paperAt = q; fx.smack(q[0], q[1], q[2]); } shake(1); hud.prepare(sim); audio.caught(sim.bug.x); room.person.jolt(1); fx.update(.012); break;
    }
  }
  room.onLand = k => audio.landed(k);

  // 拍中以后：静止 → 手慢慢拿开 → 纸片 → 飘落 → 飞进相框
  function ending(dt) {
    capT += dt; const t = capT, sl = sim.slap; hand.update(sl, m4B(), clamp((t - K.freeze) / (K.lift - K.freeze))); if (t < K.freeze) return;
    world.show('bug', false); world.show('wing', false); world.paper.visible = true;
    const at = (s, k) => { if (t >= s && t - dt < s) audio.ending(k); }; at(K.text, 'text'); at(K.text + .55, 'cricket'); at(K.peel + .02, 'paper'); at(K.card + .9, 'cricket');
    const s0 = bug.scale * (1 + .20 * step(K.lift + .02, K.lift + .16, t)), tilt = room.bedA * (C.perches[sim.bug.perch]?.bed ? 1 : 0), F = W(325, 497, .35), FT = 1.12, a = clamp((t - K.peel) / .30), b = clamp((t - K.peel - .28) / .62), c = clamp((t - K.peel - .90) / (K.hang - K.peel - .90)), p0 = paperAt; let x = p0[0], y = p0[1], z = p0[2] + .05, rx = 0, ry = 0, rz = tilt, s = s0, bend = 0, wave = 0;
    if (t < K.peel) { const w = clamp((t - K.lift) / .3); s = s0 * (1 + .10 * Math.exp(-Math.max(0, t - K.freeze) * 9) * Math.cos((t - K.freeze) * 34)); bend = .10 * w * (1 + Math.sin(now * 2.2) * .5); }
    else { bend = 1.15 * easeOut(a) * (1 - b); z += .8 * easeOut(a); const drop = Math.min(2.2, p0[1] + 3.4), sw = Math.sin(b * Math.PI * 2.5); x += sw * .85 * Math.sin(Math.PI * Math.min(1, b * 1.02) * .98 + .02); y -= drop * (b * .75 + .25 * easeIn(b)) - Math.abs(sw) * .22; rz += sw * .5 * (1 - c); rx = -.5 * Math.sin(b * Math.PI) - .3 * Math.abs(sw) * (1 - c); wave = b > 0 && c < 1 ? b * 9 : 0;
      if (c > 0) { const e = c * c * (3 - 2 * c), x1 = x, y1 = y, z1 = z; x = mix(x1, F[0], e) + Math.sin(e * Math.PI) * 1.3; y = mix(y1, F[1], easeIn(c) * .5 + e * .5); z = mix(z1, F[2], e) + Math.sin(e * Math.PI) * 2.2; ry = Math.PI * 2 * e; rz = mix(rz, .07, e); s = mix(s0, FT * 1.02, e); wave = (1 - e) * 9; rx *= 1 - e; }
      if (c >= 1) { if (!stuck) { stuck = true; audio.play('stamp', 325, .8); fx.many(12, i => { const g = i / 12 * 6.283; return { spr: 'spark', x: F[0] + Math.cos(g) * 1.2, y: F[1] + Math.sin(g) * 1.25, z: 1, vx: Math.cos(g) * 3, vy: Math.sin(g) * 3, k: 3, s0: .16, s1: .03, life: .6, r: 1, gr: .85, b: .4, al: -1, w: 3 }; }); } const d = t - K.hang; s *= 1 + .10 * Math.exp(-d * 9) * Math.cos(d * 30); bend = .03; } }
    trs(M, x, y, z, rx, ry, rz, s, s, s); world.PU.uM.value.set(...M, 0, 0, 0, 1); world.PU.uBend.value = bend; world.PU.uFront.value = t < K.lift + .16 ? 0 : t < K.peel ? 2.2 : 4.6; world.PU.uWave.value = wave;
    // 金相框从上面落下来，挂在墙上晃两下
    const d = t - K.peel - .35; if (d > 0) { world.show('trophy', true); const y0 = F[1] + 7 * Math.max(0, 1 - d / .34) ** 1.6, sway = d > .34 ? .10 * Math.exp(-(d - .34) * 3) * Math.sin((d - .34) * 11) : -.12, sq = d > .34 ? 1 + .05 * Math.exp(-(d - .34) * 9) * Math.cos((d - .34) * 36) : 1; if (d > .34 && !bangs) { bangs = 1; shake(.55); audio.play('hang', 325, .7); fx.dust(F[0], F[1] + 1.7, 0, 5, .25); } trs(M, F[0], y0, -.10, 0, 0, sway, FT * sq, FT * (2 - sq), FT); TR.forEach(i => world.set(i, M)); const q = [F[0] + Math.sin(sway) * 1.78 * FT, y0 - Math.cos(sway) * 1.78 * FT], [px, py] = P2(q[0], q[1], .04); trophy.x = px; trophy.y = py; trophy.a = -sway; trophy.s = FT * 1.0; }
    const g = clamp((t - K.hang) / .5); if (g > 0) world.glory = g; room.person.st.calm = step(K.peel + .6, K.card, t); if (t > K.card && Math.floor(t / 1.1) !== Math.floor((t - dt) / 1.1)) { const h = world.bed([1.75, -1.2, 1.6]); fx.emit({ spr: 'zz', x: h[0], y: h[1], z: h[2], vx: .55, vy: .85, k: .4, s0: .14, s1: .34, life: 1.9, rot: -.15, w: .18, sway: .16, r: .85, gr: .92, b: 1, al: 1, fout: .4, fin: .15 }); }
  }
  const m4B = () => room.B;

  Object.defineProperties(st, Object.getOwnPropertyDescriptors({
    size(w, h, d) { world.size(w, h, d); hud.layout(); }, safe(s) { Object.assign(hud.safe, s); }, restart, get now() { return now; }, get capT() { return capT; }, set quality(q) { quality = q; fx.amount = q >= 1 ? 1 : q >= .5 ? .5 : .3; U.uSway.value = q > .3 ? 1 : 0; }, get quality() { return quality; },
    // 点一下：坐标是设计画布像素
    tap(x, y) {
      if (sim.phase === 'caught') { if (hud.hitButton(x, y)) { audio.play('button', 325, .6); restart(); return 'again'; } if (capT > K.peel + .1 && capT < K.hang) capT = Math.max(capT, K.hang - .2); return 'wait'; }
      hintA = 0; const ok = sim.tap(x, y); for (const e of sim.events) if (e.type === 'swing') on(e); sim.events = sim.events.filter(e => e.type !== 'swing'); st.fresh = true; return ok ? 'hit' : 'pat';
    },
    update(dt) {
      if (frozen > 0) { const f = Math.min(frozen, dt); frozen -= f; dt -= f; capT += f; if (dt <= 0) { draw(0); return; } }
      now += dt; if (capT < 0) { sim.update(st.fresh ? Math.min(dt, 1 / 60) : dt); st.fresh = false; if (sim.events.length) { const ev = sim.events; sim.events = []; for (const e of ev) on(e); } }
      const b = sim.bug; if (capT < 0) { bug.update(sim, dt, now); hand.update(sim.slap, room.B); const q = bug.pos; const k = 1 - Math.exp(-dt * 14); for (let i = 0; i < 3; i++) lookAt[i] += (q[i] - lookAt[i]) * k; if (b.mode === 'dodge') { if (!trailOn) trailOn = 1; } else trailOn = 0; if (trailOn && dt > 0) fx.trail(q[0], q[1], q[2]); audio.buzz(b.x, b.near, b.mode !== 'rest', clamp((q[2] + 1.5) / 6)); }
      else { ending(dt); if (paperAt) { const [x, y] = P2(paperAt[0], paperAt[1], paperAt[2]); const g = capT < K.peel ? paperAt : W(325, 497, 1); for (let i = 0; i < 3; i++) lookAt[i] += (g[i] - lookAt[i]) * (1 - Math.exp(-dt * 5)); } }
      if (capT < 0 && dt > 0) hud.idle();
      room.update(dt, now, lookAt, sim.misses); if (capT >= 0) U.uMoon.value *= mix(.66, 1, step(K.lift, K.text + .3, capT));   // 拍中的一瞬四周暗下来，只剩那只手
      // 影子：蚊子和手投在墙上的一团暗
      if (capT < 0) { const q = bug.pos; if (!b.near) { fx.wallShadow(q[0], q[1] - .1, q[2], .62, .42); fx.halo(q[0], q[1] + .1, q[2] - .45, 1.45, .34); } } if (hand.shown && quality > .3) { const c = hand.cur; fx.wallShadow(c.x, c.y, c.z, 1.75, .5); }
      if (world.glory > 0 && capT > 0) { const F = W(325, 497, -1.2), r = 3.4 * back(world.glory), a = now * .25; fx.glory = [F[0], F[1], F[2], Math.cos(a) * r, Math.sin(a) * r, SPR.rays, .55 * world.glory]; } else fx.glory = null;
      // 3 秒没人点：蚊子身上浮出半透明的点按提示，点过一次就不再出现
      const want = !sim.learned && sim.wait > C.hintAfter ? 1 : 0; hintA += (want - hintA) * (1 - Math.exp(-dt * (want ? 6 : 30)));
      if (hintA > .02) { const q = bug.pos, c = now % 1.15, F = (x, y) => { const [a, d] = P2(x, y, q[2]); return W(a, d, 4.4); }, k = 10.6 / (15 - q[2]), t0 = F(q[0] + .42, q[1] - .72), r0 = F(q[0], q[1] + .02), press = c < .28 ? step(0, .28, c) : 1 - step(.42, .7, c); fx.emit({ spr: 'tap', x: t0[0], y: t0[1] + .30 * k * (press - 1), z: t0[2], s0: .56 * k * (1 - .12 * press), s1: .56 * k * (1 - .12 * press), sq: 1.167, life: Math.max(.002, dt * 1.5), fin: .0001, fout: .001, al: .82 * hintA }); if (c > .28) { const e = (c - .28) / .87; fx.emit({ spr: 'ring', x: r0[0], y: r0[1], z: r0[2] - .1, s0: k * (.25 + easeOut(e)), s1: k * (.25 + easeOut(e)), life: Math.max(.002, dt * 1.5), fin: .0001, fout: .001, al: -.85 * hintA * (1 - e) }); } }
      draw(dt);
    },
    draw: () => draw(0),
    // 第一次点按之前把所有模型、贴图、着色器都真正画一遍，避免第一下卡
    warm() { hud.warm(); bug.update(sim, .016, 0); const keep = []; for (const k in world.objs) { keep.push([k, world.objs[k].visible]); world.objs[k].visible = true; } world.arm.visible = world.paper.visible = world.trail.visible = true; for (const k in SPR) fx.emit({ spr: k, x: 0, y: 0, z: 1, s0: .1, s1: .1, life: .5 }); fx.decal('w', { spr: 'crack', x: 0, y: 0, z: 0, u: [.1, 0, 0], v: [0, .1, 0] }); fx.update(.05); world.under.mesh.visible = world.over.mesh.visible = true; world.trail.visible = true; world.flush(); world.snapPaper(() => bug.splat()); keep.forEach(([k]) => { world.objs[k].visible = true; }); world.arm.visible = world.paper.visible = world.trail.visible = true; world.flush(); world.dirty(); world.render(); hud.render(); world.renderer.getContext().readPixels(0, 0, 1, 1, 6408, 5121, new Uint8Array(4)); keep.forEach(([k, v]) => { world.objs[k].visible = v; }); world.arm.visible = world.paper.visible = world.trail.visible = false; restart();
      // 再把“拍一下、砸坏、躲开”和“拍中、飘落、出结果卡”的代码空跑一遍（此时声音还没启用），第一次点就不会撞上现场编译
      dry = true; const go = n => { for (let i = 0; i < n; i++) st.update(1 / 60); }, c = C.hit.chance[0]; st.tap(sim.bug.x, sim.bug.y); go(23); st.tap(sim.bug.x, sim.bug.y); go(23); C.hit.chance[2] = 1; st.tap(sim.bug.x, sim.bug.y); go(8); if (capT >= 0) { frozen = 0; capT = K.peel - .05; go(8); capT = K.hang - .05; go(6); } C.hit.chance[2] = c; dry = false; restart(); now = 0; sim.learned = false; sim.wait = 0; st.update(.016); st.ready = true; },
    // 显卡上下文丢了再回来：贴图由 three 重传，自己画出来的那两张要重画
    restore() { world.dirty(); world.snapPaper(() => bug.splat()); st.update(0); }, dispose() { world.dispose(); },
  }));
  function draw(dt) {
    shakeT += dt; const T = C.shake.time, k = shakeT < T ? (1 - shakeT / T) * shakeA * C.shake.px * world.view.k : 0; U.uShake.value.set(Math.sin(shakeT * 190) * k * 2 / world.view.w * .7, Math.cos(shakeT * 150) * k * 2 / world.view.h); U.uTime.value = now;
    fx.update(dt); hud.update(sim, capT, now, trophy.s ? trophy : null); world.flush(); if (dry) return; world.render(); hud.render(); st.perf.calls = world.renderer.info.render.calls; st.perf.tris = world.renderer.info.render.triangles;
  }
  return st;
}
