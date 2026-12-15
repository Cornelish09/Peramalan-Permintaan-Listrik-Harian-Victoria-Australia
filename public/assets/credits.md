# Credits & Provenance Aset Visual

Seluruh aset disimpan secara lokal di `public/assets/` (tanpa CDN atau permintaan jaringan eksternal saat presentasi).

| Berkas | Jenis & Peran | Sumber / Pembuatan | Status & Keterangan |
|---|---|---|---|
| `substation-scale.webp`, `substation-detail.webp`, `substation-tower.webp` | Tiga sudut pandang miniatur gardu untuk slide 01, 02, dan 10 | Geometri, material, dan pencahayaan dibuat di Blender melalui `scripts/render_substation.py` | Ilustrasi jaringan konseptual |
| `telkom-logo.png` | Logo resmi Telkom University (Slide 01 & Modal Sumber) | Diekstrak langsung dari Halaman 1 `Laporan tubes ADW Kel 4 Victoria.pdf` via `scripts/export_data.py` | Aset resmi asli tanpa redesain |
| `notebook-plots/*.png` | 13 grafik statistik asli dari 7 notebook penelitian | Diekstrak langsung dari output cell tersimpan (`image/png`) pada 7 `.ipynb` final | Dipakai sebagai bukti/overlay autentik (MSTL, ACF/PACF, diagnostik residual, koreksi Hybrid, interval TSR) |
| Diagram metodologi dan Hybrid | Modul HTML/CSS isometrik dan model Three.js interaktif dengan skema cadangan SVG | `src/components/three/` | Angka uji pada diagram Hybrid diambil dari `public/data/forecast.json` |
| Tipografi lokal (`Manrope`, `JetBrains Mono`) | Bundled via `@fontsource/manrope` & `@fontsource/jetbrains-mono` (lisensi SIL OFL 1.1) | Terpasang lokal via `package.json` | 100% offline, mendukung tabular numerals |
