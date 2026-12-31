import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from '../V02-night-street/node_modules/playwright/index.mjs';

function parseArgs() {
  const args = {};
  for (const raw of process.argv.slice(2)) {
    const m = raw.match(/^--([^=]+)=(.+)$/);
    if (m) args[m[1]] = m[2];
  }
  return args;
}

const args = parseArgs();
const presetId = args.preset;
if (!presetId) {
  console.error('Usage: node studio-engine/render.mjs --preset=<id> [--duration=3600] [--fps=30] [--width=1280] [--height=720] [--start=0] [--out=exports/out.mp4]');
  process.exit(1);
}

const presetsPath = path.resolve('studio-engine/presets.json');
const presets = JSON.parse(fs.readFileSync(presetsPath, 'utf8'));
const cfg = presets[presetId];
if (!cfg) {
  console.error(`Unknown preset "${presetId}". Available: ${Object.keys(presets).join(', ')}`);
  process.exit(1);
}

const duration = Number(args.duration ?? 3600);
const fps = Number(args.fps ?? 30);
const width = Number(args.width ?? 1280);
const height = Number(args.height ?? 720);
const start = Number(args.start ?? 0);
const outPath = path.resolve(args.out ?? `exports/${presetId}_${height}p${fps}.mp4`);
fs.mkdirSync(path.dirname(outPath), { recursive: true });

const rootDir = path.resolve('.');
const mime = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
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
    res.writeHead(404); res.end('Not found'); return;
  }
  res.writeHead(200, { 'Content-Type': mime[path.extname(filePath).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const url = `http://127.0.0.1:${port}/studio-engine/index.html`;

const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--use-gl=angle', '--use-angle=d3d11'],
});
const page = await browser.newPage({ viewport: { width, height } });
page.on('pageerror', (err) => console.error('[pageerror]', err.message));
await page.goto(url, { waitUntil: 'networkidle' });

const cdp = await page.context().newCDPSession(page);
await page.evaluate(async (c) => await window.loadPreset(c), { ...cfg, t: start });

const ffmpegArgs = [
  '-y',
  '-f', 'image2pipe',
  '-vcodec', 'mjpeg',
  '-framerate', String(fps),
  '-i', '-',
  '-c:v', 'h264_nvenc',
  '-preset', 'p4',
  '-rc', 'vbr',
  '-cq', '23',
  '-b:v', '4M',
  '-maxrate', '6M',
  '-bufsize', '8M',
  '-pix_fmt', 'yuv420p',
  '-movflags', '+faststart',
  outPath,
];

const ffmpeg = spawn('ffmpeg', ffmpegArgs, { stdio: ['pipe', 'ignore', 'pipe'] });
let ffErr = '';
ffmpeg.stderr.on('data', (chunk) => { ffErr += chunk.toString(); });
const ffExit = new Promise((resolve, reject) => {
  ffmpeg.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}: ${ffErr.slice(-800)}`))));
});

const totalFrames = Math.round(duration * fps);
const t0 = performance.now();
console.log(`Rendering ${presetId} (${width}x${height} @ ${fps}fps, ${totalFrames} frames, start=${start}s) -> ${outPath}`);

for (let frame = 0; frame < totalFrames; frame++) {
  const tSec = start + frame / fps;
  await page.evaluate((t) => window.renderAt(t), tSec);
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 92 });
  const buf = Buffer.from(data, 'base64');
  if (!ffmpeg.stdin.write(buf)) {
    await new Promise((resolve) => ffmpeg.stdin.once('drain', resolve));
  }
  if ((frame + 1) % 60 === 0 || frame + 1 === totalFrames) {
    const elapsedSec = (performance.now() - t0) / 1000;
    const measuredFps = (frame + 1) / elapsedSec;
    const est60mMin = (3600 * fps) / measuredFps / 60;
    console.log(`Frame ${frame + 1}/${totalFrames} | ${measuredFps.toFixed(2)} fps | elapsed=${elapsedSec.toFixed(1)}s | est 60m=${est60mMin.toFixed(1)} min`);
  }
}

ffmpeg.stdin.end();
await ffExit;

const totalElapsed = (performance.now() - t0) / 1000;
const avgFps = totalFrames / totalElapsed;
console.log(`Done in ${totalElapsed.toFixed(2)}s (${avgFps.toFixed(2)} fps avg). Projected 60m@${fps}fps = ${((3600 * fps) / avgFps / 60).toFixed(1)} min.`);

await browser.close();
server.closeAllConnections?.();
server.close();
