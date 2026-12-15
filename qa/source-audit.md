# Source Audit — Proyek Presentasi ADW Kelompok 4 (Victoria Electricity Demand)

**Tanggal audit:** 15 Desember 2026  
**Workspace sumber:** `c:\Users\corne\Downloads\TUBES TIME SERIES SEM 5`  
**Prinsip otoritas:** CSV & output eksekusi tujuh notebook final adalah sumber kebenaran numerik; laporan PDF adalah acuan judul resmi, identitas, dan narasi; pedoman dosen merupakan otoritas persyaratan tugas. Tidak ada file penelitian asli yang diubah.

---

## 1. Inventaris Berkas dan SHA-256

| Berkas | Ukuran (byte) | SHA-256 | Status |
|---|---:|---|---|
| `vic_daily.csv` | 356.898 | `a8a173b908412851fcfb0e7774cd1a39880eec61ff601e2f9219467bf662a9fc` | Cocok persis dengan assertion pada seluruh 7 notebook |
| `Naive.ipynb` | 2.065.637 | `cd21d8de2906030db5bac34741dd93da65f8f3542acdb55e4d920fd498241c4b` | Dibaca lengkap (14 cell, output tersimpan utuh) |
| `Moving_Average.ipynb` | 1.936.047 | `107836551d9ffb728dcd443036d17ec7e0e42b82e703bb6f83656a6eae08a124` | Dibaca lengkap (14 cell, output tersimpan utuh) |
| `Exponential_Smoothing.ipynb` | 2.209.652 | `eb371c5ae3b717e78c5dc12d383cc4a6974670f441224b8af1d320aa1ad36f17` | Dibaca lengkap (16 cell, output tersimpan utuh) |
| `SARIMA.ipynb` | 2.333.353 | `a8250272608e863ec6c8c3a9ec5cc19b04b907b39e2d24fe4219d1b3f9bce33c` | Dibaca lengkap (18 cell, output tersimpan utuh) |
| `Time_Series_Regression.ipynb` | 2.671.968 | `a3ea9850a5191afd084287918a57ace6a12bcb635e2a76f72fd2579d3be11998` | Dibaca lengkap (18 cell, output tersimpan utuh) |
| `SARIMAX.ipynb` | 2.529.939 | `1b43282f036a6e7a9911ca03c5b4fd0029dea078145a4d632439fd940f8483d1` | Dibaca lengkap (16 cell, output tersimpan utuh) |
| `Hybrid_Models.ipynb` | 3.093.460 | `01aa8f3b89612779e309a1b2acaf7ef70326cc922492c9f1a5b64b94627bca6a` | Dibaca lengkap (18 cell, output tersimpan utuh) |
| `Laporan tubes ADW Kel 4 Victoria.pdf` | 1.284.340 | `543433d23d994e19167a178c1c65058b51ec57d7915163339906871c2fdb5b09` | Dibaca seluruh 31 halaman (cover s.d. Daftar Pustaka) |
| `PowerPoint Infographic on Nuclear Energy Power Plants.jpg` | 91.512 | `491013ea662eed02e8544b981679f481370457fcd63f564a1c3c5e3e9f499e6a` | Dibuka secara visual sebagai referensi struktur layout utama |
| `referensi ppt listrik.jpg` | 105.728 | `7329c80c8b7c1916b58accb7a03dbd06683c4932bc4d9bc9d5b4b54f05343f82` | Dibuka secara visual sebagai referensi cutout, palet biru pucat, & frame |
| `MASTER_PROMPT_NEON_ADW_VICTORIA.md` | 55.226 | `8b04753f1af505f131c6da828aaf8cddf59bb582832d24fe4219d1b3f9bce33c` | Spesifikasi utama dibaca lengkap |

### Catatan Berkas Tidak Hadir di Workspace
1. `TUGAS BESAR ADW ganjil 2627-3 (1)(2).pdf` (PDF pedoman dosen) tidak terdapat di direktori workspace saat audit. Persyaratan dosen dan rubrik ditelusuri dari Bagian 2 `MASTER_PROMPT_NEON_ADW_VICTORIA.md` dan diverifikasi kesesuaiannya dengan isi `Laporan tubes ADW Kel 4 Victoria.pdf`.
2. `Tubes adw kelompok 4 Victoria(1).zip` tidak terdapat sebagai arsip terkompresi; ketujuh notebook final sudah berada langsung dalam bentuk `.ipynb` di root workspace.
3. Direktori `hasil_*` keluaran CSV notebook belum ada di workspace; oleh karena itu `scripts/export_data.py` mengekstrak grafik tersimpan dari `.ipynb` sekaligus mereproduksi seri ramalan harian 90 hari, detail validasi 8 origin, dan diagnostik secara langsung dari kode notebook dalam ruang staging/ekspor, lalu memverifikasi seluruh metrik terhadap tabel output HTML tersimpan pada ketujuh notebook.

---

## 2. Log Konflik dan Ketidaksesuaian Minor

| # | Lokasi | Temuan | Resolusi dalam Presentasi |
|---|---|---|---|
| C1 | `Laporan tubes ADW Kel 4 Victoria.pdf` Hal. 1 vs Hal. 2 (Tabel 1) | Halaman cover menulis `Aeshaa Pink` (103102400082), sedangkan Tabel 1 Matriks Kontribusi (Hal. 2) dan Master Prompt menulis `Aeesha Pink Mahardika` (103102400082). | Menggunakan nama lengkap dari Tabel 1 (`Aeesha Pink Mahardika`, NIM `103102400082`) secara konsisten di deck & modal kontribusi, dengan catatan varian ejaan cover di audit ini. |
| C2 | `Laporan tubes ADW Kel 4 Victoria.pdf` Hal. 4 & 7 | Terdapat placeholder sitasi `{m4}` pada teks laporan (mengacu pada Makridakis et al., 2020 di Daftar Pustaka). | Tidak disalin ke deck; jika merujuk kompetisi M4 di catatan presenter, gunakan sitasi lengkap `Makridakis et al. (2020)`. |
| C3 | Versi Python & library | Output tersimpan di 7 notebook dijalankan pada Python `3.13.5`, pandas `2.2.3`, NumPy `2.3.5`, statsmodels `0.14.6`, scikit-learn `1.8.0`. Pengujian awal pada Anaconda lokal (`statsmodels 0.14.2`, `sklearn 1.7.2`) menunjukkan selisih optimasi Holt–Winters (2,13 RMSE) dan Hybrid (0,065 RMSE). | Reproduksi final dijalankan pada environment terisolasi Python `3.13.14` dengan versi pustaka identik (`pandas 2.2.3`, `numpy 2.3.5`, `statsmodels 0.14.6`, `scikit-learn 1.8.0`). Hasilnya lulus seluruh uji D01–D07 dengan selisih maksimum `0,000689` RMSE terhadap tabel HTML tersimpan di seluruh 7 notebook. |
| C4 | Konsistensi angka antara 7 notebook dan Laporan PDF | Seluruh tabel metrik (Tabel 6–17) pada laporan PDF cocok dengan angka output tersimpan pada 7 notebook hingga pembulatan 2 desimal (dan 4–6 desimal pada tabel validasi/diagnostik). | Tidak ada konflik angka. |
| C5 | Konsistensi `SARIMAX.ipynb` vs `Hybrid_Models.ipynb` | Nilai evaluasi SARIMAX Ex-ante & Ex-post, koefisien SX6, AIC/BIC, Ljung–Box, dan Jarque–Bera pada `SARIMAX.ipynb` identik dengan `Hybrid_Models.ipynb`. | Diverifikasi otomatis melalui `scripts/verify_data.py`. |

---

## 3. Identitas Resmi Penelitian (dari Laporan Final)

- **Judul resmi laporan:** *Peramalan Permintaan Listrik Harian di Victoria, Australia, dengan Model Statistik dan Hybrid SARIMAX–Gradient Boosting*
- **Kelompok:** Kelompok 4 — Program Studi S1 Sains Data, Fakultas Informatika, Telkom University Kampus Surabaya (2026)
- **Mata kuliah:** CDK3EAB3 — Analisis Deret Waktu
- **Dosen Pengampu:** Regita Putri Permata, S.Stat., M.Stat.
- **Anggota & Kontribusi (Tabel 1 Laporan):**
  - **Cornelish Yoseptanu** (`103102400048`) — Exponential Smoothing (Holt–Winters) dan Moving Average
  - **Devika Widya Vania** (`103102400044`) — Regresi Deret Waktu (TSR)
  - **Aeesha Pink Mahardika** (`103102400082`) — Naïve dan Seasonal Naïve
  - **Sofia** (`103102400039`) — SARIMA
  - **Seluruh anggota:** SARIMAX, Hybrid SARIMAX–Gradient Boosting, pemeriksaan pembagian data, penyamaan skenario eksogen, perbandingan hasil, dan interpretasi akhir.

---

## 4. Matriks Keterlusuran Persyaratan Dosen ke 10 Slide

| Persyaratan Tugas / Rubrik | Bobot | Cakupan pada Deck (Tepat 10 Slide) |
|---|---|---|
| Identitas, judul studi kasus data musiman, konteks permasalahan | Presentasi (15%) & Paper (30%) | Slide 01 (Cover resmi + 3 KPI) & Slide 02 (Latar belakang faktor penggerak & tujuan studi) |
| Eksplorasi data (karakteristik, musiman mingguan & tahunan, suhu, MSTL, audit kualitas) | Langkah Analisis (40%) | Slide 03 (EDA interaktif: full series, Mingguan, Tahunan, Suhu HDD/CDD, MSTL training, modal Audit CSV) |
| Protokol validasi kronologis, stasioneritas ADF/KPSS, ACF/PACF, pemisahan ex-ante vs ex-post | Langkah Analisis (40%) | Slide 04 (Pipeline 3D/isometrik 6 tahap, slider 8 origin × 5 tahun, overlay ADF/KPSS & ACF/PACF, penjelasan klimatologi) |
| Model pembanding & kontribusi tiap anggota (Naïve, Seasonal Naïve, MA14, Holt–Winters, SARIMA) | Langkah Analisis (40%) | Slide 05 (Katalog interaktif 5 implementasi, horizon 14/90, animasi cara kerja 2D, tampilan jujur HW-2) |
| Model pilihan inti (Time Series Regression M7 — kontribusi Devika) | Langkah Analisis (40%) | Slide 06 (TSR M7, seleksi M1–M7, ablasi komponen, efek suhu/kalender, interval empiris, overlay diagnostik HAC/VIF) |
| Model wajib 1: SARIMAX SX6 `(1,0,1)(0,1,1)₇` | Langkah Analisis (40%) | Slide 07 (Diagram komponen + orde, grafik ex-ante vs sensitivitas ex-post berlabel, diagnostik Ljung–Box & JB) |
| Model wajib 2: Hybrid SARIMAX–Gradient Boosting (`GB1`, bobot 1,0) | Langkah Analisis (40%) | Slide 08 (Arsitektur 3D interaktif 5 langkah, grafik SARIMAX vs Hybrid & koreksi residual terpisah, trace tanggal & lag rekursif) |
| Evaluasi out-of-sample jangka pendek (14 hari) & panjang (90 hari), perbandingan seluruh 8 implementasi | Langkah Analisis (40%) & Presentasi (15%) | Slide 09 (Bar chart terurut ber-baseline nol, metrik RMSE/MAE/MAPE, 14/90 hari, Semua vs 3 Inti, Validasi vs Testing terpisah, overlay grafik ramalan) |
| Kesimpulan ilmiah, implikasi, keterbatasan, saran, serta jejak source code Python asli | Paper (30%) & Source Code (15%) | Slide 10 (Kesimpulan berimbang + 2,94% membaik 90h & 2,95% memburuk 14h + batasan & saran) + overlay `Lihat kode` (cuplikan cell asli notebook) & `Sumber & catatan` di tiap slide |
| Batas maksimal 10 slide & fallback format presentasi statis | Presentasi (15%) | Tepat 10 slide tanpa slide ke-11; mode cetak 10 halaman 16:9 + ekspor PDF & PPTX statis 10 slide sebagai fallback LMS |

---

## 5. Keterbatasan Material yang Wajib Muncul Secara Transparan

1. **Satuan Demand:** Menggunakan `Demand (skala CSV)` karena agregasi mentah dari data setengah jam (`vic_elec` / `VIC2015`) belum direproduksi independen. Tidak pernah dilabel MW, MWh, atau GWh.
2. **Sifat pengujian retrospektif:** Periode testing 1 Desember 2014–28 Februari 2015 telah dilihat selama iterasi riset (bukan blind holdout baru) dan hanya mewakili musim panas Australia.
3. **Skenario suhu utama:** Menggunakan klimatologi historis berbasis data latih (kalender 366 hari dengan smoothing melingkar 15 hari) dan kalender libur yang diasumsikan diketahui. Hasil ex-post (suhu aktual) hanya untuk sensitivitas dan tidak pernah dicampur dalam peringkat utama.
4. **Tidak ada uji signifikansi statistik formal** (mis. Diebold–Mariano) antarmodel; peringkat berdasarkan nilai metrik titik pada periode uji.
5. **Batas inferensi:** Korelasi suhu/kalender dan koefisien TSR/SARIMAX bersifat asosiatif/prediktif dalam spesifikasi model, bukan klaim kausal. Interval empiris 95% TSR menggunakan error validasi yang sama dengan seleksi model sehingga cakupan nominal tidak dijamin.
