---
name: music-thumbnail-remake
description: Ironclad workflow and visual rules for producing YouTube music compilation thumbnails in Living Worlds. Trigger whenever creating, remaking, auditing, or fixing thumbnails for CH-A..CH-F+ via gflow CLI.
---

# Music Thumbnail Remake Skill (LOCKED)

Use this exact workflow whenever making or fixing music compilation thumbnails (`16:9`, `<2MB` JPG/PNG). Never invent experimental layouts, tiny side-blocks, dark moody filters, or multi-option spam.

## 1. Core Output Contract
- **1 Opsi Final Per Video:** Generate **hanya `1` thumbnail final** per video dengan gaya **remake kecil / enhance terarah** — dilarang membuat 2+ varian (`optA`/`optB`) kecuali user meminta eksplisit.
- **Keep What Works:** Pertahankan komposisi makro pemenang (judul besar & kontras di atas/tengah, daftar lagu BESAR & jelas mengisi sisi frame secara penuh dan mudah dibaca di layar HP).
- **Clean & Proper Tracklist:**
  - Ejaan judul lagu Indonesia/daerah **100% verbatim** sesuai audio/chapter (jangan terjemahkan ke Inggris).
  - Alignment rapi: kiri rata margin kiri, kanan rata rapi tanpa gap kosong aneh di edge kanan maupun huruf terpotong.
  - **Full-Height Tracklist Stretch (Zero Bottom Gap):** Bila audio dipotong jadi `11–13` lagu, **wajib perbesar ukuran font & jarak baris** agar daftar lagu mengisi penuh kolom kiri **dari tepi atas sampai tepi bawah** frame (dilarang menyisakan ruang hitam kosong di kiri bawah).
  - Dilarang menambah dekorasi murahan (pill kecil berlebihan, equalizer bar tempelan, kotak list super kecil).
- **Variatif & Cerah:**
  - Setiap video (`v1`, `v2`, `v3`, ...) dalam 1 channel wajib punya latar/suasana yang **berbeda & cerah kontras tinggi** (dilarang mengulang latar yang sama antar video atau bikin nuansa gelap/redup).
  - **Genre & Tema Musik Wajib Nyambung (High-CTR Aesthetic):** Desain latar, properti, pakaian, dan pencahayaan wajib **100% relevan dengan cerita & era musiknya**, natural, estetik, dan menjual untuk klik:
    - *Tembang Kenangan 80an:* Teras kayu klasik/Jawa, kebun teh pagi, danau senja, radio FM vintage, teh/kopi tubruk, pisang goreng/onde-onde, bunga melati/kamboja.
    - *Pop Nostalgia 2000an:* Tongkrongan SMA/kampus rindang, warung kopi retro, kamar belajar jendela pagi, kaset pita/CD player/earphone kabel, gitar akustik, outfit kasual denim 2000an.
    - *Lagu Malaysia / Slow Rock Melayu:* Dermaga senja berkabut tipis, jembatan kayu pantai emas, kafe pesisir hangat, potret penyanyi/subjek ekspresif natural.
    - *Top Hits Spotify 2026:* Rooftop kafe estetik modern, jendela apartemen golden hour, taman kota cerah, properti kopi artisan modern.
    - *Lagu Daerah / Dangdut Klasik:* Sawah terasering hijau, rumah adat/pendopo cerah, sungai Kalimantan/pedesaan asri, busana daerah/klasik autentik.
  - Subjek manusia/objek nyata wajib menyertakan modifier DSLR agar natural & tidak terasa AI:
    `shot on 35mm DSLR, 85mm f/1.8 lens, natural skin texture with pores and subtle imperfections, realistic hair strands, candid natural lighting, subtle film grain, super HD, zero plastic/airbrushed AI skin, zero CGI look`
- **Clean Strip Only:** Hapus watermark, ikon Spotify/TikTok, badge `4K ULTRA HD`, dan banner subscribe pihak ketiga.

## 2. Mode Eksekusi (`gflow v0.118.0` — WAJIB `--provider flow`)
- **Jalur Utama (Kredit Flow, BUKAN Gemini API):** Selalu pakai `gflow` (`--provider flow` default); **DILARANG memakai Gemini API key (`--provider gemini` / script API)** kecuali user meminta eksplisit.
```powershell
$env:GFLOW_CLI_UPDATE_CHECK='0'
$gf = 'C:\Users\SHEVARION-PC\.local\bin\gflow.exe'
```
- **Profile, Project & Jeda:** Selalu `--profile orion-media99 --provider flow --model nano3 --aspect 16:9 --project f09272ed-b612-4b26-a298-a434a02ad197` (atau project UUID aktif dari `gflow project list --profile orion-media99 --limit 1 --json`), jeda minimal **`9 detik` (`Start-Sleep -Seconds 9`)** antar request untuk menghindari Flow WAF `403`. Jika tanpa `--project` kena `UiSelectorDriftError` (`new-project button`), selalu tambahkan `--project <UUID>`. Jika sesi Flow expired, minta user jalankan `gflow auth login --profile orion-media99`.
- **Pilih Teknik Remake Sesuai Kondisi Referensi (`orig_v*.jpg`):**
  1. **Foto & Layout Asli Sudah Bagus/Variatif (contoh `CH-A`, `CH-B`):** Pakai `gflow image i2i --ref orig_v<N>.jpg` menjaga wajah asli & layout tracklist besar, bersihkan watermark + cerahkan lighting + rapikan tepi list.
  2. **BG Asli Gelap/Monoton Antar-Video (`CH-E`, `CH-F`, `CH-I`, `CH-J`) tapi Tracklist Bagus:** Pakai `gflow image i2i --ref orig_v<N>.jpg` dengan instruksi **ganti latar/subjek jadi lokasi baru yang cerah & variatif** sambil menjaga tracklist besar & merapikan alignment kanan agar tidak ada gap pinggir kanan.
- **Aturan Anti Double-Bill (`gflow --provider flow`):** Jika `--model nano3` kena `TransportTimeoutError` (`exit 9`), **DILARANG retry otomatis** — cek Project URL Flow dulu atau minta instruksi user sebelum switch model.

## 3. Wajib Audit Sebelum Selesai
Sebelum lapor selesai atau set `thumbRemade: true` di `portal/data.json`, **WAJIB buka setiap file hasil lewat `read_file`** dan cek:
1. Latar antar `v1..v3` benar-benar variatif dan cerah (tidak ada dua video pakai foto yang sama/gelap).
2. Semua judul lagu di list proper, besar, ejaan Indonesia benar, dan tepi kanan rapi tanpa gap aneh.
3. Tidak ada watermark, logo Spotify/TikTok, atau kulit plastik AI.

## 4. Aturan Judul Video Mobile-First (LOCKED)
- **Panjang Ideal `50–65` Karakter (Maks `70`):** Di layar HP, YouTube memotong judul di ~50–60 karakter. Taruh **hook emosional + genre utama** di depan agar langsung terbaca utuh tanpa terpotong `...`.
- **DILARANG Mention Durasi:** Jangan pernah tulis durasi di judul (`59 Menit`, `60 Menit`, `1 Jam`, `Full 1 Jam`, `1 Hour`).
- **Format CTR:** `[Hook Emosional/Suasana]! [Genre & Era/Tahun] — [2–3 Artis atau Judul Lagu Kunci]` (gunakan Title Case natural, bukan ALL CAPS kaku).
- **Rumus Keyword Spesifik Per Genre (LOCKED):**
  - **Tembang Kenangan 80an:** Wajib pakai `Tembang Kenangan 80an`, `Bikin Hati Adem`, `Paling Syahdu`, dan **judul lagu legendaris** (`Demi Kau & Buah Hati`, `Kucari Jalan Terbaik`, `Layu Sebelum Berkembang`). Hindari slang anak muda (`Terenak`).
  - **Lagu Malaysia:** Pakai **`Lagu Malaysia Terbaik 2026`**, **`Slow Rock Melayu`**, **`Menyayat Hati`**, **`Patah Hati`** (hindari kata terlalu kasual seperti `Sedih Banget!` / `Bikin Mewek!`).
  - **Pop Nostalgia 2000an:** Pakai **`Pop Nostalgia 2000an`** / **`Nostalgia Masa SMA`** / **`Lagu Kenangan 2000an`** + nama band (`Peterpan, Dewa, Drive, Samsons, Dygta`). Jangan sebut `Pop Lawas` (identik 80an).
  - **Top Hits Spotify 2026:** Pakai **`Top Hits Spotify Indonesia 2026`** / **`Lagu Pop Indonesia 2026`** + artis viral (`Tulus, Raim Laode`).
