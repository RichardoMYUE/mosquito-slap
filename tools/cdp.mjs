// 开发用工具：起一个本地静态服务 + 无头 Chrome，用虚拟时钟逐帧推进画面、截图、压测。
// 只用于看画面和量性能；平台验收仍走官方 CLI 的无头自检。
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.mp3': 'audio/mpeg', '.ttf': 'font/ttf', '.svg': 'image/svg+xml' };

export function serve(root = ROOT) {
  return new Promise(res => {
    const s = http.createServer((q, r) => {
      const p = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
      if (!p.startsWith(path.resolve(root)) || !fs.existsSync(p)) { r.writeHead(404); return r.end(); }
      r.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' });
      fs.createReadStream(p).pipe(r);
    }).listen(0, '127.0.0.1', () => res({ url: `http://127.0.0.1:${s.address().port}/`, close: () => s.close() }));
  });
}

export async function launch({ gpu = false } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bug-chrome-'));
  const child = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--no-first-run', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--mute-audio', '--hide-scrollbars', '--force-color-profile=srgb', '--autoplay-policy=no-user-gesture-required', ...(gpu ? [] : ['--disable-gpu-vsync']), 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const bye = () => { try { child.kill(); } catch {} }; process.on('exit', bye); process.on('uncaughtException', e => { console.error(e); process.exit(1); });   // 出错也把自己开的浏览器关掉
  const ws = await new Promise((res, rej) => { let b = ''; child.stderr.on('data', d => { b += d; const m = b.match(/ws:\/\/\S+/); if (m) res(m[0]); }); child.on('exit', () => rej(new Error('chrome exited'))); });
  const sock = new WebSocket(ws); await new Promise(r => sock.onopen = r);
  let id = 0; const wait = new Map(), subs = [];
  sock.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { const w = wait.get(m.id); wait.delete(m.id); m.error ? w[1](new Error(m.error.message)) : w[0](m.result); } else subs.forEach(f => f(m)); };
  const send = (method, params = {}, sessionId) => new Promise((a, b) => { wait.set(++id, [a, b]); sock.send(JSON.stringify({ id, method, params, sessionId })); });
  return {
    async page({ width = 390, height = 844, dpr = 2, virtual = true, touch = true, bare = false } = {}) {
      const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
      const { sessionId: s } = await send('Target.attachToTarget', { targetId, flatten: true });
      const S = (m, p) => send(m, p, s);
      const logs = [];
      subs.push(m => { if (m.sessionId !== s) return; if (m.method === 'Runtime.exceptionThrown') logs.push('EXC ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text)); if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) logs.push(m.params.type + ' ' + m.params.args.map(a => a.value ?? a.description).join(' ')); });
      await S('Page.enable'); await S('Runtime.enable'); await S('Emulation.setFocusEmulationEnabled', { enabled: true });
      await S('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: dpr, mobile: true });
      if (touch) await S('Emulation.setTouchEmulationEnabled', { enabled: true });
      // 虚拟时钟：requestAnimationFrame 与 performance.now 由脚本推进，逐帧画面可复现
      if (virtual) await S('Page.addScriptToEvaluateOnNewDocument', { source: `(()=>{let t=0,q=[],id=0;const real=performance.now.bind(performance);window.__real=real;performance.now=()=>t;window.requestAnimationFrame=f=>{q.push([++id,f]);return id};window.cancelAnimationFrame=i=>{q=q.filter(e=>e[0]!==i)};window.__tick=(ms,n=1)=>{for(let i=0;i<n;i++){t+=ms;const c=q;q=[];for(const e of c)e[1](t)}return t};let s=7;window.__seed=v=>{s=v};Math.random=()=>{s=(s*1103515245+12345)&0x7fffffff;return s/0x7fffffff}})()` });
      if (!bare) await S('Page.addScriptToEvaluateOnNewDocument', { source: `if(!window.tt)window.tt={onGameContainerEvent(n,cb){if(n==='sceneChange')window.__scene=s=>cb({scene:s})},callGameContainerMethod(o){if(o.method==='enterDetail')setTimeout(()=>{window.__scene('detail');o.success&&o.success({})},0);else o.fail&&o.fail('no')}}` });
      const ev = async (expression) => { const r = await S('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
      return {
        S, ev, logs,
        async goto(url) { const p = new Promise(r => { const f = m => { if (m.sessionId === s && m.method === 'Page.loadEventFired') { subs.splice(subs.indexOf(f), 1); r(); } }; subs.push(f); }); await S('Page.navigate', { url }); await p; },
        async shot(file, clip) { const cap = () => Promise.race([S('Page.captureScreenshot', { format: 'png', ...(clip ? { clip: { scale: 1, ...clip } } : {}) }), new Promise(r => setTimeout(r, 6000, null))]); const r = await cap() || await cap(); if (!r) throw new Error('截图超时 ' + file); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, Buffer.from(r.data, 'base64')); },
        tap: (x, y) => ev(`(()=>{const c=document.querySelector('canvas');const o={clientX:${x},clientY:${y},pointerId:1,bubbles:true,pointerType:'touch'};c.dispatchEvent(new PointerEvent('pointerdown',o));c.dispatchEvent(new PointerEvent('pointerup',o))})()`),
        close: () => send('Target.closeTarget', { targetId }),
      };
    },
    async close() { try { await send('Browser.close'); } catch {} sock.close(); setTimeout(() => { try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} }, 300); },
  };
}
