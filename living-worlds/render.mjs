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
const worldId = args.world;
if (!worldId) {
  console.error('Usage: node living-worlds/render.mjs --world=<id> [--duration=3600] [--fps=30] [--width=1280] [--height=720] [--start=0] [--bitrate=4000000] [--out=exports/out.mp4]');
  process.exit(1);
}

const duration = Number(args.duration ?? 3600);
const fps = Number(args.fps ?? 30);
const width = Number(args.width ?? 1280);
const height = Number(args.height ?? 720);
const start = Number(args.start ?? 0);
const bitrate = Number(args.bitrate ?? 4_000_000);
const outPath = path.resolve(args.out ?? `exports/${worldId}_${height}p${fps}.mp4`);
fs.mkdirSync(path.dirname(outPath), { recursive: true });

const ffmpegArgs = [
  '-y',
  '-f', 'h264',
  '-framerate', String(fps),
  '-i', '-',
  '-c:v', 'copy',
  '-movflags', '+faststart',
  outPath,
];

const ffmpeg = spawn('ffmpeg', ffmpegArgs, { stdio: ['pipe', 'ignore', 'pipe'] });
let ffErr = '';
ffmpeg.stderr.on('data', (chunk) => { ffErr += chunk.toString(); });
const ffExit = new Promise((resolve, reject) => {
  ffmpeg.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}: ${ffErr.slice(-800)}`))));
});

const rootDir = path.resolve('.');
const mime = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
};

const server = http.createServer((req, res) => {
  const cleanUrl = decodeURIComponent((req.url || '/').split('?')[0]);
  if (req.method === 'POST' && cleanUrl === '/h264-chunk') {
    const bufs = [];
    req.on('data', (d) => bufs.push(d));
    req.on('end', () => {
      const joined = Buffer.concat(bufs);
      const ok = ffmpeg.stdin.write(joined);
      if (ok) {
        res.writeHead(200); res.end('ok');
      } else {
        ffmpeg.stdin.once('drain', () => { res.writeHead(200); res.end('ok'); });
      }
    });
    return;
  }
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

const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--use-gl=angle', '--use-angle=d3d11'],
});
const page = await browser.newPage({ viewport: { width, height } });
page.on('pageerror', (e) => console.error('[pageerror]', e.message));

const totalFrames = Math.round(duration * fps);
let t0 = performance.now();
console.log(`Rendering ${worldId} (${width}x${height} @ ${fps}fps, ${totalFrames} frames, start=${start}s, WebCodecs GPU H.264) -> ${outPath}`);

page.exposeFunction('markEncodeStart', () => { t0 = performance.now(); });
page.exposeFunction('reportProgress', (frame) => {
  const elapsedSec = (performance.now() - t0) / 1000;
  const measuredFps = frame / elapsedSec;
  const est60mMin = (3600 * fps) / measuredFps / 60;
  console.log(`Frame ${frame}/${totalFrames} | ${measuredFps.toFixed(1)} fps | elapsed=${elapsedSec.toFixed(1)}s | est 60m=${est60mMin.toFixed(1)} min`);
});

await page.goto(url, { waitUntil: 'networkidle' });

await page.evaluate(async ({ worldId, start, fps, width, height, totalFrames, bitrate }) => {
  await window.loadWorld(worldId, start);
  await window.markEncodeStart();

  const comp = document.createElement('canvas');
  comp.width = width;
  comp.height = height;
  const ctx = comp.getContext('2d', { alpha: false });

  let pending = [];
  let pendingBytes = 0;
  let uploadChain = Promise.resolve();

  function enqueueUpload(force = false) {
    if (pendingBytes === 0) return uploadChain;
    if (!force && pendingBytes < 512 * 1024) return uploadChain;
    const chunks = pending;
    const total = pendingBytes;
    pending = [];
    pendingBytes = 0;
    const merged = new Uint8Array(total);
    let offset = 0;
    for (const c of chunks) { merged.set(c, offset); offset += c.byteLength; }
    uploadChain = uploadChain.then(() =>
      fetch('/h264-chunk', { method: 'POST', body: merged }).then((r) => {
        if (!r.ok) throw new Error(`Upload failed: ${r.status}`);
      })
    );
    return uploadChain;
  }

  let encErr = null;
  const encoder = new VideoEncoder({
    output: (chunk) => {
      const buf = new Uint8Array(chunk.byteLength);
      chunk.copyTo(buf);
      pending.push(buf);
      pendingBytes += buf.byteLength;
      if (pendingBytes >= 512 * 1024) enqueueUpload(false);
    },
    error: (e) => { encErr = e; },
  });

  encoder.configure({
    codec: 'avc1.4d001f',
    width,
    height,
    bitrate,
    framerate: fps,
    hardwareAcceleration: 'prefer-hardware',
    avc: { format: 'annexb' },
  });

  const stepUs = 1_000_000 / fps;
  const keyInterval = fps * 2;
  const reportEvery = Math.max(120, fps * 4);

  for (let frame = 0; frame < totalFrames; frame++) {
    if (encErr) throw encErr;
    const tSec = start + frame / fps;
    window.drawCompositeFrame(ctx, width, height, tSec);

    const vf = new VideoFrame(comp, { timestamp: Math.round(frame * stepUs) });
    encoder.encode(vf, { keyFrame: frame % keyInterval === 0 });
    vf.close();

    if (encoder.encodeQueueSize > 8) {
      await encoder.flush();
      await enqueueUpload(false);
    }
    if ((frame + 1) % reportEvery === 0 && frame + 1 < totalFrames) {
      await window.reportProgress(frame + 1);
    }
  }

  await encoder.flush();
  encoder.close();
  if (encErr) throw encErr;
  await enqueueUpload(true);
  await window.reportProgress(totalFrames);
}, { worldId, start, fps, width, height, totalFrames, bitrate });

ffmpeg.stdin.end();
await ffExit;

const totalElapsed = (performance.now() - t0) / 1000;
const avgFps = totalFrames / totalElapsed;
console.log(`Done in ${totalElapsed.toFixed(2)}s (${avgFps.toFixed(1)} fps avg). Projected 60m@${fps}fps = ${((3600 * fps) / avgFps / 60).toFixed(1)} min.`);

await browser.close();
server.closeAllConnections?.();
server.close();
