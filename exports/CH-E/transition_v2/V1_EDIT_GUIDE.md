# Panduan Cepat Edit V1 (BTS Anchor) — CH-E

Supaya malam ini begitu selesai rekam langsung cepat jadi:

## 1. File Siap Tarik ke Editor
| Aset | Path |
|---|---|
| Teleprompter (buka di browser/HP) | `exports/CH-E/transition_v2/TELEPROMPTER_V1.html` |
| Montage 6 Dunia 3D (36s, crossfade, HUD normal) | `exports/CH-E/bts_proof/broll_clips/00_ALL_6_WORLDS_MONTAGE_36s.mp4` |
| Klip B-roll satuan (12s masing-masing) | `exports/CH-E/bts_proof/broll_clips/01..06_*.mp4` |
| Still PNG HD (untuk Thumbnail/Slide) | `exports/CH-E/bts_proof/broll_stills/01..06_*.png` |
| Musik Latar V1 + Angin Tipis (pre-mix `2:59.6`) | `exports/CH-E/transition_v2/audio_lyria/v1_bts_bed_plus_wind_mix.m4a` |
| Musik Latar V1 murni (Lyria 4 *Studio Calm*) | `exports/CH-E/transition_v2/audio_lyria/v1_bts_bed_lyria4.mp3` |
| Ambience Cadangan (2m loop) | `exports/CH-E/transition_v2/foley/soft_rain_bed_2m.m4a` & `gentle_wind_bed_2m.m4a` |
| Teks Upload Copy-Paste | `exports/CH-E/transition_v2/V1_UPLOAD_READY.txt` |

## 2. Target Level Audio (Agar Suara Asli Dominan & Adem)
- **Suara asli facecam:** `-14` s.d. `-16 LUFS` (kompresor ringan, jangan *AI denoise* agresif!).
- **Musik latar (`v1_bts_bed_plus_wind_mix.m4a`):**
  - Saat bicara → **`-20` s.d. `-24 dB`**
  - Saat jeda demo audio (`05:25 – 05:40`) → naik pelan ke **`-8` s.d. `-10 dB`**
- **Export akhir:** `1920x1080`, `24` atau `30 fps`, H.264, Audio AAC `48 kHz 192 kbps`.

## 3. Susunan Timeline Cepat (`~6–7 menit`)
1. `00:00 – 00:40`: Facecam full (taruh teks judul kecil muncul 3 detik saja di awal).
2. `00:40 – 02:15`: `00_ALL_6_WORLDS_MONTAGE_36s.mp4` + screen-record `living-worlds/worlds-3d.js` + suara facecam.
3. `02:15 – 04:15`: Screen-record **Astra 6.3 medium** + **PiP facecam** di sudut bawah.
4. `04:15 – 05:50`: Screen-record timeline audio + **10–15s full-screen demo** `v1_bts_bed_plus_wind_mix.m4a`.
5. `05:50 – 07:10`: Facecam full (ajakan komentar & subscribe + **End Screen**).

> **Arsip bukti:** Setelah export selesai, salin file mentah screen-record + project file editor ke `exports/CH-E/bts_proof/screen_records/` & `project_files/`.
