/// <reference path="./.dy/dy.d.ts" />
// 入口：画布、安全区、前后台、场景切换、首屏就绪、自动降画质。玩法在 core/，画面在 view/。
import { CONFIG as C } from './core/config.js';
import { createStage } from './view/stage.js';
import { audio } from './audio/sound.js';
import { resolveSafeRegions } from './safe-layout.js';
import { createScene as createFeed } from './scenes/feed.js';
const ready = dy.deferFeedReady(), canvas = document.getElementById('game'), P = C.perf, LOW = [[1, 0], [.5, 0], [.25, 0]];
if (typeof dy.setPreferredFramesPerSecond === 'function') dy.setPreferredFramesPerSecond(60);
let stage = null, wanted = 'feed', active = null, paused = true, last = 0, frameId = null, sent = false, detailAsked = false, cap = P.dprMax, level = 0, winT = 0, winN = 0, seen = 0, lw = 0, lh = 0, ld = 0, snap = null, lost = false; const made = {};
function layout() {
  if (!stage) return; const w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight), d = Math.min(window.devicePixelRatio || 1, cap); if (w !== lw || h !== lh || d !== ld) { lw = w; lh = h; ld = d; stage.size(w, h, d); }
  // 安全区换算到设计画布；右侧按钮列、底部文案都要躲开
  const { safe, avoids } = resolveSafeRegions({ left: 0, top: 0, right: w, bottom: h }, snap, wanted), v = stage.world, a = v.toDesign(safe.left, safe.top), b = v.toDesign(safe.right, safe.bottom); let top = snap ? a[1] : 0, bottom = snap ? b[1] : 1300; for (const r of avoids) { const p = v.toDesign(r.left, r.top), q = v.toDesign(r.right, r.bottom); if (q[1] < 500 && p[0] < 300) top = Math.max(top, q[1]); if (p[1] > 1150 && p[0] < 300) bottom = Math.min(bottom, p[1]); }
  stage.safe({ left: 36, right: 612, top: Math.min(330, Math.max(238, top + 8)), bottom: Math.max(1180, Math.min(1306, bottom - 6)) });
}
function loadDetail() { if (detailAsked) return; detailAsked = true; import('./scenes/detail.js').then(m => { made.detail = m.createScene(stage); if (wanted === 'detail') active = made.detail; }).catch(e => { detailAsked = false; console.warn('[场景] 详情没加载出来', e); }); }
function show(name) { wanted = name; layout(); if (made[name]) active = made[name]; else if (stage) loadDetail(); }
canvas.addEventListener('pointerdown', e => { if (paused || !active || !sent) return; audio.unlock(); const r = canvas.getBoundingClientRect(), p = stage.world.toDesign((e.clientX - r.left) / r.width * lw, (e.clientY - r.top) / r.height * lh); active.tap(p[0], p[1]); });
function scheduleFrame() { if (!paused && !lost && stage && frameId === null) frameId = requestAnimationFrame(frame); }
function frame(now) {
  frameId = null; if (paused || lost) return; const raw = (now - last) / 1000; last = now; active.update(Math.min(.05, Math.max(.0005, raw)));
  if (!sent) { sent = true; ready(); setTimeout(() => { loadDetail(); audio.load('rest'); }, 150); }
  // 连续 1 秒低于 50 帧：先降像素比，再减粒子，最后停掉次要动画。只降不升，也不碰判定
  if (raw < .25 && ++seen > 40) { winT += raw; winN++; if (winT >= P.lowTime) { if (winN / winT < P.lowFps && winN > 8) degrade(); winT = winN = 0; } }
  scheduleFrame();
}
function degrade() { if (ld > P.dprMin + .01) { cap = Math.max(P.dprMin, ld - P.dprStep * 2); layout(); } else if (level < 2) stage.quality = LOW[++level][0]; seen = 0; }
const sub = dy.watchSafeArea(s => { snap = s; layout(); }); window.addEventListener('resize', layout);
dy.onLifecycleChange(s => { paused = !s.visible; if ((s.scene ?? 'feed') !== wanted) show(s.scene ?? 'feed'); if (paused) { audio.pause(); if (frameId !== null) cancelAnimationFrame(frameId); frameId = null; return; } audio.resume(); last = performance.now(); winT = winN = 0; layout(); if (stage && !lost && frameId === null) frameId = requestAnimationFrame(frame); });
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; }); 
// 这个回调比 three.js 自己的重建先跑，所以排到它后面再重画影子和纸片贴图，否则背景会变黑
canvas.addEventListener('webglcontextrestored', () => setTimeout(() => { lost = false; lw = 0; layout(); stage?.restore(); last = performance.now(); scheduleFrame(); }, 0));
window.addEventListener('pagehide', e => { if (e && e.persisted) return; paused = true; sub?.unsubscribe?.(); audio.pause(); });
audio.load('first'); createStage(canvas, audio).then(s => { stage = s; made.feed = createFeed(s); active = made[wanted] || made.feed; if (wanted === 'detail') loadDetail(); layout(); s.warm(); window.__bug = s; last = performance.now(); scheduleFrame(); }).catch(e => console.error('[启动] 没起来', e));
