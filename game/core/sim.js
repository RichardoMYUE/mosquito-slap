// 一局的进行：点按 → 判定 → 躲闪或拍扁 → 嘲讽 → 换地方。只产生状态和事件，不画画、不出声。
// 位置都是设计画布像素（720×1560）加一个深度 z；动作按“从开始到现在过了多久”直接算，帧率高低不影响快慢。
import { CONFIG as C } from './config.js';
import { dist, isValid, roll, pickItem, itemGap, hitRadius } from './rules.js';
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const outCubic = t => 1 - (1 - t) ** 3;
export const outQuint = t => 1 - (1 - t) ** 5;
export const inOut = t => t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
export const outBack = t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
const M = C.mosquito, SL = C.slap, RG = M.region;

export function createSim(rng = Math.random) {
  const s = {
    phase: 'play', time: 0, taps: 0, misses: 0, far: 0, broken: [], learned: false, wait: 0, lastDodge: '', dodge: '', taunt: 'rub', tauntAt: 0, tauntSeen: {},
    bug: { x: 0, y: 0, z: 0, perch: '', mode: 'rest', t: 0, dur: 0, from: null, to: null, stay: 0, spin: 0, near: 0, sx: 1, sy: 1, lean: 0, dir: 1, vx: 0, vy: 0 },
    slap: { on: false, t: 9, x: 0, y: 0, z: 0, valid: false, hit: false, item: null, landed: true, side: 1 }, queue: null, caughtAt: 0, bedAt: -1, events: [],
  };
  const b = s.bug, sl = s.slap, pick = a => a[Math.min(a.length - 1, Math.floor(rng() * a.length))], emit = (type, d = {}) => s.events.push({ type, ...d });

  // 床塌了以后，床上的停留点跟着一起歪
  function spot(id) {
    const q = C.perches[id], br = q.br && s.broken.includes(q.by) ? q.br : null, p = br ? { x: br[0], y: br[1], z: br[2], bed: q.bed || q.tilt } : q; if (!p.bed || s.bedAt < 0) return { x: p.x, y: p.y, z: p.z };
    const k = C.bedTilt, a = k.angle, dx = p.x - k.px, dy = p.y - k.py; return { x: k.px + dx * Math.cos(a) - dy * Math.sin(a), y: k.py + dx * Math.sin(a) + dy * Math.cos(a), z: p.z };
  }
  function place(id) { const p = spot(id); Object.assign(b, { x: p.x, y: p.y, z: p.z, perch: id, mode: 'rest', t: 0, stay: lerp(M.stay[0], M.stay[1], rng()), spin: 0, near: 0, sx: 1, sy: 1, lean: 0, vx: 0, vy: 0 }); }
  function choosePerch(prefer) {
    const list = []; let fallback = null, fd = 1e9;
    for (const id in C.perches) {
      if (id === b.perch) continue; const p = spot(id), d = dist(p.x, p.y, b.x, b.y);
      if (d > M.maxHop) continue; if (d < M.minHop) { if (d < fd) { fd = d; fallback = id; } continue; }
      const next = pickItem(p.x, p.y, s.broken, s.misses), gap = next ? itemGap(next, p.x, p.y) : 0;
      let w = gap < 90 ? 16 : gap < 140 ? 8 : gap < 195 ? 2 : gap < 240 ? 0.15 : 0.03;       // 多往还没坏的东西旁边凑：你一拍，坏的就是手边那样
      if (prefer && C.perches[id].by === prefer && gap < 260) w += 60;
      list.push([id, w]);
    }
    if (!list.length) return fallback || 'center';
    let sum = 0; for (const e of list) sum += e[1]; let r = rng() * sum; for (const e of list) { r -= e[1]; if (r <= 0) return e[0]; } return list[list.length - 1][0];
  }
  function newTaunt() {
    const ok = C.taunts.filter(t => s.misses >= t.from && t.id !== s.taunt); let sum = 0; for (const t of ok) sum += 1 + t.from * 0.6;   // 后面解锁的更嚣张，出现得也更多
    let r = rng() * sum; let got = ok[ok.length - 1]; for (const t of ok) { r -= 1 + t.from * 0.6; if (r <= 0) { got = t; break; } }
    s.taunt = got.id; s.tauntAt = s.time; s.tauntSeen[s.taunt] = 1; emit('taunt', { id: s.taunt });
  }
  // 平时换个地方：弧线飞过去，有时贴着屏幕飞
  function hop(to) {
    const p = spot(to), near = rng() < C.flyby && s.misses > 0; b.from = { x: b.x, y: b.y, z: b.z }; b.to = p; b.perch = to; b.mode = near ? 'flyby' : 'fly'; b.t = 0; b.dur = M.flight; b.dir = p.x >= b.x ? 1 : -1; emit(near ? 'flyby' : 'hop', { x: b.x, y: b.y });
  }
  function startDodge() {
    const types = C.dodges.filter(d => d !== s.lastDodge); s.dodge = s.lastDodge = pick(types);
    const r = rng(), prefer = sl.item && r < C.tauntPlace.broken ? sl.item : r > 1 - C.tauntPlace.nose ? 'face' : null; s.goal = prefer;
    b.from = { x: b.x, y: b.y, z: b.z }; const to = choosePerch(prefer); b.to = spot(to); b.perch = to; b.mode = 'dodge'; b.t = 0; b.dur = M.flight;
    b.dir = b.to.x >= b.x ? 1 : -1; b.palm = { x: sl.x, y: sl.y, z: sl.z }; emit('dodge', { id: s.dodge, x: b.x, y: b.y });
  }
  const bez = (a, c, d, t) => { const u = 1 - t; return u * u * a + 2 * u * t * c + t * t * d; };
  // 六种躲法。u 从 0 到 1；前半段贴着手掌躲，后半段落到新地方
  function dodgePose(u) {
    const A = b.from, B = b.to, P = b.palm, R = SL.clear, d = b.dir, px = b.x, py = b.y; let x, y, z, spin = 0, sx = 1, sy = 1, lean = 0;
    const front = Math.sin(Math.PI * clamp(u * 1.15 + 0.10)) * 3.3;
    switch (s.dodge) {
      case 'side': { const e = outQuint(u); x = bez(A.x, P.x + d * R * 1.9, B.x, e); y = bez(A.y, A.y - 14, B.y, e); lean = d * 0.9 * (1 - e); sx = 1 + 0.75 * Math.sin(Math.PI * Math.min(1, u * 2.2)) * (u < 0.46 ? 1 : 0); break; }
      case 'flip': { const e = outCubic(u); x = lerp(A.x, B.x, e * e); y = lerp(A.y, B.y, e * e) - Math.sin(Math.PI * Math.min(1, u * 1.08)) * 190; spin = -Math.PI * 2 * inOut(clamp(u * 1.12)); break; }
      case 'slide': { const e = u < 0.5 ? outCubic(u * 2) * 0.5 : 0.5 + inOut((u - 0.5) * 2) * 0.5, yy = P.y + R * 0.92; x = bez(A.x, P.x + d * R * 1.7, B.x, e); y = bez(A.y, yy + (yy - (A.y + B.y) / 2) * 0.6, B.y, e); const f = Math.sin(Math.PI * clamp(u * 1.25)); sx = 1 + 0.62 * f; sy = 1 - 0.58 * f; lean = -d * 0.25 * f; break; }
      case 'hop': { const top = { x: P.x, y: P.y - R * 0.95 }; if (u < 0.36) { const e = outCubic(u / 0.36); x = lerp(A.x, top.x, e); y = lerp(A.y, top.y, e) - Math.sin(Math.PI * e) * 74; sy = 1 + 0.34 * (1 - e); sx = 1 - 0.2 * (1 - e); } else if (u < 0.52) { const e = (u - 0.36) / 0.16; x = top.x; y = top.y + Math.sin(Math.PI * e) * 16; sy = 1 - 0.34 * Math.sin(Math.PI * e); sx = 1 + 0.26 * Math.sin(Math.PI * e); } else { const e = outCubic((u - 0.52) / 0.48); x = lerp(top.x, B.x, e); y = lerp(top.y, B.y, e) - Math.sin(Math.PI * e) * 60; spin = 0; } break; }
      case 'orbit': { const a0 = Math.atan2(A.y - P.y, A.x - P.x) || 0, k = clamp(u / 0.74), e = inOut(k) * 0.35 + k * 0.65, a = a0 + d * Math.PI * 2 * e, r = lerp(dist(A.x, A.y, P.x, P.y), R * 1.42, Math.min(1, k * 4)); const ox = P.x + Math.cos(a) * r, oy = P.y + Math.sin(a) * r * 0.9, w = inOut(clamp((u - 0.6) / 0.4)); x = lerp(ox, B.x, w); y = lerp(oy, B.y, w); lean = d * 0.7 * Math.sin(Math.PI * k); break; }
      default: { const slot = { x: P.x + d * R * 0.34, y: P.y - R * 1.5 }; if (u < 0.55) { const e = outCubic(u / 0.55); x = lerp(A.x, slot.x, Math.min(1, e * 1.6)); y = lerp(A.y, slot.y, e); const f = Math.sin(Math.PI * Math.min(1, u / 0.5)); sx = 1 - 0.62 * f; sy = 1 + 0.62 * f; } else { const e = outBack((u - 0.55) / 0.45); x = lerp(slot.x, B.x, e); y = lerp(slot.y, B.y, e); } }   // squeeze：从指缝里钻出来
    }
    z = lerp(A.z, B.z, u) + front; y = Math.max(RG.top - 26, y); x = clamp(x, 50, 604); b.vx = x - px; b.vy = y - py; Object.assign(b, { x, y, z, spin, sx, sy, lean, near: 0 });
  }
  function flyPose(u) {
    const A = b.from, B = b.to, e = inOut(u) * 0.55 + outCubic(u) * 0.45, n = b.mode === 'flyby', px = b.x, py = b.y, f = Math.sin(Math.PI * u);
    const x = lerp(A.x, B.x, e), y = lerp(A.y, B.y, e) - f * (n ? 20 : 46); b.vx = x - px; b.vy = y - py;
    Object.assign(b, { x, y, z: lerp(A.z, B.z, e) + f * (n ? 0 : 0.8), near: n ? f : 0, lean: b.dir * 0.5 * f, spin: 0, sx: 1 + 0.12 * f, sy: 1 - 0.08 * f });
  }

  function start(x, y, valid) {
    const same = dist(x, y, b.x, b.y);
    if (valid) { const k = Math.max(SL.assist, 1 - 62 / Math.max(62, same)); x = lerp(x, b.x, k); y = lerp(y, b.y, k); }   // 手掌往蚊子那边靠一点：中与不中完全一样
    Object.assign(sl, { on: true, t: 0, x, y, z: b.mode === 'rest' || valid ? b.z : 0, valid, hit: false, item: null, landed: false, side: x > 470 ? -1 : 1, dodged: false });
    if (valid) {
      s.learned = true; s.taps++; sl.hit = roll(s.taps, rng);         // 点下去的这一刻就定了中不中
      if (!sl.hit) { s.misses++; sl.item = pickItem(x, y, s.broken, s.misses - 1); if (sl.item) s.broken.push(sl.item); }
    } else { s.far++; sl.z = -1; }
    emit('swing', { x, y, valid });
  }
  s.tap = (x, y) => {
    if (s.phase !== 'play') return false;
    const valid = isValid(x, y, b.x, b.y) || (b.mode !== 'rest' && b.to && dist(x, y, b.to.x, b.to.y) <= hitRadius);   // 飞的路上，点它现在的位置或要落的位置都算
    if (sl.on && sl.t < SL.cycle) { s.queue = { x, y, valid }; return valid; }
    start(x, y, valid); return valid;
  };
  s.update = dt => {
    s.time += dt; if (!s.learned) s.wait += dt;
    if (sl.on) {
      sl.t += dt;
      if (s.phase === 'play') {
        if (sl.valid && !sl.hit && !sl.dodged && sl.t >= SL.dodgeAt) { sl.dodged = true; startDodge(); b.t = sl.t - SL.dodgeAt - dt; }
        if (!sl.landed && sl.t >= SL.impact) {
          sl.landed = true;
          if (sl.hit) { s.phase = 'caught'; s.caughtAt = s.time; s.queue = null; emit('caught', { x: b.x, y: b.y }); return; }
          emit(sl.valid ? 'slam' : 'pat', { x: sl.x, y: sl.y, z: sl.z });
          if (sl.item) { if (sl.item === 'bed') s.bedAt = s.time; emit('break', { id: sl.item, x: sl.x, y: sl.y, n: s.misses }); }
        }
        if (sl.t >= SL.cycle) { if (s.queue) { const q = s.queue; s.queue = null; start(q.x, q.y, q.valid); } else if (sl.t > 0.5) sl.on = false; }
      }
    }
    if (s.phase !== 'play') return;
    b.t += dt;
    if (b.mode === 'rest') { if (s.learned && b.t > b.stay && !(sl.on && sl.valid && !sl.dodged)) hop(choosePerch(null)); else { const p = spot(b.perch); b.x += (p.x - b.x) * Math.min(1, dt * 14); b.y += (p.y - b.y) * Math.min(1, dt * 14); } }
    else {
      if (sl.on && sl.valid && !sl.dodged) return;                      // 正要挨这一拍，先别动
      const u = clamp(b.t / b.dur); if (b.mode === 'dodge') dodgePose(u); else flyPose(u);
      if (u >= 1) { const was = b.mode, id = b.perch; place(id); if (was === 'dodge') { newTaunt(); emit('land', { x: b.x, y: b.y, on: C.perches[id].by === sl.item ? 'broken' : C.perches[id].by }); } else if (rng() < 0.6) newTaunt(); }
    }
  };
  s.reset = () => { Object.assign(s, { phase: 'play', taps: 0, misses: 0, far: 0, broken: [], lastDodge: '', dodge: '', taunt: 'rub', tauntAt: s.time, tauntSeen: {}, queue: null, bedAt: -1, wait: 0, goal: null }); Object.assign(sl, { on: false, t: 9, hit: false, valid: false, item: null, landed: true, dodged: false }); s.events.length = 0; place(M.start); emit('reset'); };
  place(M.start); return s;
}
