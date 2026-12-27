// 床上的倒霉蛋：眼睛跟着蚊子转，被打、被砸都有反应，最后终于睡着。
import { ID, PARTS } from './world.js';
import { m4, mul, trs, clamp, mix, step } from './mat.js';
const HD = [.8595, -1.7896, .35], NECK = [HD[0], HD[1] - .9, HD[2] - .2], EYE = s => [HD[0] + s * .40, HD[1] + .16, HD[2] + .80], MO = [HD[0], HD[1] - .56, HD[2] + 1.0]; export { HD };
const EYES = ['eyeL', 'eyeR', 'pupilL', 'pupilR', 'lidL', 'lidR', 'lowL', 'lowR', 'browL', 'browR'];
export function createPerson(world, put) {
  const G = m4(), L = m4(), M = m4(), R = m4(), st = { hit: 9, jolt: 9, side: 1, drop: 0, mood: 0, print: 0, dust: 0, hat: 0, calm: 0, lid: 0, low: 0, ex: 0, ey: 0, mouth: 'mGrump', lean: 0 }, id = n => ID['face.' + n];
  const at = (n, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => { trs(L, x, y, z, rx, ry, rz, sx, sy, sz); put(id(n), mul(M, G, L)); };
  const p = {
    st, G, slap(side) { st.hit = 0; st.side = side; }, jolt(k = 1) { if (st.jolt > .25) st.jolt = 0; st.jk = k; }, reset() { Object.assign(st, { hit: 9, jolt: 9, drop: 0, mood: 0, print: 0, dust: 0, hat: 0, calm: 0, mouth: 'mGrump' }); },
    // look：眼睛盯着的世界坐标；calm：结局时慢慢闭眼
    update(dt, now, look, misses) {
      st.hit += dt; st.jolt += dt; const h = st.hit, j = st.jolt, sq = h < 1.2 ? Math.exp(-h * 6) * Math.cos(h * 26) : 0, br = Math.sin(now * 1.5) * .012, jj = j < .6 ? Math.exp(-j * 9) * Math.sin(j * 30) * (st.jk || 1) : 0; st.mood = mix(st.mood, clamp(misses / 9), 1 - Math.exp(-dt * 3));
      const tilt = -.05 * st.side * sq * 3 + .02 * Math.sin(now * .8) + st.calm * .10, wx = .13 * sq, wy = -.17 * sq - st.hat * .02;
      trs(R, NECK[0], NECK[1] - st.drop * .16 + br + .06 * jj, NECK[2], .05 * jj + st.calm * .05, 0, tilt, 1 + wx, 1 + wy, 1 + wx * .5); trs(L, -NECK[0], -NECK[1], -NECK[2]); mul(G, R, L);
      at('head', ...NECK); at('hair', ...NECK, 0, 0, 0, 1 + st.hat * .05, 1 - st.hat * .20, 1); world.info(id('head'), .5, 1, st.dust * .45, -1); world.info(id('hair'), .4, 1, st.dust, 0);
      for (const n of EYES) world.info(id(n), .75, 1, 0, 0); for (const n of ['mOpen', 'mGrit', 'mSmile']) world.info(id(n), 1);
      let wide = j < .5 ? 1 - step(.18, .5, j) : 0; if (h < .7) wide = h < .12 ? 0 : 1; const shut = h < .12 ? 1 : 0; const lid = mix(mix(-.30 - .05 * st.mood, -.95, wide) - Math.max(0, st.ey) * .75, 1.0, Math.max(shut, st.calm)), low = mix(mix(.10 - .30 * st.mood, .75, wide), -.30, Math.max(shut, st.calm)); const k = 1 - Math.exp(-dt * 30); st.lid += (lid - st.lid) * k; st.low += (low - st.low) * k;
      for (const s of [-1, 1]) {
        const t = s < 0 ? 'L' : 'R', e = EYE(s), dx = look[0] - e[0], dy = look[1] - e[1], dz = look[2] + 5 - e[2]; const ax = clamp(Math.atan2(dx, dz), -.55, .55), ay = clamp(Math.atan2(dy, Math.hypot(dx, dz)), -.42, .55), q = 1 - Math.exp(-dt * 16); if (s < 0) { st.ex += (ax - st.ex) * q; st.ey += (ay - st.ey) * q; }
        at('eye' + t, ...e); at('pupil' + t, ...e, -st.ey, st.ex, 0); at('lid' + t, ...e, st.lid + (s > 0 && st.mood > .6 ? .12 * Math.sin(now * 9) * (st.mood - .6) : 0), 0, s * .10 * st.mood); at('low' + t, ...e, st.low, 0, 0);
        at('brow' + t, HD[0] + s * (.42 - .05 * st.mood), HD[1] + .56 - .07 * st.mood + .16 * wide + .03 * st.calm, HD[2] + .96, 0, 0, s * (.42 * st.mood * (1 - wide) - .30 * st.calm - .1 * wide));
      }
      const m = st.calm > .3 ? 'mSmile' : h < .8 ? 'mOpen' : j < .30 && misses > 0 ? 'mOpen' : misses > 6 ? 'mGrit' : 'mGrump'; for (const n of ['mGrump', 'mSmile', 'mOpen', 'mGrit']) if (n === m) { const o = n === 'mOpen' ? 1 + .35 * Math.exp(-Math.min(h, j) * 8) : 1; at(n, MO[0], MO[1], MO[2], 0, 0, 0, o, o, 1); } else { trs(L, 0, -99, 0, 0, 0, 0, 0, 0, 0); put(id(n), L); }
      world.U.uPrint.value = st.print; at('torso', ...PARTS[id('torso')].p); trs(L, 0, 0, 0);
    },
  };
  return p;
}
