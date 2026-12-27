// 声音：只播放包内的 MP3（离线做好的成品），运行时只有解码、播放、音量、快慢、循环这几件事。
// 嗡嗡声由三段首尾相接的循环组成：左耳、右耳、贴在耳边；靠三个音量定出它在哪、有多近。
import { FILES, LOOP, SFX } from './map.js';
const MAXV = 14, BOOST = 1.12; let ac = null, master = null, live = false, paused = false, muted = false, voices = [], hum = null, hush = 0, n = 0; const buffers = {}, loading = {}, shift = {}, last = {}; let late = [], vib = 0;
function context() { if (ac) return ac; const C = window.AudioContext || window.webkitAudioContext; try { ac = typeof dy !== 'undefined' && typeof dy.getAudioContext === 'function' ? dy.getAudioContext() : C ? new C() : null; } catch (e) { console.warn('[声音] 建不了上下文', e); } if (!ac) return null; master = ac.createGain(); master.gain.value = BOOST; master.connect(ac.destination); return ac; }
function decode(name) {
  if (buffers[name] || loading[name]) return loading[name] || Promise.resolve(); const c = context(); if (!c) return Promise.resolve();
  return loading[name] = fetch('assets/' + name + '.mp3').then(r => { if (!r.ok) throw new Error(name + ' ' + r.status); return r.arrayBuffer(); }).then(b => c.decodeAudioData(b)).then(buf => {   // 各家解码器开头多出来的空白不一样长，用 0.05 秒处的标记对齐
    const d = buf.getChannelData(0), N = Math.min(d.length, buf.sampleRate * .4 | 0); let s = 0; for (let i = 0; i < N; i++) if (Math.abs(d[i]) > .2) { s = Math.max(0, i / buf.sampleRate - .05); break; } shift[name] = s; buffers[name] = buf; const now = Date.now(), q = late; late = []; for (const f of q) if (now - f.at < 350) f.go();
  }).catch(e => console.warn('[声音] 加载失败', name, e)).then(() => { delete loading[name]; });
}
// 播一声：名字、横向位置（设计像素，只影响轻重）、音量、快慢、延迟
function voice(name, gain, rate = 1, delay = 0, key = '') {
  const c = SFX[name]; if (!c || !live || paused || !ac) return; const f = FILES[c[2]], buf = buffers[f]; if (!buf) { if (late.length < 5) late.push({ at: Date.now(), go: () => voice(name, gain, rate, delay, key) }); return; }
  if (voices.length >= MAXV) { const q = voices.findIndex(v => v.gain < .5); if (q < 0) return; stop(voices[q]); }
  const s = ac.createBufferSource(), g = ac.createGain(), v = { s, g, gain, key }; s.buffer = buf; s.playbackRate.value = rate; g.gain.value = gain; s.connect(g); g.connect(master); voices.push(v); s.onended = () => drop(v); s.start(ac.currentTime + delay, c[0] + shift[f], c[1]); return v;
}
function drop(v) { const i = voices.indexOf(v); if (i >= 0) voices.splice(i, 1); try { v.s.disconnect(); v.g.disconnect(); } catch { /* 已经断开 */ } }
function stop(v) { v.g.gain.value = 0; try { v.s.onended = null; v.s.stop(); } catch { /* 已经停了 */ } drop(v); }
function startHum() {
  const buf = buffers.buzz; if (hum || !buf || !live || paused || !ac) return; const t = ac.currentTime + .01; hum = LOOP.at.map(a => { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf; s.loop = true; s.loopStart = a + shift.buzz; s.loopEnd = a + shift.buzz + LOOP.len; g.gain.value = 0; s.connect(g); g.connect(master); s.start(t, a + shift.buzz); return { s, g, v: 0 }; }); hum.rate = 1;
}
function stopHum() { if (!hum) return; for (const h of hum) { h.g.gain.value = 0; try { h.s.stop(); } catch { /* 已经停了 */ } h.s.disconnect(); h.g.disconnect(); } hum = null; }
let armed = false;   // 玩家真的点过以后才许震：启动时的预热演练不能把手机震一下
function shake(long) { const now = Date.now(); if (!armed || now - vib < 90) return; vib = now; try { if (long && typeof dy.vibrateLong === 'function') dy.vibrateLong({}); else if (typeof dy.vibrateShort === 'function') dy.vibrateShort({}); } catch { /* 宿主不给震就算了 */ } }
const vary = k => 1 + (Math.random() - .5) * k, turn = (name, c) => name + (last[name] = ((last[name] ?? -1) + 1 + (c > 2 && Math.random() < .5 ? 1 : 0)) % c);
const DUCK = { taunt: .8 };
export const audio = {
  play(name, x = 325, gain = .5) {
    const k = gain * 1.25; if (name === 'near') return; if (name === 'whoosh') return voice(turn('whoosh', 2), k * .9, vary(.1)); if (name === 'dodge') return voice(turn('dodge', 3), k, vary(.1), .02); if (name === 'pat') return voice('pat', k * 1.6, vary(.14));
    if (name.startsWith('taunt_')) { for (const v of [...voices]) if (v.key === 'taunt') stop(v); return voice(name, k * DUCK.taunt * 1.3, vary(.06), 0, 'taunt'); } voice(name, k, 1, 0, name === 'button' ? 'keep' : '');
  },
  slap(x, misses) { voice(turn('slap', 5), .74, vary(.08) - Math.min(.10, misses * .008)); shake(false); },
  breakItem(id) { voice(id, .60, vary(.04)); }, landed(k) { if (k === 'pendant') shake(true); },
  // 真拍中：别的声音在同一瞬间全部掐断，只留这一声“啪”，然后什么都没有
  caught() { hush = 1; for (const v of [...voices]) stop(v); late = []; stopHum(); voice('splat', .98); shake(true); },
  // 嗡嗡声随位置和远近变：横着走换左右，越靠近屏幕越响、越厚；飞的时候音调高，停着只剩一点点
  buzz(x, near, flying, close) {
    if (hush) return; if (!hum) { startHum(); if (!hum) return; } const p = Math.max(0, Math.min(1, (x - 60) / 600)), c = near ? 1 : close, v = (flying ? .34 : .13) * (.55 + .9 * c) * (near ? .6 : 1), to = [v * Math.cos(p * 1.5708), v * Math.sin(p * 1.5708), near ? .85 : Math.max(0, c - .55) * .5]; for (let i = 0; i < 3; i++) { const h = hum[i]; h.v += (to[i] - h.v) * (to[i] > h.v ? .45 : .22); h.g.gain.value = h.v; }
    const r = (near ? 1.12 : flying ? 1.20 : .94); hum.rate += (r - hum.rate) * .3; for (const h of hum) h.s.playbackRate.value = hum.rate;
  },
  ending(k) { if (k === 'text') voice('ding', .8); else if (k === 'paper') voice('paper', .9); else if (k === 'cricket') voice('cricket', .8); },
  reset() { hush = 0; for (const v of [...voices]) if (v.key !== 'keep') stop(v); },
  load(which) { if (which === 'first') decode('first').then(() => decode('buzz')); else decode('rest'); },
  unlock() { armed = true; if (!context()) return; if (!live) { live = true; decode('first').then(() => decode('buzz')).then(() => decode('rest')); } try { if (ac.state !== 'running' && 'resume' in ac) { const p = ac.resume(); p?.catch?.(() => {}); } } catch { /* 宿主没有这一项 */ } },
  pause() { paused = true; stopHum(); for (const v of [...voices]) stop(v); late = []; if (master) master.gain.value = 0; try { if (ac && 'suspend' in ac) { const p = ac.suspend(); p?.catch?.(() => {}); } } catch { /* 宿主没有这一项 */ } },
  resume() { paused = false; if (master) master.gain.value = BOOST; if (live) this.unlock(); }, get debug() { return { live, voices: voices.length, hum: hum ? hum.map(h => +h.v.toFixed(3)) : null, loaded: Object.keys(buffers), shift, hush, state: ac?.state }; },
};
