import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_PATH = path.join(__dirname, 'data.json');
const YT_KEY_PATH = path.join(__dirname, '.yt_api_key');
const HTML_PATH = path.join(__dirname, 'index.html');
const PORT = Number(process.env.PORT || 3333);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

function readData() {
  return JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
}

function writeData(data) {
  const tmp = `${DATA_PATH}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, DATA_PATH);
}

function resolveSafe(relPath) {
  if (!relPath || typeof relPath !== 'string' || relPath.includes('..')) return null;
  const abs = path.resolve(ROOT, relPath);
  if (abs !== ROOT && !abs.startsWith(ROOT + path.sep)) return null;
  return abs;
}

function fileSizeMB(relPath) {
  const abs = resolveSafe(relPath);
  if (!abs || !fs.existsSync(abs)) return null;
  const st = fs.statSync(abs);
  return Number((st.size / (1024 * 1024)).toFixed(1));
}

function fileExists(relPath) {
  const abs = resolveSafe(relPath);
  return Boolean(abs && fs.existsSync(abs));
}

function augmentState(data) {
  return {
    ...data,
    channels: (data.channels || []).map((ch) => ({
      ...ch,
      channelKit: {
        ...(ch.channelKit || {}),
        profileExists: fileExists(ch.channelKit?.profilePath),
      },
      videos: (ch.videos || []).map((v) => ({
        ...v,
        disk: {
          rawSizeMB: fileSizeMB(v.rawPath),
          finalSizeMB: fileSizeMB(v.finalPath),
          audioExists: fileExists(v.audioPath),
          origThumbExists: fileExists(v.origThumbPath),
          remadeThumbExists: fileExists(v.remadeThumbPath),
        },
      })),
    })),
  };
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 5 * 1024 * 1024) reject(new Error('Body too large'));
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (e) {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function readYtKey() {
  if (process.env.YOUTUBE_API_KEY) return process.env.YOUTUBE_API_KEY.trim();
  try {
    return fs.existsSync(YT_KEY_PATH) ? fs.readFileSync(YT_KEY_PATH, 'utf8').trim() : '';
  } catch { return ''; }
}

function writeYtKey(key) {
  const clean = String(key || '').trim();
  if (!clean) {
    if (fs.existsSync(YT_KEY_PATH)) fs.unlinkSync(YT_KEY_PATH);
    return;
  }
  fs.writeFileSync(YT_KEY_PATH, clean, 'utf8');
}

async function ytGet(endpoint, params) {
  const url = new URL(`https://www.googleapis.com/youtube/v3/${endpoint}`);
  Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== '') url.searchParams.set(k, String(v)); });
  const r = await fetch(url);
  const j = await r.json();
  if (!r.ok) {
    const msg = j?.error?.message || `YouTube API HTTP ${r.status}`;
    const err = new Error(msg);
    err.statusCode = r.status;
    throw err;
  }
  return j;
}

const normTitle = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

async function syncYouTubeChannel(ch, key, today) {
  if (!ch.accountId && !ch.youtubeChannelId) {
    return { status: 'skipped', reason: 'Belum ditautkan ke akun Gmail' };
  }
  const handle = String(ch.youtubeHandle || ch.channelKit?.handle || '').trim();
  const q = ch.youtubeChannelId
    ? { part: 'snippet,statistics,contentDetails', id: ch.youtubeChannelId, key }
    : (handle && !handle.includes(' ')
      ? { part: 'snippet,statistics,contentDetails', forHandle: handle.startsWith('@') ? handle : `@${handle}`, key }
      : null);
  if (!q) return { status: 'skipped', reason: 'Handle/@UC kosong' };

  const cRes = await ytGet('channels', q);
  const item = cRes.items?.[0];
  if (!item) return { status: 'skipped', reason: `Channel ${handle || ch.youtubeChannelId} tidak ditemukan` };

  ch.youtubeChannelId = item.id;
  if (item.snippet?.customUrl && !String(ch.youtubeHandle || '').includes('@')) {
    ch.youtubeHandle = item.snippet.customUrl;
  }
  const chViews = Number(item.statistics?.viewCount || 0);
  const chSubs = Number(item.statistics?.subscriberCount || 0);
  let liveViews = chViews;
  ch.metrics = { ...(ch.metrics || {}), views: liveViews, subs: chSubs, lastUpdated: today };

  const uploadsId = item.contentDetails?.relatedPlaylists?.uploads;
  let matchedVideos = 0;
  if (uploadsId) {
    let pRes = null;
    try {
      pRes = await ytGet('playlistItems', { part: 'snippet,contentDetails', playlistId: uploadsId, maxResults: 25, key });
    } catch (e) {
      if (e.statusCode !== 404) throw e;
    }
    const ids = (pRes?.items || []).map((x) => x.contentDetails?.videoId).filter(Boolean);
    if (ids.length) {
      const vRes = await ytGet('videos', { part: 'snippet,statistics', id: ids.join(','), key });
      const ytVideos = vRes.items || [];
      // YouTube channel viewCount lags 12-24h behind per-video viewCount; take the fresher higher sum.
      const sumVideoViews = ytVideos.reduce((s, yv) => s + Number(yv.statistics?.viewCount || 0), 0);
      liveViews = Math.max(chViews, sumVideoViews);
      ch.metrics.views = liveViews;
      const usedYtIds = new Set((ch.videos || []).map((x) => x.publish?.youtubeVideoId).filter(Boolean));
      for (const lv of (ch.videos || [])) {
        const lTitle = normTitle(lv.phases?.phase1?.title || lv.metadata?.title || '').slice(0, 28);
        const match = (lv.publish?.youtubeVideoId && ytVideos.find((yv) => yv.id === lv.publish.youtubeVideoId))
          || (lTitle.length >= 8 && ytVideos.find((yv) => {
            if (usedYtIds.has(yv.id)) return false;
            const ytNorm = normTitle(yv.snippet?.title);
            return ytNorm.includes(lTitle.slice(0, 18)) || lTitle.includes(ytNorm.slice(0, 18));
          }));
        if (match) {
          usedYtIds.add(match.id);
          matchedVideos++;
          lv.status = { ...(lv.status || {}), uploaded: true };
          lv.publish = { ...(lv.publish || {}), visibility: 'Public', youtubeVideoId: match.id };
          lv.stats = {
            ...(lv.stats || {}),
            views: Number(match.statistics?.viewCount || 0),
            likes: Number(match.statistics?.likeCount || 0),
            comments: Number(match.statistics?.commentCount || 0),
          };
        }
      }
    }
  }
  return { status: 'updated', views: liveViews, subs: chSubs, matchedVideos };
}

function sendJson(res, status, payload) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

function openInExplorer(folderRel, selectRel) {
  const folderAbs = resolveSafe(folderRel || '.');
  const selectAbs = selectRel ? resolveSafe(selectRel) : null;
  if (!folderAbs) {
    const err = new Error('Path folder tidak diizinkan.');
    err.statusCode = 403;
    throw err;
  }
  const allowedBase = [
    path.resolve(ROOT, 'exports'),
    path.resolve(ROOT, 'audio'),
    path.resolve(ROOT, 'thumbnails'),
  ];
  const isAllowed =
    folderAbs === ROOT ||
    allowedBase.some((b) => folderAbs === b || folderAbs.startsWith(b + path.sep));
  if (!isAllowed) {
    const err = new Error('Folder di luar direktori aset yang diizinkan.');
    err.statusCode = 403;
    throw err;
  }
  if (!fs.existsSync(folderAbs)) {
    fs.mkdirSync(folderAbs, { recursive: true });
  }
  if (selectAbs && fs.existsSync(selectAbs)) {
    const child = spawn('explorer.exe', [`/select,"${selectAbs}"`], {
      detached: true,
      stdio: 'ignore',
      windowsVerbatimArguments: true,
      windowsHide: false,
    });
    child.unref();
    return selectAbs;
  }
  const child = spawn('explorer.exe', [folderAbs], {
    detached: true,
    stdio: 'ignore',
    windowsHide: false,
  });
  child.unref();
  return folderAbs;
}

const server = http.createServer(async (req, res) => {
  try {
    const reqUrl = new URL(req.url || '/', `http://localhost:${PORT}`);
    const pathname = decodeURIComponent(reqUrl.pathname);

    if (req.method === 'GET' && pathname === '/') {
      res.writeHead(200, { 'Content-Type': MIME['.html'] });
      fs.createReadStream(HTML_PATH).pipe(res);
      return;
    }

    if (req.method === 'GET' && pathname === '/api/state') {
      sendJson(res, 200, augmentState(readData()));
      return;
    }

    if (req.method === 'PUT' && pathname === '/api/state') {
      const body = await readJsonBody(req);
      if (!body || !Array.isArray(body.channels)) {
        sendJson(res, 400, { error: 'Payload state tidak valid.' });
        return;
      }
      const cleaned = {
        globalNotes: String(body.globalNotes || ''),
        yppGoal: body.yppGoal || { targetHoursPerChannel: 4000, targetSubsPerChannel: 1000, deadline: '2027-02-01', label: 'Feb 2027' },
        accounts: Array.isArray(body.accounts) ? body.accounts : [],
        schedulePolicy: body.schedulePolicy || {},
        dailyLogs: Array.isArray(body.dailyLogs) ? body.dailyLogs : [],
        channels: body.channels.map((ch) => {
          const { profileExists, ...kitRest } = ch.channelKit || {};
          return {
            ...ch,
            channelKit: kitRest,
            videos: (ch.videos || []).map(({ disk, ...rest }) => rest),
          };
        }),
      };
      writeData(cleaned);
      sendJson(res, 200, { ok: true, state: augmentState(cleaned) });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/open-folder') {
      const body = await readJsonBody(req);
      const opened = openInExplorer(body?.folder, body?.selectFile);
      sendJson(res, 200, { ok: true, opened });
      return;
    }

    if (req.method === 'GET' && pathname === '/api/youtube-config') {
      const key = readYtKey();
      sendJson(res, 200, {
        configured: Boolean(key),
        masked: key ? `••••${key.slice(-4)}` : '',
      });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/youtube-config') {
      const body = await readJsonBody(req);
      writeYtKey(body?.apiKey);
      const key = readYtKey();
      sendJson(res, 200, { ok: true, configured: Boolean(key), masked: key ? `••••${key.slice(-4)}` : '' });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/youtube-sync') {
      const key = readYtKey();
      if (!key) {
        sendJson(res, 400, { error: 'YouTube API Key belum diset. Klik tombol API Key dulu.' });
        return;
      }
      const body = await readJsonBody(req);
      const data = readData();
      const today = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
      const targets = body?.channelId
        ? (data.channels || []).filter((c) => c.id === body.channelId)
        : (data.channels || []);

      const results = [];
      for (const ch of targets) {
        try {
          const r = await syncYouTubeChannel(ch, key, today);
          results.push({ id: ch.id, ...r });
          if (r.status === 'updated') {
            data.dailyLogs = (data.dailyLogs || []).filter((l) => !(l.date === today && l.channelId === ch.id));
            data.dailyLogs.push({
              date: today,
              channelId: ch.id,
              watchHours: Number(ch.metrics?.watchHours || 0),
              views: r.views,
              subs: r.subs,
              note: `YT API Sync (${r.matchedVideos} video Publik)`,
            });
          }
        } catch (e) {
          results.push({ id: ch.id, status: 'error', reason: e.message });
        }
      }
      writeData(data);
      sendJson(res, 200, { ok: true, results, state: augmentState(data) });
      return;
    }

    if (req.method === 'GET' && pathname.startsWith('/media/')) {
      const rel = pathname.slice('/media/'.length).replace(/\\/g, '/');
      if (rel.includes('..') || !(rel.startsWith('exports/') || rel.startsWith('thumbnails/'))) {
        sendJson(res, 403, { error: 'Forbidden media path' });
        return;
      }
      const abs = path.resolve(ROOT, rel);
      const allowedExports = path.resolve(ROOT, 'exports') + path.sep;
      const allowedThumbs = path.resolve(ROOT, 'thumbnails') + path.sep;
      if (!(abs.startsWith(allowedExports) || abs.startsWith(allowedThumbs))) {
        sendJson(res, 403, { error: 'Forbidden' });
        return;
      }
      if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) {
        sendJson(res, 404, { error: 'Media not found' });
        return;
      }
      const ext = path.extname(abs).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME[ext] || 'application/octet-stream',
        'Cache-Control': 'no-store',
      });
      fs.createReadStream(abs).pipe(res);
      return;
    }

    sendJson(res, 404, { error: 'Not found' });
  } catch (err) {
    sendJson(res, err.statusCode || 500, { error: err.message || 'Server error' });
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Living Worlds Portal running at http://127.0.0.1:${PORT}`);
});
