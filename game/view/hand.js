// 手掌和伸出去的胳膊：先扬起、再加速拍下、压扁一下、慢慢抬起、缩回被窝。
import { ID } from './world.js';
import { CONFIG as C } from '../core/config.js';
import { itemSpot, itemGap } from '../core/rules.js';
import { m4, trs, apply, W, clamp, mix, step, easeIn, easeOut } from './mat.js';
const SL = C.slap;
export function createHand(world) {
  const M = m4(), cur = { x: 0, y: 0, z: 0, a: 0, pitch: 0, s: 1.5, sq: 0, curl: 0 }, from = { ...cur }; let near = 1, shown = false, wasOn = -1; const home = [3.0, -4.05, 1.1], parts = ['hand', 'nails', 'cuff'].map(n => ID['hand.' + n]); parts.forEach(i => world.info(i, 1));
  const hand = {
    cur, get shown() { return shown; }, hide() { shown = false; world.show('hand', false); world.arm.visible = false; },
    // sl：这一拍；t：拍下去多久；liftT：拍中以后的慢抬（0→1），平时是 -1
    update(sl, homeM, liftT = -1) {
      if (!sl.on) return hand.hide(); const h = homeM ? apply(homeM, ...home) : home, t = sl.t; if (sl.t < wasOn || !shown) { Object.assign(from, cur); if (!shown) { from.x = h[0]; from.y = h[1]; from.z = h[2]; from.s = 1.3; from.a = .1; } } wasOn = sl.t;
      const weak = !sl.valid, z = sl.z + (sl.hit ? .18 : .10), q = W(sl.x, sl.y, z), s = SL.palm / 100 * (15 - z) / 15 / .62 * (weak ? .86 : 1), dx = q[0] - h[0], dy = q[1] - h[1], ang = clamp(-Math.atan2(dx, Math.max(.6, dy + 1.4)), -1.0, 1.0);
      const back = [mix(q[0], h[0], .46) + .35, mix(q[1], h[1], .46), z + (weak ? 1.2 : 2.0)];   // 扬手的位置：从侧下方来，手到之前蚊子一直露在外面
      if (t >= SL.impact && sl.item && !sl.hit) { const g = itemGap(sl.item, sl.x, sl.y), n = Math.min(SL.skid, Math.max(0, g - 30)) * easeOut((t - SL.impact) / .075), [ix, iy] = itemSpot(sl.item, sl.x, sl.y); if (g > 1) { const e = W(sl.x + (ix - sl.x) / g * n, sl.y + (iy - sl.y) / g * n, z); q[0] = e[0]; q[1] = e[1]; } }   // 扑空了收不住，往旁边一滑
      near = 1; if (t < SL.impact) {
        const u = clamp(t / SL.impact), k0 = easeOut(u / .30), k = easeIn((u - .22) / .78); const sx = mix(from.x, back[0], .55), sy = mix(from.y, back[1], .55), sz = mix(from.z, back[2], .7);   // 点下去的第一帧手就已经在路上
        cur.x = mix(mix(sx, back[0], k0), q[0], k); cur.y = mix(mix(sy, back[1], k0), q[1], k); cur.z = mix(mix(sz, back[2], k0), z, k); cur.a = mix(ang * .5, ang, k); cur.pitch = mix(-.85, .04, k); cur.s = s; cur.sq = -.16 * k * (1 - k) * 4; cur.curl = mix(-.45, .0, k);
      } else if (liftT >= 0) { const k = step(0, 1, liftT); cur.x = mix(q[0], h[0], k * k); cur.y = mix(q[1], h[1], k * k) + Math.sin(k * Math.PI) * .5; cur.z = mix(z, h[2] + 1.6, Math.sin(k * Math.PI * .5)) - Math.max(0, k - .7) * 5; cur.a = ang * (1 - k * .6); cur.pitch = -.5 * Math.sin(k * Math.PI); cur.sq = 0; cur.curl = .35 * k; cur.s = s * (1 - .35 * step(.6, 1, liftT)); near = 1 - step(.55, .85, liftT); if (liftT >= 1) return hand.hide(); }
      else {
        const d = t - SL.impact, k = step(SL.lift, SL.cycle + .10, t), e = Math.exp(-d * 34); cur.x = mix(q[0], h[0], k ** 1.5); cur.y = mix(q[1], h[1], k ** 1.7) + Math.sin(k * Math.PI) * .45; cur.z = mix(z, h[2] - .3, k) + Math.sin(k * Math.PI) * 1.7; cur.a = ang * (1 - .5 * k); cur.pitch = .04 - .7 * Math.sin(k * Math.PI); cur.sq = .22 * e * Math.cos(d * 60); cur.curl = -.14 * e + .75 * k; cur.s = s * (1 - .35 * step(.55, 1, k)); near = 1 - step(.55, .85, k); if (k >= 1) return hand.hide();
      }
      shown = true; world.show('hand', true); world.arm.visible = true; const S = cur.s, w = 1 + cur.sq; trs(M, cur.x, cur.y, cur.z, cur.pitch, 0, cur.a, S * w, S * w, S / w); parts.forEach(i => world.set(i, M)); world.U.uCurl.value = cur.curl; world.U.uNear.value = near;
const wr = apply(M, 0, -1.0, -.02), L0 = Math.hypot(wr[0] - h[0], wr[1] - h[1], wr[2] - h[2]), ax = apply(M, 0, -2.0, -.02), n = Math.hypot(ax[0] - wr[0], ax[1] - wr[1], ax[2] - wr[2]) || 1, el = wr.map((v, i) => v + (ax[i] - v) / n * L0 * .5), A = world.AU;   // 袖子先顺着手腕出去一截，再弯向被窝
      A.p0.value.set(...h); A.p1.value.set(...el); A.p2.value.set(...wr); A.uR.value = .40 * S; A.uL.value = Math.max(5, Math.hypot(wr[0] - h[0], wr[1] - h[1]) * 1.7);
    },
  };
  return hand;
}
