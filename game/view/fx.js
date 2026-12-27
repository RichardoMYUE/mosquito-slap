// 特效池：灰尘、羽毛、火花、水滴、裂缝、影子、拖尾。位置都按“出生到现在过了多久”直接算，不逐帧累加。
import { SPR } from './sprites.js';
import { W, clamp, mix, step, back, fall, seeded } from './mat.js';
const MAXP = 190, ML = [.50 / 1, .62, .60], TAU = Math.PI * 2;
export function createFx(world) {
  const pool = Array.from({ length: MAXP }, () => ({ on: false })), decals = new Map(), rnd = seeded(77); let head = 0, amount = 1; const R = (a, b) => a + (b - a) * rnd();
  // 一颗粒子：spr 图块、x y z、速度、重力、阻力、大小从→到、寿命、转速、颜色、淡出方式
  function emit(o) { const p = pool[head]; head = (head + 1) % MAXP; Object.assign(p, { on: true, t: 0, spr: 'puff', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, k: 0, a: 1, s0: .1, s1: .1, life: 1, rot: 0, w: 0, r: 1, gr: 1, b: 1, al: 1, fin: .04, fout: .3, floor: null, sway: 0, sq: 1, delay: 0, aim: 0 }, o); return p; }
  const many = (n, f) => { const m = Math.max(1, Math.round(n * amount)); for (let i = 0; i < m; i++) emit(f(i, m)); };
  const fx = {
    emit, many, R, set amount(v) { amount = v; }, get amount() { return amount; }, live: 0,
    dust(x, y, z, n = 6, s = .3, spread = 1, col = [.80, .84, .95]) { many(n, i => { const a = R(0, TAU), v = R(.6, 2.6) * spread; return { spr: i % 2 ? 'puff' : 'puff2', x: x + Math.cos(a) * .12, y: y + Math.sin(a) * .1, z: z + .1, vx: Math.cos(a) * v, vy: Math.sin(a) * v * .6 + .5, k: 3.4, s0: s * .35, s1: s * R(.9, 1.6), life: R(.45, .85), rot: R(0, TAU), w: R(-1, 1), r: col[0], gr: col[1], b: col[2], al: .62, fout: .75 }; }); },
    chips(spr, x, y, z, n, v = 4, s = .07, floor = null, col = [.8, .84, .95]) { many(n, () => { const a = R(-.3, Math.PI + .3); return { spr, x, y, z: z + R(0, .3), vx: Math.cos(a) * R(.4, 1) * v, vy: Math.sin(a) * R(.5, 1.1) * v, vz: R(.2, 2), g: 26, s0: s * R(.6, 1.5), s1: s * R(.6, 1.2), life: R(.6, 1.1), rot: R(0, TAU), w: R(-14, 14), r: col[0], gr: col[1], b: col[2], floor, fout: .25 }; }); },
    sparks(x, y, z, n = 9, v = 6) { many(n, () => { const a = R(0, TAU), q = R(.4, 1) * v; return { spr: 'streak', x, y, z: z + .2, vx: Math.cos(a) * q, vy: Math.sin(a) * q + 1.5, g: 17, k: 1.5, s0: R(.10, .22), s1: .04, sq: .2, life: R(.22, .5), aim: 1, r: 1, gr: .82, b: .42, al: -1, fout: .4 }; }); emit({ spr: 'glow', x, y, z: z + .3, s0: .3, s1: 1.5, life: .18, r: 1, gr: .85, b: .6, al: -.9, fout: .9 }); },
    feathers(x, y, z, n) { many(n, i => { const a = R(0, TAU), v = R(1.5, 7.5); return { spr: i % 2 ? 'fea1' : 'fea2', x: x + R(-.8, .8), y: y + R(-.2, .3), z: z + R(.2, 1.2), vx: Math.cos(a) * v, vy: Math.abs(Math.sin(a)) * v * 1.05 + 1.5, g: 1.05, k: 2.7, s0: R(.12, .24), s1: R(.14, .24), sq: .44, life: R(2.2, 4.2), rot: R(0, TAU), w: R(-1.2, 1.2), sway: R(.2, .5), r: .93, gr: .95, b: 1, fout: .2 }; }); },
    // 拍中东西的一瞬：炸开的白星 + 一圈波纹
    hit(x, y, z, big) { emit({ spr: 'burst', x, y, z: z + .30, s0: .7 * big, s1: 1.75 * big, life: .13, rot: R(0, TAU), r: 1, gr: .97, b: .86, al: .95, fin: .001, fout: .55 }); emit({ spr: 'ring', x, y, z: z + .28, s0: .6 * big, s1: 2.3 * big, life: .24, r: 1, gr: .96, b: .84, al: -.7, fin: .001, fout: .9 }); many(7, i => { const a = i / 7 * TAU + R(-.2, .2); return { spr: 'streak', x: x + Math.cos(a) * .9 * big, y: y + Math.sin(a) * .9 * big, z: z + .3, vx: Math.cos(a) * 7, vy: Math.sin(a) * 7, k: 6, s0: .34 * big, s1: .12, sq: .22, life: .2, aim: 1, r: 1, gr: .97, b: .86, al: .9, fin: .001, fout: .5 }; }); },
    // 真拍中的那一下：手背后面炸开一颗大星，定格的 0.3 秒里就停在这个样子
    smack(x, y, z) { emit({ spr: 'burst', x, y: y + .15, z: z + .02, s0: 2.5, s1: 2.75, life: .26, rot: .2, r: 1, gr: .80, b: .25, al: 1, fin: .001, fout: .5 }); emit({ spr: 'burst', x, y: y + .15, z: z + .03, s0: 2.05, s1: 2.3, life: .22, rot: .32, r: 1, gr: .98, b: .88, al: 1, fin: .001, fout: .5 }); many(9, i => { const a = i / 9 * TAU + .2; return { spr: 'streak', x: x + Math.cos(a) * 2.5, y: y + .15 + Math.sin(a) * 2.5, z: z + .3, vx: Math.cos(a) * 5, vy: Math.sin(a) * 5, k: 6, s0: .5, s1: .2, sq: .2, life: .3, aim: 1, r: 1, gr: .97, b: .86, al: .95, fin: .001, fout: .5 }; }); },
    // 长期贴在场景里的东西（裂缝、破洞）；spread 0→1 是从中心裂开
    decal(id, o) { decals.set(id, { t: 0, dur: .22, ...o }); }, clearDecals() { decals.clear(); }, clear() { pool.forEach(p => { p.on = false; }); decals.clear(); blobs.length = 0; tr.length = 0; stains.length = 0; },
    stain(o) { stains.push(o); }, blob(x, y, z, rx, ry, a) { blobs.push(x, y, z, rx, ry, a); },
    halo(...a) { halos.push(a); }, trail(x, y, z) { tr.unshift({ x, y, z, t: 0 }); if (tr.length > 27) tr.pop(); }, trailCut() { cut = true; },
    update(dt, draw = true) {
      const O = world.over, D = world.under; D.begin(); O.begin();
      if (fx.glory) { const g = fx.glory; D.add(g[0], g[1], g[2], g[3], g[4], 0, -g[4], g[3], 0, g[5], 1, .80, .38, g[6]); }
      for (const [, d] of decals) { d.t += dt; const e = d.dur > 0 ? back(Math.min(1, d.t / d.dur)) : 1, c = d.c || [1, 1, 1]; D.add(d.x, d.y, d.z, d.u[0] * e, d.u[1] * e, d.u[2] * e, d.v[0] * e, d.v[1] * e, d.v[2] * e, SPR[d.spr], c[0], c[1], c[2], d.a ?? 1); }
      for (let i = 0; i < blobs.length; i += 6) D.add(blobs[i], blobs[i + 1], blobs[i + 2], blobs[i + 3], 0, 0, 0, blobs[i + 4], 0, SPR.soft, .015, .02, .09, blobs[i + 5]); blobs.length = 0; for (const h of halos) D.add(h[0], h[1], h[2], h[3], 0, 0, 0, h[3], 0, SPR.glow, .62, .60, 1, -h[4]); halos.length = 0;
      for (const s of stains) { const [x, y, z] = s.at ? s.at(s) : [s.x, s.y, s.z], c = Math.cos(s.rot + (s.lean?.() || 0)), n = Math.sin(s.rot + (s.lean?.() || 0)), q = s.sq || 1; if (s.fade !== undefined) s.fade = Math.min(1, s.fade + dt * 1.6); O.add(x, y, z, c * s.s, n * s.s, 0, -n * s.s * q, c * s.s * q, 0, SPR[s.spr], .93, .95, 1, s.fade ?? 1); }
      let live = 0;
      for (const p of pool) {
        if (!p.on) continue; p.t += dt; const t = p.t - p.delay; if (t < 0) continue; if (t >= p.life) { p.on = false; continue; } live++;
        const e = p.k ? (1 - Math.exp(-p.k * t)) / p.k : t; let x = p.x + p.vx * e, y = p.k ? p.y + p.vy * e - p.g * t * t / 2 / (1 + p.k * t * .5) : p.y + p.vy * t - p.g * t * t / 2, z = p.z + p.vz * e, rot = p.rot + p.w * t; if (p.floor !== null) { y = fall(p.y, p.vy, p.floor, p.g || 26, .35, t); if (y <= p.floor + .01) rot = p.rot; }
        if (p.sway) { x += Math.sin(t * 2.6 + p.rot) * p.sway * Math.min(1, t); rot += Math.sin(t * 2.6 + p.rot) * .7; }
        const u = t / p.life, s = mix(p.s0, p.s1, 1 - (1 - u) ** 2.2), al = Math.min(1, t / p.fin) * (u > 1 - p.fout ? clamp((1 - u) / p.fout) : 1) * p.al; if (p.aim) { const vy = p.vy * Math.exp(-p.k * t) - p.g * t; rot = Math.atan2(vy, p.vx * Math.exp(-p.k * t)); } const c = Math.cos(rot) * s, n = Math.sin(rot) * s; O.add(x, y, z, c, n, 0, -n * p.sq, c * p.sq, 0, SPR[p.spr], p.r, p.gr, p.b, al);
      }
      fx.live = live; O.end(); D.end();
      // 拖尾：头粗尾细，躲完还会留一小会儿，看得清它从哪儿绕出去的
      const T = world.trailData, n = tr.length; for (const q of tr) q.t += dt; while (tr.length && tr[tr.length - 1].t > .34) tr.pop(); world.trail.visible = tr.length > 2;
      if (tr.length > 2) { for (let i = 0; i < T.n; i++) { const q = tr[Math.min(i, tr.length - 1)], a = tr[Math.max(0, Math.min(i, tr.length - 1) - 1)], b = tr[Math.min(tr.length - 1, i + 1)]; let dx = a.x - b.x, dy = a.y - b.y; const l = Math.hypot(dx, dy) || 1, k = clamp(1 - q.t / .34), w = .30 * k * (i >= tr.length - 1 ? 0 : 1); dx /= l; dy /= l; T.p.set([q.x - dy * w, q.y + dx * w, q.z - .25, q.x + dy * w, q.y - dx * w, q.z - .25], i * 6); const al = .78 * k * k; T.c.set([.92, .97, 1, al, .92, .97, 1, al], i * 8); } T.push(); }
    },
    // 月光从右前上方来：物体离墙越远，影子越往左下、越淡
    wallShadow(x, y, z, r, a) { const d = z + 1.58; if (d < 0) return; const s = r * (1 + d * .10); fx.blob(x - .55 * d, y - .68 * d, -1.57, s, s, a / (1 + d * .55)); },
  };
  const blobs = [], tr = [], stains = [], halos = []; let cut = false; return fx;
}
