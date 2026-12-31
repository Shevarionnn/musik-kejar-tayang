// Reusable drop-in 60-minute Pomodoro HUD + Focus Prompt + Intro + Preview Bar
// Usage: import { initPomodoroOverlay } from './pomodoro-overlay.js' (or copy into any repo's src/)
export function initPomodoroOverlay(opts = {}) {
  const DURATION = opts.duration || 3600;
  const id = opts.id || 'V01';
  const title = opts.introTitle || '60-Minute Visual Pomodoro';
  const subtitle = opts.introSubtitle || `${id} • Procedural 3D (Three.js)`;
  const hudPosition = opts.hudPosition === 'right' ? 'right' : 'left';
  const accent = opts.accent || '#ffb347';
  const accentGlow = opts.accentGlow || 'rgba(255, 179, 71, 0.28)';
  const phases = opts.phases || [
    { start: 0, end: 1500, title: 'Focus Session 1', subtitle: 'Deep Work', prompt: 'Set one clear goal for the next 25 minutes', mode: 'FOCUS', simStart: 17.0, simEnd: 18.5 },
    { start: 1500, end: 1800, title: 'Short Break', subtitle: 'Reset & Breathe', prompt: 'Step away, stretch & hydrate', mode: 'BREAK', simStart: 18.5, simEnd: 19.0 },
    { start: 1800, end: 3300, title: 'Focus Session 2', subtitle: 'Deep Flow', prompt: 'Silence notifications and finish strong', mode: 'FOCUS', simStart: 19.0, simEnd: 22.0 },
    { start: 3300, end: 3600, title: 'Cool Down', subtitle: 'Session Complete', prompt: 'Great work — review and unwind', mode: 'BREAK', simStart: 22.0, simEnd: 23.0 },
  ];
  const jumpPoints = opts.jumpPoints || [
    { label: '00:00 Start', t: 120 },
    { label: '25:00 Break', t: 1600 },
    { label: '30:00 Focus 2', t: 2400 },
    { label: '55:00 Cool Down', t: 3450 },
  ];
  const onTimeChange = typeof opts.onTimeChange === 'function' ? opts.onTimeChange : () => {};

  const style = document.createElement('style');
  style.textContent = `
    #pomo-hud {
      position: fixed; top: 28px; ${hudPosition === 'right' ? 'right: 32px;' : 'left: 32px;'}
      width: 304px; padding: 16px 20px; border-radius: 14px;
      background: rgba(8, 14, 24, 0.52); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);
      border: 1px solid rgba(255, 255, 255, 0.16); box-shadow: 0 12px 32px rgba(0, 0, 0, 0.4);
      font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; color: #f4efe6;
      pointer-events: none; z-index: 9990;
    }
    #pomo-hud .top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; }
    #pomo-badge {
      font-size: 10px; font-weight: 700; letter-spacing: 0.12em; padding: 3px 8px; border-radius: 999px;
      background: ${accentGlow}; color: #fff8ee; border: 1px solid ${accent};
    }
    #pomo-badge[data-mode="BREAK"] { background: rgba(126, 200, 227, 0.22); color: #c7f0ff; border-color: rgba(126, 200, 227, 0.45); }
    #pomo-clock { font-size: 12px; font-variant-numeric: tabular-nums; color: rgba(244, 239, 230, 0.78); }
    #pomo-title { font-size: 15px; font-weight: 600; }
    #pomo-subtitle { font-size: 12px; color: rgba(244, 239, 230, 0.7); margin-bottom: 10px; }
    #pomo-timer { font-size: 38px; font-weight: 600; line-height: 1; font-variant-numeric: tabular-nums; margin-bottom: 10px; color: #fff8ee; }
    #pomo-bar { width: 100%; height: 4px; border-radius: 999px; background: rgba(255, 255, 255, 0.14); overflow: hidden; margin-bottom: 8px; }
    #pomo-fill { height: 100%; width: 0%; background: ${accent}; border-radius: 999px; }
    #pomo-prompt { font-size: 11px; color: rgba(244, 239, 230, 0.72); line-height: 1.35; }
    #pomo-intro {
      position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%);
      text-align: center; pointer-events: none; opacity: 0; z-index: 9991;
      font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
      text-shadow: 0 4px 28px rgba(0, 0, 0, 0.8);
    }
    #pomo-intro h1 { font-size: 34px; font-weight: 600; letter-spacing: 0.04em; color: #fff8ee; margin-bottom: 8px; }
    #pomo-intro p { font-size: 14px; letter-spacing: 0.16em; text-transform: uppercase; color: rgba(255, 235, 205, 0.92); }
    #pomo-controls {
      position: fixed; bottom: 16px; left: 50%; transform: translateX(-50%);
      display: flex; align-items: center; gap: 8px; padding: 8px 12px; border-radius: 12px;
      background: rgba(8, 12, 20, 0.82); backdrop-filter: blur(10px);
      border: 1px solid rgba(255, 255, 255, 0.14); font-family: 'Segoe UI', system-ui, sans-serif;
      font-size: 12px; color: #f4efe6; z-index: 9995; max-width: 96vw; overflow-x: auto;
    }
    #pomo-controls.hidden { display: none; }
    #pomo-controls button {
      background: rgba(255, 255, 255, 0.08); color: #f4efe6; border: 1px solid rgba(255, 255, 255, 0.14);
      border-radius: 7px; padding: 5px 9px; cursor: pointer; font-size: 12px; white-space: nowrap;
    }
    #pomo-controls button:hover { background: rgba(255, 255, 255, 0.18); }
    #pomo-controls button.active { background: ${accentGlow}; border-color: ${accent}; color: #fff8ee; }
    #pomo-scrubber { width: 160px; accent-color: ${accent}; cursor: pointer; }
    #pomo-readout { font-variant-numeric: tabular-nums; min-width: 82px; text-align: center; }
    #pomo-controls .div { width: 1px; height: 18px; background: rgba(255, 255, 255, 0.16); flex-shrink: 0; }
  `;
  document.head.appendChild(style);

  const root = document.createElement('div');
  root.innerHTML = `
    <div id="pomo-hud">
      <div class="top"><span id="pomo-badge" data-mode="FOCUS">FOCUS</span><span id="pomo-clock">17:00</span></div>
      <div id="pomo-title">Focus Session 1</div>
      <div id="pomo-subtitle">Deep Work</div>
      <div id="pomo-timer">25:00</div>
      <div id="pomo-bar"><div id="pomo-fill"></div></div>
      <div id="pomo-prompt"></div>
    </div>
    <div id="pomo-intro"><h1>${title}</h1><p>${subtitle}</p></div>
    <div id="pomo-controls" title="Press H to toggle controls">
      <button id="pomo-play">Pause</button>
      <input id="pomo-scrubber" type="range" min="0" max="${DURATION}" step="1" value="0" />
      <span id="pomo-readout">00:00 / 60:00</span>
      <div class="div"></div>
      <span id="pomo-jumps" style="display:flex;gap:6px;"></span>
      <div class="div"></div>
      <button data-pomo-speed="1" class="active">1x</button>
      <button data-pomo-speed="10">10x</button>
      <button data-pomo-speed="60">60x</button>
    </div>
  `;
  document.body.appendChild(root);

  const badge = document.getElementById('pomo-badge');
  const clockEl = document.getElementById('pomo-clock');
  const titleEl = document.getElementById('pomo-title');
  const subEl = document.getElementById('pomo-subtitle');
  const timerEl = document.getElementById('pomo-timer');
  const fillEl = document.getElementById('pomo-fill');
  const promptEl = document.getElementById('pomo-prompt');
  const introEl = document.getElementById('pomo-intro');
  const ctrlEl = document.getElementById('pomo-controls');
  const playBtn = document.getElementById('pomo-play');
  const scrubber = document.getElementById('pomo-scrubber');
  const readout = document.getElementById('pomo-readout');
  const jumpsWrap = document.getElementById('pomo-jumps');

  let t = 0;
  let playing = true;
  let speed = 1;
  let lastMs = performance.now();

  const fmtMMSS = (s) => {
    const n = Math.max(0, Math.floor(s));
    return `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
  };
  const fmtClock = (h) => {
    const w = ((h % 24) + 24) % 24;
    return `${String(Math.floor(w)).padStart(2, '0')}:${String(Math.floor((w % 1) * 60)).padStart(2, '0')}`;
  };

  function updateUI(sec) {
    let p = phases[phases.length - 1];
    for (const ph of phases) {
      if (sec >= ph.start && sec < ph.end) { p = ph; break; }
    }
    const prog = Math.max(0, Math.min(1, (sec - p.start) / (p.end - p.start)));
    const rem = Math.max(0, p.end - sec);
    const simH = p.simStart + (p.simEnd - p.simStart) * prog;

    badge.textContent = p.mode;
    badge.dataset.mode = p.mode;
    titleEl.textContent = p.title;
    subEl.textContent = p.subtitle;
    timerEl.textContent = fmtMMSS(rem);
    clockEl.textContent = fmtClock(simH);
    fillEl.style.width = `${(prog * 100).toFixed(2)}%`;
    promptEl.textContent = p.prompt || '';
    scrubber.value = String(Math.floor(sec));
    readout.textContent = `${fmtMMSS(sec)} / 60:00`;

    let op = 0;
    if (sec >= 0 && sec < 1.5) op = sec / 1.5;
    else if (sec >= 1.5 && sec <= 6.5) op = 1;
    else if (sec > 6.5 && sec <= 8.5) op = 1 - (sec - 6.5) / 2.0;
    introEl.style.opacity = op.toFixed(3);
  }

  function setTime(sec) {
    t = Math.max(0, Math.min(DURATION, Number(sec) || 0));
    updateUI(t);
    onTimeChange(t, t / DURATION);
  }

  window.renderAt = setTime;

  jumpPoints.forEach((jp) => {
    const b = document.createElement('button');
    b.textContent = jp.label;
    b.addEventListener('click', () => setTime(jp.t));
    jumpsWrap.appendChild(b);
  });

  if (new URLSearchParams(window.location.search).get('clean') === '1') {
    ctrlEl.classList.add('hidden');
  }
  window.addEventListener('keydown', (e) => {
    if (e.key === 'h' || e.key === 'H') ctrlEl.classList.toggle('hidden');
    else if (e.key === ' ') {
      e.preventDefault();
      playing = !playing;
      playBtn.textContent = playing ? 'Pause' : 'Play';
    }
  });
  playBtn.addEventListener('click', () => {
    playing = !playing;
    playBtn.textContent = playing ? 'Pause' : 'Play';
  });
  scrubber.addEventListener('input', (e) => setTime(Number(e.target.value)));
  root.querySelectorAll('[data-pomo-speed]').forEach((b) =>
    b.addEventListener('click', () => {
      speed = Number(b.dataset.pomoSpeed);
      root.querySelectorAll('[data-pomo-speed]').forEach((x) => x.classList.toggle('active', x === b));
    })
  );

  function loop(now) {
    const dt = Math.min(0.1, (now - lastMs) / 1000);
    lastMs = now;
    if (playing) {
      t = (t + dt * speed) % DURATION;
      updateUI(t);
      onTimeChange(t, t / DURATION);
    }
    requestAnimationFrame(loop);
  }

  setTime(0);
  requestAnimationFrame(loop);

  return { setTime };
}
