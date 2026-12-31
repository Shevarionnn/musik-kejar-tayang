import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const JOBS = [
  { world: 'meadow_wind', out: 'exports/CH-A/v1_meadow_wind.mp4' },
  { world: 'ocean_clouds', out: 'exports/CH-B/v1_ocean_clouds.mp4' },
  { world: 'rain_glass_city', out: 'exports/CH-C/v1_rain_glass.mp4' },
  { world: 'aurora_lake', out: 'exports/CH-D/v1_aurora_lake.mp4' },
  { world: 'misty_forest', out: 'exports/CH-A/v2_misty_forest.mp4' },
  { world: 'canyon_dusk', out: 'exports/CH-A/v3_canyon_dusk.mp4' },
  { world: 'desert_cosmos', out: 'exports/CH-B/v2_desert_cosmos.mp4' },
  { world: 'nebula_drift', out: 'exports/CH-B/v3_nebula_drift.mp4' },
  { world: 'neon_transit', out: 'exports/CH-C/v2_neon_transit.mp4' },
  { world: 'snow_cabin', out: 'exports/CH-C/v3_snow_cabin.mp4' },
  { world: 'deep_caustics', out: 'exports/CH-D/v2_deep_caustics.mp4' },
  { world: 'sakura_lantern', out: 'exports/CH-D/v3_sakura_lantern.mp4' },
];

const args = {};
for (const raw of process.argv.slice(2)) {
  const m = raw.match(/^--([^=]+)=(.+)$/);
  if (m) args[m[1]] = m[2];
}

const fps = Number(args.fps ?? 24);
const duration = Number(args.duration ?? 3600);
const only = args.only ? new Set(args.only.split(',').map((s) => s.trim())) : null;
const worldsCfg = JSON.parse(fs.readFileSync(path.resolve('living-worlds/worlds.json'), 'utf8'));

function probeDuration(filePath) {
  if (!fs.existsSync(filePath)) return 0;
  const r = spawnSync('ffprobe', [
    '-v', 'error', '-select_streams', 'v:0',
    '-show_entries', 'stream=duration', '-of', 'default=noprint_wrappers=1:nokey=1',
    filePath,
  ], { encoding: 'utf8' });
  return r.status === 0 ? parseFloat(r.stdout.trim()) || 0 : 0;
}

const selected = JOBS.filter((j) => (!only || only.has(j.world)) && Boolean(worldsCfg[j.world]));
console.log(`Batch queue: ${selected.length} job(s) @ ${fps}fps, duration=${duration}s`);

for (let i = 0; i < selected.length; i++) {
  const job = selected[i];
  const existingDur = probeDuration(job.out);
  if (existingDur >= duration * 0.98) {
    console.log(`[${i + 1}/${selected.length}] SKIP (already ${existingDur.toFixed(1)}s): ${job.out}`);
    continue;
  }
  console.log(`\n=== [${i + 1}/${selected.length}] START ${job.world} -> ${job.out} ===`);
  const res = spawnSync('node', [
    'living-worlds/render.mjs',
    `--world=${job.world}`,
    `--duration=${duration}`,
    `--fps=${fps}`,
    `--out=${job.out}`,
  ], { stdio: 'inherit' });
  if (res.status !== 0) {
    console.error(`FAILED on ${job.world} (exit ${res.status})`);
    process.exit(res.status || 1);
  }
  const finalDur = probeDuration(job.out);
  console.log(`[${i + 1}/${selected.length}] VERIFIED ${job.out}: duration=${finalDur.toFixed(2)}s`);
}

console.log('\nAll queued batch jobs completed!');
