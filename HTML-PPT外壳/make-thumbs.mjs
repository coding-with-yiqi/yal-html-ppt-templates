// 生成画廊缩略图：node make-thumbs.mjs
// 需要 playwright（第一次用：npm i playwright && npx playwright install chromium）
// 做的事：读 index.html 里 MANIFEST-START…MANIFEST-END 之间登记的每一页，
//        用无头浏览器打开、把进场动画播完，截 960×540 的 jpg 到 thumbs/，
//        再把 thumb 字段写回 index.html。改了页面后重跑一次即可。
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const INDEX = path.join(ROOT, 'index.html');
const OUT = path.join(ROOT, 'thumbs');
const WAIT_MS = 2500; // 每页等多久再截（让 canvas、计时类动画先跑一会）

const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.otf': 'font/otf', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(p).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port + '/';

let html = fs.readFileSync(INDEX, 'utf8');
const a = html.indexOf('MANIFEST-START'), b = html.indexOf('MANIFEST-END');
if (a < 0 || b < 0) { console.error('index.html 里找不到 MANIFEST-START / MANIFEST-END 标记'); process.exit(1); }
const block = html.slice(a, b);
const files = [...block.matchAll(/file:\s*"([^"]+)"/g)].map(m => m[1]);
const thumbName = (f) => f.replace(/^slides\//, '').replace(/\.html/, '').replace(/[?&=]+/g, '_').replace(/[^\w一-龥-]+/g, '_') + '.jpg';

fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 0.5 });
const done = new Set();
for (const f of files) {
  if (done.has(f)) continue; done.add(f);
  await page.goto(base + f);
  await page.waitForTimeout(WAIT_MS);
  await page.evaluate(() => document.getAnimations().forEach(x => { try { x.finish(); } catch (_) {} }));
  await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(OUT, thumbName(f)), type: 'jpeg', quality: 82 });
  console.log('✓', f, '→ thumbs/' + thumbName(f));
}
await browser.close(); server.close();

// 把 thumb 写回 manifest（只动标记之间的内容）
const newBlock = block.replace(/(\{[^{}\n]*?file:\s*"([^"]+)")(\s*,\s*thumb:\s*"[^"]*")?/g, (m, head, f) => head + ', thumb: "thumbs/' + thumbName(f) + '"');
html = html.slice(0, a) + newBlock + html.slice(b);
fs.writeFileSync(INDEX, html);
console.log('已写回 index.html，共 ' + done.size + ' 张缩略图');
