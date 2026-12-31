# Panduan Migrasi & Handoff ke PC Rumah

Dokumen ini mengunci seluruh proyek **Three.js 60-Minute Visual Pomodoro (`V01`–`V04`)** agar siap langsung dilanjutkan di PC rumah tanpa kehilangan konteks.

---

## 1. Isi Folder Proyek (Semua Sudah Rapi & Terkunci)
- `README_MIGRASI.md` — Panduan migrasi & cara jalankan di PC rumah (file ini).
- `PROJECT_MEMORY.md` — Lock arsitektur, strategi YPP, spek mesin, dan alur reusable HUD.
- `VISUALS.md` — Katalog tracking `V01`–`V04` + **Judul & Deskripsi YouTube bahasa Inggris** siap copy-paste.
- `shared-hud/pomodoro-overlay.js` — Modul HUD Pomodoro reusable (untuk bikin `V05`–`V24` cepat).
- `V01-ocean/` — **CH-01 · V01** Endless Ocean Horizon (`WaterThreeJS`, MIT) — **LOCKED & VERIFIED**
- `V02-night-street/` — **CH-01 · V02** Golden Hour City Street (`night-street`, MIT) — **LOCKED & VERIFIED**
- `V03-rainy-alley/` — **CH-02 · V03** Rainy Neon Alley WebGPU (`threejs-conference`, MIT) — **LOCKED & VERIFIED**
- `V04-cozy-room/` — **CH-02 · V04** Cozy 3D Study Room (`anuj-room-folio`, MIT) — **LOCKED & VERIFIED**
- `_archive-mvp/` — Arsip prototipe awal (boleh tidak dicopy jika mau hemat ruang).
- `sample-inspirasi.mp4` — Video referensi awal dari X.

---

## 2. Cara Copy ke PC Rumah
Kamu punya 2 pilihan:
1. **Copy langsung seluruh folder** (termasuk `node_modules`): langsung bisa dijalankan tanpa internet/install ulang, tapi ukuran folder lebih besar dan banyak file kecil.
2. **Copy ringan (Disarankan jika lewat flashdisk/Google Drive):** Copy semua folder **kecuali** folder `node_modules` dan `.next` di dalam `V01`–`V04`. Setelah sampai di PC rumah, buka PowerShell di root folder proyek lalu jalankan 1 perintah ini untuk install ulang semua dependensi:

```powershell
foreach ($d in @('V01-ocean','V02-night-street','V03-rainy-alley','V04-cozy-room')) {
  Push-Location $d; npm install --no-audit --no-fund; Pop-Location
}
```

---

## 3. Prasyarat di PC Rumah
- **Node.js** versi `20+` (proyek ini diuji di `v26.4.0`).
- **Browser Chrome / Edge terbaru** dengan *Hardware Acceleration* aktif (dibutuhkan untuk WebGL & WebGPU di `V03`).
- **OBS Studio** (jika rekam real-time 60 menit) atau **FFmpeg** (jika nanti lanjut bikin script auto-render MP4).

---

## 4. Cara Menjalankan Preview `V01`–`V04` di PC Rumah
Jalankan di PowerShell (masing-masing di tab/terminal terpisah, atau satu per satu sesuai yang mau direkam):

| ID | Channel | Perintah di PowerShell | URL Preview |
|---|---|---|---|
| **V01** | CH-01 | `cd V01-ocean; npx vite --host 127.0.0.1 --port 4174` | `http://127.0.0.1:4174/` |
| **V02** | CH-01 | `cd V02-night-street; npx next dev -H 127.0.0.1 -p 4175` | `http://127.0.0.1:4175/` |
| **V03** | CH-02 | `cd V03-rainy-alley; npx vite --host 127.0.0.1 --port 4176` | `http://127.0.0.1:4176/` |
| **V04** | CH-02 | `cd V04-cozy-room; npx vite --host 127.0.0.1 --port 4177` | `http://127.0.0.1:4177/` |

### Kontrol & Mode Bersih Rekam
- **`H`** atau tambah **`?clean=1`** di akhir URL → sembunyikan bar kontrol bawah (siap rekam fullscreen).
- **`Space`** → Play / Pause timer.
- **`G`** (khusus `V01-ocean`) → buka/tutup panel setting ombak & awan.
- **Catatan `V03` & `V04`:** Ada tombol klik masuk (`ENTER` di `V03`, `Enter with audio` di `V04`) sebelum scene 3D tampil penuh.

---

## 5. Prompt Siap Paste untuk Lanjut dengan AI di PC Rumah
Saat membuka folder ini di Antigravity / AI di PC rumah, cukup kirim prompt ini:

```text
Baca README_MIGRASI.md, PROJECT_MEMORY.md, dan VISUALS.md di root folder ini dulu agar paham seluruh konteks proyek V01-V04 yang sudah terkunci. Setelah itu beri tahu statusnya dan kita lanjut ke tahap berikutnya.
```

---

## 6. Todo Lanjutan di PC Rumah
1. Review visual `V02`–`V04` di monitor rumah.
2. *(Opsional poles kecil)* Sembunyikan HUD bawaan *walk mode* di `V03` (`VITALS / WALK MODE`) dan aktifkan auto-transisi siang→malam di `V04`.
3. Pilih jalur ekspor MP4 60 menit:
   - **Cepat & langsung:** Rekam fullscreen pakai OBS (`?clean=1`, 1080p 30fps).
   - **Otomatis background:** Minta AI di rumah buat script Playwright + FFmpeg (`h264_nvenc`) memanggil `window.renderAt(t)`.
4. Saat upload ke YouTube, copy judul & deskripsi + chapter timestamps dari `VISUALS.md`, lalu ganti ke audio 1 jam dari **YouTube Audio Library** sebelum pengajuan YPP.
