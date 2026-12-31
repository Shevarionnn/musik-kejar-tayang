# Handover Proyek — Living Worlds Multi-Channel YouTube Factory

Tanggal snapshot: **2026-12-31** (cek live YouTube API terakhir: **2026-12-30**; watch hours manual YT Studio `CH-E v1`: **`5.700j`** s.d. 28 Des).  
Target folder: `d:\_CONTENT\DRAFT KONTEN\Three JS Video`  
Repo GitHub Private: `https://github.com/Shevarionnn/musik-kejar-tayang` · Panduan lanjut di PC rumah: [HOME_SETUP.md](file:///D:/_CONTENT/DRAFT%20KONTEN/Three%20JS%20Video/HOME_SETUP.md)

---

## 1. Tujuan Utama
Dorong portofolio **10 channel** (`CH-A`..`CH-J`) melewati syarat YPP **4.000 jam tayang & 1.000 subscriber per channel** sebelum **2027-02-01**.

> **Penting:** Sebelum melakukan perubahan besar, produksi video, edit `portal/data.json`, atau memberi saran strategi YPP, WAJIB baca:
> - `.agents/skills/living-worlds-factory/SKILL.md` (aturan utama, isolasi visual, blacklist, cadence, keamanan akun)
> - `.agents/skills/music-thumbnail-remake/SKILL.md` (aturan thumbnail NB3, full-height tracklist, genre-matched DSLR)
> - `PROJECT_MEMORY.md` (catatan historis & keputusan)

---

## 2. Arsitektur & File Kunci
| Path | Fungsi |
|---|---|
| `portal/server.mjs` | Local HTTP server port `3333` (`/api/state`, `/api/youtube-sync`, `/api/youtube-config`, `/api/open-folder`, `/media/...`). Sudah diperbaiki pada 18 Des agar `liveViews = Math.max(chViews, sumVideoViews)` (anti-lag cache YouTube 12–24 jam) dan menyimpan `likes`/`comments` per video. |
| `portal/index.html` | Dashboard Creator Studio (ECharts 5, Obsidian theme, Overview + Studio + Jadwal + Emails). |
| `portal/data.json` | Database utama akun, channel, video, jadwal, metrics, dan `dailyLogs`. **JANGAN** ditulis via PowerShell `ConvertTo-Json` (merusak UTF-8); wajib Node UTF-8 (`JSON.stringify`) atau edit langsung. |
| `portal/.yt_api_key` | YouTube Data API v3 key (rahasia — **jangan pernah** cetak isi mentahnya). |
| `portal/.gemini_api_key` | Gemini API key (rahasia — **jangan pernah** cetak isi mentahnya). |
| `START-PORTAL.bat` | Launcher portal lokal (`http://127.0.0.1:3333`). |
| `living-worlds/worlds-3d.js` & `worlds.json` | Engine 3D Three.js (`15` dunia lama + `6` dunia unik baru untuk `CH-E v4–v6` & `CH-D v4–v6`). |
| `living-worlds/render-batch.mjs` & `render.mjs` | Pipeline render GPU WebCodecs H.264 (`--only=<w1,w2> --fps=24 --duration=3600 --bitrate=1400000`). |
| `living-worlds/snapshot.mjs` | Generate snapshot PNG untuk audit visual sebelum render 60 menit. |
| `exports/CH-A..CH-J/` | Aset per channel: `raw/` (3D MP4), `audio/`, `final/` (`*_FINAL.mp4`), `thumbs/` (`orig_v*.jpg`, `remade_v*.jpg`), `branding/`. |

Folder dilindungi (**DILARANG hapus**):
- `living-worlds/_locked_v1/`
- `V04-cozy-room/`
- `V02-night-street/`

---

## 3. Snapshot Akun & Channel (Per 2026-12-28)
Total portofolio: **98.659 views** (`+25.511` sejak 21 Des), **162 subs** (`+28`), **8.952,2 jam tayang real** *(angka YT Studio lama, belum termasuk lonjakan `+25.400v` `CH-E` sejak 21 Des)*.

| ID | Akun (Gmail) | Handle | Nama Fase 1 | Nama Fase 2 | Views | Subs | Watch Hours (Real) | Status Video (P/S/U) | Catatan |
|---|---|---|---|---|---:|---:|---:|:---:|---|
| **CH-E** | `acc-1` (`asillanaylaasmara@gmail.com`) | `@TerapiAlamFokus` | Nostalgia 80an Adem *(belum diganti per 30 Des)* | Terapi Alam & Fokus | **84.840** *(live 30 Des)* | **119** | **5.700j (`v1` saja s.d. 28 Des)** + est. ~5k–5,7k (`v3`) | 2/0/0 *(v1 & v3 Phase 2; 1 non-publik)* | **JUARA UTAMA.** Hanya keep **`v1` (`42.770v`, `59:04`)** & **`v3` (`42.082v`, `54:20`)** yang sudah swap judul Fase 2. Segera ganti nama channel ke `Terapi Alam & Fokus`, pastikan klaim audio beres (*Bisukan/Ganti lagu*, bukan *Penggal*), dan rilis **V1–V4 orisinal** (facecam intro/outro baru + Astra 6.3 medium + Lyria 4). |
| **CH-D** | `acc-2` (`agathanurih@gmail.com`) | `@lenterarefleksi` | Nostalgia Pop 2000an | Lentera Refleksi | 5.535 | 13 | 1.200j (s.d. 19 Des) | 6/0/0 | Melambat (`+75v` sejak 21 Des). Top: `v3` (`4.801v`), `v1` (`662v`). |
| **CH-F** | `acc-3` (`farizdermawan402@gmail.com`) | `@HarmoniSenjaID-g5u` | Pop Hits Indonesia 2026 | Harmoni Senja ID | 635 | 0 | 95,1j (s.d. 16 Des) | 3/0/0 | Melambat (`+8v`). |
| **CH-C** | `acc-2` (`agathanurih@gmail.com`) | `@jendelavirtual60m` | Rindu Melayu | Jendela Virtual 60M | 479 | 0 | 57,1j (s.d. 16 Des) | 3/0/0 | Melambat (`+10v`). Bug `youtubeVideoId` `v2` **SUDAH diperbaiki** (`VjAopYm0oE0`, `39v`). |
| **CH-A** | `acc-1` (`asillanaylaasmara@gmail.com`) | `@NadaRimbaBorneo` | Tembang Emas 70an 80an *(Pivot dari Dayak)* | Calm Forest Ambience | 30 | 0 | 0j | 3/0/0 (+3 local) | `v1–v3` Dayak masih **Public** (`12/3/15v`). **`v4–v6` FINAL siap upload**. Hati-hati karena satu Gmail (`acc-1`) dengan `CH-E`. |
| **CH-B** | `acc-3` (`farizdermawan402@gmail.com`) | `@AlunanTanahSunda-z7e` | Slow Rock 90an Klasik *(Pivot dari Sunda)* | Drift Canvas Calm | 0 | 0 | 0j | 0/0/0 (+3 local) | API `matchedVideos: 0` (kemungkinan `v1–v3` lama sudah Private/hidden). **`v4–v6` FINAL siap upload**. |
| **CH-H** | `acc-4` (`wyeeuy34567fir@gmail.com`) | `@Kenangan2000anIDss` | Golden Vinyl Lounge | Golden Vinyl Lounge | 15 | 30 | 0j | 3/0/0 | 3/3 Public, sepi (`+6v`). |
| **CH-G** | `acc-4` (`wyeeuy34567fir@gmail.com`) | `@MelodiMelayuSenja` | Melodi Melayu Senja | - | 3 | 0 | 0j | 3/0/0 | 3/3 Public, stagnan (`+0v`). |
| **CH-I** | `acc-5` (`orion.media99@gmail.com`) | `@SenandungSenja80` | Senandung Senja 80an | - | 1 | 0 | 0j | 3/0/0 | 3/3 Public, stagnan (`+1v`). |
| **CH-J** | `acc-5` (`orion.media99@gmail.com`) | `@VelvetHorizonRadios` | Dangdut Kenangan Klasik | Irama Klasik Nusantara | 2 | 0 | 0j | 3/0/0 | 3/3 Public, stagnan (`+0v`). |

---

## 4. Guardrail & Masalah Teknis yang Sudah Diketahui
1. **DILARANG `hflip`** pada raw 3D MP4 karena membalik teks HUD.
2. **Blacklist Copyright:** lagu **`Negoro Angin`** & channel **`@SUHUAkustik`**.
3. **Anti-Silent Intro Audio:** selalu cek 0–15 detik pertama (`silencedetect`), potong jika `>= 0.3s` + fade in/out.
4. **Thumbnail Engine:** default di skill adalah `gflow --provider flow --model nano3 --aspect 16:9 --profile orion-media99 --project f09272ed-b612-4b26-a298-a434a02ad197`.
   - **Known issue (per 2026-12-18):** `gflow v0.119.0 --provider flow` terkena `UiSelectorDriftError` (`charged: "no"`). **Per 2026-12-28:** update `gflow v0.124.0` tersedia (`uv tool upgrade gflow-cli`). Hanya pakai Gemini API jika user mengizinkan eksplisit.
5. **Isolasi Visual Bertingkat:** `v1–v3` test/pivot boleh reuse raw 3D lama (tanpa `hflip`); `v4+` pemenang (`>= 200` views) wajib dunia 3D unik baru.
6. **Bug `CH-C v2` SUDAH DIPERBAIKI (2026-12-28):** `CH-C v2` sekarang memakai `youtubeVideoId: "VjAopYm0oE0"` (`39v`, `1` like); total `438+39+2 = 479v` akurat.
7. **Audio mentah sisa pivot:** `exports/CH-A/audio/v4..v6_source.m4a` & `exports/CH-B/audio/v4..v6_source.m4a` masih ada di disk (~300 MB total); aman dihapus jika butuh ruang.
8. **Auto-upload YT Studio:** jangan pakai bot klik browser ke `studio.youtube.com` (risiko flag spam/CAPTCHA). Upload manual lewat tombol Copy & buka folder di tab **Studio** portal (`http://127.0.0.1:3333`).
9. **Riwayat Penting:** Channel **The Ordinary** gagal banding YPP 3× dan **sudah dihapus** user (per 2026-12-28). Jadikan pengingat: jangan ulang format faceless/AI TTS template untuk `CH-E`.

---

## 5. Status Eksekusi Transisi `CH-E` (2026-12-28 – 2027-01-11)
1. **Rencana santai 4 video (0 Shorts wajib):** [TRANSITION_PLAN_2W.md](file:///D:/_CONTENT/DRAFT%20KONTEN/Three%20JS%20Video/exports/CH-E/TRANSITION_PLAN_2W.md)
2. **Naskah V1 + prompt Astra 6.3 medium & Lyria 4:** [V1_BTS_SCRIPT_AND_BRIEFS.md](file:///D:/_CONTENT/DRAFT%20KONTEN/Three%20JS%20Video/exports/CH-E/V1_BTS_SCRIPT_AND_BRIEFS.md)
3. **Folder & aset siap pakai:**
   - `exports/CH-E/bts_proof/broll_clips/` (`6` klip B-roll 12s `-c:v copy`, bebas `hflip`) & `broll_stills/` (`6` PNG HD)
   - `exports/CH-E/transition_v2/` (`raw_facecam/`, `visual_3d/`, `audio_lyria/`, `foley/`, `final/`, `thumbs/`, `V1_UPLOAD_READY.txt`)
   - `exports/CH-E/transition_v2/foley/` (`gentle_wind_bed_2m.m4a` & `soft_rain_bed_2m.m4a` backup bebas klaim)
4. **Pending User:**
   - Pasang *pinned comment* di `CH-E v1–v4`, cek watch hours real terbaru YT Studio.
   - Rekam **V1 (Sel 29 Des)** → rilis `Unlisted` → `Public` **Rab 30 Des 18:30 WIB**.
   - Pastikan status upload **`CH-A`/`CH-B` `v4–v6`** & keputusan evaluasi **`CH-G`–`CH-J`**.
5. **Pengingat penting:** jangan pernah hapus/Private `CH-E v1–v4` sebelum konten orisinal siap menopang jam tayang & lolos checkpoint `11 Jan 2027`.
