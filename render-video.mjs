import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('./V02-night-street/node_modules/playwright');

const TARGETS = {
  V01: { dir: 'V01-ocean', cmd: 'npx', args: ['vite', '--host', '127.0.0.1', '--port', '4174'], url: 'http://127.0.0.1:4174/?clean=1', waitMs: 5000 },
  V02: { dir: 'V02-night-street', cmd: 'npx', args: ['next', 'dev', '-H', '127.0.0.1', '-p', '4175'], url: 'http://127.0.0.1:4175/?clean=1', waitMs: 12000 },
  V03: { dir: 'V03-rainy-alley', cmd: 'npx', args: ['vite', '--host', '127.0.0.1', '--port', '4176'], url: 'http://127.0.0.1:4176/?clean=1', waitMs: 10000, enterSelector: 'button:has-text("ENTER")' },
  V04: { dir: 'V04-cozy-room', cmd: 'npx', args: ['vite', '--host', '127.0.0.1', '--port', '4177'], url: 'http://127.0.0.1:4177/?clean=1', waitMs: 8000, enterSelector: 'button:has-text("Enter")' },
};

function parseArgs() {
  const args = Object.fromEntries(
    process.argv.slice(2).map((a) => {
      const [k, v] = a.replace(/^--/, '').split('=');
      return [k, v ?? 'true'];
    })
  );
  const v = (args.v || 'V01').toUpperCase();
  const duration = Math.max(5, Number(args.duration || 3600));
  const fps = Math.max(10, Number(args.fps || 30));
  const width = Number(args.width || 1920);
  const height = Number(args.height || 1080);
  const out = args.out || path.join('exports', `${v}_${duration}s.mp4`);
  if (!TARGETS[v]) {
    console.error(`Unknown --v=${v}. Use V01, V02, V03, or V04.`);
    process.exit(1);
  }
  return { v, duration, fps, width, height, out };
}

async function waitForServer(url, timeoutMs = 45000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Server did not respond at ${url} within ${timeoutMs}ms`);
}

function spawnEncoder(fps, out) {
  return spawn(
    'ffmpeg',
    [
      '-y',
      '-f', 'image2pipe',
      '-vcodec', 'mjpeg',
      '-framerate', String(fps),
      '-i', '-',
      '-c:v', 'h264_nvenc',
      '-preset', 'p4',
      '-cq', '20',
      '-pix_fmt', 'yuv420p',
      out,
    ],
    { stdio: ['pipe', 'inherit', 'inherit'] }
  );
}

async function main() {
  const { v, duration, fps, width, height, out } = parseArgs();
  const cfg = TARGETS[v];
  fs.mkdirSync(path.dirname(out), { recursive: true });

  console.log(`[1/4] Starting ${v} server in ${cfg.dir}...`);
  const server = spawn(cfg.cmd, cfg.args, {
    cwd: path.resolve(cfg.dir),
    shell: true,
    stdio: 'ignore',
  });

  try {
    await waitForServer(cfg.url);
    console.log(`[2/4] Launching headless Chrome (${width}x${height})...`);
    const browser = await chromium.launch({
      channel: 'chrome',
      headless: true,
      args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-webgl', '--ignore-gpu-blocklist'],
    });

    const page = await browser.newPage({ viewport: { width, height } });
    await page.goto(cfg.url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(cfg.waitMs);

    if (cfg.enterSelector) {
      const btn = page.locator(cfg.enterSelector).first();
      if (await btn.isVisible().catch(() => false)) {
        await btn.click();
        await page.waitForTimeout(2500);
      }
    }

    const totalFrames = duration * fps;
    console.log(`[3/4] Capturing ${totalFrames} frames (${duration}s @ ${fps}fps) -> ${out}...`);
    const ff = spawnEncoder(fps, out);
    const ffDone = new Promise((resolve, reject) => {
      ff.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}`))));
    });

    for (let f = 0; f < totalFrames; f++) {
      const t = f / fps;
      await page.evaluate((sec) => {
        if (typeof window.renderAt === 'function') window.renderAt(sec);
      }, t);
      const buf = await page.screenshot({ type: 'jpeg', quality: 90 });
      if (!ff.stdin.write(buf)) {
        await new Promise((r) => ff.stdin.once('drain', r));
      }
      if ((f + 1) % (fps * 30) === 0 || f + 1 === totalFrames) {
        console.log(`  Progress: ${f + 1}/${totalFrames} frames (${Math.round(((f + 1) / totalFrames) * 100)}%)`);
      }
    }

    ff.stdin.end();
    await ffDone;
    await browser.close();
    console.log(`[4/4] Done! Saved: ${out}`);
  } finally {
    if (process.platform === 'win32') {
      spawn('taskkill', ['/pid', String(server.pid), '/f', '/t'], { stdio: 'ignore' });
    } else {
      server.kill('SIGKILL');
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
