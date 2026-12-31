# Channel Rescue Kit — Pengajuan YPP ke-3 (The Ordinary)

> **Batas Waktu Kritis:** 2 video lama kamu diupload **14 & 19 Desember 2025**. Jam tayangnya mulai kedaluwarsa (batas 365 hari) pada **14–19 Desember 2026**. Pastikan seluruh langkah di bawah beres dan pengajuan ke-3 dikirim **sebelum 14 Desember 2026**.

---

## Checklist Wajib Sebelum Klik "Ajukan Ulang"

1. **Aktifkan Ulang Langkah 2 (AdSense) di YouTube Studio:**
   - Di tab *Penghasilan*, klik **Mulai** pada **Langkah 2: Daftar ke AdSense untuk YouTube** (email 29 Okt menunjukkan `pub-3403594053479719` dinonaktifkan karena tidak ada aktivitas).
2. **Bersihkan Shorts / Video Pemicu Dismonetisasi:**
   - Cek tab **Shorts** dan filter visibilitas **Tidak Publik / Pribadi**. Jika masih ada Short atau video re-upload penyebab dismonetisasi awal, **hapus permanen**.
3. **JANGAN Hapus 2 Video Lama (`Cafe e leitura` & `Music relaxing`):**
   - Keduanya menopang ~25 ribu views / 4.000 jam tayang. Cukup **perbaiki judul, deskripsi, dan thumbnail-nya** (template ada di bawah).
4. **Upload 3–4 Video Baru yang Jelas Original & Kaya Konteks:**
   - Render `V01`–`V04` pakai `render-video.mjs`, isi audio dari **YouTube Audio Library**, lalu upload sebagai video publik baru.
   - **Bonus Penguat (Sangat Disarankan):** Upload **1 video pendek (3–5 menit)** dengan suara asli/screen recording atau teks panduan fokus (misal: *"How I Use Visual Pomodoro to Study 1 Hour Without Distractions"*) agar reviewer melihat ada kreator nyata di balik channel.

---

## Bagian A: Perbaikan Metadata 2 Video Lama (Tanpa Menghapus Video)

### 1. Video `Cafe e leitura` (14/19 Des 2025 · 1:09:07)
- **Judul Baru:**
  `1 Hour Rainy Garden Ambience & Cafe Music — Relaxing Study & Reading Soundscape`
- **Deskripsi Baru:**
  ```text
  One full hour of natural tropical rain ambience recorded outdoors, paired with gentle cafe instrumental music for reading, studying, and deep focus.

  Chapters:
  00:00 Rainy Garden Ambience Begins
  20:00 Mid-Session Deep Focus
  45:00 Evening Calm & Reading Flow

  Audio: Licensed background music from YouTube Audio Library.
  Visuals: Original handheld/static rain footage recorded on December 19, 2025.
  ```
- **Teks Thumbnail Baru (ganti screenshot teks tanggal merah):**
  `1 HOUR RAIN & CAFE` / `Study • Reading • Relax`

### 2. Video `Music relaxing` (14 Des 2025 · 1:00:58)
- **Judul Baru:**
  `60 Min Calm Rain Soundscape & Soft Instrumental — Stress Relief & Sleep`
- **Deskripsi Baru:**
  ```text
  A calm 60-minute rain soundscape blended with soft relaxing instrumental music to help you unwind, sleep, or work peacefully.

  Chapters:
  00:00 Gentle Rain Soundscape
  30:00 Deep Relaxation & Unwind

  Audio: Licensed instrumental track from YouTube Audio Library.
  ```
- **Teks Thumbnail Baru:**
  `60 MIN RAIN` / `Calm & Sleep`

---

## Bagian B: Cara Render Video Baru (`V01`–`V04`) Jadi MP4 Siap Upload

Jalankan di PowerShell dari root folder `Three JS Video`:

```powershell
# Contoh render 15 menit (900 detik) untuk tes cepat atau upload video baru:
node render-video.mjs --v=V01 --duration=900
node render-video.mjs --v=V02 --duration=900
node render-video.mjs --v=V03 --duration=900
node render-video.mjs --v=V04 --duration=900

# Untuk durasi penuh 60 menit (3600 detik):
node render-video.mjs --v=V01 --duration=3600
```

Hasil MP4 tersimpan otomatis di folder `exports/` (1080p 30fps `h264_nvenc`). Setelah jadi, tinggal gabungkan dengan lagu 1 jam dari **YouTube Audio Library** di editor video (atau langsung di YouTube Studio Audio Editor / FFmpeg):

```powershell
ffmpeg -i exports\V01_3600s.mp4 -i audio_yt_library.mp3 -c:v copy -c:a aac -shortest exports\V01_FINAL_UPLOAD.mp4
```

*(Untuk Judul & Deskripsi bahasa Inggris `V01`–`V04`, langsung copy dari `VISUALS.md`.)*
