# Peramalan Permintaan Listrik Harian Victoria

Presentasi web interaktif 10 slide untuk Tugas Besar Analisis Deret Waktu, Kelompok 4 S1 Sains Data, Telkom University Surabaya (2026). Studi membandingkan delapan implementasi model pada horizon 14 dan 90 hari.

[Buka presentasi interaktif](https://cornelish09.github.io/Peramalan-Permintaan-Listrik-Harian-Victoria-Australia/)

## Menjalankan secara lokal

1. Jalankan `npm ci`.
2. Jalankan `npm run dev`.
3. Buka alamat yang tampil di terminal. Gunakan panah kiri dan kanan untuk berpindah slide.

`npm test` menguji integritas data yang dipakai aplikasi. `npm run build` menghasilkan situs statis di `dist/`. GitHub Pages menyajikan build yang disimpan di `docs/`, dengan berkas `.nojekyll` di folder tersebut.

Audit dan sumber penelitian dicatat di [qa/source-audit.md](qa/source-audit.md). Data yang dipakai aplikasi ada di [public/data](public/data). Skrip reproduksi dan audit independen menggunakan CSV dan notebook asli dari arsip penelitian kelompok.
