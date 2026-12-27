// 画面里的字：角落计数、“打中了！！”、铜牌、结果卡、再来一局。都画在小画布上，内容变了才重画一次。
import * as THREE from 'three';
import { CONFIG as C } from '../core/config.js';
import { titleOf, lossLine } from '../core/rules.js';
import { back, clamp, step, mix } from './mat.js';
let family = 'sans-serif'; const redo = new Set();
export async function loadFont() {
  const path = 'fonts/Game.ttf'; let f = null; try { f = dy.loadFont?.(path); if (!f && typeof FontFace === 'function' && document.fonts) { const face = await new FontFace('BugGame', 'url(' + path + ')').load(); document.fonts.add(face); f = face.family; } } catch (e) { console.warn('[字体] 没加载出来，用系统字体', e); }
  if (f) family = JSON.stringify(f) + ', sans-serif'; for (const r of redo) r();
}
const INK = '#1d1b3a', PAPER = '#fff6e2', RED = '#e2402f', GOLD = '#ffc53a';
class Panel {
  constructor(hud, w, h, draw, q = 2, order = 0) {
    this.up = t => hud.upload(t); this.w = w; this.h = h; this.q = q; this.draw = draw; this.data = null; const c = this.canvas = document.createElement('canvas'); c.width = Math.round(w * q); c.height = Math.round(h * q); this.g = c.getContext('2d'); this.tex = new THREE.CanvasTexture(c); this.tex.colorSpace = THREE.NoColorSpace; this.tex.generateMipmaps = false; this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter;
    this.u = { uT: { value: this.tex }, uP: { value: new THREE.Vector4() }, uS: { value: new THREE.Vector4(w, h, 0, 1) }, uV: hud.uV }; this.mesh = new THREE.Mesh(hud.quad, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthTest: false, depthWrite: false, vertexShader: 'attribute vec2 aQ; uniform vec4 uP,uS,uV; varying vec2 vU; void main(){ vU=aQ+.5; vec2 p=aQ*uS.xy*uP.z; float c=cos(uS.z),s=sin(uS.z); p=vec2(p.x*c-p.y*s,p.x*s+p.y*c)+uP.xy; gl_Position=vec4(p*uV.xy+uV.zw,0.,1.); }', fragmentShader: 'precision highp float; uniform sampler2D uT; uniform vec4 uS; varying vec2 vU; void main(){ vec4 c=texture2D(uT,vec2(vU.x,1.-vU.y)); gl_FragColor=vec4(c.rgb,c.a*uS.w); }' })); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = order; hud.scene.add(this.mesh); redo.add(() => this.paint(this.data));
  }
  paint(d) { this.data = d; const g = this.g; g.setTransform(this.q, 0, 0, this.q, 0, 0); g.clearRect(0, 0, this.w, this.h); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; if (d !== null) this.draw(g, d, this.w, this.h); this.tex.needsUpdate = true; return this; }
  // 内容没变就不重画
  need(d) { const k = JSON.stringify(d); if (k === this.key) return false; this.key = k; this.paint(d); this.up(this.tex); return true; }
  at(x, y, s = 1, rot = 0, a = 1) { this.u.uP.value.set(x, y, s, 0); this.u.uS.value.z = rot; this.u.uS.value.w = a; this.mesh.visible = a > .004 && s > .001; this.x = x; this.y = y; return this; }
  hide() { this.mesh.visible = false; }
}
const font = (g, px) => { g.font = `900 ${px}px ${family}`; };
function text(g, s, x, y, px, fill, line = 0, lc = INK) { font(g, px); if (line) { g.strokeStyle = lc; g.lineWidth = line; g.strokeText(s, x, y); } g.fillStyle = fill; g.fillText(s, x, y); }
function fit(g, s, px, max) { font(g, px); while (px > 14 && g.measureText(s).width > max) font(g, --px); return px; }
function box(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
export function createHud(world) {
  const hud = { upload: t => world.renderer.initTexture(t), scene: new THREE.Scene(), cam: new THREE.Camera(), uV: { value: new THREE.Vector4() }, quad: new THREE.BufferGeometry(), safe: { left: 36, top: 238, right: 612, bottom: 1300 } }; hud.quad.setAttribute('aQ', new THREE.BufferAttribute(new Float32Array([-.5, -.5, .5, -.5, -.5, .5, .5, .5]), 2)); hud.quad.setIndex([0, 2, 1, 1, 2, 3]);
  const count = new Panel(hud, 260, 56, (g, n) => { g.textAlign = 'left'; text(g, `已拍 ${n} 下`, 8, 29, 32, '#ffffff', 7, 'rgba(16,20,58,.75)'); }, 2, 1);
  const pow = new Panel(hud, 640, 230, (g) => { const s = '打中了！！'; font(g, 112); [...s].forEach((ch, i) => { g.save(); g.translate(112 + i * 110 - (i > 3 ? 44 : 0) - (i > 2 ? 4 : 0), 118 + (i % 2 ? 8 : -6)); g.rotate((i - 2) * .045 + (i % 2 ? .04 : -.03)); g.strokeStyle = INK; g.lineWidth = 34; g.strokeText(ch, 0, 6); g.strokeStyle = '#ffffff'; g.lineWidth = 16; g.strokeText(ch, 0, 0); const k = g.createLinearGradient(0, -60, 0, 60); k.addColorStop(0, '#ffe45c'); k.addColorStop(.55, '#ffb22e'); k.addColorStop(1, '#ff7a2f'); g.fillStyle = k; g.fillText(ch, 0, 0); g.restore(); }); }, 1.6, 6);
  const plate = new Panel(hud, 320, 78, (g, n, w) => { const L = (s, y, p) => { font(g, p); g.fillStyle = 'rgba(255,240,190,.55)'; g.fillText(s, w / 2, y + 1.5); g.fillStyle = '#5a2f0c'; g.fillText(s, w / 2, y); }; L('凌晨 3:17 阵亡', 22, 25); L(`生前躲过 ${n} 掌`, 50, 26); }, 2.4, 2);
  const head = new Panel(hud, 600, 84, (g, n, w) => { const s = `拍了 ${n} 下，终于安静了`, p = fit(g, s, 52, 572); text(g, s, w / 2, 44, p, '#ffffff', 13, INK); }, 2, 3);
  const stamp = new Panel(hud, 440, 104, (g, t, w, h) => { const p = fit(g, t, 50, 380), tw = g.measureText(t).width + 46; g.fillStyle = 'rgba(255,246,226,.94)'; box(g, (w - tw) / 2, 12, tw, 80, 14); g.fill(); g.strokeStyle = RED; g.lineWidth = 6; box(g, (w - tw) / 2, 12, tw, 80, 14); g.stroke(); g.lineWidth = 2; box(g, (w - tw) / 2 + 7, 19, tw - 14, 66, 9); g.stroke(); text(g, t, w / 2, 54, p, RED); }, 2, 5);
  const card = new Panel(hud, 590, 126, (g, d, w) => {
    g.shadowColor = 'rgba(8,10,40,.45)'; g.shadowBlur = 14; g.shadowOffsetY = 5; g.fillStyle = PAPER; box(g, 10, 8, w - 20, 102, 20); g.fill(); g.shadowColor = 'transparent';
    g.fillStyle = INK; box(g, 22, 18, 104, 36, 10); g.fill(); text(g, '损失清单', 74, 37, 22, '#ffffff'); const s = d.more ? `等 ${d.more} 件` : `共 ${d.names.length} 件`, names = d.names.join('、'), all = names + ' ' + s, p = fit(g, all, 29, 428); g.textAlign = 'left'; text(g, names, 137, 37, p, INK); const tw = g.measureText(names + ' ').width;
    text(g, s, 137 + tw, 37, p, RED); g.textAlign = 'center'; g.strokeStyle = 'rgba(29,27,58,.18)'; g.lineWidth = 2; g.setLineDash?.([7, 7]); g.beginPath(); g.moveTo(28, 63); g.lineTo(w - 28, 63); g.stroke(); g.setLineDash?.([]); text(g, '发给那个总被蚊子咬的人', w / 2, 87, 29, INK);
  }, 2, 4);
  const btn = new Panel(hud, 400, 116, (g, d, w) => { g.shadowColor = 'rgba(8,10,40,.5)'; g.shadowBlur = 12; g.shadowOffsetY = 4; g.fillStyle = '#c8531c'; box(g, 20, 16, w - 40, 88, 44); g.fill(); g.shadowColor = 'transparent'; const k = g.createLinearGradient(0, 8, 0, 96); k.addColorStop(0, '#ffd85a'); k.addColorStop(1, '#ff9d2e'); g.fillStyle = k; box(g, 20, 8, w - 40, 86, 43); g.fill(); g.fillStyle = 'rgba(255,255,255,.45)'; box(g, 44, 15, w - 88, 12, 6); g.fill(); text(g, '再来一局', w / 2, 52, 46, '#5a2408'); }, 2, 5);
  let shown = -1, queue = [], wait = 0; const all = [count, pow, plate, head, stamp, card, btn];
  Object.assign(hud, {
    layout() { const v = world.view; hud.uV.value.set(2 * v.k / v.w, -2 * v.k / v.h, 2 * v.x / v.w - 1, 1 - 2 * v.y / v.h); },
    warm() { count.paint(0); pow.paint(1); plate.need(5); head.need(6); stamp.need(titleOf(6)); card.need({ names: ['吊灯', '床', '墙', '窗帘'], more: 9 }); btn.paint(1); all.forEach(p => p.at(325, 500, .5, 0, 1)); },
    prepare(s) { plate.need(s.misses); head.need(s.taps); stamp.need(titleOf(s.taps)); card.need(lossLine(s.broken)); queue = []; },
    // 每次拍空以后，趁没事的几帧把“万一下一拍就中”的结果先画好，拍中那一帧就不用现画
    foresee(s) { const n = s.taps + 1, m = s.misses, b = [...s.broken]; queue = !C.hit.chance[n - 1] ? [] : [() => plate.need(m), () => head.need(n), () => stamp.need(titleOf(n)), () => card.need(lossLine(b))]; wait = 10; }, idle() { if (!queue.length || --wait > 0) return; wait = 3; while (queue.length && !queue.shift()()); },
    // t：拍中以后多久（平时是 -1）
    update(s, t, now, trophy) {
      const S = hud.safe, cx = (S.left + S.right) / 2; if (shown !== s.taps) { shown = s.taps; count.paint(shown); } const K = C.caught, e = t < 0 ? 0 : clamp((t - K.card + .5) / .3); count.at(S.left + 130, S.top + 26, 1, 0, .92 * (1 - e));
      if (t < 0) { for (const p of all) if (p !== count) p.hide(); return; }
      const a = clamp((t - K.text) / .26), z = clamp((t - K.peel + .15) / .25), py = s.bug.y > 520 ? s.bug.y - 215 : s.bug.y + 215; a > 0 && z < 1 ? pow.at(325, py - 30 * z + Math.sin(now * 3) * 4, mix(.2, 1, back(a)) * (1 + .5 * (1 - a) * a) * (1 - .3 * z), -.05, 1 - z) : pow.hide();
      if (trophy) plate.at(trophy.x, trophy.y, trophy.s, trophy.a, 1); else plate.hide();
      const q = (d, n = .32) => clamp((t - K.card - d) / n), h = q(-.25); h > 0 ? head.at(325, S.top + 38 - 40 * (1 - back(h)), 1, 0, h) : head.hide();
      const bottom = Math.min(1306, S.bottom), c = q(0), st = q(.42, .16), b = q(.22); c > 0 ? card.at(325, bottom - 92 - 66 + 60 * (1 - back(c)), 1, 0, clamp(c * 2)) : card.hide(); b > 0 ? btn.at(325, bottom - 54, back(b) * (1 + .022 * Math.sin(now * 4.2))) : btn.hide(); st > 0 ? stamp.at(410, hud.stampY, mix(2.2, 1, step(0, 1, st)), -.10, clamp(st * 2)) : stamp.hide();
      hud.open = t >= K.card + .30;
    },
    hitButton(x, y) { return hud.open && Math.abs(x - btn.x) < 190 && Math.abs(y - btn.y) < 58; }, buttonAt() { return [btn.x, btn.y]; }, stampY: 800, open: false, render() { world.renderer.render(hud.scene, hud.cam); },
  });
  return hud;
}
