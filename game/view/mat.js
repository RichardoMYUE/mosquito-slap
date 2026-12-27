// 小型矩阵库：每个零件的姿态用 12 个数（3 行 × 4 列）表示，正好对应贴图里的 3 个像素
export const PX = 100, EYE = [0, 2, 15];
// 设计画布像素 + 深度 ↔ 世界坐标（镜头固定，z=0 平面上 100 像素 = 1 单位）
export const W = (x, y, z) => { const k = (15 - z) / 15; return [(x - 360) / 100 * k, 2 + ((780 - y) / 100 - 2) * k, z]; };
export const P2 = (x, y, z) => { const k = 15 / (15 - z); return [360 + x * k * 100, 780 - (2 + (y - 2) * k) * 100]; };
export const m4 = () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]);
const T = new Float32Array(12);
export function mul(o, a, b) {
  for (let r = 0; r < 3; r++) { const a0 = a[r * 4], a1 = a[r * 4 + 1], a2 = a[r * 4 + 2], a3 = a[r * 4 + 3]; for (let c = 0; c < 4; c++) T[r * 4 + c] = a0 * b[c] + a1 * b[4 + c] + a2 * b[8 + c] + (c === 3 ? a3 : 0); }
  o.set(T); return o;
}
// 平移 · 旋转（先 z 再 x 再 y）· 缩放
export function trs(o, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const cx = Math.cos(rx), sX = Math.sin(rx), cy = Math.cos(ry), sY = Math.sin(ry), cz = Math.cos(rz), sZ = Math.sin(rz);
  o[0] = (cy * cz + sY * sX * sZ) * sx; o[1] = (-cy * sZ + sY * sX * cz) * sy; o[2] = sY * cx * sz; o[3] = x;
  o[4] = cx * sZ * sx; o[5] = cx * cz * sy; o[6] = -sX * sz; o[7] = y;
  o[8] = (-sY * cz + cy * sX * sZ) * sx; o[9] = (sY * sZ + cy * sX * cz) * sy; o[10] = cy * cx * sz; o[11] = z; return o;
}
// 绕任意轴转（轴要先归一）
export function axis(o, x, y, z, ax, ay, az, a, s = 1) {
  const c = Math.cos(a), n = Math.sin(a), t = 1 - c;
  o[0] = (t * ax * ax + c) * s; o[1] = (t * ax * ay - n * az) * s; o[2] = (t * ax * az + n * ay) * s; o[3] = x;
  o[4] = (t * ax * ay + n * az) * s; o[5] = (t * ay * ay + c) * s; o[6] = (t * ay * az - n * ax) * s; o[7] = y;
  o[8] = (t * ax * az - n * ay) * s; o[9] = (t * ay * az + n * ax) * s; o[10] = (t * az * az + c) * s; o[11] = z; return o;
}
// 一节骨头：模型沿 -y 伸出，从 a 指向 b
export function bone(o, ax, ay, az, bx, by, bz, len, thick = 1) {
  let dx = bx - ax, dy = by - ay, dz = bz - az; const L = Math.hypot(dx, dy, dz) || 1e-5; dx /= L; dy /= L; dz /= L; const st = L / len;
  let ux = 0, uy = 0, uz = 1; if (Math.abs(dz) > 0.92) { uz = 0; uy = 1; } let xx = -(dy * uz - dz * uy), xy = -(dz * ux - dx * uz), xz = -(dx * uy - dy * ux); const l = Math.hypot(xx, xy, xz) || 1; xx /= l; xy /= l; xz /= l;
  const zx = -(xy * dz - xz * dy), zy = -(xz * dx - xx * dz), zz = -(xx * dy - xy * dx);
  o[0] = xx * thick; o[1] = -dx * st; o[2] = zx * thick; o[3] = ax; o[4] = xy * thick; o[5] = -dy * st; o[6] = zy * thick; o[7] = ay; o[8] = xz * thick; o[9] = -dz * st; o[10] = zz * thick; o[11] = az; return o;
}
export const apply = (m, x, y, z) => [m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7], m[8] * x + m[9] * y + m[10] * z + m[11]];
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const mix = (a, b, t) => a + (b - a) * t;
export const step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const easeOut = t => 1 - (1 - clamp(t)) ** 3, easeIn = t => clamp(t) ** 2.4, back = t => { t = clamp(t); return 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2; };
// 弹簧式的收尾：从 0 冲过 1 再晃回来
export const spring = (t, f = 14, d = 7) => t <= 0 ? 0 : 1 - Math.exp(-d * t) * Math.cos(f * t);
// 抛出去、落地、弹几下：直接按时间算，和帧率无关
export function fall(y0, vy, fl, g, e, t) {
  if (y0 < fl) y0 = fl; for (let n = 0; n < 5; n++) { const d = Math.sqrt(vy * vy + 2 * g * (y0 - fl)), q = (vy + d) / g; if (t < q) return y0 + vy * t - g * t * t / 2; t -= q; y0 = fl; vy = d * e; if (vy < 0.55) break; } return fl;
}
export const landAt = (y0, vy, fl, g) => (vy + Math.sqrt(vy * vy + 2 * g * Math.max(0, y0 - fl))) / g;
export function seeded(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
