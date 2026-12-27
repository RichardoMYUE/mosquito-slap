// 14 样东西，14 种坏法。每种都是“坏了多久 → 每个零件在哪儿”的函数：预先切好的碎片 + 直接按时间算的抛物线和回弹。
import { ID, OBJ, PARTS } from './world.js';
import { m4, mul, trs, axis, apply, W, clamp, mix, step, easeIn, easeOut, back, spring, fall, landAt, seeded } from './mat.js';
import { CONFIG as C } from '../core/config.js';
import { SPR } from './sprites.js';
import { createPerson, HD } from './person.js';
const NST = -1.26, LAMP = [-1.84, NST, .05], BED = new Set(['bed', 'pillow', 'face', 'arm', 'phone']);
export function createRoom(world, fx) {
  const loc = PARTS.map(p => trs(m4(), ...p.p)), B = m4(), out = m4(), dirty = new Uint8Array(PARTS.length).fill(1), bedded = PARTS.map(p => BED.has(p.o)); let bedMoving = false, bedA = 0, extra = null; const live = new Map(), light = { lamp: 2, moon: .62 }; let rnd = seeded(5); const R = (a, b) => a + (b - a) * rnd();
  const put = (i, m) => { loc[i].set(m); dirty[i] = 1; }, M = m4(), Q = m4(), L = m4(), zero = trs(m4(), 0, -99, 0, 0, 0, 0, 0, 0, 0), id = n => ID[n];
  const person = createPerson(world, put), P = i => PARTS[i].p, move = (i, v) => { const q = i * 16 + 12; world.pose[q] = v; }, hide = i => put(i, zero), rest = i => { put(i, trs(M, ...P(i))); world.info(i, 0, 1, 0, 0); };
  // 一块碎片：从原位飞出去，落在 floor 上弹几下停住；floor 为 null 就一直掉出画面
  function frag(i, o) {
    const p = o.p || P(i), b = PARTS[i].b, hh = Math.min(b[3] - b[0], b[4] - b[1], b[5] - b[2]) * .4, ax = [R(-1, 1), R(-1, 1), R(-1, 1)], g = o.g || 27, fl = o.floor == null ? -9 : o.floor + hh, T = landAt(p[1], o.v[1], fl, g), e = o.e ?? .34, k = 2.6, d0 = o.delay || 0, turn = (1 - Math.exp(-k * T * 1.6)) / k; let w = R(6, 15) * (o.spin ?? 1); if (o.flat) { w = (o.flat === 'x' ? Math.PI * 2.5 + R(-.15, .15) : Math.PI * 2 + R(.06, .20)) / turn; if (o.flat === 'x') { ax[0] = 1; ax[1] *= .12; ax[2] *= .12; } }   // flat：转够整圈，平平地躺下
   
    const l = Math.hypot(...ax); return t => { t -= d0; if (t < 0) { return put(i, o.wait ? trs(M, ...p) : zero); } const y = fall(p[1], o.v[1], fl, g, e, t); if (y < -8.5) return hide(i); const h = Math.min(t, T) + (t > T ? (1 - Math.exp(-(t - T) * 7)) / 7 * .6 : 0), a = w * (1 - Math.exp(-k * Math.min(t, T * 1.6))) / k; put(i, axis(M, p[0] + o.v[0] * h, y, p[2] + o.v[2] * h, ax[0] / l, ax[1] / l, ax[2] / l, a, o.s || 1)); };
  }
  const shards = (o, f) => OBJ[o + '*'].ids.filter(i => /^s\d+$/.test(PARTS[i].n)).map((i, k) => { move(i, 1); return frag(i, f(P(i), k, i)); }), run = (l, t) => { for (const f of l) f(t); }, show = k => world.show(k, true);
  // 绕某个点转：rest 姿态的零件整体转动
  const about = (i, cx, cy, cz, rx, ry, rz, dx = 0, dy = 0, dz = 0, sx = 1, sy = 1, sz = 1) => { trs(Q, cx + dx, cy + dy, cz + dz, rx, ry, rz, sx, sy, sz); trs(L, P(i)[0] - cx, P(i)[1] - cy, P(i)[2] - cz); put(i, mul(M, Q, L)); };
  const px = (x, y, z) => W(x, y, z);
  const DEF = {
    lamp() {   // 底座炸碎，灯罩弹飞、翻个身扣在桌上，灯闪两下灭掉
      show('lamp*'); ['lamp.base', 'lamp.bulb'].forEach(n => hide(id(n))); const c = [LAMP[0], NST + .4, LAMP[2]], list = shards('lamp', p => ({ v: [(p[0] - c[0]) * R(6, 10) + R(-1, 1), R(3, 8), Math.abs(p[2] - c[2]) * 6 + R(.5, 3)], floor: NST, s: 1 })), sh = id('lamp.shade'), sp = P(sh), st = id('lamp.stem'), p0 = P(st); move(sh, 1); move(st, 1);
      fx.sparks(LAMP[0], .2, .4, 14, 8); fx.dust(LAMP[0], NST + .3, .6, 7, .34); fx.chips('chip', LAMP[0], NST + .4, .5, 12, 6, .05, NST + .04, [.55, .95, .9]);
      return { end: 1.7, step(t) { run(list, t); const fl = NST + .66, y = fall(sp[1], 8.6, fl, 27, .32, t), T = landAt(sp[1], 8.6, fl, 27), u = clamp(t / T), a = -4.9 * easeOut(u) + (t > T ? .20 * Math.exp(-(t - T) * 5) * Math.sin((t - T) * 17) : 0), s = t > T ? 1 - .16 * Math.exp(-(t - T) * 12) * Math.cos((t - T) * 40) : 1; put(sh, trs(M, sp[0] + .12 * u, y, sp[2] + .55 * u, .25 * u, .5 * u, a, 2 - s, s, 1)); put(st, trs(M, p0[0] - .55 * u, fall(p0[1], 3, NST + .06, 27, .3, t), p0[2] + .9 * u, .3 * u, .6 * u, -7.6 * easeOut(t * 2.2)));
        light.lamp = t < .04 ? 2.7 : 2.4 * (1 - step(.04, .30, t)); light.moon = mix(.62, .98, step(.16, .7, t)); } };
    },
    cup() {   // 杯子倒下、滚半圈，水漫开顺着桌沿往下淌
      const m = id('cup.mug'), w = id('cup.water'), pu = id('cup.puddle'), c = P(m), q = P(pu); move(m, 1); move(pu, 1); show('cup*'); hide(w); world.info(pu, 1, 1, 0, 0); fx.many(14, () => ({ spr: 'drop', x: c[0], y: c[1] + .5, z: c[2] + .2, vx: fx.R(-4.5, 4.5), vy: fx.R(3, 8), vz: fx.R(0, 2), g: 26, s0: .08, s1: .06, life: fx.R(.4, .75), sq: 1.3, w: fx.R(-3, 3) }));
      return { end: 1.6, step(t) { const T = .17, a = t < T ? 1.66 * easeIn(t / T) : 1.66 - .34 * Math.abs(Math.sin((t - T) * 13)) * Math.exp(-(t - T) * 7), r = spring(t - .1, 7, 5); put(m, trs(M, c[0] - .10 - .10 * r, c[1] + .22 * Math.min(1, a / 1.5) + .20 * Math.sin(Math.min(1, t / T) * Math.PI) * .6, c[2] + .10, .5 * r, 0, a)); const s = back(clamp((t - .08) / .45)), dr = step(.3, 1.3, t); put(pu, trs(M, q[0], q[1] + .004, q[2], 0, 0, 0, Math.max(.001, s), Math.max(.001, mix(.35, 1, dr)), Math.max(.001, s))); } };
    },
    clock() {   // 弹簧“啵嘤”弹出来，两只铃飞走，齿轮满桌滚，指针耷拉下来
      show('clock*'); const g = ['body', 'dial', 'hh', 'mh'].map(n => id('clock.' + n)), k = P(id('clock.hh')), c = [k[0], k[1], .75]; g.forEach(i => move(i, 1)); const fly = [['bellL', [-.7, 9, .9], NST], ['bellR', [1.3, 8, 1.1], NST], ['ham', [1.0, 11, 3.0], null], ['legL', [-.8, 4, .9], NST], ['legR', [1.6, 4, .8], NST]].map(([n, v, f]) => { const i = id('clock.' + n); move(i, 1); return frag(i, { v, floor: f, e: .5 }); }), gr = [0, 1, 2].map(j => { const i = id('clock.gear' + j); move(i, 1); return frag(i, { v: [[-1.3, 2.2, .7][j], [6, 7.5, 9][j], [1.0, .8, .9][j]], floor: NST, e: .5, spin: 1.2 }); }), s1 = id('clock.spr1'), s2 = id('clock.spr2'); move(s1, 1); move(s2, 1);
      fx.sparks(c[0], c[1], c[2] + .2, 6, 5); fx.dust(c[0], c[1], c[2] + .2, 4, .22);
      return { end: 2.6, step(t) { run(fly, t); run(gr, t); const d = easeOut(t / .22), wob = Math.exp(-t * 4) * Math.sin(t * 30) * .16, rx = -.34 * d, rz = .30 * d + wob; for (const i of g) { let r = 0; const wild = Math.exp(-Math.max(0, t - .1) * 2.6) * clamp(t * 9); if (i === g[2]) r = -1.5 * wild * Math.sin(t * 13); if (i === g[3]) r = -2.4 * wild * Math.sin(t * 17); trs(Q, c[0], c[1] - .13 * d + .3 * Math.max(0, Math.sin(Math.min(1, t / .24) * Math.PI)), c[2] + .1 * d, rx, 0, rz); trs(L, P(i)[0] - c[0], P(i)[1] - c[1], P(i)[2] - c[2], 0, 0, r - (r ? rz : 0)); put(i, mul(M, Q, L)); }
        for (const [i, a, b0, w] of [[s1, -.42, 1.0, 21], [s2, .62, .85, 26]]) { const e = clamp(t / .08) * (1 + .75 * Math.exp(-t * 3.4) * Math.sin(t * w + .6)); trs(M, c[0] + (i === s1 ? -.08 : .12), c[1] + .16, c[2] + .1, .15, 0, -a + .34 * Math.exp(-t * 2.4) * Math.sin(t * w * .62), 1.15, Math.max(.01, e * b0), 1.15); put(i, M); } } };
    },
    frame() {   // 先挂着一个角荡两下，再滑脱，磕在床头上，玻璃碎一地
      show('frame*'); const g = ['border', 'photo'].map(n => id('frame.' + n)), nail = id('frame.nail'), f = P(g[0]), c = [f[0] - .66, f[1] - .06, f[2]], T = .46, fl = .46; g.forEach(i => move(i, 1)); put(nail, trs(M, ...P(nail))); move(nail, 1); const list = shards('frame', p => ({ v: [(p[0] - f[0]) * 4 + R(-1, 1), R(1, 5), R(2, 5)], floor: null, spin: .8 }));
      const pose = (th, x, y, z, rx, t) => { for (const i of g) { trs(Q, x, y, z, rx, 0, th); trs(L, P(i)[0] - f[0], P(i)[1] - f[1] + .85, P(i)[2] - f[2]); put(i, mul(M, Q, L)); } }, th = t => -1.02 * (1 - Math.cos(t * 9.2) * Math.exp(-t * 1.1)) * .82; const ctr = a => [c[0] + .66 * Math.cos(a) + .79 * Math.sin(a), c[1] + .66 * Math.sin(a) - .79 * Math.cos(a)];
      return { end: 1.9, step(t) { run(list, t); if (t < T) { const a = th(t), q = ctr(a); pose(a, q[0], q[1], f[2] + .06, 0); } else { const a0 = th(T), q = ctr(a0), d = t - T, y = fall(q[1], -1, fl, 27, .34, d), L0 = landAt(q[1], -1, fl, 27), u = clamp(d / L0), a = mix(a0, .20, easeOut(u)) + (d > L0 ? .13 * Math.exp(-(d - L0) * 5) * Math.sin((d - L0) * 19) : 0); pose(a, mix(q[0], .30, u), y, -1.38 + .16 * u, -.10 * u); } }, at: T + .17, then() { fx.dust(.3, -.5, -.9, 5, .24); } };
    },
    pot() {   // 陶片四溅，土堆在窗台上，整棵植物歪倒
      show('pot*'); hide(id('pot.pot')); hide(id('pot.soil')); const h = id('pot.heap'), pl = id('pot.plant'), g = P(pl), hp = P(h); move(h, 1); move(pl, 1); const list = shards('pot', p => { const out = Math.abs(p[0] - g[0]) > .16 && p[2] > -.85; return { v: [(p[0] - g[0]) * 11 + R(-1, 1), R(2, 7), (p[2] + .85) * 7 + (out ? 2.6 : .2)], floor: out ? null : .54 }; }); fx.chips('dirt', g[0], g[1], g[2] + .3, 16, 6, .07); fx.dust(g[0], g[1] - .2, g[2] + .4, 6, .3, 1, [.72, .62, .60]);
      return { end: 1.8, step(t) { run(list, t); const s = back(clamp(t / .2)); put(h, trs(M, hp[0], hp[1], hp[2], 0, 0, 0, Math.max(.001, s), Math.max(.001, s), Math.max(.001, s))); const T = .30, a = t < T ? 1.42 * easeIn(t / T) : 1.42 + .20 * Math.exp(-(t - T) * 4) * Math.sin((t - T) * 15), y = fall(g[1], 3.4, .70, 27, .28, t); put(pl, trs(M, g[0] - .02, y, g[2] + .20, .18, 0, -a)); } };
    },
    phone() {   // 弹起来翻个跟头，屏幕碎了还在闪
      show('phone*'); const g = ['body', 'screen', 'crack'].map(n => id('phone.' + n)), c = P(g[0]), ax = [.961, -.1445, .2355], T = landAt(0, 7.6, 0, 27); fx.sparks(c[0], c[1] + .2, c[2] + .2, 8, 6); fx.chips('spark', c[0], c[1] + .1, c[2] + .3, 8, 5, .05, null, [.7, .95, 1]);
      return { end: 2.2, step(t) { const u = clamp(t / T), y = c[1] + fall(0, 7.6, 0, 27, .3, t), a = -Math.PI * 2 * (u * .7 + .3 * easeOut(u)); axis(M, c[0], y, c[2], ...ax, a); for (const i of g) put(i, M); hide(g[1]); const f = t < .12 ? 0 : t < 1.9 ? (Math.sin(t * 61) + Math.sin(t * 37) > -.4 ? 1 : .22) : 1; world.info(g[2], 1, f, 0, 0); } };
    },
    shelf() {   // 右边支架脱落，搁板一斜，书一本接一本滑下去，最后一本慢半拍
      const bd = id('shelf.board'), bl = id('shelf.brL'), br = id('shelf.brR'), c = P(bd); [bd, br, bl].forEach(i => move(i, 1)); const drop = frag(br, { v: [1.6, 2, 2.2], floor: null }), bk = OBJ.shelf.ids.filter(i => PARTS[i].n.startsWith('bk')), goal = [null, [-3.05, .06, -.95, 1.52], [-1.45, .16, -.72, -1.50], [-2.9, .30, -.88, 1.62], [-1.62, .42, -.80, -1.66], [-1.30, .60, -.55, -1.38], [-1.15, .10, .1, -1.56], [-2.2, .10, -.95, 1.5]], order = [9, 1.25, .52, .62, .34, .26, .10, .02]; bk.forEach(i => move(i, 1));
      fx.dust(c[0] + 1.7, c[1], c[2] + .5, 6, .28);
      return { end: 3.0, step(t) { run([drop], t); const a = -.60 * spring(t, 13, 5.2); about(bd, c[0], c[1], c[2], 0, 0, a); for (const i of bk) { const n = +PARTS[i].n.slice(2), p = P(i), g = goal[n], d = t - order[n]; if (!g || d < 0) { const s = n ? 0 : .12 * step(.1, .5, t); about(i, c[0], c[1], c[2], 0, 0, a, s * Math.cos(a), s * Math.sin(a)); continue; }
        const rx = p[0] - c[0], ry = p[1] - c[1], x0 = c[0] + rx * Math.cos(-.5) - ry * Math.sin(-.5), y0 = c[1] + rx * Math.sin(-.5) + ry * Math.cos(-.5), slide = .16; if (d < slide) { const s = easeIn(d / slide) * .5; put(i, trs(M, x0 + s * .85, y0 - s * .5, p[2] + .1 * d / slide, 0, 0, -.5)); continue; } const e = d - slide, fl = NST + g[1] + .06, y1 = y0 - .25, T = landAt(y1, 1.2, fl, 27), u = clamp(e / T), over = e > T ? Math.exp(-(e - T) * 8) * Math.sin((e - T) * 24) * .14 : 0; put(i, trs(M, mix(x0 + .42, g[0], u), fall(y1, 1.2, fl, 27, .26, e), mix(p[2] + .1, g[2], u), .1 * u, (n % 2 ? .22 : -.18) * u, mix(-.5, g[3], easeOut(u)) + over)); } }, marks: order.slice(1).map(v => v + .62) };
    },
    curtain() {   // 挂杆一头掉下来，整幅帘子顺着滑落，堆成一团
      const rod = id('curtain.rod'), k = id('curtain.brk'), c = P(rod); move(rod, 1); move(k, 1); world.info(id('cloth.cloth'), 1, 1, 0, 0); const f = frag(k, { v: [-1.6, 3, 2], floor: null }); fx.dust(.9, c[1], -.9, 5, .26); world.U.uCloth.value.x = 1;
      return { end: 2.0, step(t) { f(t); about(rod, c[0], c[1], c[2], 0, 0, .34 * spring(t, 11, 4.4)); world.U.uCloth.value.y = t; } };
    },
    pillow() {   // 噗——羽毛炸满半屏，慢慢飘下来，脑袋往下一沉
      show('pillow*'); const f = id('pillow.full'), l = id('pillow.flat'), c = P(l); hide(f); move(l, 1); fx.feathers(c[0], c[1] + .3, 1.0, 46); fx.dust(c[0], c[1] + .4, 1.0, 9, .5, 1.6, [.95, .96, 1]);
      [[-.62, 1.30, .92, .4], [.30, 1.42, .84, 2.4], [.95, .92, .72, 1.1]].forEach(([x, y, z, rot], i) => fx.stain({ spr: i % 2 ? 'fea1' : 'fea2', s: .19, sq: .44, rot, fade: -1.2 - i * .4, at: () => world.bed(apply(person.G, HD[0] + x, HD[1] + y - .30 * person.st.hat, HD[2] + z)) })); [[-.2, -2.62, 2.2, .3], [1.55, -2.75, 2.7, 2.0]].forEach(([x, y, z, rot], i) => fx.stain({ spr: 'fea' + (i + 1), s: .2, sq: .44, rot, fade: -1.6 - i * .3, at: () => world.bed([x, y + .12, z]) }));
      return { end: 1.2, step(t) { const k = spring(t, 20, 8); put(l, trs(M, c[0], c[1], c[2], 0, 0, 0, 1 + .22 * (1 - k), Math.max(.05, 1 + .55 * (1 - k)), 1)); person.st.drop = spring(t - .05, 15, 6); } };
    },
    face(x) {   // 拍在自己脸上：脸一瘪、一弹，两个红掌印
      person.slap(x > 450 ? 1 : -1); [0, 1, 2].forEach(i => fx.emit({ spr: 'star', x: HD[0], y: HD[1] + 1.2, z: HD[2] + 1.3, vx: (i - 1) * 3.4, vy: 6.5 - Math.abs(i - 1), g: 15, k: .6, s0: .16, s1: .2, life: .75, w: 7 })); return { end: 1.2, step(t) { person.st.print = clamp(t / .5) * .5 + step(.25, .5, t) * .5; } };
    },
    bed() {   // 床腿断了，整张床连人一歪
      const c = px(610, 1240, 2.2); fx.dust(c[0], c[1], c[2], 9, .5, 1.5); fx.chips('wood', c[0] - .3, c[1] + .6, c[2] + .2, 12, 8, .11, null, [.55, .52, .66]); fx.dust(1.2, -.4, -.6, 4, .3); person.jolt(2.4); return { end: 1.5, step(t) { const u = t < .14 ? easeIn(t / .14) : 1 + .30 * Math.exp(-(t - .14) * 6) * Math.sin((t - .14) * 21) * -1; bedA = -C.bedTilt.angle * u; } };
    },
    wall() {   // 裂缝从中间炸开，墙皮整块往下掉，露出砖
      show('wall*'); const c = px(296, 652, -1.585); fx.decal('wall', { spr: 'crack', x: c[0], y: c[1], z: c[2], u: [1.72, 0, 0], v: [0, 1.72, 0], c: [.80, .86, 1], dur: .20 }); const list = shards('wall', (p, k) => { const x = p[0] + c[0], l = x < -.95; return { p: [x, p[1] + c[1], -1.4], v: [p[0] * 4.5 + R(-1, 1), R(0, 4.5), R(.6, l ? 1.6 : 2.4)], floor: l ? NST : null, delay: k * .018, wait: true, flat: l ? 'x' : '', s: .85 }; }); fx.dust(c[0], c[1], -1.2, 11, .42, 1.6); fx.chips('chip', c[0], c[1], -1.2, 16, 6, .07);
      return { end: 1.7, step(t) { run(list, t); } };
    },
    ceiling() {   // 头顶掉下一大片灰，把头发染白
      show('ceiling*'); fx.decal('ceil', { spr: 'hole', x: -.75, y: 6.02, z: .35, u: [1.95, 0, 0], v: [0, 0, -1.25], c: [.62, .68, .86], dur: .16 }); const land = [[-2.7, .9, NST], [-2.1, 1.3, NST], [.2, 2.7, -3.0], [-.05, 3.4, -3.05], [1.5, 2.9, -2.98], [-1.35, 1.2, NST], [1.05, 3.6, -2.75], [.6, 2.2, -3.02], [1.9, 2.3, -3.1]], list = shards('ceiling', (p, k) => { const g = land[k % 9], T = landAt(p[1], 0, g[2], 24); return { v: [(g[0] - p[0]) / T, 0, (g[1] - p[2]) / T], floor: g[2], g: 24, e: .25, delay: k * .03, wait: true, flat: 'y', s: .80 }; });
      fx.many(20, i => ({ spr: i % 2 ? 'puff' : 'puff2', x: fx.R(-2.4, 1.6), y: fx.R(5.2, 5.9), z: fx.R(0, 1.8), vx: fx.R(-.5, .5), vy: fx.R(-7, -3), k: 1.0, s0: .22, s1: fx.R(.5, .95), life: fx.R(.8, 1.5), delay: i * .02, rot: fx.R(0, 6), w: fx.R(-1, 1), r: .84, gr: .86, b: .93, al: .5, fout: .7 })); fx.many(26, i => ({ spr: 'chip', x: fx.R(-2.4, 1.8), y: fx.R(5.4, 5.9), z: fx.R(.2, 2), vy: fx.R(-3, 0), g: 22, s0: .05, s1: .04, life: 1.0, delay: i * .02, w: 6 }));
      return { end: 1.9, step(t) { run(list, t); person.st.dust = step(.30, .75, t) * .95; }, at: .5, then() { person.jolt(1.6); fx.dust(HD[0], HD[1] + 1.3, 1.3, 7, .4, 1.3, [.9, .92, .97]); } };
    },
    pendant() {   // 电线断了，吊灯直直砸下来，扣在脑袋上，转着晃几下
      show('pendant*'); const g = ['dome', 'blb'].map(n => id('pendant.' + n)), cord = id('pendant.cord'), cap = P(cord), c = P(g[0]), top = [c[0], c[1] + .7, c[2]]; g.forEach(i => move(i, 1)); move(cord, 1); fx.sparks(top[0], top[1] + .3, .3, 12, 7); const hat = [HD[0] + .05, HD[1] + 1.12, HD[2] + .10], g0 = 44, T1 = landAt(c[1], 0, hat[1], g0); let list = null;
      return { end: 2.8, step(t) { const y = fall(c[1], 0, hat[1], g0, .30, t), u = clamp(t / T1), d = Math.max(0, t - T1), w = Math.exp(-d * 2.6), rz = mix(-.5 * Math.sin(u * 3), .17, u >= 1 ? 1 : 0) + (d ? .34 * w * Math.sin(d * 21) : 0), rx = d ? .22 * w * Math.cos(d * 21) + .10 : 0; let p = [mix(c[0], hat[0], u), y, mix(c[2], hat[2], u)]; if (u >= 1) p = world.bed(p); trs(M, ...p, rx, 0, rz + (u >= 1 ? bedA : 0)); put(g[0], M); if (u < 1) { trs(L, 0, -.18, 0); put(g[1], mul(M, M, L)); } else hide(g[1]); if (list) run(list, d); about(cord, cap[0], cap[1], cap[2], 0, 0, .75 * Math.exp(-t * 1.3) * Math.sin(t * 9), 0, 0, 0, 1, .62, 1); person.st.hat = clamp(d * 14) * (1 - .3 * w * Math.sin(d * 21)); }, keep: true,
        at: T1, then() { list = shards('pendant', p => ({ p: [hat[0], hat[1], hat[2] + .8], v: [R(-5, 5), R(2, 6), R(1, 4)], floor: null })); person.slap(1); fx.sparks(hat[0], hat[1] + .1, hat[2] + 1, 12, 8); fx.dust(hat[0], hat[1], hat[2] + .8, 6, .35, 1.4); fx.dizzy = { t: 0 }; } };
    },
  };
  const room = {
    light, person, live, get bedA() { return bedA; }, B,
    start(name, x, y) { const d = DEF[name](x, y); live.set(name, { t: 0, d, done: false, fired: false, m: 0 }); if (!['bed', 'face', 'wall', 'ceiling'].includes(name)) OBJ[name]?.ids.forEach(() => {}); },
    // 直接跳到坏掉以后的样子（截图、性能测试用）
    settle() { for (const [, l] of live) l.t = l.d.end; }, 
    reset() { live.clear(); fx.clear(); fx.dizzy = null; PARTS.forEach((p, i) => { if (!['bug', 'wing', 'hand', 'trophy'].includes(p.o)) rest(i); }); for (const k in OBJ) if (k.endsWith('*')) { OBJ[k].ids.forEach(hide); world.show(k, false); } else if (!['bug', 'wing', 'hand', 'trophy'].includes(k)) world.show(k, true); Object.assign(light, { lamp: 2, moon: .62 }); world.U.uCloth.value.set(0, 0, 0, 0); bedA = 0; bedMoving = true; person.reset(); person.st.lid = 0; for (const k of ['lamp', 'cup', 'clock', 'frame', 'pot', 'shelf', 'curtain', 'pendant']) world.shadow(k, 1); rnd = seeded(5); },
    onLand: null,
    update(dt, now, look, misses) {
      const a0 = bedA; for (const [k, l] of live) { if (l.done) { if (l.d.keep && bedMoving) l.d.step(l.t); continue; } l.t += dt; if (l.d.at !== undefined && !l.fired && l.t >= l.d.at) { l.fired = true; l.d.then?.(); room.onLand?.(k); } l.d.step(l.t); const s = clamp(1 - l.t / .28); world.shadow(k, Math.round(s * 32) / 32); if (l.t >= l.d.end) l.done = true; }
      if (bedA !== a0 || bedMoving) { const c = W(C.bedTilt.px, C.bedTilt.py, 0); trs(B, c[0], c[1], 0, 0, 0, bedA); trs(L, -c[0], -c[1], 0); mul(B, B, L); bedMoving = bedA !== a0; for (let i = 0; i < PARTS.length; i++) if (bedded[i]) dirty[i] = 1; } if (live.has('bed') && !live.get('bed').done) bedMoving = true;
      person.update(dt, now, look, misses);
      for (let i = 0; i < PARTS.length; i++) if (dirty[i]) { dirty[i] = 0; world.set(i, bedded[i] ? mul(out, B, loc[i]) : loc[i]); }
      if (fx.dizzy) { const d = fx.dizzy; d.t += dt; if (d.t < 1.9) for (let i = 0; i < 3; i++) { const a = d.t * 5.5 + i * 2.094, p = world.bed([HD[0] + Math.cos(a) * 1.15, HD[1] + 1.5 + .1 * Math.sin(a * 2), HD[2] + .3 + Math.sin(a) * .9]), s = .17 * step(0, .15, d.t) * step(1.9, 1.6, d.t); fx.emit({ spr: 'star', x: p[0], y: p[1], z: p[2] + .5, s0: s, s1: s, life: Math.max(.002, dt * 1.5), fin: .0001, fout: .001, rot: a }); } else fx.dizzy = null; }
      world.U.uMoon.value = light.moon; world.U.uLamp.value = light.lamp;
    },
  };
  world.bed = p => apply(B, ...p); return room;
}
