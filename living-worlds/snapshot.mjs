import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from '../V02-night-street/node_modules/playwright/index.mjs';

const rootDir = path.resolve('.');
const outDir = path.resolve('exports/previews');
fs.mkdirSync(outDir, { recursive: true });

const mime = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
};

const server = http.createServer((req, res) => {
  const cleanUrl = decodeURIComponent((req.url || '/').split('?')[0]);
  if (cleanUrl === '/favicon.ico') { res.writeHead(204); res.end(); return; }
  const filePath = path.join(rootDir, cleanUrl);
  if (!filePath.startsWith(rootDir) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404); res.end('Not found'); return;
  }
  res.writeHead(200, { 'Content-Type': mime[path.extname(filePath).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const url = `http://127.0.0.1:${port}/living-worlds/index.html`;

const cliWorlds = process.argv.slice(2);
const shots = cliWorlds.length
  ? cliWorlds.map((w, i) => ({ world: w, t: 600, file: `preview_new_${i + 1}_${w}.png` }))
  : [
      { world: 'misty_forest', t: 480, file: 'preview_1_misty_forest.png' },
      { world: 'canyon_dusk', t: 600, file: 'preview_2_canyon_dusk.png' },
      { world: 'desert_cosmos', t: 1800, file: 'preview_3_desert_cosmos.png' },
      { world: 'nebula_drift', t: 900, file: 'preview_4_nebula_drift.png' },
      { world: 'neon_transit', t: 900, file: 'preview_5_neon_transit.png' },
      { world: 'snow_cabin', t: 1400, file: 'preview_6_snow_cabin.png' },
      { world: 'deep_caustics', t: 720, file: 'preview_7_deep_caustics.png' },
      { world: 'sakura_lantern', t: 1500, file: 'preview_8_sakura_lantern.png' },
    ];

const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--use-gl=angle', '--use-angle=d3d11'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('console', (m) => { if (m.type() === 'error') console.error('[console]', m.text()); });
page.on('pageerror', (e) => console.error('[pageerror]', e.message));

await page.goto(url, { waitUntil: 'networkidle' });

for (const s of shots) {
  await page.evaluate(async ({ world, t }) => await window.loadWorld(world, t), s);
  await page.waitForTimeout(180);
  const dest = path.join(outDir, s.file);
  await page.screenshot({ path: dest });
  console.log(`Saved: ${dest}`);
}

await browser.close();
server.closeAllConnections?.();
server.close();
