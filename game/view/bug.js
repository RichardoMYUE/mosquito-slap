// 蚊子的骨架和表情。每种动作给出一组目标姿势，身体用很快的跟随过去，所以永远不会僵着换姿势。
import { ID } from './world.js';
import { CONFIG as C } from '../core/config.js';
import { m4, mul, trs, bone, W, clamp, mix, step } from './mat.js';
const HEADS = ['head', 'nose', 'browL', 'browR', 'antL', 'antR', 'eyeL', 'eyeR', 'pupL', 'pupR', 'glintL', 'glintR', 'lidL', 'lidR', 'lowL', 'lowR', 'mSmirk', 'mGrin', 'mO'], h0 = [0, .24, .04], E = { L: [-.215, .34, .275], R: [.215, .34, .275] };
const REST = {   // 站着、面向你
  yaw: 0, pitch: 0, roll: 0, bx: 0, by: 0, hyaw: 0, hpitch: 0, hroll: 0, bell: 0, belz: 0, belly: 1, lu: .34, ll: .30, ex: 0, ey: 0, bL: 0, bR: 0, bt: .34, wing: 0, amp: .05, wz: 0,
  ax: -.07, ay: -.40, az: .30, cx: .07, cy: -.40, cz: .30, f0x: -.20, f0y: -.88, f0z: .10, f1x: .20, f1y: -.88, f1z: .10, f2x: -.30, f2y: -.86, f2z: -.24, f3x: .30, f3y: -.86, f3z: -.24,
};
const S = Math.sin, K = Math.cos;
// 嘲讽动作：t 是开始了多久
const TAUNT = {
  rub(p, t) { const a = t * 17; p.ax = -.055 + .03 * S(a); p.ay = -.36 + .065 * S(a); p.az = .36 + .03 * K(a); p.cx = .055 + .03 * S(a); p.cy = -.36 - .065 * S(a); p.cz = .36 - .03 * K(a); p.by = .018 * S(a * .5); p.hroll = .10 * S(t * 2.6); p.hpitch = .10; p.lu = .40; p.ll = .42; p.bt = .42; p.bR = .03 * S(t * 2.6); p.mouth = t % 2.4 > 1.7 ? 'mGrin' : 'mSmirk'; },
  look(p, t) { const e = step(0, .14, t); p.yaw = 2.35 * e; p.hyaw = -2.05 * e; p.hroll = -.16; p.lu = .52; p.ll = .30; p.ex = -.10; p.bL = .07; p.bt = .20; p.bR = -.02; p.mouth = 'mSmirk'; p.ax = -.26; p.ay = -.46; p.az = .02; const w = S(t * 15) * .10; p.cx = .40 + w; p.cy = .10; p.cz = .10; },
  butt(p, t) { const e = step(0, .13, t), a = t * 15; p.yaw = 3.14 * e; p.pitch = .42 * e; p.hyaw = -2.45 * e; p.hpitch = -.20; p.hroll = -.14; p.bell = S(a) * .55; p.bx = -S(a) * .055; p.by = -.05 + .03 * Math.abs(K(a)); p.belly = 1.14; p.lu = .30; p.ll = .55; p.bt = .30; p.mouth = 'mGrin'; p.ax = -.27; p.ay = -.42; p.az = .06; p.cx = .27; p.cy = -.42; p.cz = .06; p.f0x = -.26; p.f1x = .26; },
  laugh(p, t) { const a = t * 21; p.pitch = -.30 + .05 * S(a); p.hpitch = -.26 + .08 * S(a); p.by = .03 * Math.abs(S(a)); p.lu = .86; p.ll = .86; p.bL = p.bR = .06; p.bt = -.22; p.mouth = 'mGrin'; p.ax = -.12; p.ay = -.46; p.az = .22; p.cx = t % 1.1 < .55 ? .12 : .40; p.cy = t % 1.1 < .55 ? -.46 : -.02 + .06 * S(a); p.cz = .24; p.hroll = .16 * S(t * 5); },
  dance(p, t) { const b = t * 7.6, s = S(b), k = s > 0 ? 1 : -1; p.bx = s * .10; p.by = .07 * Math.abs(K(b)); p.roll = -s * .24; p.hroll = s * .28; p.bell = -s * .5; p.yaw = s * .35; p.lu = .30; p.ll = .48; p.bt = .25; p.mouth = 'mGrin'; const u = k > 0; p.ax = -.36; p.ay = u ? .20 : -.34; p.az = .12; p.cx = .36; p.cy = u ? -.34 : .20; p.cz = .12; p.f0y = -.88 + (u ? .16 : 0); p.f1y = -.88 + (u ? 0 : .16); p.f0z = u ? .30 : .1; p.f1z = u ? .1 : .30; },
  lounge(p, t) { const e = step(0, .2, t); p.roll = 1.18 * e; p.bx = .02; p.by = -.34 * e; p.hroll = -.72 * e; p.pitch = -.08; p.lu = .62; p.ll = .26; p.bt = .10; p.bR = .06 + .03 * S(t * 3); p.mouth = 'mSmirk'; p.cx = .44; p.cy = .08; p.cz = -.02; p.ax = -.16; p.ay = -.44; p.az = .22; const k = S(t * 5.5) * .10; p.f0x = -.10; p.f0y = -.72; p.f0z = .30; p.f1x = .02; p.f1y = -.92 + k; p.f1z = .30; p.f2x = -.22; p.f2y = -.86; p.f2z = -.1; p.f3x = .18; p.f3y = -.90; p.f3z = -.1; },
};
export function createBug(world) {
  const cur = { ...REST }, tgt = { ...REST }, B = m4(), H = m4(), L = m4(), M = m4(), Q = m4(); let mouth = 'mSmirk', mouthT = 0, ph = 0, blink = 2, wasX = 0, wasY = 0, sway = 0, swayV = 0; const LIMB = [[-.13, -.17, .06, .27, .25, 1], [.13, -.17, .06, .27, .25, 1], [-.11, -.29, .0, .33, .36, 0], [.11, -.29, .0, .33, .36, 0], [-.11, -.31, -.12, .33, .36, 0], [.11, -.31, -.12, .33, .36, 0]];
  const id = n => ID['bug.' + n], put = (n, m) => world.set(id(n), m);
  // 按关节算出上下两节的位置：膝盖往外、手肘往下
  function limb(i, tx, ty, tz) {
    const [sx, sy, sz, l1, l2, arm] = LIMB[i], d = i % 2 ? 1 : -1; let dx = tx - sx, dy = ty - sy, dz = tz - sz, D = Math.hypot(dx, dy, dz) || 1e-4; const mx = (l1 + l2) * .995; if (D > mx) { const k = mx / D; dx *= k; dy *= k; dz *= k; D = mx; tx = sx + dx; ty = sy + dy; tz = sz + dz; }
    const c = clamp((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1), a = l1 * c, h = l1 * Math.sqrt(1 - c * c); let px = d * (arm ? .8 : 1.1), py = arm ? -.75 : .55, pz = arm ? -.1 : .45; const k = (px * dx + py * dy + pz * dz) / (D * D); px -= k * dx; py -= k * dy; pz -= k * dz; const l = Math.hypot(px, py, pz) || 1; const ex = sx + dx / D * a + px / l * h, ey = sy + dy / D * a + py / l * h, ez = sz + dz / D * a + pz / l * h;
    bone(L, sx, sy, sz, ex, ey, ez, l1); put('up' + i, mul(M, B, L)); bone(L, ex, ey, ez, tx, ty, tz, l2); put('lo' + i, mul(M, B, L));
  }
  function draw(p, x, y, z, sc, sx, sy, spin, lean) {
    // 身体：先压扁拉伸，再转
    trs(B, x + p.bx * sc, y + p.by * sc, z, p.pitch, p.yaw, p.roll, sc, sc, sc); if (spin || lean) { trs(Q, x, y, z, 0, 0, spin - lean); trs(L, -x, -y, -z); mul(Q, Q, L); mul(B, Q, B); } if (sx !== 1 || sy !== 1) { trs(Q, x, y, z, 0, 0, 0, sx, sy, 1 / Math.sqrt(sx * sy)); trs(L, -x, -y, -z); mul(Q, Q, L); mul(B, Q, B); }
    trs(L, 0, -.2, -.05); put('chest', mul(M, B, L)); trs(L, 0, -.33, -.13, -p.belz * .6, 0, p.bell + sway * .5, p.belly, 1, p.belly); mul(M, B, L); put('belly', M); put('bands', M);
    trs(L, 0, 0, 0, p.hpitch, p.hyaw, p.hroll - sway * .35); mul(H, B, L); put('head', H);
    trs(L, 0, .14, .40); put('nose', mul(M, H, L));
    for (const s of ['L', 'R']) {
      const d = s === 'L' ? -1 : 1, e = E[s]; trs(L, e[0], e[1], e[2]); mul(M, H, L); put('eye' + s, M); put('glint' + s, M); trs(L, e[0], e[1], e[2], -p.ey, p.ex - d * .06, 0); put('pup' + s, mul(M, H, L));
      trs(L, e[0], e[1], e[2], mix(-1.15, .80, p.lu), 0, d * p.bt * .35); put('lid' + s, mul(M, H, L)); trs(L, e[0], e[1], e[2], mix(1.05, -.75, p.ll), 0, 0); put('low' + s, mul(M, H, L));
      trs(L, d * .22, .615 + p['b' + s] - .05 * p.lu, .34, 0, 0, d * p.bt); put('brow' + s, mul(M, H, L));
      trs(L, d * .13, .58, .12, sway * .5, 0, -d * .10 * S(ph * .13 + d) - sway * .8); put('ant' + s, mul(M, H, L));
      const f = S(ph) * p.amp, r = d * (f + p.wing); trs(L, d * .10, -.10, -.16, f * .5 - .15 * p.wing, d * (-.25 - f * .9), r + p.wz * d); world.set(ID['wing.wing' + s], mul(M, B, L));
    }
    for (const n of ['mSmirk', 'mGrin', 'mO']) { if (n !== mouth) { world.hide(id(n)); continue; } const q = n === 'mSmirk' ? [.13, .025, .385] : [0, -.015, .365], k = 1 + .35 * Math.max(0, 1 - mouthT * 9); trs(L, q[0], q[1], q[2], 0, 0, 0, k, k, 1); put(n, mul(M, H, L)); }
    limb(0, p.ax, p.ay, p.az); limb(1, p.cx, p.cy, p.cz); for (let i = 0; i < 4; i++) limb(i + 2, p[`f${i}x`], p[`f${i}y`], p[`f${i}z`]);
  }
  const bug = {
    scale: 1.2, eye: [0, 0],
    // s：玩法状态；now：画面时间
    update(s, dt, now) {
      const b = s.bug, sl = s.slap, fly = b.mode !== 'rest', p = tgt; Object.assign(p, REST); p.mouth = 'mSmirk'; const t = s.time - s.tauntAt; let quick = 24;
      if (fly) {
        const v = clamp(Math.hypot(b.vx, b.vy) / Math.max(dt, .004) / 1600); p.wing = .28; p.amp = .62; p.yaw = clamp(b.vx / Math.max(dt, .004) / 1500, -1, 1) * .7; p.lu = .06; p.ll = .10; p.bt = .30; p.belz = .5; const tx = -clamp(b.vx / Math.max(dt, .004) / 1500, -1, 1) * .16; p.f0x += tx; p.f1x += tx; p.f2x += tx * 1.6; p.f3x += tx * 1.6; p.f0y = p.f1y = -.74; p.f2y = p.f3y = -.76; p.f0z = p.f1z = -.10 - .2 * v; p.f2z = p.f3z = -.42;
        p.ax = -.34; p.ay = -.14; p.az = .22; p.cx = .34; p.cy = -.14; p.cz = .22; p.mouth = b.mode === 'dodge' ? (b.t < .10 ? 'mO' : 'mGrin') : 'mSmirk'; quick = 40; if (b.mode === 'flyby') { p.mouth = 'mGrin'; p.hroll = -.3 * b.dir; p.lu = .2; p.ll = .5; p.yaw *= .3; }
        if (b.mode === 'dodge') { if (s.dodge === 'flip') { p.f0y = p.f1y = -.52; p.f0z = p.f1z = .25; p.ax = -.12; p.cx = .12; p.ay = p.cy = -.42; } if (s.dodge === 'slide') { p.pitch = -.4; p.f0x = -.5; p.f1x = .5; } if (s.dodge === 'hop') { p.f0y = p.f1y = b.t < .13 ? -.9 : -.62; p.ax = -.42; p.cx = .42; p.ay = p.cy = .1; } }
      } else if (sl.on && sl.valid && !sl.dodged && sl.t < .12) { p.lu = .02; p.ll = .04; p.mouth = 'mO'; p.bL = p.bR = .10; p.bt = -.1; p.ey = .35; p.ex = sl.side * -.3; p.ax = -.36; p.ay = 0; p.cx = .36; p.cy = 0; quick = 60; }   // 手来了：一愣，下一瞬就没影了
      else { TAUNT[s.taunt](p, t); if (C.perches[b.perch]?.how === 'cling' && s.taunt !== 'lounge') { p.f0x = -.34; p.f0y = -.66; p.f1x = .34; p.f1y = -.66; p.f0z = p.f1z = -.05; p.f2x = -.46; p.f2y = -.34; p.f3x = .46; p.f3y = -.34; p.f2z = p.f3z = -.3; } }   // 趴在墙上时腿往两边扒着
      if (!fly) { blink -= dt; if (blink < 0) { p.lu = 1; p.ll = .75; if (blink < -.09) blink = 1.6 + Math.random() * 2.2; } p.amp = .05 + .05 * Math.max(0, S(now * 2.3)) ** 6 * 6; }
      const k = 1 - Math.exp(-dt * quick); for (const n in REST) { let d = p[n] - cur[n]; if (n === 'yaw' || n === 'hyaw') d = Math.atan2(S(d), K(d)); cur[n] += d * k; } if (p.mouth !== mouth) { mouth = p.mouth; mouthT = 0; } mouthT += dt; ph += dt * (fly ? 150 : 62);
      // 肚子和触角的惯性
      const ax = (b.x - wasX) / 60; wasX = b.x; wasY = b.y; swayV += (-sway * 190 - swayV * 11) * dt - clamp(ax, -.5, .5) * 3.2 * (dt > 0 ? 1 : 0); sway = clamp(sway + swayV * dt, -.9, .9);
      const z = mix(b.z, 7.4, b.near ** 1.3), q = W(b.x, b.y, z), breath = fly ? 1 : 1 + .012 * S(now * 5.2); bug.pos = q; bug.blur = fly ? 1 : 0; world.wingMat.uniforms.uBlur.value = bug.blur; draw(cur, q[0], q[1], q[2], bug.scale, b.sx * (2 - breath), b.sy * breath, -b.spin, b.lean * .8);
    },
    // 拍扁的样子：四仰八叉、斗鸡眼、吐舌头
    splat() { const keep = [mouth, ph, sway]; mouth = 'mO'; ph = 0; sway = 0; mouthT = 9; draw({ ...REST, lu: 0, ll: .02, bt: -.25, bL: .06, bR: .02, ex: 0, ey: 0, wing: -.02, wz: .10, amp: 0, hroll: .10, bell: -.22, belly: 1.25, ax: -.50, ay: .02, az: .1, cx: .50, cy: -.06, cz: .1, f0x: -.42, f0y: -.70, f0z: .1, f1x: .34, f1y: -.80, f1z: .1, f2x: -.52, f2y: -.44, f2z: 0, f3x: .52, f3y: -.50, f3z: 0 }, 0, .03, 0, .80, 1.08, .92, 0, 0); for (const [n, d] of [['L', 1], ['R', -1]]) { const e = E[n]; trs(L, e[0], e[1], e[2], 0, d * .42, 0, .8, .8, 1); put('pup' + n, mul(M, H, L)); } [mouth, ph, sway] = keep; },
    boost(v) { for (const k in ID) if (k.startsWith('bug.')) world.info(ID[k], 1, 1, 0, v); },
  };
  return bug;
}
