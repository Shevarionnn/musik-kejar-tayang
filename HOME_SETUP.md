# Panduan Lanjut di PC Rumah — `musik-kejar-tayang`

Semua file penting proyek **Musik Kejar Tayang** (portal, engine 3D, skill rules, `portal/data.json`, naskah, teleprompter, B-roll 3D `CH-E`, 3 track **Google Lyria 4**, ambience bed, dan thumbnail **Fase 2**) sudah disentralisasi di repository **PRIVATE** GitHub: `https://github.com/Shevarionnn/musik-kejar-tayang`.

> **Penting:** File rahasia (`portal/.yt_api_key`, `portal/.gemini_api_key`) dan video raw/final berukuran GB **sengaja tidak di-push** ke GitHub demi keamanan & kecepatan clone.

---

## 1. Setup Pertama di PC Rumah
Jalankan di PowerShell:

```powershell
git clone https://github.com/Shevarionnn/musik-kejar-tayang.git
cd musik-kejar-tayang
```

## 2. Pasang Ulang API Key Secara Manual (Hanya Sekali)
Buat dua file ini secara lokal (keduanya sudah masuk `.gitignore`, aman tidak akan ikut ter-commit):
- `portal/.yt_api_key` — isi dengan YouTube Data API v3 key (tanpa spasi/baris baru berlebih).
- `portal/.gemini_api_key` — isi dengan Gemini API key (hanya jika ingin generate ulang `lyria-4`).

*(Jika tidak dipasang dulu pun, portal lokal tetap bisa jalan penuh dan semua aset `CH-E` transisi sudah siap pakai.)*

## 3. Jalankan Portal Lokal
- Klik dua kali `START-PORTAL.bat`, atau jalankan:
  ```powershell
  node portal/server.mjs
  ```
- Buka `http://127.0.0.1:3333`

## 4. Semua Aset Transisi `CH-E` yang Ikut di GitHub
| Aset | Path |
|---|---|
| Rencana Transisi 2 Minggu (4 video) | `exports/CH-E/TRANSITION_PLAN_2W.md` |
| Naskah V1 + Brief Astra 6.3 & Lyria 4 | `exports/CH-E/V1_BTS_SCRIPT_AND_BRIEFS.md` |
| Paket Swap Metadata Fase 2 | `exports/CH-E/PHASE2_SWAP_PACK.md` |
| Teleprompter Lokal (buka di browser/HP) | `exports/CH-E/transition_v2/TELEPROMPTER_V1.html` |
| Panduan Edit V1 | `exports/CH-E/transition_v2/V1_EDIT_GUIDE.md` |
| Teks Copy-Paste Upload V1 | `exports/CH-E/transition_v2/V1_UPLOAD_READY.txt` |
| Montage 6 Dunia 3D (36s) | `exports/CH-E/bts_proof/broll_clips/00_ALL_6_WORLDS_MONTAGE_36s.mp4` |
| Klip B-roll Satuan (12s × 6) + Stills PNG | `exports/CH-E/bts_proof/broll_clips/` & `broll_stills/` |
| Track Musik **Lyria 4** (V1–V3) + Mix V1 | `exports/CH-E/transition_v2/audio_lyria/` |
| Ambience Bed Cadangan (Hujan/Angin) | `exports/CH-E/transition_v2/foley/` |
| Thumbnail Fase 2 (`v1`–`v3`, `v5`–`v6`) | `exports/CH-E/thumbs/phase2_v*.jpg` |
| Manifest Bukti Lyria 4 | `exports/CH-E/bts_proof/lyria4_manifest.json` |

## 5. Prasyarat Opsional di PC Rumah
- **Node.js `20+`** (untuk `portal/server.mjs` & script utilitas).
- **FFmpeg** (jika ingin bantu potong/mix audio atau montage dari CLI).
- **Git** (untuk `git pull` / `git commit` / `git push` supaya PC kantor & PC rumah selalu sinkron).

## 6. Rutinitas Sinkronisasi Kantor ↔ Rumah
Sebelum pindah PC:
```powershell
git status
git add -A
git commit -m "chore: sync progress"
git push
```
Saat mulai di PC lain:
```powershell
git pull
```

## 7. Prompt Siap Paste di T3 Code / Antigravity di Rumah
```text
Lanjutkan proyek Living Worlds Multi-Channel YouTube Factory di folder ini.
Baca HANDOVER.md, .agents/skills/living-worlds-factory/SKILL.md, dan exports/CH-E/TRANSITION_PLAN_2W.md sebagai sumber kebenaran.
Jangan pernah cetak isi portal/.yt_api_key atau portal/.gemini_api_key.
Cek status terbaru CH-E (transisi 2 minggu: V1 BTS Anchor + V2-V4 orisinal) dan bantu langkah berikutnya.
```

## 8. Catatan Repo Lama `V01`–`V04`
Empat folder upstream lama (`V01-ocean`, `V02-night-street`, `V03-rainy-alley`, `V04-cozy-room`) sengaja tidak di-nest ke GitHub agar repo tetap ringan. Patch perubahan lokal & `pomodoro-overlay.js` masing-masing sudah diamankan di `docs/subrepo-patches/`.
