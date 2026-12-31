---
name: living-worlds-factory
description: Master rules, YPP anti-zonk strategy, visual isolation, upload cadence, audio/video mux guardrails, and channel naming workflow for the Living Worlds multi-channel YouTube factory (CH-A..CH-J+). Always read before producing videos, creating/editing channels, updating portal/data.json, or advising on YPP strategy.
---

# Living Worlds Multi-Channel YPP Factory (LOCKED RULES)

## 1. Misi, Benchmark & Strategi 2 Fase
- **Target:** `4.000` jam tayang & `1.000` subscriber per channel sebelum update YPP **1 Feb 2027**.
- **Benchmark Realistis:** `10.000` views ≈ `2.xxx` jam tayang (`~12–17m` AVD) → tiap channel butuh **`15.000–20.000` views** untuk aman tembus `4.000` jam.
- **Stop Channel Baru:** Setelah `CH-I` & `CH-J` naik, **STOP bikin channel baru**; fokus dorong `3–4` pemenang menuju `15k–20k` views.
- **Strategi 2 Fase (Nama Channel + Metadata):**
  - **Fase 1 (Kejar Jam Tayang — Musik):**
    - **Nama Channel (Display Name):** WAJIB **Musik-First** sesuai genre agar CTR & subscribe tinggi (contoh: `Nostalgia 80an Adem`, `Nostalgia Pop 2000an`, `Rindu Melayu`, `Pop Hits Indonesia 2026`, `Dangdut Kenangan Klasik`). **JANGAN ubah `@handle`/username** agar URL & sync YouTube API tidak putus.
    - **Metadata & Thumbnail:** 100% SEO musik, Mobile-First CTR (`50–65` karakter, **DILARANG sebut durasi** seperti `59 Menit`/`1 Jam`), ikuti skill `music-thumbnail-remake`.
  - **Fase 2 (Menjelang Daftar YPP — Alibi 3D + Wajah Explainer):**
    - Swap Display Name ke `phase2DisplayName` (`Terapi Alam & Fokus`, `Lentera Refleksi`, `Jendela Virtual 60M`, dll.) + swap metadata ke paket Fase 2 + bersihkan audio klaim.
    - Upload **`3–5` video pendek (`1–2` menit)** HyperFrames Explainer (VO `gemini-3.8-flash-lite-tts` + grafis kustom) di posisi teratas channel sebagai "Wajah YPP" sebelum klik Daftar YPP.

## 2. Isolasi Visual Bertingkat (Anti-Zonk YPP)
- **Tahap 1 (`v1–v3` test):** Boleh cross-reuse `15` raw 3D lama (`exports/CH-A..E/raw/`, prioritas dari channel gagal/dihapus).
- **Tahap 2 (`v4+` channel pemenang `>= 200` views):** **WAJIB 100% visual 3D unik per channel pemenang** (nol bentrok antar pemenang). Render hemat pakai:
  ```powershell
  node living-worlds/render-batch.mjs --only=<world1,world2> --fps=24 --duration=3600 --bitrate=1400000
  ```
  (`~650 MB`/jam, ~5 menit/video di WebCodecs GPU). Selalu snapshot & audit visual (`living-worlds/snapshot.mjs <worlds>` + `read_file`) sebelum render 60 menit.

## 3. Cut-Loss Cepat, Jadwal & Keamanan Akun
- **Checkpoint `v3–v4` (Maks `v5`):** Evaluasi `3–5` hari setelah `v3` tayang:
  - `>= 200` views atau `>= 1.000` impresi → **Lanjut gas (`v4+`)**.
  - `30–199` views → **Tes terakhir (`v4–v5`)** ganti judul/thumbnail.
  - `0–20` views & `< 200` impresi setelah `5–7` hari → **Cut-loss**.
- **Hapus 1 Channel Aman (Anti-Chain Takedown):**
  - Maksimal `2–3` channel aktif per Gmail.
  - Hapus **HANYA** lewat `YouTube Studio -> Setelan -> Channel -> Setelan Lanjutan -> Hapus konten YouTube`.
  - **DILARANG KERAS** hapus lewat `Google Account -> Hapus layanan YouTube`.
- **Jadwal Rilis:** Jeda **`2–4` hari** antar rilis Public per channel, stagger **`+1` hari** antar channel, jam prime **`17:30–20:00 WIB`**. Wajib upload **`Unlisted`** dulu cek klaim sebelum set `Scheduled`/`Public`.

## 4. Guardrail Produksi Audio, Video & Tooling (WAJIB)
- **DILARANG `hflip`:** Jangan pernah pakai `-vf hflip` pada raw 3D MP4 karena teks HUD (`pomodoro`/`reading`/`zen_timer`/jam) ikut terbalik!
- **BLACKLIST Copyright Strike:**
  - **Lagu terlarang:** **`Negoro Angin`** — wajib filter/potong keluar sebelum mux & hapus dari tracklist.
  - **Channel terlarang:** **`@SUHUAkustik`** (`rangerganas112@gmail.com`) — jangan pernah pakai lagi.
- **Anti-Silent Intro Audio:** Cek `0–15s` dengan `ffmpeg -t 15 -i <audio> -af "silencedetect=noise=-45dB:d=0.3" -f null -`. Jika ada `silence_start: 0` (`>= 0.3s`), wajib potong `-ss <silence_end>` + `afade=t=in:st=0:d=0.35,afade=t=out:st=<dur-3>:d=3`. Potong di jeda antar lagu agar lagu terakhir tidak terpotong di tengah.
- **Mux Hemat & Cepat:**
  - Jika raw 3D sudah `~650 MB` (`--bitrate=1400000`), gunakan `-c:v copy` (nol double-compression, hasil `~650–700 MB`).
  - Jika raw 3D lama `~1.8 GB`, gunakan NVENC small export: `-c:v h264_nvenc -preset p4 -rc vbr -cq 28 -b:v 1100k -maxrate 1600k -bufsize 3200k`.
  - Wajib `ffprobe` & ekstrak 1 frame (`t=30s`) + cek via `read_file` untuk memastikan HUD tidak terbalik.
- **Asset & Thumbnail Engine:**
  - **WAJIB pakai `gflow` (`--provider flow --model nano3 --project f09272ed-b612-4b26-a298-a434a02ad197`, kredit Flow, `C:\Users\SHEVARION-PC\.local\bin\gflow.exe --profile orion-media99`)** sebagai jalur utama; **DILARANG pakai Gemini API key (`--provider gemini` / `generate-nano-assets.py`)** kecuali user meminta eksplisit. Pakai `--project <existing_uuid>` dari `gflow project list` untuk melewati `UiSelectorDriftError` pada tombol `new-project`.
  - Jika sesi Flow kedaluwarsa (`Signed in to Google, but not to the Flow app`), minta user jalankan `gflow auth login --profile orion-media99`.
  - Selalu terapkan aturan `music-thumbnail-remake`: `1` opsi remake cerah variatif per video, tracklist verbatim, visual/properti natural estetik **sesuai genre & tema lagu** (DSLR `35mm 85mm f/1.8`) untuk CTR tinggi, audit via `read_file`.
- **Portal & Keamanan Data:**
  - Jangan tulis `portal/data.json` lewat PowerShell `ConvertTo-Json` (merusak UTF-8); wajib pakai Node UTF-8 (`JSON.stringify`) atau `edit_file`.
  - Jangan pernah cetak isi mentah `portal/.yt_api_key` atau `portal/.gemini_api_key`.
  - Folder dilindungi (jangan hapus): `living-worlds/_locked_v1/`, `V04-cozy-room/`, `V02-night-street/`.
