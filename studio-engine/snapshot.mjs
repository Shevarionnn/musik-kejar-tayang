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
  '.wasm': 'application/wasm',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
};

const server = http.createServer((req, res) => {
  const cleanUrl = decodeURIComponent((req.url || '/').split('?')[0]);
  if (cleanUrl === '/favicon.ico') { res.writeHead(204); res.end(); return; }
  const filePath = path.join(rootDir, cleanUrl);
  if (!filePath.startsWith(rootDir) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    console.error('[404]', cleanUrl);
    res.writeHead(404); res.end('Not found'); return;
  }
  res.writeHead(200, { 'Content-Type': mime[path.extname(filePath).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const url = `http://127.0.0.1:${port}/studio-engine/index.html`;

const shots = [
  {
    file: 'taktikA_cyberpunk_sunset.png',
    cfg: {
      glbUrl: '/V03-rainy-alley/public/models/cyberpunk_compressed.glb',
      keepOrigin: true,
      offsetY: -20,
      addFloor: true,
      floorY: -5.5,
      floorColor: 0x181420,
      floorRoughness: 0.4,
      floorMetalness: 0.55,
      camPos: [-138.564, -3.5, 34.181],
      camTarget: [-120, -2.0, 30],
      t: 300,
      hudMode: 'pomodoro',
      weather: 'dust',
      label: 'GOLDEN DUSK',
      sunsetBg: 0x3b1b2b,
      nightBg: 0x050914,
      fogDensity: 0.011,
      rimColor: 0xf59e0b,
      fillColor: 0xfb7185,
      envIntensity: 0.28,
      bloom: 0.16,
      exposure: 1.02,
    },
  },
  {
    file: 'taktikA_cyberpunk_midnight_rain.png',
    cfg: {
      glbUrl: '/V03-rainy-alley/public/models/cyberpunk_compressed.glb',
      keepOrigin: true,
      offsetY: -20,
      addFloor: true,
      floorY: -5.5,
      floorColor: 0x0e1320,
      floorRoughness: 0.35,
      floorMetalness: 0.6,
      camPos: [-132.0, -3.6, 33.0],
      camTarget: [-110, -1.8, 28],
      t: 2700,
      hudMode: 'window',
      weather: 'rain',
      sunsetBg: 0x26162c,
      nightBg: 0x040814,
      fogDensity: 0.015,
      rimColor: 0x38bdf8,
      fillColor: 0x6366f1,
      envIntensity: 0.22,
      bloom: 0.18,
      exposure: 0.98,
    },
  },
  {
    file: 'taktikA_quadra_night.png',
    cfg: {
      glbUrl: '/V03-rainy-alley/public/models/quadra.glb',
      t: 1680,
      hudMode: 'reading',
      weather: 'rain',
      addFloor: true,
      floorColor: 0x141a24,
      floorRoughness: 0.4,
      floorMetalness: 0.6,
      sunsetBg: 0x0c1322,
      nightBg: 0x04070e,
      fogDensity: 0.025,
      distMult: 2.1,
      yaw: 0.78,
      pitch: 0.14,
      lookY: -0.06,
      rimColor: 0x34d399,
      rimIntensity: 20,
      fillColor: 0xf59e0b,
      fillIntensity: 10,
      envIntensity: 0.35,
      keyIntensity: 1.35,
      bloom: 0.16,
      exposure: 0.98,
    },
  },
];

const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--use-gl=angle', '--use-angle=d3d11'],
});
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('console', (msg) => {
  if (msg.type() === 'error') console.error('[browser error]', msg.text());
});
page.on('pageerror', (err) => console.error('[pageerror]', err.message));

await page.goto(url, { waitUntil: 'networkidle' });

for (const s of shots) {
  const info = await page.evaluate(async (cfg) => await window.loadPreset(cfg), s.cfg);
  await page.waitForTimeout(250);
  const dest = path.join(outDir, s.file);
  await page.screenshot({ path: dest });
  console.log(`Saved: ${dest} | radius=${info.radius.toFixed(2)} | size=${info.size.map(v => v.toFixed(2)).join('x')}`);
}

await browser.close();
server.closeAllConnections?.();
server.close();
