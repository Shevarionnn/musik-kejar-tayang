#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const ROOT = path.resolve(import.meta.dirname, '..');
const require = createRequire(path.join(ROOT, 'V02-night-street', 'package.json'));
const { chromium } = require('playwright');

const OUT_DIR = path.join(ROOT, 'thumbnails');
fs.mkdirSync(OUT_DIR, { recursive: true });

const THUMBS = [
  {
    file: 'EP01_trailer.png',
    tag: 'THE ORDINARY · GUIDE',
    headline: 'FOCUS\nWITHOUT\nTHE NOISE',
    sub: 'HOW TO USE SOUNDSCAPES',
    accent: '#e0a458',
    svg: `
      <svg viewBox="0 0 420 420" width="420" height="420">
        <defs>
          <radialGradient id="g1" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#e0a458" stop-opacity="0.32"/>
            <stop offset="100%" stop-color="#e0a458" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <circle cx="210" cy="210" r="190" fill="url(#g1)"/>
        <circle cx="210" cy="210" r="145" fill="none" stroke="#e0a458" stroke-opacity="0.28" stroke-width="2"/>
        <circle cx="210" cy="210" r="105" fill="none" stroke="#f4efe6" stroke-opacity="0.18" stroke-width="1.5" stroke-dasharray="6 8"/>
        <g stroke="#e0a458" stroke-width="6" stroke-linecap="round">
          <line x1="95" y1="210" x2="95" y2="210"/>
          <line x1="120" y1="180" x2="120" y2="240"/>
          <line x1="145" y1="150" x2="145" y2="270"/>
          <line x1="170" y1="120" x2="170" y2="300"/>
          <line x1="195" y1="165" x2="195" y2="255"/>
          <line x1="220" y1="105" x2="220" y2="315"/>
          <line x1="245" y1="155" x2="245" y2="265"/>
          <line x1="270" y1="135" x2="270" y2="285"/>
          <line x1="295" y1="175" x2="295" y2="245"/>
          <line x1="320" y1="195" x2="320" y2="225"/>
        </g>
      </svg>
    `,
  },
  {
    file: 'EP02_pink_noise.png',
    tag: 'FOCUS SCIENCE',
    headline: 'WHY RAIN\nCALMS YOUR\nBRAIN',
    sub: 'PINK NOISE EXPLAINED',
    accent: '#e0a458',
    svg: `
      <svg viewBox="0 0 420 420" width="420" height="420">
        <rect x="40" y="70" width="340" height="280" rx="18" fill="#181614" stroke="#f4efe6" stroke-opacity="0.14" stroke-width="2"/>
        <text x="68" y="112" fill="#9c958b" font-size="16" font-family="monospace" letter-spacing="2">FREQUENCY SPECTRUM</text>
        <path d="M 70 175 L 350 175" stroke="#9c958b" stroke-width="3" stroke-dasharray="6 6" opacity="0.5"/>
        <path d="M 70 150 Q 170 205 350 265" fill="none" stroke="#e0a458" stroke-width="7" stroke-linecap="round"/>
        <path d="M 70 130 Q 150 260 350 315" fill="none" stroke="#7ea8be" stroke-width="4" stroke-linecap="round" opacity="0.7"/>
        <circle cx="170" cy="197" r="8" fill="#e0a458"/>
        <text x="70" y="325" fill="#e0a458" font-size="18" font-family="monospace" font-weight="700">PINK NOISE (-3dB/OCT)</text>
      </svg>
    `,
  },
  {
    file: 'EP03_pomodoro_rhythm.png',
    tag: 'METHOD GUIDE',
    headline: '25/5 VS\n50/10\nPOMODORO',
    sub: 'WHICH RHYTHM FITS YOU?',
    accent: '#e0a458',
    svg: `
      <svg viewBox="0 0 420 420" width="420" height="420">
        <g transform="translate(30, 85)">
          <text x="0" y="0" fill="#9c958b" font-size="18" font-family="monospace" letter-spacing="2">25 / 5 IGNITION</text>
          <rect x="0" y="18" width="140" height="36" rx="8" fill="#e0a458"/>
          <rect x="148" y="18" width="32" height="36" rx="8" fill="#3a352f"/>
          <rect x="188" y="18" width="140" height="36" rx="8" fill="#e0a458"/>
          <rect x="336" y="18" width="32" height="36" rx="8" fill="#3a352f"/>
        </g>
        <g transform="translate(30, 225)">
          <text x="0" y="0" fill="#f4efe6" font-size="18" font-family="monospace" letter-spacing="2">50 / 10 DEEP FLOW</text>
          <rect x="0" y="18" width="296" height="48" rx="10" fill="#f4efe6"/>
          <rect x="306" y="18" width="62" height="48" rx="10" fill="#e0a458" fill-opacity="0.35" stroke="#e0a458" stroke-width="2"/>
        </g>
      </svg>
    `,
  },
  {
    file: 'EP04_evening_calm.png',
    tag: 'EVENING ROUTINE',
    headline: 'CALM AN\nOVERWORKED\nMIND',
    sub: 'WARM LIGHT & RAIN CUES',
    accent: '#e0a458',
    svg: `
      <svg viewBox="0 0 420 420" width="420" height="420">
        <defs>
          <radialGradient id="amberGlow" cx="50%" cy="55%" r="48%">
            <stop offset="0%" stop-color="#e0a458" stop-opacity="0.55"/>
            <stop offset="65%" stop-color="#e0a458" stop-opacity="0.12"/>
            <stop offset="100%" stop-color="#e0a458" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <circle cx="210" cy="220" r="185" fill="url(#amberGlow)"/>
        <rect x="105" y="75" width="210" height="270" rx="105" fill="none" stroke="#e0a458" stroke-width="3" stroke-opacity="0.65"/>
        <line x1="210" y1="75" x2="210" y2="345" stroke="#e0a458" stroke-opacity="0.25" stroke-width="2"/>
        <line x1="105" y1="215" x2="315" y2="215" stroke="#e0a458" stroke-opacity="0.25" stroke-width="2"/>
        <text x="155" y="385" fill="#e0a458" font-size="18" font-family="monospace" letter-spacing="3">2400K WARM</text>
      </svg>
    `,
  },
  {
    file: 'EP05_burnout.png',
    tag: 'PRACTICAL HABITS',
    headline: '5 HABITS\nTO BEAT\nBURNOUT',
    sub: 'AFTERNOON FOCUS RESET',
    accent: '#e0a458',
    svg: `
      <svg viewBox="0 0 420 420" width="420" height="420">
        <g transform="translate(55, 70)">
          <line x1="24" y1="24" x2="24" y2="270" stroke="#e0a458" stroke-opacity="0.35" stroke-width="3"/>
          ${[0, 1, 2, 3, 4].map((i) => {
            const y = 24 + i * 62;
            const labels = ['HORIZON RESET', 'SINGLE TAB', 'AUDIO CUE', 'ONE 25M BLOCK', 'REAL BREAK'];
            return `
              <circle cx="24" cy="${y}" r="14" fill="${i === 0 ? '#e0a458' : '#181614'}" stroke="#e0a458" stroke-width="3"/>
              <text x="58" y="${y + 7}" fill="#f4efe6" font-size="22" font-family="monospace" font-weight="700" letter-spacing="1">${labels[i]}</text>
            `;
          }).join('')}
        </g>
      </svg>
    `,
  },
  {
    file: 'V01_ocean_pomodoro.png',
    tag: '60 MIN · 2×25M POMODORO',
    headline: 'OCEAN\nHORIZON\nFOCUS',
    sub: 'GOLDEN HOUR TO DAWN · 3D',
    accent: '#e0a458',
    svg: `
      <svg viewBox="0 0 420 420" width="420" height="420">
        <circle cx="210" cy="185" r="88" fill="#e0a458" fill-opacity="0.22" stroke="#e0a458" stroke-width="3"/>
        <path d="M 40 245 Q 125 220 210 245 T 380 245" fill="none" stroke="#f4efe6" stroke-width="4" stroke-opacity="0.8"/>
        <path d="M 40 278 Q 125 255 210 278 T 380 278" fill="none" stroke="#e0a458" stroke-width="4" stroke-opacity="0.7"/>
        <path d="M 40 311 Q 125 290 210 311 T 380 311" fill="none" stroke="#9c958b" stroke-width="3" stroke-opacity="0.5"/>
        <text x="125" y="365" fill="#e0a458" font-size="22" font-family="monospace" font-weight="700" letter-spacing="3">25 / 5 · 25 / 5</text>
      </svg>
    `,
  },
  {
    file: 'V04_cozy_room_pomodoro.png',
    tag: '60 MIN · 50/10 DEEP WORK',
    headline: 'COZY 3D\nSTUDY\nROOM',
    sub: 'DAY TO NIGHT · 50/10 TIMER',
    accent: '#e0a458',
    svg: `
      <svg viewBox="0 0 420 420" width="420" height="420">
        <rect x="65" y="80" width="290" height="230" rx="18" fill="#181614" stroke="#e0a458" stroke-opacity="0.45" stroke-width="3"/>
        <path d="M 165 160 L 255 160 L 235 120 L 185 120 Z" fill="#e0a458"/>
        <line x1="210" y1="160" x2="210" y2="245" stroke="#f4efe6" stroke-width="4"/>
        <line x1="170" y1="245" x2="250" y2="245" stroke="#f4efe6" stroke-width="5" stroke-linecap="round"/>
        <circle cx="210" cy="190" r="65" fill="#e0a458" fill-opacity="0.14"/>
        <text x="125" y="360" fill="#f4efe6" font-size="22" font-family="monospace" font-weight="700" letter-spacing="3">50 MIN DEEP</text>
      </svg>
    `,
  },
  {
    file: 'OLD01_cafe_e_leitura.png',
    tag: '69 MIN · NATURAL AMBIENCE',
    headline: '1 HOUR\nRAIN &\nCAFE',
    sub: 'STUDY · READING · RELAX',
    accent: '#e0a458',
    svg: `
      <svg viewBox="0 0 420 420" width="420" height="420">
        <g stroke="#e0a458" stroke-width="4" stroke-linecap="round" stroke-opacity="0.65">
          <line x1="115" y1="80" x2="95" y2="145"/>
          <line x1="175" y1="60" x2="155" y2="135"/>
          <line x1="245" y1="75" x2="225" y2="145"/>
          <line x1="305" y1="65" x2="285" y2="130"/>
        </g>
        <path d="M 130 215 L 275 215 L 260 315 Q 256 335 235 335 L 170 335 Q 149 335 145 315 Z" fill="none" stroke="#f4efe6" stroke-width="5"/>
        <path d="M 273 232 Q 315 232 315 262 Q 315 292 268 292" fill="none" stroke="#f4efe6" stroke-width="5"/>
      </svg>
    `,
  },
  {
    file: 'OLD02_music_relaxing.png',
    tag: '60 MIN · SOUNDSCAPE',
    headline: '60 MIN\nCALM\nRAIN',
    sub: 'STRESS RELIEF & SLEEP',
    accent: '#e0a458',
    svg: `
      <svg viewBox="0 0 420 420" width="420" height="420">
        <circle cx="210" cy="210" r="140" fill="none" stroke="#e0a458" stroke-opacity="0.25" stroke-width="2"/>
        <g stroke="#f4efe6" stroke-width="5" stroke-linecap="round" stroke-opacity="0.8">
          <line x1="140" y1="120" x2="115" y2="195"/>
          <line x1="205" y1="100" x2="180" y2="185"/>
          <line x1="270" y1="125" x2="245" y2="205"/>
          <line x1="165" y1="225" x2="140" y2="300"/>
          <line x1="235" y1="215" x2="210" y2="295"/>
          <line x1="300" y1="230" x2="275" y2="305"/>
        </g>
      </svg>
    `,
  },
];

function buildHtml(item) {
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: 1280px;
    height: 720px;
    overflow: hidden;
    background: radial-gradient(circle at 75% 45%, #241d16 0%, #12100e 58%, #0b0a09 100%);
    color: #f4efe6;
    font-family: "Segoe UI", "Inter", system-ui, sans-serif;
    position: relative;
  }
  .grid {
    position: absolute;
    inset: 0;
    background-image:
      linear-gradient(to right, rgba(244,239,230,0.03) 1px, transparent 1px),
      linear-gradient(to bottom, rgba(244,239,230,0.03) 1px, transparent 1px);
    background-size: 64px 64px;
  }
  .frame {
    position: relative;
    z-index: 2;
    width: 100%;
    height: 100%;
    padding: 64px 76px;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .left {
    max-width: 720px;
    display: flex;
    flex-direction: column;
    gap: 24px;
  }
  .tag {
    display: inline-flex;
    align-items: center;
    gap: 12px;
    font-family: "Consolas", monospace;
    font-size: 22px;
    font-weight: 700;
    letter-spacing: 0.16em;
    color: ${item.accent};
  }
  .dot {
    width: 12px;
    height: 12px;
    border-radius: 999px;
    background: ${item.accent};
  }
  h1 {
    font-size: 92px;
    line-height: 0.96;
    font-weight: 800;
    letter-spacing: -0.025em;
    white-space: pre-line;
    color: #f4efe6;
  }
  .sub {
    font-family: "Consolas", monospace;
    font-size: 24px;
    letter-spacing: 0.14em;
    color: #b4aba0;
    border-left: 4px solid ${item.accent};
    padding-left: 16px;
  }
  .right {
    width: 420px;
    height: 420px;
    display: flex;
    align-items: center;
    justify-content: center;
  }
</style>
</head>
<body>
  <div class="grid"></div>
  <div class="frame">
    <div class="left">
      <div class="tag"><span class="dot"></span>${item.tag}</div>
      <h1>${item.headline}</h1>
      <div class="sub">${item.sub}</div>
    </div>
    <div class="right">${item.svg}</div>
  </div>
</body>
</html>`;
}

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });

for (const item of THUMBS) {
  await page.setContent(buildHtml(item), { waitUntil: 'load' });
  const outPath = path.join(OUT_DIR, item.file);
  await page.screenshot({ path: outPath, type: 'png' });
  console.log(`Saved ${outPath}`);
}

await browser.close();
