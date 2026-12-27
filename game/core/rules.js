// 规则：只有数学，没有画面。灰盒、成品、10 万局模拟用的都是这一份。
import { CONFIG as C } from './config.js';
export const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
export const hitRadius = C.mosquito.size * C.hit.radiusScale / 2;
export const isValid = (tx, ty, mx, my) => dist(tx, ty, mx, my) <= hitRadius;
export const chanceOf = n => C.hit.chance[Math.min(n, C.hit.chance.length) - 1];   // 第 n 次有效拍击的命中率
export const roll = (n, rng) => { const p = chanceOf(n); return p >= 1 || (p > 0 && rng() < p); };
export const titleOf = n => (C.titles.find(t => n <= t[0]) || C.titles[C.titles.length - 1])[1];
export const itemSpot = (id, x, y) => C.items[id].at.reduce((a, b) => dist(x, y, b[0], b[1]) < dist(x, y, a[0], a[1]) ? b : a);   // 这样东西离落点最近的那一处
export const itemGap = (id, x, y) => Math.min(...C.items[id].at.map(a => dist(x, y, a[0], a[1])));
// 拍空时坏哪一样：第一次必是台灯；之后在已经轮到的里面挑离落点最近的
export function pickItem(x, y, broken, misses) {
  if (!broken.includes(C.first)) return C.first;
  let best = null, score = Infinity;
  for (const pass of [0, 1]) {
    for (const id in C.items) {
      const it = C.items[id]; if (broken.includes(id) || (!pass && misses < C.unlock[it.tier])) continue;
      const s = itemGap(id, x, y) - it.tier * C.tierPull; if (s < score) { score = s; best = id; }
    }
    if (best) return best;
  }
  return null;
}
export function lossLine(broken) {
  const names = broken.map(id => C.items[id].name), m = C.listMax;
  return names.length <= m ? { names, more: 0 } : { names: names.slice(-m).reverse(), more: names.length };
}
// 只算规则、不算动作的一局，给模拟和测试用
export function quickRound(rng) { for (let n = 1; ; n++) if (roll(n, rng)) return n; }
export const seeded = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
