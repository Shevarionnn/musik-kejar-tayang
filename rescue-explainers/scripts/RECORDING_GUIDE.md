# Panduan Rekaman Suara HP / Mic — The Ordinary

Naskah sudah dirancang pendek (~250–290 kata, ~2 menit/video) dengan kalimat Inggris ringan supaya enak dibaca tanpa keseleo lidah.

## 1. Persiapan Tempat & HP
- **Ruangan:** Pilih kamar yang banyak kain (kasur, gorden, lemari baju terbuka) supaya gema ruangan hilang. Matikan kipas angin/AC saat rekaman 2 menit.
- **Jarak Mic:** Pegang HP **15–20 cm** agak miring di depan mulut (jangan tepat di depan bibir supaya tidak keluar bunyi letupan *P/B*).
- **Posisi:** Duduk santai atau berdiri tegak, jangan menunduk terlalu dalam ke layar.

## 2. Tempo & Cara Baca Tanda
- **Tempo:** Baca tenang dan hangat (~125–135 kata/menit), seperti sedang menjelaskan ke satu teman di malam hari. Tidak perlu gaya announcer TV.
- **`[pause]`:** Berhenti diam **1 detik penuh** (tarik napas pelan, jangan terburu-buru). Ini jadi titik potong transisi scene animasi.
- **`[beat]`:** Jeda singkat **0.4–0.5 detik** untuk memberi penekanan kalimat.
- **Salah ucap?** Tidak perlu ulang dari awal! Diam **2 detik**, lalu ulangi saja kalimat terakhirnya dengan bersih. Nanti gampang dipotong.

## 3. Penamaan & Pengumpulan File
Simpan 5 file rekaman ke folder `audio/vo/` dengan nama:
1. `ep01.m4a` (atau `.wav` / `.mp3`)
2. `ep02.m4a`
3. `ep03.m4a`
4. `ep04.m4a`
5. `ep05.m4a`

Setelah selesai, beri tahu saya atau jalankan:
```powershell
node rescue-explainers/audio-process.mjs --mode=vo
```
Script akan otomatis menghilangkan noise tipis, meratakan volume (-14 LUFS standar YouTube), dan menghitung durasi persis tiap scene.
