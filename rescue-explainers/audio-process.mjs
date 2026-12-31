#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const ASSETS_AUDIO = path.join(ROOT, 'rescue-explainers', 'assets', 'audio');
const VO_IN = path.join(ROOT, 'audio', 'vo');
const VO_CLEAN = path.join(ROOT, 'audio', 'vo_clean');
const POMO_IN = path.join(ROOT, 'audio', 'pomodoro');

const args = Object.fromEntries(
  process.argv.slice(2).map((arg) => {
    const [k, ...rest] = arg.replace(/^--/, '').split('=');
    return [k, rest.length ? rest.join('=') : 'true'];
  })
);

function run(cmd, cmdArgs) {
  execFileSync(cmd, cmdArgs, { stdio: 'inherit' });
}

function probeDuration(filePath) {
  const out = execFileSync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', filePath],
    { encoding: 'utf8' }
  ).trim();
  return parseFloat(out);
}

function generateAmbient() {
  fs.mkdirSync(ASSETS_AUDIO, { recursive: true });
  const rainOut = path.join(ASSETS_AUDIO, 'ambient_rain_bed.wav');
  const chimeOut = path.join(ASSETS_AUDIO, 'chime_soft.wav');

  // 180s gentle filtered pink noise rain bed at -24 dB equivalent
  run('ffmpeg', [
    '-y',
    '-f', 'lavfi',
    '-i', 'anoisesrc=color=pink:sample_rate=48000:duration=180:amplitude=0.045',
    '-af', 'highpass=f=180,lowpass=f=3400,tremolo=f=0.18:d=0.15,afade=t=in:st=0:d=2,afade=t=out:st=177:d=3',
    '-ar', '48000',
    '-ac', '2',
    rainOut,
  ]);

  // 1.8s warm soft transition chime (432 Hz + 648 Hz harmonic, gentle decay)
  run('ffmpeg', [
    '-y',
    '-f', 'lavfi',
    '-i', 'aevalsrc=0.22*sin(2*PI*432*t)*exp(-2.8*t)+0.10*sin(2*PI*648*t)*exp(-3.4*t)+0.05*sin(2*PI*864*t)*exp(-4.5*t):s=48000:d=1.8',
    '-af', 'afade=t=in:st=0:d=0.02,afade=t=out:st=1.4:d=0.4',
    '-ar', '48000',
    '-ac', '2',
    chimeOut,
  ]);

  console.log(`\nGenerated:\n- ${rainOut} (${probeDuration(rainOut).toFixed(2)}s)\n- ${chimeOut} (${probeDuration(chimeOut).toFixed(2)}s)`);
}

function processVoiceovers() {
  fs.mkdirSync(VO_CLEAN, { recursive: true });
  const exts = new Set(['.m4a', '.wav', '.mp3', '.aac', '.ogg', '.flac']);
  const files = fs.existsSync(VO_IN)
    ? fs.readdirSync(VO_IN).filter((f) => exts.has(path.extname(f).toLowerCase())).sort()
    : [];

  if (!files.length) {
    console.log(`No VO files found in ${VO_IN}. Drop ep01.m4a .. ep05.m4a first.`);
    return;
  }

  for (const file of files) {
    const base = path.basename(file, path.extname(file));
    const inPath = path.join(VO_IN, file);
    const outPath = path.join(VO_CLEAN, `${base}.wav`);

    run('ffmpeg', [
      '-y',
      '-i', inPath,
      '-af', 'highpass=f=85,afftdn=nf=-24,equalizer=f=180:t=q:w=1.2:g=2.5,equalizer=f=4200:t=q:w=1.5:g=-2,equalizer=f=9500:t=q:w=1.0:g=1.5,acompressor=threshold=-20dB:ratio=3:attack=5:release=120:makeup=2,loudnorm=I=-14:TP=-1.5:LRA=9',
      '-ar', '48000',
      '-ac', '2',
      outPath,
    ]);
    const dur = probeDuration(outPath);
    console.log(`Cleaned ${file} -> ${outPath} (${dur.toFixed(2)}s)`);
  }
}

function buildPomodoroAudio() {
  const pattern = args.pattern === '50' ? '50' : '25';
  const outRel = args.out || `audio/pomodoro_${pattern}_60m.m4a`;
  const outPath = path.isAbsolute(outRel) ? outRel : path.join(ROOT, outRel);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });

  const exts = new Set(['.mp3', '.wav', '.m4a', '.aac', '.ogg', '.flac']);
  const tracks = fs.existsSync(POMO_IN)
    ? fs.readdirSync(POMO_IN).filter((f) => exts.has(path.extname(f).toLowerCase())).sort()
    : [];

  if (!tracks.length) {
    console.log(`No music tracks found in ${POMO_IN}. Add YouTube Audio Library files first.`);
    return;
  }

  const chimePath = path.join(ASSETS_AUDIO, 'chime_soft.wav');
  if (!fs.existsSync(chimePath)) generateAmbient();

  // Build looped playlist with 4s crossfades up to >= 3600s
  const listEntries = [];
  let total = 0;
  let idx = 0;
  while (total < 3620) {
    const t = path.join(POMO_IN, tracks[idx % tracks.length]);
    listEntries.push(t);
    total += Math.max(10, probeDuration(t) - 4);
    idx++;
  }

  const tempBed = path.join(ROOT, 'audio', `_tmp_bed_${pattern}.wav`);
  const inputs = listEntries.flatMap((t) => ['-i', t]);
  const filterParts = [];
  let lastLabel = '[0:a]';
  for (let i = 1; i < listEntries.length; i++) {
    const outLabel = `[a${i}]`;
    filterParts.push(`${lastLabel}[${i}:a]acrossfade=d=4:c1=tri:c2=tri${outLabel}`);
    lastLabel = outLabel;
  }
  filterParts.push(`${lastLabel}atrim=0:3600,afade=t=in:st=0:d=3,afade=t=out:st=3595:d=5[bed]`);

  run('ffmpeg', [
    '-y',
    ...inputs,
    '-filter_complex', filterParts.join(';'),
    '-map', '[bed]',
    '-ar', '48000',
    '-ac', '2',
    tempBed,
  ]);

  // Overlay soft chimes at Pomodoro session boundaries (ms)
  const chimeMarksSec = pattern === '25' ? [1500, 1800, 3300] : [3000];
  const chimeInputs = chimeMarksSec.flatMap(() => ['-i', chimePath]);
  const delayFilters = chimeMarksSec.map((sec, i) => `[${i + 1}:a]adelay=${sec * 1000}|${sec * 1000}[c${i}]`);
  const mixLabels = ['[0:a]', ...chimeMarksSec.map((_, i) => `[c${i}]`)].join('');
  const mixFilter = `${delayFilters.join(';')};${mixLabels}amix=inputs=${chimeMarksSec.length + 1}:duration=first:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11[out]`;

  run('ffmpeg', [
    '-y',
    '-i', tempBed,
    ...chimeInputs,
    '-filter_complex', mixFilter,
    '-map', '[out]',
    '-c:a', 'aac',
    '-b:a', '192k',
    outPath,
  ]);

  fs.unlinkSync(tempBed);
  console.log(`Built 60m Pomodoro audio (${pattern}m pattern): ${outPath} (${probeDuration(outPath).toFixed(2)}s)`);
}

switch (args.mode) {
  case 'ambient':
    generateAmbient();
    break;
  case 'vo':
    processVoiceovers();
    break;
  case 'pomodoro':
    buildPomodoroAudio();
    break;
  default:
    console.log('Usage: node rescue-explainers/audio-process.mjs --mode=ambient|vo|pomodoro [--pattern=25|50] [--out=path]');
}
