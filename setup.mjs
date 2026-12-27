// 补齐抖音小站的官方接入文件。它们属于平台，没有许可说明，所以不放在仓库里，由官方命令行工具在你本机生成。
// 用法：先装好抖音小站CLI（douyin-interact-bridge-cli），再运行 node setup.mjs
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
const FILES = ['douyin-interact-bridge-sdk.js', 'safe-layout.js', 'pointer-coordinates.js', 'cloud-progress.js', '.dy/dy.d.ts'];
const game = path.join(import.meta.dirname, 'game'), tmp = mkdtempSync(path.join(tmpdir(), 'dy-template-')), ref = path.join(tmp, 'ref');
const r = spawnSync(`douyin-interact-bridge-cli template "${ref}" --name ref --json`, { shell: true, encoding: 'utf8' });
if (r.status !== 0) { console.error('没能生成官方模板。请确认已安装抖音小站CLI。\n' + (r.stderr || r.stdout || '')); process.exit(1); }
for (const f of FILES) { const to = path.join(game, f); if (existsSync(to)) continue; mkdirSync(path.dirname(to), { recursive: true }); copyFileSync(path.join(ref, f), to); console.log('已补齐 game/' + f); }
rmSync(tmp, { recursive: true, force: true });
