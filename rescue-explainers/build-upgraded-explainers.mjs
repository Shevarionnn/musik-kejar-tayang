#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname);

const THEMES = {
  ep02: {
    epNum: '02',
    badge: 'ACOUSTIC SCIENCE',
    title: 'EP02 — Why Rain Sounds Help Your Brain Focus',
    ground: '#0a0e16',
    radial: 'radial-gradient(circle at 74% 38%, rgba(28, 42, 68, 0.72) 0%, #0a0e16 70%)',
    surface: 'rgba(15, 22, 34, 0.84)',
    accent: '#e8a855',
    cool: '#6cb8d4',
    scenes: [
      { id: 's1_question', file: 's1_question.html' },
      { id: 's2_spikes', file: 's2_spikes.html' },
      { id: 's3_spectrum', file: 's3_spectrum.html' },
      { id: 's4_masking', file: 's4_masking.html' },
      { id: 's5_outro', file: 's5_outro.html' },
    ],
  },
  ep03: {
    epNum: '03',
    badge: 'FOCUS ARCHITECTURE',
    title: 'EP03 — 25/5 vs 50/10 Pomodoro',
    ground: '#0a120f',
    radial: 'radial-gradient(circle at 72% 40%, rgba(20, 46, 36, 0.72) 0%, #0a120f 70%)',
    surface: 'rgba(14, 26, 21, 0.84)',
    accent: '#dfb15b',
    cool: '#6ec49c',
    scenes: [
      { id: 's1_opening', file: 's1_opening.html' },
      { id: 's2_25_5', file: 's2_25_5.html' },
      { id: 's3_50_10', file: 's3_50_10.html' },
      { id: 's4_rule', file: 's4_rule.html' },
      { id: 's5_outro', file: 's5_outro.html' },
    ],
  },
  ep04: {
    epNum: '04',
    badge: 'CIRCADIAN DESIGN',
    title: 'EP04 — How Evening Light & Rain Calm an Overworked Mind',
    ground: '#120c09',
    radial: 'radial-gradient(circle at 72% 40%, rgba(56, 32, 18, 0.72) 0%, #120c09 70%)',
    surface: 'rgba(26, 18, 13, 0.84)',
    accent: '#eb9448',
    cool: '#78a7c7',
    scenes: [
      { id: 's1_opening', file: 's1_opening.html' },
      { id: 's2_kelvin', file: 's2_kelvin.html' },
      { id: 's3_motion', file: 's3_motion.html' },
      { id: 's4_cue', file: 's4_cue.html' },
      { id: 's5_outro', file: 's5_outro.html' },
    ],
  },
  ep05: {
    epNum: '05',
    badge: 'ENERGY SYSTEMS',
    title: 'EP05 — 5 Simple Habits to Beat Afternoon Burnout',
    ground: '#0c0f12',
    radial: 'radial-gradient(circle at 72% 40%, rgba(26, 40, 44, 0.72) 0%, #0c0f12 70%)',
    surface: 'rgba(18, 24, 29, 0.84)',
    accent: '#8fbf9f',
    cool: '#e3b574',
    scenes: [
      { id: 's1_cliff', file: 's1_cliff.html' },
      { id: 's2_habits_1_2', file: 's2_habits_1_2.html' },
      { id: 's3_habits_3_4', file: 's3_habits_3_4.html' },
      { id: 's4_habit_5', file: 's4_habit_5.html' },
      { id: 's5_outro', file: 's5_outro.html' },
    ],
  },
};

function escHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function tScale(t, dur, ref) {
  return Number(((t / ref) * dur).toFixed(3));
}

function buildIndexHtml(epId, theme, timings) {
  const total = timings.totalDuration;
  const voDur = timings.voDuration;
  const captionSpans = timings.captions
    .map((c, i) => `        <div id="cap-${i}" class="cap-cue">${escHtml(c.text)}</div>`)
    .join('\n');

  const captionTweens = timings.captions
    .map((c, i) => {
      const fadeIn = Math.max(0, c.start);
      const fadeOut = Math.max(c.start + 0.18, c.end - 0.14);
      return `      tl.fromTo("#cap-${i}", { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.15, ease: "power2.out" }, ${fadeIn.toFixed(3)})\n        .to("#cap-${i}", { opacity: 0, y: -6, duration: 0.14, ease: "power2.in" }, ${fadeOut.toFixed(3)});`;
    })
    .join('\n');

  const sceneEls = theme.scenes
    .map((sc, idx) => {
      const st = timings.scenes[idx];
      return `      <div id="scene-${idx + 1}" class="clip scene-host" data-composition-id="${sc.id}" data-composition-src="compositions/${sc.file}" data-track-kind="graphics" data-track-index="1" data-start="${st.start}" data-duration="${st.duration}"></div>`;
    })
    .join('\n');

  const chimeEls = [1, 2, 3, 4]
    .map((idx) => {
      const st = timings.scenes[idx];
      return `      <audio id="chime-${idx}" class="clip" src="assets/audio/chime_soft.wav" data-start="${st.start}" data-duration="1.8" data-volume="0.28" data-track-index="4"></audio>`;
    })
    .join('\n');

  const waveBars = Array.from({ length: 14 }, (_, i) => `<span class="wbar" id="wb-${i}"></span>`).join('');
  const repeatCount = Math.max(10, Math.floor(total / 0.45));

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1920, height=1080" />
    <title>${theme.title}</title>
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.14.2/dist/gsap.min.js"></script>
    <style>
      :root {
        --ground: ${theme.ground};
        --surface: ${theme.surface};
        --ink: #f4efe6;
        --muted: #a6a096;
        --accent: ${theme.accent};
        --cool: ${theme.cool};
        --font-display: Georgia, "Times New Roman", serif;
        --font-sans: "Segoe UI", system-ui, -apple-system, sans-serif;
        --font-mono: Consolas, "Courier New", monospace;
      }
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body {
        width: 1920px; height: 1080px; overflow: hidden;
        background: var(--ground); color: var(--ink); font-family: var(--font-sans);
      }
      #root {
        position: relative; width: 1920px; height: 1080px;
        background: var(--ground); overflow: hidden;
      }
      #hero-wrap {
        position: absolute; inset: 0; z-index: 0; overflow: hidden; pointer-events: none;
      }
      #hero-bg {
        width: 100%; height: 100%; object-fit: cover; opacity: 0.28;
        filter: saturate(0.88) contrast(1.06);
        transform-origin: center center;
      }
      .scrim {
        position: absolute; inset: 0; z-index: 1; pointer-events: none;
        background: ${theme.radial};
      }
      .bg-grid {
        position: absolute; inset: 0; z-index: 2; pointer-events: none;
        background-image:
          linear-gradient(to right, rgba(244, 239, 230, 0.03) 1px, transparent 1px),
          linear-gradient(to bottom, rgba(244, 239, 230, 0.03) 1px, transparent 1px);
        background-size: 80px 80px;
      }
      .topbar {
        position: absolute; top: 36px; left: 96px; right: 96px; z-index: 6;
        display: flex; align-items: center; justify-content: space-between;
        pointer-events: none;
      }
      .brand-pill {
        display: flex; align-items: center; gap: 14px;
        padding: 10px 22px; border-radius: 999px;
        background: rgba(12, 13, 16, 0.72); border: 1px solid rgba(244, 239, 230, 0.14);
        font-family: var(--font-mono); font-size: 18px; letter-spacing: 0.16em;
        color: var(--ink);
      }
      .brand-dot {
        width: 9px; height: 9px; border-radius: 999px; background: var(--accent);
        box-shadow: 0 0 12px var(--accent);
      }
      .wave-badge {
        display: flex; align-items: center; gap: 12px;
        padding: 10px 20px; border-radius: 999px;
        background: rgba(12, 13, 16, 0.72); border: 1px solid rgba(244, 239, 230, 0.12);
      }
      .wave-label {
        font-family: var(--font-mono); font-size: 16px; letter-spacing: 0.14em; color: var(--muted);
      }
      .wbar-group { display: flex; align-items: center; gap: 4px; height: 22px; }
      .wbar {
        display: block; width: 4px; height: 18px; border-radius: 2px;
        background: var(--accent); opacity: 0.85; transform-origin: center center;
      }
      .scene-host { position: absolute; inset: 0; width: 1920px; height: 1080px; z-index: 4; }
      #caption-layer {
        position: absolute; left: 0; right: 0; bottom: 42px; height: 74px;
        z-index: 9; pointer-events: none;
      }
      .cap-cue {
        position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%);
        padding: 13px 34px; border-radius: 16px;
        background: rgba(9, 11, 15, 0.86);
        border: 1px solid rgba(244, 239, 230, 0.18);
        box-shadow: 0 14px 36px rgba(0, 0, 0, 0.45);
        font-family: var(--font-sans); font-size: 32px; font-weight: 500;
        letter-spacing: 0.01em; color: #f8f4ec; white-space: nowrap;
        opacity: 0;
      }
      #grain-overlay {
        position: absolute; inset: 0; width: 100%; height: 100%;
        pointer-events: none; z-index: 8; overflow: hidden;
      }
      #grain-overlay .grain-texture {
        position: absolute; top: -50%; left: -50%; width: 200%; height: 200%;
        background: url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.65' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)'/%3E%3C/svg%3E");
        opacity: 0.045;
      }
      .progress-track {
        position: absolute; left: 0; right: 0; bottom: 0; height: 5px;
        background: rgba(244, 239, 230, 0.08); z-index: 10;
      }
      #progress-fill {
        width: 100%; height: 100%; background: var(--accent);
        transform-origin: left center;
      }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${total}" data-width="1920" data-height="1080">
      <div id="hero-wrap" data-layout-allow-overflow><img id="hero-bg" src="assets/images/hero_bg.jpg" alt="" /></div>
      <div class="scrim"></div>
      <div class="bg-grid"></div>

      <div class="topbar" data-layout-ignore>
        <div class="brand-pill"><span class="brand-dot"></span>THE ORDINARY · EP${theme.epNum} · ${theme.badge}</div>
        <div class="wave-badge">
          <span class="wave-label">AUDIO NARRATION</span>
          <div class="wbar-group">${waveBars}</div>
        </div>
      </div>

${sceneEls}

      <div id="caption-layer">
${captionSpans}
      </div>

      <div id="grain-overlay"><div class="grain-texture"></div></div>
      <div class="progress-track"><div id="progress-fill"></div></div>

      <audio id="vo-main" class="clip" src="assets/audio/vo_${epId}.wav" data-start="0" data-duration="${voDur}" data-volume="1.0" data-track-index="2"></audio>
      <audio id="rain-bed" class="clip" src="assets/audio/ambient_rain_bed.wav" data-start="0" data-duration="${total}" data-volume="0.18" data-track-index="3"></audio>
${chimeEls}
    </div>
    <script>
      const tl = gsap.timeline({ paused: true });
      tl.fromTo("#progress-fill", { scaleX: 0 }, { scaleX: 1, duration: ${total}, ease: "none" }, 0)
        .fromTo("#hero-bg", { scale: 1.0, opacity: 0.24 }, { scale: 1.09, opacity: 0.34, duration: ${total}, ease: "none" }, 0);
      document.querySelectorAll(".wbar").forEach((bar, i) => {
        const minS = 0.25 + ((i * 3) % 5) * 0.06;
        const maxS = 0.72 + ((i * 5) % 4) * 0.09;
        tl.fromTo(bar, { scaleY: minS }, { scaleY: maxS, duration: 0.42, stagger: 0, repeat: ${repeatCount}, yoyo: true, ease: "sine.inOut" }, (i * 0.05));
      });
${captionTweens}
      window.__timelines = window.__timelines || {};
      window.__timelines["main"] = tl;
      tl.seek(0);
    </script>
  </body>
</html>
`;
}

function cardStyle() {
  return `background: var(--surface); border: 1px solid rgba(244, 239, 230, 0.14); backdrop-filter: blur(12px); box-shadow: 0 22px 48px rgba(0, 0, 0, 0.35);`;
}

function buildCompositions(epId, timings) {
  const s = timings.scenes;
  const d = (i) => s[i].duration;
  const fade = (i) => Number((s[i].duration - 0.65).toFixed(3));
  const at = (i, frac) => Number((s[i].duration * frac).toFixed(3));

  if (epId === 'ep02') {
    return {
      's1_question.html': `<template>
  <style>
    #root { width: 1920px; height: 1080px; padding: 130px 150px 195px 150px; display: flex; align-items: center; justify-content: space-between; gap: 64px; color: var(--ink); font-family: var(--font-sans); }
    .left { flex: 1.15; display: flex; flex-direction: column; gap: 26px; }
    .kicker { font-family: var(--font-mono); font-size: 22px; letter-spacing: 0.2em; color: var(--accent); }
    .title { font-family: var(--font-display); font-size: 76px; line-height: 1.08; }
    .sub { font-size: 30px; line-height: 1.5; color: var(--muted); max-width: 780px; }
    .vis-panel { width: 520px; padding: 36px; border-radius: 22px; ${cardStyle()} display: flex; flex-direction: column; gap: 20px; }
    .vp-label { font-family: var(--font-mono); font-size: 18px; letter-spacing: 0.16em; color: var(--cool); }
  </style>
  <div id="root" data-composition-id="s1_question" data-start="0" data-duration="${d(0)}" data-width="1920" data-height="1080">
    <div class="left">
      <div id="e2-s1-k" class="kicker">01 · THE ACOUSTIC PARADOX</div>
      <h1 id="e2-s1-t" class="title">Why does steady rain calm a busy brain?</h1>
      <p id="e2-s1-s" class="sub">It is not only a cozy mood — rainfall changes the acoustic baseline your attention relies on.</p>
    </div>
    <div id="e2-s1-p" class="vis-panel">
      <div class="vp-label">RAIN DROPLET &amp; ACOUSTIC SPECTRUM</div>
      <svg viewBox="0 0 440 300" width="440" height="300">
        <circle cx="220" cy="145" r="115" fill="none" stroke="var(--accent)" stroke-opacity="0.24" stroke-width="2" />
        <circle id="e2-ring" cx="220" cy="145" r="78" fill="none" stroke="var(--cool)" stroke-opacity="0.45" stroke-width="2" />
        <g stroke="var(--accent)" stroke-width="5" stroke-linecap="round">
          <line class="drop" x1="150" y1="68" x2="132" y2="122" />
          <line class="drop" x1="220" y1="52" x2="202" y2="112" />
          <line class="drop" x1="290" y1="74" x2="272" y2="128" />
          <line class="drop" x1="178" y1="154" x2="160" y2="210" />
          <line class="drop" x1="252" y1="150" x2="234" y2="206" />
        </g>
        <g id="e2-eq" transform="translate(80,250)">
          <rect x="0" y="0" width="18" height="34" rx="4" fill="var(--cool)" />
          <rect x="30" y="-12" width="18" height="46" rx="4" fill="var(--accent)" />
          <rect x="60" y="-4" width="18" height="38" rx="4" fill="var(--cool)" />
          <rect x="90" y="-18" width="18" height="52" rx="4" fill="var(--accent)" />
          <rect x="120" y="-8" width="18" height="42" rx="4" fill="var(--cool)" />
          <rect x="150" y="-14" width="18" height="48" rx="4" fill="var(--accent)" />
          <rect x="180" y="-2" width="18" height="36" rx="4" fill="var(--cool)" />
          <rect x="210" y="-10" width="18" height="44" rx="4" fill="var(--accent)" />
          <rect x="240" y="-6" width="18" height="40" rx="4" fill="var(--cool)" />
        </g>
      </svg>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#e2-s1-k", { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.6 }, 0.25)
      .fromTo("#e2-s1-t", { opacity: 0, y: 22 }, { opacity: 1, y: 0, duration: 0.85, ease: "power3.out" }, 0.6)
      .fromTo("#e2-s1-p", { opacity: 0, scale: 0.96 }, { opacity: 1, scale: 1, duration: 0.85, ease: "power3.out" }, 1.1)
      .fromTo("#e2-s1-s", { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.8 }, ${at(0, 0.36)})
      .fromTo("#e2-s1-p .drop", { opacity: 0, y: -18 }, { opacity: 0.9, y: 22, duration: 1.4, stagger: 0.16, repeat: ${Math.max(3, Math.floor(d(0) / 1.8))}, repeatDelay: 0.3, ease: "power1.inOut" }, 1.4)
      .fromTo("#e2-ring", { scale: 0.85, transformOrigin: "center center" }, { scale: 1.12, opacity: 0.2, duration: 2.0, repeat: ${Math.max(3, Math.floor(d(0) / 2.2))}, yoyo: true }, 1.4)
      .fromTo("#e2-eq rect", { scaleY: 0.4, transformOrigin: "bottom center" }, { scaleY: 1.15, duration: 0.55, stagger: { each: 0.08, repeat: ${Math.max(8, Math.floor(d(0) / 0.6))}, yoyo: true } }, 1.2)
      .to("#root", { opacity: 0, duration: 0.55 }, ${fade(0)});
    window.__timelines = window.__timelines || {};
    window.__timelines["s1_question"] = tl;
  </script>
</template>`,

      's2_spikes.html': `<template>
  <style>
    #root { width: 1920px; height: 1080px; padding: 130px 150px 195px 150px; display: flex; flex-direction: column; justify-content: center; gap: 30px; color: var(--ink); font-family: var(--font-sans); }
    .kicker { font-family: var(--font-mono); font-size: 22px; letter-spacing: 0.2em; color: var(--accent); }
    .title { font-family: var(--font-display); font-size: 64px; }
    .box { padding: 38px 42px; border-radius: 22px; ${cardStyle()} }
    .legend { display: flex; justify-content: space-between; margin-top: 14px; font-family: var(--font-mono); font-size: 20px; color: var(--muted); }
    .sub { font-size: 28px; color: var(--muted); max-width: 1180px; line-height: 1.45; }
  </style>
  <div id="root" data-composition-id="s2_spikes" data-start="0" data-duration="${d(1)}" data-width="1920" data-height="1080">
    <div id="e2-s2-k" class="kicker">02 · THE THREAT SCANNER</div>
    <h2 id="e2-s2-t" class="title">Sudden acoustic spikes hijack your attention.</h2>
    <div id="e2-s2-box" class="box">
      <svg viewBox="0 0 1380 260" width="1380" height="260">
        <line x1="20" y1="200" x2="1360" y2="200" stroke="var(--muted)" stroke-opacity="0.32" stroke-width="2" />
        <path id="e2-s2-line" d="M 20 192 L 245 192 L 270 30 L 295 192 L 660 192 L 690 22 L 720 192 L 1030 192 L 1058 46 L 1086 192 L 1360 192" fill="none" stroke="var(--cool)" stroke-width="5" stroke-linejoin="round" />
        <circle id="sp-1" cx="270" cy="30" r="12" fill="var(--accent)" opacity="0" />
        <circle id="sp-2" cx="690" cy="22" r="12" fill="var(--accent)" opacity="0" />
        <circle id="sp-3" cx="1058" cy="46" r="12" fill="var(--accent)" opacity="0" />
        <text x="212" y="242" fill="#f4efe6" font-family="monospace" font-size="21">DOOR CLOSING</text>
        <text x="640" y="242" fill="#f4efe6" font-family="monospace" font-size="21">CAR HORN</text>
        <text x="1002" y="242" fill="#f4efe6" font-family="monospace" font-size="21">PHONE BUZZ</text>
      </svg>
      <div class="legend">
        <span>BASELINE: SILENCE (HIGH CONTRAST)</span>
        <span style="color: var(--accent);">EACH SPIKE TRIGGERS INVOLUNTARY ORIENTING REFLEX</span>
      </div>
    </div>
    <p id="e2-s2-s" class="sub">Even if you ignore the noise consciously, part of your focus jumps to check whether the sound matters.</p>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#root", { opacity: 0 }, { opacity: 1, duration: 0.5 }, 0)
      .fromTo("#e2-s2-k", { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.5 }, 0.2)
      .fromTo("#e2-s2-t", { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.7 }, 0.5)
      .fromTo("#e2-s2-box", { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.7 }, 1.2)
      .fromTo("#e2-s2-line", { strokeDasharray: 2400, strokeDashoffset: 2400 }, { strokeDashoffset: 0, duration: ${at(1, 0.28)}, ease: "power2.out" }, 1.8)
      .to("#sp-1", { opacity: 1, duration: 0.25 }, ${at(1, 0.24)})
      .to("#sp-2", { opacity: 1, duration: 0.25 }, ${at(1, 0.30)})
      .to("#sp-3", { opacity: 1, duration: 0.25 }, ${at(1, 0.36)})
      .fromTo("#e2-s2-s", { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.8 }, ${at(1, 0.52)})
      .to("#root", { opacity: 0, duration: 0.55 }, ${fade(1)});
    window.__timelines = window.__timelines || {};
    window.__timelines["s2_spikes"] = tl;
  </script>
</template>`,

      's3_spectrum.html': `<template>
  <style>
    #root { width: 1920px; height: 1080px; padding: 130px 150px 195px 150px; display: flex; flex-direction: column; justify-content: center; gap: 30px; color: var(--ink); font-family: var(--font-sans); }
    .kicker { font-family: var(--font-mono); font-size: 22px; letter-spacing: 0.2em; color: var(--accent); }
    .title { font-family: var(--font-display); font-size: 62px; }
    .grid { display: flex; gap: 36px; align-items: stretch; }
    .chart { flex: 1.25; padding: 36px; border-radius: 22px; ${cardStyle()} display: flex; flex-direction: column; justify-content: space-between; }
    .cards { flex: 1; display: flex; flex-direction: column; gap: 18px; justify-content: center; }
    .card { padding: 24px 28px; border-radius: 18px; ${cardStyle()} border-left: 6px solid var(--muted); }
    .card h3 { font-family: var(--font-mono); font-size: 22px; margin-bottom: 6px; }
    .card p { font-size: 23px; color: var(--muted); line-height: 1.4; }
  </style>
  <div id="root" data-composition-id="s3_spectrum" data-start="0" data-duration="${d(2)}" data-width="1920" data-height="1080">
    <div id="e2-s3-k" class="kicker">03 · FREQUENCY COMPARISON</div>
    <h2 id="e2-s3-t" class="title">White vs Pink vs Brown Noise</h2>
    <div class="grid">
      <div class="chart">
        <svg viewBox="0 0 700 330" width="700" height="330">
          <line x1="40" y1="285" x2="660" y2="285" stroke="var(--muted)" stroke-opacity="0.35" stroke-width="2" />
          <line x1="40" y1="45" x2="40" y2="285" stroke="var(--muted)" stroke-opacity="0.35" stroke-width="2" />
          <path id="c-white" d="M 40 92 L 660 92" fill="none" stroke="#a6a096" stroke-width="4" stroke-dasharray="12 8" />
          <path id="c-pink" d="M 40 72 Q 290 142 660 205" fill="none" stroke="var(--accent)" stroke-width="7" stroke-linecap="round" />
          <path id="c-brown" d="M 40 52 Q 220 198 660 272" fill="none" stroke="var(--cool)" stroke-width="5" stroke-linecap="round" />
          <text x="44" y="318" fill="#a6a096" font-family="monospace" font-size="18">20 Hz · LOW BASS</text>
          <text x="485" y="318" fill="#a6a096" font-family="monospace" font-size="18">20 kHz · HIGH TREBLE</text>
        </svg>
      </div>
      <div class="cards">
        <div id="card-w" class="card"><h3>WHITE NOISE · 0 dB/OCT</h3><p>Equal energy everywhere — sounds sharp like static.</p></div>
        <div id="card-p" class="card" style="border-left-color: var(--accent);"><h3 style="color: var(--accent);">PINK NOISE · -3 dB/OCT</h3><p>Softer treble — matches steady rain &amp; ocean waves.</p></div>
        <div id="card-b" class="card" style="border-left-color: var(--cool);"><h3 style="color: var(--cool);">BROWN NOISE · -6 dB/OCT</h3><p>Deep bass emphasis — like distant rolling thunder.</p></div>
      </div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#root", { opacity: 0 }, { opacity: 1, duration: 0.5 }, 0)
      .fromTo("#e2-s3-k", { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.5 }, 0.2)
      .fromTo("#e2-s3-t", { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.7 }, 0.5)
      .fromTo("#card-w", { opacity: 0, x: 26 }, { opacity: 1, x: 0, duration: 0.75 }, ${at(2, 0.14)})
      .fromTo("#c-white", { opacity: 0 }, { opacity: 0.85, duration: 0.75 }, ${at(2, 0.16)})
      .fromTo("#card-p", { opacity: 0, x: 26 }, { opacity: 1, x: 0, duration: 0.75 }, ${at(2, 0.40)})
      .fromTo("#c-pink", { strokeDasharray: 720, strokeDashoffset: 720 }, { strokeDashoffset: 0, duration: 1.5, ease: "power2.out" }, ${at(2, 0.42)})
      .fromTo("#card-b", { opacity: 0, x: 26 }, { opacity: 1, x: 0, duration: 0.75 }, ${at(2, 0.72)})
      .fromTo("#c-brown", { strokeDasharray: 720, strokeDashoffset: 720 }, { strokeDashoffset: 0, duration: 1.5, ease: "power2.out" }, ${at(2, 0.74)})
      .to("#root", { opacity: 0, duration: 0.55 }, ${fade(2)});
    window.__timelines = window.__timelines || {};
    window.__timelines["s3_spectrum"] = tl;
  </script>
</template>`,

      's4_masking.html': `<template>
  <style>
    #root { width: 1920px; height: 1080px; padding: 130px 150px 195px 150px; display: flex; flex-direction: column; justify-content: center; gap: 30px; color: var(--ink); font-family: var(--font-sans); }
    .kicker { font-family: var(--font-mono); font-size: 22px; letter-spacing: 0.2em; color: var(--accent); }
    .title { font-family: var(--font-display); font-size: 62px; }
    .panel { padding: 38px 42px; border-radius: 22px; ${cardStyle()} }
    .sub { font-size: 28px; color: var(--muted); max-width: 1180px; line-height: 1.45; }
  </style>
  <div id="root" data-composition-id="s4_masking" data-start="0" data-duration="${d(3)}" data-width="1920" data-height="1080">
    <div id="e2-s4-k" class="kicker">04 · ACOUSTIC MASKING</div>
    <h2 id="e2-s4-t" class="title">Raise the room baseline, shrink the contrast.</h2>
    <div class="panel">
      <svg viewBox="0 0 1380 260" width="1380" height="260">
        <rect id="mask-band" x="20" y="118" width="1340" height="94" rx="10" fill="var(--accent)" fill-opacity="0.22" />
        <line id="mask-line" x1="20" y1="118" x2="1360" y2="118" stroke="var(--accent)" stroke-width="4" />
        <path d="M 20 208 L 350 208 L 380 54 L 410 208 L 910 208 L 940 62 L 970 208 L 1360 208" fill="none" stroke="var(--cool)" stroke-width="5" opacity="0.85" />
        <text x="38" y="102" fill="var(--accent)" font-family="monospace" font-size="20">STEADY RAIN FLOOR · REDUCED SPIKE DELTA</text>
      </svg>
    </div>
    <p id="e2-s4-s" class="sub">With a smaller gap between silence and sudden noise, your brain stops flinching and stays locked in.</p>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#root", { opacity: 0 }, { opacity: 1, duration: 0.5 }, 0)
      .fromTo("#e2-s4-k", { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.5 }, 0.2)
      .fromTo("#e2-s4-t", { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.7 }, 0.5)
      .fromTo("#mask-band", { scaleY: 0, transformOrigin: "bottom center" }, { scaleY: 1, duration: 1.5, ease: "power3.out" }, ${at(3, 0.20)})
      .fromTo("#mask-line", { opacity: 0 }, { opacity: 1, duration: 0.9 }, ${at(3, 0.24)})
      .fromTo("#e2-s4-s", { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.8 }, ${at(3, 0.45)})
      .to("#root", { opacity: 0, duration: 0.55 }, ${fade(3)});
    window.__timelines = window.__timelines || {};
    window.__timelines["s4_masking"] = tl;
  </script>
</template>`,

      's5_outro.html': `<template>
  <style>
    #root { width: 1920px; height: 1080px; padding: 130px 150px 195px 150px; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; gap: 30px; color: var(--ink); font-family: var(--font-sans); }
    .pill { padding: 14px 32px; border-radius: 999px; border: 1px solid var(--accent); background: rgba(12, 14, 20, 0.72); font-family: var(--font-mono); font-size: 22px; color: var(--accent); letter-spacing: 0.16em; }
    .title { font-family: var(--font-display); font-size: 74px; max-width: 1180px; line-height: 1.12; }
    .sub { font-family: var(--font-mono); font-size: 24px; letter-spacing: 0.16em; color: var(--muted); }
  </style>
  <div id="root" data-composition-id="s5_outro" data-start="0" data-duration="${d(4)}" data-width="1920" data-height="1080">
    <div id="e2-s5-p" class="pill">SWEET SPOT · LOW AMBIENT LEVEL</div>
    <h2 id="e2-s5-t" class="title">Smooth out the room. Never compete with your thoughts.</h2>
    <p id="e2-s5-s" class="sub">1-HOUR RAIN &amp; OCEAN SESSIONS ON THE ORDINARY</p>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#root", { opacity: 0 }, { opacity: 1, duration: 0.5 }, 0)
      .fromTo("#e2-s5-p", { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.7 }, 0.3)
      .fromTo("#e2-s5-t", { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.85, ease: "power3.out" }, 0.9)
      .fromTo("#e2-s5-s", { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.8 }, ${at(4, 0.38)})
      .to("#root", { opacity: 0, duration: 0.6 }, ${fade(4)});
    window.__timelines = window.__timelines || {};
    window.__timelines["s5_outro"] = tl;
  </script>
</template>`,
    };
  }

  if (epId === 'ep03') {
    return {
      's1_opening.html': `<template>
  <style>
    #root { width: 1920px; height: 1080px; padding: 130px 150px 195px 150px; display: flex; flex-direction: column; justify-content: center; gap: 32px; color: var(--ink); font-family: var(--font-sans); }
    .kicker { font-family: var(--font-mono); font-size: 22px; letter-spacing: 0.2em; color: var(--accent); }
    .title { font-family: var(--font-display); font-size: 80px; line-height: 1.07; max-width: 1180px; }
    .badges { display: flex; gap: 20px; }
    .badge { padding: 16px 28px; border-radius: 16px; ${cardStyle()} font-family: var(--font-mono); font-size: 24px; }
    .sub { font-size: 30px; color: var(--muted); max-width: 980px; line-height: 1.45; }
  </style>
  <div id="root" data-composition-id="s1_opening" data-start="0" data-duration="${d(0)}" data-width="1920" data-height="1080">
    <div id="e3-s1-k" class="kicker">01 · TIMING YOUR FOCUS</div>
    <h1 id="e3-s1-t" class="title">25/5 vs 50/10 Pomodoro:<br />Which rhythm fits your work?</h1>
    <div id="e3-s1-b" class="badges">
      <div class="badge" style="border-color: var(--cool); color: var(--cool);">25 / 5 · IGNITION SWITCH</div>
      <div class="badge" style="border-color: var(--accent); color: var(--accent);">50 / 10 · DEEP MOMENTUM</div>
    </div>
    <p id="e3-s1-s" class="sub">Twenty-five minutes works wonders for starting — yet can interrupt deep momentum right as flow begins.</p>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#e3-s1-k", { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.6 }, 0.25)
      .fromTo("#e3-s1-t", { opacity: 0, y: 22 }, { opacity: 1, y: 0, duration: 0.85, ease: "power3.out" }, 0.6)
      .fromTo("#e3-s1-b > div", { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.7, stagger: 0.2 }, 1.4)
      .fromTo("#e3-s1-s", { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.8 }, ${at(0, 0.35)})
      .to("#root", { opacity: 0, duration: 0.55 }, ${fade(0)});
    window.__timelines = window.__timelines || {};
    window.__timelines["s1_opening"] = tl;
  </script>
</template>`,

      's2_25_5.html': `<template>
  <style>
    #root { width: 1920px; height: 1080px; padding: 130px 150px 195px 150px; display: flex; flex-direction: column; justify-content: center; gap: 34px; color: var(--ink); font-family: var(--font-sans); }
    .kicker { font-family: var(--font-mono); font-size: 22px; letter-spacing: 0.2em; color: var(--accent); }
    .title { font-family: var(--font-display); font-size: 64px; }
    .panel { padding: 36px; border-radius: 22px; ${cardStyle()} display: flex; flex-direction: column; gap: 20px; }
    .track { display: flex; gap: 14px; height: 92px; }
    .f { flex: 25; background: var(--accent); color: #101411; border-radius: 14px; display: flex; align-items: center; justify-content: center; font-family: var(--font-mono); font-size: 25px; font-weight: 700; }
    .b { flex: 5; background: rgba(110, 196, 156, 0.16); border: 1px solid var(--cool); border-radius: 14px; display: flex; align-items: center; justify-content: center; font-family: var(--font-mono); font-size: 20px; color: var(--cool); }
    .sub { font-size: 28px; color: var(--muted); max-width: 1140px; line-height: 1.5; }
  </style>
  <div id="root" data-composition-id="s2_25_5" data-start="0" data-duration="${d(1)}" data-width="1920" data-height="1080">
    <div id="e3-s2-k" class="kicker">02 · THE IGNITION SWITCH</div>
    <h2 id="e3-s2-t" class="title">The 25/5 Cycle lowers starting friction.</h2>
    <div class="panel">
      <div id="e3-s2-track" class="track">
        <div class="f">25 MIN FOCUS</div>
        <div class="b">5m</div>
        <div class="f">25 MIN FOCUS</div>
        <div class="b">5m</div>
      </div>
    </div>
    <p id="e3-s2-s" class="sub">Ideal when tired, procrastinating, or facing messy chores. Frequent 5-minute breaks keep mental friction low.</p>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#root", { opacity: 0 }, { opacity: 1, duration: 0.5 }, 0)
      .fromTo("#e3-s2-k", { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.5 }, 0.2)
      .fromTo("#e3-s2-t", { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.7 }, 0.5)
      .fromTo("#e3-s2-track > div", { scaleX: 0, transformOrigin: "left center" }, { scaleX: 1, duration: 0.9, stagger: 0.3, ease: "power3.out" }, ${at(1, 0.18)})
      .fromTo("#e3-s2-s", { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.8 }, ${at(1, 0.48)})
      .to("#root", { opacity: 0, duration: 0.55 }, ${fade(1)});
    window.__timelines = window.__timelines || {};
    window.__timelines["s2_25_5"] = tl;
  </script>
</template>`,

      's3_50_10.html': `<template>
  <style>
    #root { width: 1920px; height: 1080px; padding: 130px 150px 195px 150px; display: flex; flex-direction: column; justify-content: center; gap: 30px; color: var(--ink); font-family: var(--font-sans); }
    .kicker { font-family: var(--font-mono); font-size: 22px; letter-spacing: 0.2em; color: var(--accent); }
    .title { font-family: var(--font-display); font-size: 64px; }
    .panel { padding: 36px; border-radius: 22px; ${cardStyle()} }
    .sub { font-size: 28px; color: var(--muted); max-width: 1140px; }
  </style>
  <div id="root" data-composition-id="s3_50_10" data-start="0" data-duration="${d(2)}" data-width="1920" data-height="1080">
    <div id="e3-s3-k" class="kicker">03 · BUILT FOR MOMENTUM</div>
    <h2 id="e3-s3-t" class="title">The 50/10 Cycle protects deep flow.</h2>
    <div class="panel">
      <svg viewBox="0 0 1380 260" width="1380" height="260">
        <rect x="20" y="30" width="340" height="175" rx="10" fill="var(--cool)" fill-opacity="0.14" />
        <text x="42" y="64" fill="var(--cool)" font-family="monospace" font-size="19">0–15M CONTEXT LOADING</text>
        <path id="flow-curve" d="M 20 198 Q 250 192 375 108 T 1120 48 L 1152 198 L 1360 198" fill="none" stroke="var(--accent)" stroke-width="6" stroke-linecap="round" />
        <line x1="360" y1="30" x2="360" y2="215" stroke="var(--cool)" stroke-dasharray="6 6" stroke-width="2" />
        <text x="580" y="100" fill="#f4efe6" font-family="monospace" font-size="22">UNBROKEN FLOW STATE (15–50M)</text>
        <text x="1190" y="175" fill="var(--muted)" font-family="monospace" font-size="19">10M REST</text>
      </svg>
    </div>
    <p id="e3-s3-s" class="sub">Coding, essays, and design need ~15 minutes just to load the problem into memory — stopping at 25 cuts flow in half.</p>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#root", { opacity: 0 }, { opacity: 1, duration: 0.5 }, 0)
      .fromTo("#e3-s3-k", { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.5 }, 0.2)
      .fromTo("#e3-s3-t", { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.7 }, 0.5)
      .fromTo("#flow-curve", { strokeDasharray: 1700, strokeDashoffset: 1700 }, { strokeDashoffset: 0, duration: 2.5, ease: "power2.out" }, ${at(2, 0.22)})
      .fromTo("#e3-s3-s", { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.8 }, ${at(2, 0.45)})
      .to("#root", { opacity: 0, duration: 0.55 }, ${fade(2)});
    window.__timelines = window.__timelines || {};
    window.__timelines["s3_50_10"] = tl;
  </script>
</template>`,

      's4_rule.html': `<template>
  <style>
    #root { width: 1920px; height: 1080px; padding: 130px 150px 195px 150px; display: flex; flex-direction: column; justify-content: center; gap: 34px; color: var(--ink); font-family: var(--font-sans); }
    .kicker { font-family: var(--font-mono); font-size: 22px; letter-spacing: 0.2em; color: var(--accent); }
    .title { font-family: var(--font-display); font-size: 62px; }
    .cols { display: flex; gap: 36px; }
    .card { flex: 1; padding: 42px; border-radius: 22px; ${cardStyle()} display: flex; flex-direction: column; gap: 16px; }
    .badge { font-family: var(--font-mono); font-size: 22px; color: var(--accent); }
    .card h3 { font-family: var(--font-display); font-size: 44px; font-weight: 400; }
    .card p { font-size: 27px; color: var(--muted); line-height: 1.45; }
  </style>
  <div id="root" data-composition-id="s4_rule" data-start="0" data-duration="${d(3)}" data-width="1920" data-height="1080">
    <div id="e3-s4-k" class="kicker">04 · ONE SIMPLE RULE</div>
    <h2 id="e3-s4-t" class="title">Match the timer to your resistance.</h2>
    <div class="cols">
      <div id="e3-c1" class="card">
        <div class="badge" style="color: var(--cool);">USE 25 / 5 WHEN</div>
        <h3>Resistance is high</h3>
        <p>Low energy, scattered attention, or starting a daunting task.</p>
      </div>
      <div id="e3-c2" class="card" style="border-color: var(--accent);">
        <div class="badge">USE 50 / 10 WHEN</div>
        <h3>Immersion matters</h3>
        <p>Deep writing, coding, study, or creative momentum — and rest your eyes during every break.</p>
      </div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#root", { opacity: 0 }, { opacity: 1, duration: 0.5 }, 0)
      .fromTo("#e3-s4-k", { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.5 }, 0.2)
      .fromTo("#e3-s4-t", { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.7 }, 0.5)
      .fromTo("#e3-c1", { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.8, ease: "power3.out" }, ${at(3, 0.18)})
      .fromTo("#e3-c2", { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.8, ease: "power3.out" }, ${at(3, 0.36)})
      .to("#root", { opacity: 0, duration: 0.55 }, ${fade(3)});
    window.__timelines = window.__timelines || {};
    window.__timelines["s4_rule"] = tl;
  </script>
</template>`,

      's5_outro.html': `<template>
  <style>
    #root { width: 1920px; height: 1080px; padding: 130px 150px 195px 150px; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; gap: 30px; color: var(--ink); font-family: var(--font-sans); }
    .ring { padding: 14px 32px; border-radius: 999px; border: 1px solid var(--accent); font-family: var(--font-mono); font-size: 22px; color: var(--accent); letter-spacing: 0.16em; }
    .title { font-family: var(--font-display); font-size: 74px; max-width: 1120px; line-height: 1.12; }
    .sub { font-family: var(--font-mono); font-size: 24px; letter-spacing: 0.16em; color: var(--muted); }
  </style>
  <div id="root" data-composition-id="s5_outro" data-start="0" data-duration="${d(4)}" data-width="1920" data-height="1080">
    <div id="e3-s5-p" class="ring">60M VISUAL POMODORO · GENTLE CHIMES</div>
    <h2 id="e3-s5-t" class="title">Pick the pace that fits your energy today.</h2>
    <p id="e3-s5-s" class="sub">25/5 &amp; 50/10 SESSIONS AVAILABLE ON THE ORDINARY</p>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#root", { opacity: 0 }, { opacity: 1, duration: 0.5 }, 0)
      .fromTo("#e3-s5-p", { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.7 }, 0.3)
      .fromTo("#e3-s5-t", { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.85 }, 0.9)
      .fromTo("#e3-s5-s", { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.8 }, ${at(4, 0.35)})
      .to("#root", { opacity: 0, duration: 0.6 }, ${fade(4)});
    window.__timelines = window.__timelines || {};
    window.__timelines["s5_outro"] = tl;
  </script>
</template>`,
    };
  }

  if (epId === 'ep04') {
    return {
      's1_opening.html': `<template>
  <style>
    #root { width: 1920px; height: 1080px; padding: 130px 150px 195px 150px; display: flex; flex-direction: column; justify-content: center; gap: 30px; color: var(--ink); font-family: var(--font-sans); }
    .kicker { font-family: var(--font-mono); font-size: 22px; letter-spacing: 0.2em; color: var(--accent); }
    .title { font-family: var(--font-display); font-size: 80px; line-height: 1.08; max-width: 1180px; }
    .sub { font-size: 30px; color: var(--muted); max-width: 940px; line-height: 1.48; }
  </style>
  <div id="root" data-composition-id="s1_opening" data-start="0" data-duration="${d(0)}" data-width="1920" data-height="1080">
    <div id="e4-s1-k" class="kicker">01 · EVENING RECOVERY</div>
    <h1 id="e4-s1-t" class="title">Your body sits still.<br />Your mind keeps racing.</h1>
    <p id="e4-s1-s" class="sub">Much of that late-night restlessness comes from the light temperature and visual pace around you.</p>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#e4-s1-k", { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.6 }, 0.25)
      .fromTo("#e4-s1-t", { opacity: 0, y: 22 }, { opacity: 1, y: 0, duration: 0.85, ease: "power3.out" }, 0.6)
      .fromTo("#e4-s1-s", { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.8 }, ${at(0, 0.35)})
      .to("#root", { opacity: 0, duration: 0.55 }, ${fade(0)});
    window.__timelines = window.__timelines || {};
    window.__timelines["s1_opening"] = tl;
  </script>
</template>`,

      's2_kelvin.html': `<template>
  <style>
    #root { width: 1920px; height: 1080px; padding: 130px 150px 195px 150px; display: flex; flex-direction: column; justify-content: center; gap: 32px; color: var(--ink); font-family: var(--font-sans); }
    .kicker { font-family: var(--font-mono); font-size: 22px; letter-spacing: 0.2em; color: var(--accent); }
    .title { font-family: var(--font-display); font-size: 64px; }
    .panel { padding: 38px 42px; border-radius: 22px; ${cardStyle()} display: flex; flex-direction: column; gap: 22px; }
    .scale-bar { height: 84px; border-radius: 14px; background: linear-gradient(90deg, #7cc6e8 0%, #f4efe6 46%, #eb9448 100%); position: relative; overflow: hidden; }
    .marker { position: absolute; top: -6px; bottom: -6px; width: 10px; border-radius: 6px; background: #ffffff; box-shadow: 0 0 22px #ffffff; left: 96px; }
    .labels { display: flex; justify-content: space-between; font-family: var(--font-mono); font-size: 24px; }
    .sub { font-size: 28px; color: var(--muted); max-width: 1140px; }
  </style>
  <div id="root" data-composition-id="s2_kelvin" data-start="0" data-duration="${d(1)}" data-width="1920" data-height="1080">
    <div id="e4-s2-k" class="kicker">02 · COLOR TEMPERATURE CUES</div>
    <h2 id="e4-s2-t" class="title">6500K signals noon. 2400K signals rest.</h2>
    <div class="panel">
      <div id="e4-s2-bar" class="scale-bar"><div id="k-marker" class="marker"></div></div>
      <div class="labels">
        <span style="color: var(--cool);">6500K · COOL SCREEN ALERTNESS</span>
        <span style="color: var(--accent);">2000–3000K · WARM AMBER LANDING</span>
      </div>
    </div>
    <p id="e4-s2-s" class="sub">Warm amber tones signal your nervous system that urgent daytime work has ended.</p>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#root", { opacity: 0 }, { opacity: 1, duration: 0.5 }, 0)
      .fromTo("#e4-s2-k", { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.5 }, 0.2)
      .fromTo("#e4-s2-t", { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.7 }, 0.5)
      .fromTo("#e4-s2-bar", { scaleX: 0, transformOrigin: "left center" }, { scaleX: 1, duration: 1.2, ease: "power3.out" }, ${at(1, 0.14)})
      .fromTo("#k-marker", { x: 0 }, { x: 1180, duration: 2.2, ease: "power2.inOut" }, ${at(1, 0.38)})
      .fromTo("#e4-s2-s", { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.8 }, ${at(1, 0.50)})
      .to("#root", { opacity: 0, duration: 0.55 }, ${fade(1)});
    window.__timelines = window.__timelines || {};
    window.__timelines["s2_kelvin"] = tl;
  </script>
</template>`,

      's3_motion.html': `<template>
  <style>
    #root { width: 1920px; height: 1080px; padding: 130px 150px 195px 150px; display: flex; flex-direction: column; justify-content: center; gap: 28px; color: var(--ink); font-family: var(--font-sans); }
    .kicker { font-family: var(--font-mono); font-size: 22px; letter-spacing: 0.2em; color: var(--accent); }
    .title { font-family: var(--font-display); font-size: 62px; }
    .cols { display: flex; gap: 36px; align-items: stretch; }
    .card { flex: 1; border-radius: 22px; overflow: hidden; ${cardStyle()} display: flex; flex-direction: column; }
    .img-box { height: 270px; overflow: hidden; }
    .img-box img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .body { padding: 28px 34px; display: flex; flex-direction: column; gap: 12px; }
    .body h3 { font-family: var(--font-display); font-size: 36px; font-weight: 400; }
    .body p { font-size: 25px; color: var(--muted); line-height: 1.45; }
  </style>
  <div id="root" data-composition-id="s3_motion" data-start="0" data-duration="${d(2)}" data-width="1920" data-height="1080">
    <div id="e4-s3-k" class="kicker">03 · PREDICTABLE MOTION</div>
    <h2 id="e4-s3-t" class="title">Fast cuts fragment attention. Slow motion rests it.</h2>
    <div class="cols">
      <div id="e4-m1" class="card">
        <div class="img-box"><img id="m1-img" src="assets/images/v01_ocean.png" alt="Golden Hour Street" /></div>
        <div class="body">
          <h3 style="color: var(--cool);">Slow Scenic Horizon</h3>
          <p>Uninterrupted golden-hour drift gives tired eyes a gentle resting point.</p>
        </div>
      </div>
      <div id="e4-m2" class="card" style="border-color: var(--accent);">
        <div class="img-box"><img id="m2-img" src="assets/images/v04_cozy.png" alt="Warm Desk Lamp" /></div>
        <div class="body">
          <h3 style="color: var(--accent);">Warm Desk Ambience</h3>
          <p>Soft rain and tungsten lamp light calm visual noise after scrolling feeds all day.</p>
        </div>
      </div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#root", { opacity: 0 }, { opacity: 1, duration: 0.5 }, 0)
      .fromTo("#e4-s3-k", { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.5 }, 0.2)
      .fromTo("#e4-s3-t", { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.7 }, 0.5)
      .fromTo("#e4-m1", { opacity: 0, y: 22 }, { opacity: 1, y: 0, duration: 0.8 }, ${at(2, 0.16)})
      .fromTo("#e4-m2", { opacity: 0, y: 22 }, { opacity: 1, y: 0, duration: 0.8 }, ${at(2, 0.34)})
      .fromTo(["#m1-img", "#m2-img"], { scale: 1.0 }, { scale: 1.08, duration: ${at(2, 0.6)}, ease: "none" }, ${at(2, 0.20)})
      .to("#root", { opacity: 0, duration: 0.55 }, ${fade(2)});
    window.__timelines = window.__timelines || {};
    window.__timelines["s3_motion"] = tl;
  </script>
</template>`,

      's4_cue.html': `<template>
  <style>
    #root { width: 1920px; height: 1080px; padding: 130px 150px 195px 150px; display: flex; flex-direction: column; justify-content: center; gap: 34px; color: var(--ink); font-family: var(--font-sans); }
    .kicker { font-family: var(--font-mono); font-size: 22px; letter-spacing: 0.2em; color: var(--accent); }
    .title { font-family: var(--font-display); font-size: 62px; }
    .steps { display: flex; gap: 28px; }
    .step { flex: 1; padding: 36px; border-radius: 20px; ${cardStyle()} display: flex; flex-direction: column; gap: 14px; }
    .num { font-family: var(--font-mono); font-size: 22px; color: var(--accent); }
    .step p { font-size: 27px; line-height: 1.45; color: var(--ink); }
  </style>
  <div id="root" data-composition-id="s4_cue" data-start="0" data-duration="${d(3)}" data-width="1920" data-height="1080">
    <div id="e4-s4-k" class="kicker">04 · EVENING CUE</div>
    <h2 id="e4-s4-t" class="title">A simple 30-to-60 minute evening landing.</h2>
    <div class="steps">
      <div id="e4-st1" class="step"><div class="num">01 · DIM LIGHTS</div><p>Turn off bright overhead glare and switch to warm lamp glow.</p></div>
      <div id="e4-st2" class="step"><div class="num">02 · LOW RAIN</div><p>Start a warm visual soundscape at gentle background volume.</p></div>
      <div id="e4-st3" class="step"><div class="num">03 · QUIET TASK</div><p>Read, journal, or close one final quiet task without rushing.</p></div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#root", { opacity: 0 }, { opacity: 1, duration: 0.5 }, 0)
      .fromTo("#e4-s4-k", { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.5 }, 0.2)
      .fromTo("#e4-s4-t", { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.7 }, 0.5)
      .fromTo("#e4-st1", { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.7 }, ${at(3, 0.20)})
      .fromTo("#e4-st2", { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.7 }, ${at(3, 0.38)})
      .fromTo("#e4-st3", { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.7 }, ${at(3, 0.56)})
      .to("#root", { opacity: 0, duration: 0.55 }, ${fade(3)});
    window.__timelines = window.__timelines || {};
    window.__timelines["s4_cue"] = tl;
  </script>
</template>`,

      's5_outro.html': `<template>
  <style>
    #root { width: 1920px; height: 1080px; padding: 130px 150px 195px 150px; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; gap: 30px; color: var(--ink); font-family: var(--font-sans); }
    .pill { padding: 14px 32px; border-radius: 999px; border: 1px solid var(--accent); font-family: var(--font-mono); font-size: 22px; color: var(--accent); letter-spacing: 0.16em; }
    .title { font-family: var(--font-display); font-size: 74px; max-width: 1120px; line-height: 1.12; }
    .sub { font-family: var(--font-mono); font-size: 24px; letter-spacing: 0.16em; color: var(--muted); }
  </style>
  <div id="root" data-composition-id="s5_outro" data-start="0" data-duration="${d(4)}" data-width="1920" data-height="1080">
    <div id="e4-s5-p" class="pill">SOFTER LANDING · WARM AMBIENCE</div>
    <h2 id="e4-s5-t" class="title">Warm light and gentle rain become a signal to unwind.</h2>
    <p id="e4-s5-s" class="sub">EVENING SOUNDSCAPES ON THE ORDINARY</p>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#root", { opacity: 0 }, { opacity: 1, duration: 0.5 }, 0)
      .fromTo("#e4-s5-p", { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.7 }, 0.3)
      .fromTo("#e4-s5-t", { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.85 }, 0.9)
      .fromTo("#e4-s5-s", { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.8 }, ${at(4, 0.36)})
      .to("#root", { opacity: 0, duration: 0.6 }, ${fade(4)});
    window.__timelines = window.__timelines || {};
    window.__timelines["s5_outro"] = tl;
  </script>
</template>`,
    };
  }

  // ep05
  return {
    's1_cliff.html': `<template>
  <style>
    #root { width: 1920px; height: 1080px; padding: 130px 150px 195px 150px; display: flex; align-items: center; justify-content: space-between; gap: 56px; color: var(--ink); font-family: var(--font-sans); }
    .left { flex: 1; display: flex; flex-direction: column; gap: 26px; }
    .kicker { font-family: var(--font-mono); font-size: 22px; letter-spacing: 0.2em; color: var(--accent); }
    .title { font-family: var(--font-display); font-size: 74px; line-height: 1.08; }
    .sub { font-size: 29px; color: var(--muted); line-height: 1.48; }
    .panel { width: 610px; padding: 36px; border-radius: 22px; ${cardStyle()} }
  </style>
  <div id="root" data-composition-id="s1_cliff" data-start="0" data-duration="${d(0)}" data-width="1920" data-height="1080">
    <div class="left">
      <div id="e5-s1-k" class="kicker">01 · PRACTICAL HABITS</div>
      <h1 id="e5-s1-t" class="title">5 Simple Habits to Beat Afternoon Burnout</h1>
      <p id="e5-s1-s" class="sub">Before reaching for another cup of coffee at 2 PM, try five clean resets that restore clarity.</p>
    </div>
    <div class="panel">
      <svg viewBox="0 0 520 300" width="520" height="300">
        <line x1="30" y1="240" x2="490" y2="240" stroke="var(--muted)" stroke-opacity="0.32" stroke-width="2" />
        <path id="slump-curve" d="M 30 78 Q 175 72 258 148 T 480 220" fill="none" stroke="var(--cool)" stroke-width="6" stroke-linecap="round" />
        <path id="reset-curve" d="M 258 148 Q 345 96 480 98" fill="none" stroke="var(--accent)" stroke-width="6" stroke-dasharray="10 8" stroke-linecap="round" />
        <text x="34" y="274" fill="#a6a096" font-family="monospace" font-size="18">9 AM</text>
        <text x="200" y="274" fill="var(--cool)" font-family="monospace" font-size="18">2–3 PM SLUMP</text>
        <text x="372" y="82" fill="var(--accent)" font-family="monospace" font-size="18">RESET FLOW</text>
      </svg>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#e5-s1-k", { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.6 }, 0.25)
      .fromTo("#e5-s1-t", { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.85 }, 0.6)
      .fromTo("#slump-curve", { strokeDasharray: 720, strokeDashoffset: 720 }, { strokeDashoffset: 0, duration: 1.8, ease: "power2.out" }, 1.2)
      .fromTo("#reset-curve", { opacity: 0 }, { opacity: 1, duration: 1.0 }, ${at(0, 0.34)})
      .fromTo("#e5-s1-s", { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.8 }, ${at(0, 0.42)})
      .to("#root", { opacity: 0, duration: 0.55 }, ${fade(0)});
    window.__timelines = window.__timelines || {};
    window.__timelines["s1_cliff"] = tl;
  </script>
</template>`,

    's2_habits_1_2.html': `<template>
  <style>
    #root { width: 1920px; height: 1080px; padding: 130px 150px 195px 150px; display: flex; flex-direction: column; justify-content: center; gap: 34px; color: var(--ink); font-family: var(--font-sans); }
    .kicker { font-family: var(--font-mono); font-size: 22px; letter-spacing: 0.2em; color: var(--accent); }
    .cards { display: flex; gap: 36px; }
    .card { flex: 1; padding: 46px; border-radius: 22px; ${cardStyle()} display: flex; flex-direction: column; gap: 18px; }
    .num { font-family: var(--font-mono); font-size: 22px; color: var(--accent); }
    .card h2 { font-family: var(--font-display); font-size: 46px; font-weight: 400; }
    .card p { font-size: 28px; color: var(--muted); line-height: 1.48; }
  </style>
  <div id="root" data-composition-id="s2_habits_1_2" data-start="0" data-duration="${d(1)}" data-width="1920" data-height="1080">
    <div id="e5-s2-k" class="kicker">HABITS 01 &amp; 02 · VISUAL RESET</div>
    <div class="cards">
      <div id="e5-h1" class="card">
        <div class="num">01 / HORIZON RESET</div>
        <h2>Look far away for 60s</h2>
        <p>Close-range screens lock eyes in high-alert mode. Step to a window and soften your gaze.</p>
      </div>
      <div id="e5-h2" class="card" style="border-color: rgba(227, 181, 116, 0.35);">
        <div class="num" style="color: var(--cool);">02 / SINGLE-TAB RULE</div>
        <h2>Close every tab except one</h2>
        <p>Visual clutter drains working memory faster than the actual task.</p>
      </div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#root", { opacity: 0 }, { opacity: 1, duration: 0.5 }, 0)
      .fromTo("#e5-s2-k", { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.5 }, 0.2)
      .fromTo("#e5-h1", { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.85, ease: "power3.out" }, ${at(1, 0.08)})
      .fromTo("#e5-h2", { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.85, ease: "power3.out" }, ${at(1, 0.52)})
      .to("#root", { opacity: 0, duration: 0.55 }, ${fade(1)});
    window.__timelines = window.__timelines || {};
    window.__timelines["s2_habits_1_2"] = tl;
  </script>
</template>`,

    's3_habits_3_4.html': `<template>
  <style>
    #root { width: 1920px; height: 1080px; padding: 130px 150px 195px 150px; display: flex; flex-direction: column; justify-content: center; gap: 34px; color: var(--ink); font-family: var(--font-sans); }
    .kicker { font-family: var(--font-mono); font-size: 22px; letter-spacing: 0.2em; color: var(--accent); }
    .cards { display: flex; gap: 36px; }
    .card { flex: 1; padding: 46px; border-radius: 22px; ${cardStyle()} display: flex; flex-direction: column; gap: 18px; }
    .num { font-family: var(--font-mono); font-size: 22px; color: var(--accent); }
    .card h2 { font-family: var(--font-display); font-size: 46px; font-weight: 400; }
    .card p { font-size: 28px; color: var(--muted); line-height: 1.48; }
  </style>
  <div id="root" data-composition-id="s3_habits_3_4" data-start="0" data-duration="${d(2)}" data-width="1920" data-height="1080">
    <div id="e5-s3-k" class="kicker">HABITS 03 &amp; 04 · ATTENTION BOUNDARIES</div>
    <div class="cards">
      <div id="e5-h3" class="card">
        <div class="num">03 / AUDIO BOUNDARY</div>
        <h2>Put on steady ambient sound</h2>
        <p>Headphones with calm rain tell your brain it is time for one focused work block.</p>
      </div>
      <div id="e5-h4" class="card" style="border-color: rgba(227, 181, 116, 0.35);">
        <div class="num" style="color: var(--cool);">04 / SHRINK THE FINISH LINE</div>
        <h2>Commit to one 25m block</h2>
        <p>Stop trying to finish everything today — momentum usually kicks in after minute ten.</p>
      </div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#root", { opacity: 0 }, { opacity: 1, duration: 0.5 }, 0)
      .fromTo("#e5-s3-k", { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.5 }, 0.2)
      .fromTo("#e5-h3", { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.85, ease: "power3.out" }, ${at(2, 0.08)})
      .fromTo("#e5-h4", { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.85, ease: "power3.out" }, ${at(2, 0.44)})
      .to("#root", { opacity: 0, duration: 0.55 }, ${fade(2)});
    window.__timelines = window.__timelines || {};
    window.__timelines["s3_habits_3_4"] = tl;
  </script>
</template>`,

    's4_habit_5.html': `<template>
  <style>
    #root { width: 1920px; height: 1080px; padding: 130px 150px 195px 150px; display: flex; flex-direction: column; justify-content: center; gap: 32px; color: var(--ink); font-family: var(--font-sans); }
    .kicker { font-family: var(--font-mono); font-size: 22px; letter-spacing: 0.2em; color: var(--accent); }
    .title { font-family: var(--font-display); font-size: 72px; line-height: 1.08; max-width: 1180px; }
    .strike { color: var(--muted); text-decoration: line-through; text-decoration-color: var(--cool); }
    .pills { display: flex; gap: 18px; }
    .pill { padding: 16px 26px; border-radius: 14px; ${cardStyle()} font-family: var(--font-mono); font-size: 22px; color: var(--accent); }
    .sub { font-size: 29px; color: var(--muted); max-width: 1040px; line-height: 1.5; }
  </style>
  <div id="root" data-composition-id="s4_habit_5" data-start="0" data-duration="${d(3)}" data-width="1920" data-height="1080">
    <div id="e5-s4-k" class="kicker">HABIT 05 · REAL RECOVERY</div>
    <h2 id="e5-s4-t" class="title"><span class="strike">Scroll short videos</span><br />Stand up, drink water, stay idle.</h2>
    <div id="e5-s4-p" class="pills">
      <div class="pill">HYDRATE</div>
      <div class="pill">STAND &amp; STRETCH</div>
      <div class="pill">LET MIND REST 5M</div>
    </div>
    <p id="e5-s4-s" class="sub">Protect your 5-minute break so working memory actually resets before your next block.</p>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#root", { opacity: 0 }, { opacity: 1, duration: 0.5 }, 0)
      .fromTo("#e5-s4-k", { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.5 }, 0.2)
      .fromTo("#e5-s4-t", { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.85 }, 0.6)
      .fromTo("#e5-s4-p > div", { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.6, stagger: 0.16 }, ${at(3, 0.30)})
      .fromTo("#e5-s4-s", { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.8 }, ${at(3, 0.48)})
      .to("#root", { opacity: 0, duration: 0.55 }, ${fade(3)});
    window.__timelines = window.__timelines || {};
    window.__timelines["s4_habit_5"] = tl;
  </script>
</template>`,

    's5_outro.html': `<template>
  <style>
    #root { width: 1920px; height: 1080px; padding: 130px 150px 195px 150px; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; gap: 30px; color: var(--ink); font-family: var(--font-sans); }
    .pill { padding: 14px 32px; border-radius: 999px; border: 1px solid var(--accent); font-family: var(--font-mono); font-size: 22px; color: var(--accent); letter-spacing: 0.16em; }
    .title { font-family: var(--font-display); font-size: 72px; max-width: 1140px; line-height: 1.12; }
    .sub { font-family: var(--font-mono); font-size: 24px; letter-spacing: 0.16em; color: var(--muted); }
  </style>
  <div id="root" data-composition-id="s5_outro" data-start="0" data-duration="${d(4)}" data-width="1920" data-height="1080">
    <div id="e5-s5-p" class="pill">ONE BLOCK AT A TIME · 25/5 &amp; 50/10</div>
    <h2 id="e5-s5-t" class="title">Cleaner boundaries around your attention.</h2>
    <p id="e5-s5-s" class="sub">SAVE A POMODORO SESSION ON THE ORDINARY</p>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#root", { opacity: 0 }, { opacity: 1, duration: 0.5 }, 0)
      .fromTo("#e5-s5-p", { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.7 }, 0.3)
      .fromTo("#e5-s5-t", { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.85 }, 0.9)
      .fromTo("#e5-s5-s", { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.8 }, ${at(4, 0.36)})
      .to("#root", { opacity: 0, duration: 0.6 }, ${fade(4)});
    window.__timelines = window.__timelines || {};
    window.__timelines["s5_outro"] = tl;
  </script>
</template>`,
  };
}

for (const [epId, theme] of Object.entries(THEMES)) {
  const epDir = path.join(ROOT, epId);
  const timingsPath = path.join(epDir, 'assets', 'audio', 'timings.json');
  const timings = JSON.parse(fs.readFileSync(timingsPath, 'utf8'));

  fs.writeFileSync(path.join(epDir, 'index.html'), buildIndexHtml(epId, theme, timings), 'utf8');
  const comps = buildCompositions(epId, timings);
  for (const [filename, html] of Object.entries(comps)) {
    fs.writeFileSync(path.join(epDir, 'compositions', filename), html, 'utf8');
  }
  console.log(`[${epId}] Upgraded index.html + ${Object.keys(comps).length} compositions (total=${timings.totalDuration}s, captions=${timings.captions.length})`);
}
