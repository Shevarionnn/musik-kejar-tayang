import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const JOBS = [
  { world: 'meadow_wind', out: 'exports/CH-A/raw/v1_meadow_wind.mp4' },
  { world: 'ocean_clouds', out: 'exports/CH-B/raw/v1_ocean_clouds.mp4' },
  { world: 'rain_glass_city', out: 'exports/CH-C/raw/v1_rain_glass.mp4' },
  { world: 'aurora_lake', out: 'exports/CH-D/raw/v1_aurora_lake.mp4' },
  { world: 'misty_forest', out: 'exports/CH-A/raw/v2_misty_forest.mp4' },
  { world: 'canyon_dusk', out: 'exports/CH-A/raw/v3_canyon_dusk.mp4' },
  { world: 'desert_cosmos', out: 'exports/CH-B/raw/v2_desert_cosmos.mp4' },
  { world: 'nebula_drift', out: 'exports/CH-B/raw/v3_nebula_drift.mp4' },
  { world: 'neon_transit', out: 'exports/CH-C/raw/v2_neon_transit.mp4' },
  { world: 'snow_cabin', out: 'exports/CH-C/raw/v3_snow_cabin.mp4' },
  { world: 'deep_caustics', out: 'exports/CH-D/raw/v2_deep_caustics.mp4' },
  { world: 'sakura_lantern', out: 'exports/CH-D/raw/v3_sakura_lantern.mp4' },
  { world: 'bamboo_mist', out: 'exports/CH-E/raw/v1_bamboo_mist.mp4' },
  { world: 'biolum_shore', out: 'exports/CH-E/raw/v2_biolum_shore.mp4' },
  { world: 'autumn_temple', out: 'exports/CH-E/raw/v3_autumn_temple.mp4' },
  { world: 'golden_lighthouse', out: 'exports/CH-E/raw/v4_golden_lighthouse.mp4' },
  { world: 'misty_terraces', out: 'exports/CH-E/raw/v5_misty_terraces.mp4' },
  { world: 'lantern_river', out: 'exports/CH-E/raw/v6_lantern_river.mp4' },
  { world: 'midnight_pier', out: 'exports/CH-D/raw/v4_midnight_pier.mp4' },
  { world: 'alpine_starlight', out: 'exports/CH-D/raw/v5_alpine_starlight.mp4' },
  { world: 'cliff_waterfall', out: 'exports/CH-D/raw/v6_cliff_waterfall.mp4' },
];

const args = {};
for (const raw of process.argv.slice(2)) {
  const m = raw.match(/^--([^=]+)=(.+)$/);
  if (m) args[m[1]] = m[2];
}

const fps = Number(args.fps ?? 24);
const duration = Number(args.duration ?? 3600);
const bitrate = args.bitrate ? Number(args.bitrate) : null;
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
  const renderArgs = [
    'living-worlds/render.mjs',
    `--world=${job.world}`,
    `--duration=${duration}`,
    `--fps=${fps}`,
    `--out=${job.out}`,
  ];
  if (bitrate) renderArgs.push(`--bitrate=${bitrate}`);
  const res = spawnSync('node', renderArgs, { stdio: 'inherit' });
  if (res.status !== 0) {
    console.error(`FAILED on ${job.world} (exit ${res.status})`);
    process.exit(res.status || 1);
  }
  const finalDur = probeDuration(job.out);
  console.log(`[${i + 1}/${selected.length}] VERIFIED ${job.out}: duration=${finalDur.toFixed(2)}s`);
}

console.log('\nAll queued batch jobs completed!');
