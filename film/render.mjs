// node render.mjs <9x16|16x9> <out dir> [--frames a,b,c | --range a-b] [--blur]
import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright'); const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..');
const [format, out, ...rest] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const arg = (n) => { const i = rest.indexOf(n); return i < 0 ? null : rest[i + 1]; };
const T = JSON.parse(fs.readFileSync(path.join(here, 'timing.json')));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const p = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(root) || !fs.existsSync(p)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(p)] ?? 'application/octet-stream' }); fs.createReadStream(p).pipe(r); }).listen(0);
const port = srv.address().port, [W, H] = format === '16x9' ? [1920, 1080] : [1080, 1920];
// Fast moves get real motion blur: several sub-frames across a 180 degree shutter, averaged when encoding.
export const BLUR = [[76, 90], [100, 128], [231, 242], [258, 296], [427, 449], [468, 492], [527, 540], [603, 615], [646, 684], [1052, 1080], [1290, 1340]]; const SUB = 5;
let frames = arg('--frames')?.split(',').map(Number); const range = arg('--range')?.split('-').map(Number);
frames ??= Array.from({ length: (range?.[1] ?? T.frames) - (range?.[0] ?? 0) }, (_, i) => i + (range?.[0] ?? 0));
const jobs = []; for (const f of frames) { const b = rest.includes('--blur') && BLUR.some(([a, z]) => f >= a && f < z); if (b) for (let k = 0; k < SUB; k++) jobs.push([f + (k / SUB) * .5 , `${String(f).padStart(5, '0')}_${k}`]); else jobs.push([f, String(f).padStart(5, '0')]); }
const browser = await chromium.launch({ args: ['--font-render-hinting=none', '--force-color-profile=srgb'] }); let next = 0; const errors = [];
await Promise.all(Array.from({ length: 4 }, async () => {
  const page = await (await browser.newContext({ viewport: { width: W, height: H } })).newPage(); page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`http://localhost:${port}/film/index.html?format=${format}`); await page.waitForFunction(() => window.ready, null, { timeout: 20000 });
  while (next < jobs.length) { const [f, name] = jobs[next++]; await page.evaluate((v) => window.seek(v), f); await page.screenshot({ path: path.join(out, name + '.jpg'), type: 'jpeg', quality: 96 }); }
})).catch((e) => errors.push(e.message)); await browser.close(); srv.close(); if (errors.length) { console.error([...new Set(errors)].join('\n')); process.exit(1); }
