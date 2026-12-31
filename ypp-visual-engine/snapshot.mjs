import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from '../V02-night-street/node_modules/playwright/index.mjs';

const rootDir = path.resolve('.');
const outDir = path.resolve('exports/previews');
fs.mkdirSync(outDir, { recursive: true });

const mime = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css' };
const server = http.createServer((req, res) => {
  const cleanUrl = (req.url || '/').split('?')[0];
  const filePath = path.join(rootDir, cleanUrl);
  if (!filePath.startsWith(rootDir) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404); res.end('Not found'); return;
  }
  res.writeHead(200, { 'Content-Type': mime[path.extname(filePath)] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const url = `http://127.0.0.1:${port}/ypp-visual-engine/three-preview.html`;

const shots = [
  { mode: 'pomodoro', t: 920, file: 'three_tactic1_pomodoro.png' },
  { mode: 'breathing', t: 1200, file: 'three_tactic2_breathing.png' },
  { mode: 'window', t: 1500, file: 'three_tactic3_window.png' },
  { mode: 'reading', t: 1680, file: 'three_tactic4_reading.png' },
];

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.goto(url, { waitUntil: 'networkidle' });

for (const s of shots) {
  await page.evaluate(({ mode, t }) => window.setPreview(mode, t), s);
  await page.waitForTimeout(200);
  const dest = path.join(outDir, s.file);
  await page.screenshot({ path: dest });
  console.log(`Saved: ${dest}`);
}

await browser.close();
server.close();
