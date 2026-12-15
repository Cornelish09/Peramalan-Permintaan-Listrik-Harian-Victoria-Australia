export interface SlideNote {
  slideNumber: number;
  slideTitle: string;
  opening: string;
  explanation: string[];
  methodReason: string;
  chartMeaning: string;
  transition: string;
  qa: Array<{ q: string; a: string }>;
}

export const PRESENTER_NOTES: SlideNote[] = [
  {
    slideNumber: 1,
    slideTitle: 'Cover — Peramalan Permintaan Listrik Harian Victoria, Australia',
    opening:
      'Selamat pagi/siang Bu Regita dan rekan-rekan. Kami dari Kelompok 4 akan memaparkan studi peramalan permintaan listrik harian Victoria, Australia.',
    explanation: [
      'Kami ingin mengetahui model mana yang paling tepat untuk memperkirakan kebutuhan listrik harian, baik dua minggu (14 hari) maupun tiga bulan (90 hari) ke depan.',
      'Dataset mencakup 4.807 hari pengamatan lengkap (1 Januari 2002 sampai 28 Februari 2015) dengan 8 implementasi model statistik dan hybrid.',
    ],
    methodReason:
      'Semua model diuji dengan tanggal uji dan informasi suhu yang diseragamkan agar perbandingan benar-benar adil.',
    chartMeaning:
      'Tiga angka di cover (4.807 hari, 14 hari, 90 hari) merangkum rentang data historis serta dua horizon evaluasi out-of-sample.',
    transition:
      'Sebelum masuk ke pemodelan, mari kita lihat mengapa permintaan listrik harian berubah dari hari ke hari.',
    qa: [
      {
        q: 'Mengapa satuan Demand ditulis "skala CSV", bukan MW atau GWh?',
        a: 'Dokumentasi sumber menyebut data setengah jam dalam MWh, namun agregasi berkas mentah VIC2015 belum direproduksi independen dalam studi ini. Agar akurat secara ilmiah, seluruh angka dilaporkan pada skala CSV.',
      },
      {
        q: 'Mengapa horizon yang dipakai 14 dan 90 hari?',
        a: 'Pedoman tugas meminta horizon jangka pendek dan panjang tanpa mematok angka khusus; kelompok menetapkan 14 hari (dua minggu) dan 90 hari (tiga bulan) sebagai definisi operasional studi ini.',
      },
    ],
  },
  {
    slideNumber: 2,
    slideTitle: 'Latar Belakang — Mengapa kebutuhan listrik berubah setiap hari?',
    opening:
      'Kebutuhan listrik tidak pernah datar dari hari ke hari — bayangkan perbedaan konsumsi listrik gedung kampus pada hari kerja dibanding hari Minggu atau hari libur.',
    explanation: [
      'Ada tiga faktor utama yang membuat pola permintaan berubah: siklus aktivitas hari kerja dan akhir pekan, fluktuasi musim dan suhu udara, serta hari libur nasional.',
      'Fokus penelitian kami adalah membandingkan model statistik sederhana, model dengan variabel eksternal, dan model hybrid berdasarkan kemampuannya meramal data di luar sampel latih.',
      'Hasil ini dapat menjadi bahan pertimbangan perencanaan kapasitas secara konseptual, bukan proyeksi operasional jaringan Victoria saat ini.',
    ],
    methodReason:
      'Dengan membandingkan benchmark sederhana hingga model kompleks pada protokol yang sama, kita dapat menilai apakah tambahan kompleksitas benar-benar menurunkan error.',
    chartMeaning:
      'Klik setiap faktor untuk melihat bukti deskriptif langsung dari 1.826 hari data latih final.',
    transition:
      'Mari kita lihat bagaimana ketiga pola tersebut tampak secara nyata pada data harian Victoria.',
    qa: [
      {
        q: 'Apakah data ini mencakup seluruh Australia atau konsumsi per rumah tangga?',
        a: 'Bukan. Data ini merupakan permintaan operasional agregat negara bagian Victoria (mengecualikan sebagian pengguna industri sangat besar) dengan suhu Melbourne sebagai proksi cuaca wilayah.',
      },
    ],
  },
  {
    slideNumber: 3,
    slideTitle: 'Data & EDA — Pola mingguan terlihat jelas, suhu juga memberi informasi',
    opening:
      'Langkah pertama kami adalah mengaudit keutuhan data dan mengeksplorasi pola pada jendela latih final.',
    explanation: [
      'Dataset vic_daily.csv memiliki 4.807 observasi harian berturut-turut, 0 nilai hilang, 0 tanggal ganda, dengan SHA-256 terverifikasi identik di seluruh tujuh notebook.',
      'Pada data latih final (1.826 hari), rata-rata permintaan hari Minggu sebesar 198,91 jauh lebih rendah daripada hari kerja seperti Kamis (240,15); hari libur rata-rata 194,00 dibanding hari biasa 228,52.',
      'Korelasi linear Demand dengan Tmean mendekati nol (−0,027) karena pola berbentuk huruf U: beban naik baik saat cuaca dingin maupun panas. Fitur HDD (<18°C) dan CDD (>21°C) memisahkan kedua arah tersebut (korelasi 0,315 dan 0,406).',
    ],
    methodReason:
      'Seluruh grafik pemilihan fitur dan MSTL (siklus 7 dan 365 hari) dihitung pada scope data latih agar tidak terjadi kebocoran informasi dari data uji.',
    chartMeaning:
      'Tab Mingguan, Tahunan, Suhu, dan MSTL memperlihatkan keberadaan dua siklus musiman sekaligus hubungan nonlinier terhadap suhu. Ingat bahwa ambang 18°C dan 21°C adalah pilihan fitur proyek, bukan standar universal.',
    transition:
      'Setelah memahami struktur data, bagaimana cara kami menguji seluruh model secara adil tanpa mengintip masa depan?',
    qa: [
      {
        q: 'Mengapa tidak menggunakan semua 4.807 hari untuk melatih model akhir?',
        a: 'Seluruh 4.717 hari riwayat tetap digunakan sebagai konteks dan sumber 8 jendela validasi kronologis. Model akhir memakai rolling window 5 tahun (1.826 hari) agar seragam dengan jendela validasi, menjaga biaya komputasi, dan mencakup beberapa siklus tahunan.',
      },
      {
        q: 'Apakah rendahnya beban saat hari libur membuktikan efek kausal?',
        a: 'Perbedaan rata-rata 194,00 vs 228,52 pada EDA bersifat deskriptif, bukan estimasi kausal.',
      },
    ],
  },
  {
    slideNumber: 4,
    slideTitle: 'Metodologi — Bagaimana kami menguji ramalan secara adil?',
    opening:
      'Bayangkan perbedaan antara ujian latihan dan ujian akhir: pemilihan kandidat dilakukan pada 8 ujian latihan kronologis sebelum diuji sekali di periode testing.',
    explanation: [
      'Kami memakai validasi rolling fixed-length window 5 tahun pada 8 titik awal (origin) dari 30 November 2012 hingga 31 Agustus 2014 — bukan random split dan bukan expanding window.',
      'Setiap origin berakhir sebelum data uji 1 Desember 2014. Semua kandidat dinilai dari rata-rata 16 nilai RMSE (8 origin × 2 horizon).',
      'Untuk skenario utama (ex-ante), suhu masa depan tidak diambil dari data aktual testing, melainkan diperkirakan dari pola historis data latih (klimatologi 366 hari dengan smoothing melingkar 15 hari), sementara kalender libur dianggap diketahui di muka.',
    ],
    methodReason:
      'Uji ADF dan KPSS pada level memberi hasil campuran (ADF menolak unit root, KPSS menolak stasioneritas); setelah differencing (diff 1, diff 7, atau keduanya), kedua uji mendukung stasioneritas. Perlu dicatat secara jujur bahwa testing akhir bersifat retrospektif karena periode holdout sudah pernah dilihat saat iterasi riset.',
    chartMeaning:
      'Geser slider Origin 1–8 untuk memeriksa tanggal awal-akhir jendela latih 5 tahun serta periode validasi 14 dan 90 hari yang tidak pernah menyentuh holdout.',
    transition:
      'Dengan protokol pengujian ini, mari kita lihat performa lima model pembanding terlebih dahulu.',
    qa: [
      {
        q: 'Bagaimana suhu masa depan diketahui saat meramal 90 hari?',
        a: 'Pada skenario utama (ex-ante), HDD dan CDD masa depan dibentuk dari rata-rata klimatologi historis data latih per tanggal-bulan dengan smoothing melingkar 15 hari. Suhu aktual hanya dipakai pada analisis sensitivitas ex-post yang terpisah.',
      },
      {
        q: 'Mengapa periode musiman model ditetapkan 7 hari?',
        a: 'Karena data harian memiliki siklus hari dalam minggu yang sangat dominan; pola tahunan ditangani terpisah melalui pasangan Fourier pada TSR dan SARIMAX.',
      },
    ],
  },
  {
    slideNumber: 5,
    slideTitle: 'Model Pembanding — Seberapa baik model sederhana membaca pola?',
    opening:
      'Sebelum menggunakan model kompleks, kita perlu batas pembanding (benchmark) yang hanya memanfaatkan riwayat permintaan listrik.',
    explanation: [
      'Naïve mengulang angka terakhir data latih; Seasonal Naïve mengulang tujuh hari terakhir; Moving Average (MA14) meratakan 14 nilai terakhir secara rekursif.',
      'Holt–Winters HW-2 memodelkan level, tren teredam (φ = 0,8), dan musim aditif 7 hari, sedangkan SARIMA SA4 (1,0,1)(0,1,1)₇ menangkap dependensi lag mingguan.',
      'Hasil pengujian ditampilkan secara jujur: Holt–Winters HW-2 mencatat RMSE 26,73 (14h) dan 33,68 (90h) — lebih buruk daripada benchmark sederhana akibat bias negatif (ramalan terlalu tinggi). SARIMA SA4 terbaik di kelompok ini dengan RMSE 12,77 (14h) dan 24,28 (90h).',
    ],
    methodReason:
      'Perlu dibedakan bahwa MA14 adalah rata-rata bergerak nilai permintaan secara rekursif, bukan komponen galat MA(q) pada model ARIMA.',
    chartMeaning:
      'Gunakan pemilih 5 model dan tombol 14/90 hari untuk membandingkan lintasan prediksi terhadap garis aktual. Diagram cara kerja di panel kanan memperlihatkan mekanisme tiap metode.',
    transition:
      'Semua model pembanding ini belum melihat suhu dan hari libur. Sekarang kita lihat apa yang terjadi ketika faktor kalender dan suhu dimasukkan ke regresi deret waktu.',
    qa: [
      {
        q: 'Mengapa Holt–Winters tetap ditampilkan padahal error-nya lebih buruk dari Naïve?',
        a: 'Menyembunyikan model berkinerja rendah akan bias. Parameter HW-2 pada data latih mendekati batas (α ≈ 1, β = 0, γ ≈ 0) sehingga menghasilkan bias −24,03 pada 90 hari — ini temuan empiris yang penting.',
      },
    ],
  },
  {
    slideNumber: 6,
    slideTitle: 'Regresi Deret Waktu (TSR) — Kalender dan suhu membantu model membaca perubahan',
    opening:
      'Bayangkan kita memperkirakan pemakaian AC dan pemanas hanya dengan mengetahui hari apa sekarang, apakah hari libur, dan berapa suhunya.',
    explanation: [
      'TSR dibangun bertahap dari M1 hingga M7. Kandidat M7 terpilih berdasarkan skor validasi terendah (14,63), bukan karena melihat data testing.',
      'M7 mencakup 22 koefisien (termasuk konstanta): dummy hari, Holiday, HDD/CDD, lag suhu 1 hari, hari sekitar libur & periode Natal–Tahun Baru, Fourier tahunan K=2, tren linear, serta suku kuadrat HDD² dan CDD².',
      'Pada pengujian ex-ante, TSR mencapai RMSE 8,53 (14 hari) dan 19,22 (90 hari).',
    ],
    methodReason:
      'R² latih sebesar 0,9253 bukan ukuran akurasi masa depan. Diagnostik menunjukkan autokorelasi (DW = 0,878; BG p < 0,001) dan heteroskedastisitas, sehingga digunakan standard error HAC Newey–West (maxlags 14) untuk inferensi — HAC tidak menghilangkan autokorelasi. Karena ada suku kuadrat, efek marginal suhu tidak konstan.',
    chartMeaning:
      'Tab Fitur, Validasi M1–M7, Ablasi, dan Efek Komponen menunjukkan kontribusi tiap kelompok variabel. Penghapusan tren memberi lonjakan error validasi terbesar; interval empiris 95% bersifat eksploratif karena memakai error validasi yang sama dengan seleksi.',
    transition:
      'TSR menangkap variabel eksternal dengan kuat tetapi belum memodelkan dinamika lag permintaan listrik secara eksplisit. Mari kita lihat model wajib pertama: SARIMAX.',
    qa: [
      {
        q: 'Mengapa M7 dipilih meskipun MAPE 90 hari M6 (6,8279%) sedikit lebih rendah dari M7 (6,8300%)?',
        a: 'Aturan seleksi ditetapkan sejak awal menggunakan rata-rata RMSE validasi pada 8 origin: M7 mencatat 14,6260 dibanding M6 sebesar 14,9820. Pemilihan tidak didasarkan pada data uji.',
      },
    ],
  },
  {
    slideNumber: 7,
    slideTitle: 'SARIMAX — Membaca riwayat listrik sekaligus faktor dari luar',
    opening:
      'SARIMAX memadukan dua sumber informasi sekaligus: kebiasaan pemakaian listrik di hari-hari sebelumnya serta faktor luar berupa suhu dan kalender.',
    explanation: [
      'Kandidat terbaik dari validasi adalah SX6 dengan orde (1,0,1)(0,1,1)₇ ditambah prediktor terstandardisasi HDD, CDD, Holiday, Fourier tahunan K=2, serta HDD² dan CDD².',
      'Pada skenario utama ex-ante, SARIMAX memperoleh RMSE 8,97 (14 hari) dan 21,09 (90 hari) — jauh lebih baik daripada SARIMA tanpa eksogen (12,77 dan 24,28).',
      'Namun uji Ljung–Box pada 1.812 residual training masih menolak hipotesis tanpa autokorelasi pada lag 7 (p = 0,00052) dan lag 14 (p = 0,01113), sementara lag 28 gagal menolak (p = 0,05484).',
    ],
    methodReason:
      'Masih adanya pola sisa pada lag 7 dan 14 — ditambah distribusi tidak normal (Jarque–Bera p ≈ 0) — menjadi dasar ilmiah untuk menguji model koreksi residual, tanpa langsung mengasumsikan koreksi pasti berhasil.',
    chartMeaning:
      'Grafik utama menampilkan ramalan ex-ante. Tombol Skenario Suhu menampilkan sensitivitas ex-post (RMSE turun ke 6,58 dan 14,05) dengan spanduk peringatan jelas bahwa suhu aktual tidak tersedia saat peramalan operasional.',
    transition:
      'Melihat masih adanya sisa pola pada residual SARIMAX, pertanyaan selanjutnya adalah: bisakah model kedua belajar dari kesalahan SARIMAX?',
    qa: [
      {
        q: 'Apa perbedaan utama SARIMA dan SARIMAX?',
        a: 'SARIMA hanya memakai histori dan musiman permintaan listrik, sedangkan SARIMAX menambahkan variabel eksogen (suhu HDD/CDD, kuadratnya, hari libur, dan Fourier tahunan) ke dalam rata-rata kondisional.',
      },
      {
        q: 'Apakah semua parameter SARIMAX signifikan secara statistik?',
        a: 'Tidak semua. Suku sin1 memiliki p = 0,8659, namun pasangan Fourier dipertahankan sebagai satu kesatuan representasi musiman dan SX6 dipilih berdasarkan RMSE validasi.',
      },
    ],
  },
  {
    slideNumber: 8,
    slideTitle: 'Hybrid — Bisakah model belajar dari kesalahan SARIMAX?',
    opening:
      'Bayangkan dua orang bekerja berurutan: orang pertama (SARIMAX) membuat ramalan utama, lalu orang kedua (Gradient Boosting) khusus mempelajari pola kesalahan orang pertama.',
    explanation: [
      'Residual dihitung dari selisih data latih aktual dikurangi fitted SARIMAX (14 observasi awal dibuang sebagai burn-in, tersisa 1.812 residual; setelah lag maksimum 28 terbentuk 1.784 baris latih).',
      'Model koreksi menggunakan HistGradientBoostingRegressor konfigurasi GB1 (60 iterasi, maks 7 daun, bobot koreksi 1,0) — bukan Neural Network, LSTM, ataupun XGBoost.',
      'Sepuluh fitur dipakai: 5 lag residual (1, 2, 7, 14, 28) dan 5 fitur kalender (week_sin, week_cos, year_sin, year_cos, Holiday). Saat meramal, prediksi residual dimasukkan kembali secara rekursif tanpa pernah melihat nilai aktual data uji.',
    ],
    methodReason:
      'Formula akhir sederhana dan transparan: Ramalan Hybrid = Ramalan SARIMAX + Koreksi residual. Pada validasi, GB1@1 mencatat skor 14,8183 dibanding SARIMAX 14,8993.',
    chartMeaning:
      'Diagram 3D/isometrik 5 langkah memperlihatkan perjalanan data dari SARIMAX ke koreksi GB. Geser slider tanggal uji untuk melihat nilai aktual SARIMAX, koreksi GB, penjumlahannya, serta status setiap lag (residual latih vs prediksi rekursif).',
    transition:
      'Apakah koreksi residual ini benar-benar menang ketika semua delapan model dibandingkan berdampingan?',
    qa: [
      {
        q: 'Mengapa tidak memakai Neural Network atau XGBoost untuk model hybrid?',
        a: 'Implementasi kelompok memilih HistGradientBoostingRegressor dari scikit-learn (terinspirasi pendekatan Ben Taieb & Hyndman, 2014) dengan regularisasi kuat agar stabil pada 1.784 observasi residual.',
      },
      {
        q: 'Apa maksud residual dan bagaimana lag dihitung saat masa depan belum diketahui?',
        a: 'Residual adalah selisih aktual dikurangi fitted SARIMAX pada data latih. Pada periode testing, aktual tidak boleh dipakai sebagai input; nilai prediksi koreksi hari sebelumnya dimasukkan kembali secara rekursif sebagai lag hari berikutnya.',
      },
    ],
  },
  {
    slideNumber: 9,
    slideTitle: 'Evaluasi — TSR paling konsisten pada pengujian ini',
    opening:
      'Inilah hasil perbandingan akhir seluruh delapan implementasi pada data uji out-of-sample dengan protokol ex-ante yang seragam.',
    explanation: [
      'TSR (M7) menempati peringkat pertama pada ketiga metrik (RMSE, MAE, MAPE) di kedua horizon: RMSE 8,53 (14 hari) dan 19,22 (90 hari).',
      'Di antara dua model wajib, Hybrid menurunkan RMSE SARIMAX sebesar 2,94% pada horizon 90 hari (21,09 → 20,47), tetapi menaikkan RMSE sebesar 2,95% pada horizon 14 hari (8,97 → 9,24).',
      'Jadi pesan utamanya berimbang: koreksi residual membantu pada 90 hari, tetapi belum membantu pada 14 hari.',
    ],
    methodReason:
      'Penentuan pemenang didasarkan pada metrik out-of-sample ex-ante (RMSE menghukum error besar lebih kuat, MAE mengukur rata-rata error absolut, MAPE mengukur rata-rata persentase absolut) — bukan R² training. Tidak ada klaim "akurasi 96,86%" dari 100% − MAPE.',
    chartMeaning:
      'Seluruh batang dimulai dari nol agar proporsi adil. Gunakan kontrol 14/90 hari, metrik RMSE/MAE/MAPE, filter 3 model inti, mode Validasi vs Testing yang terpisah, serta tombol Lihat Ramalan untuk membandingkan kurva langsung.',
    transition:
      'Mari kita rangkum temuan utama, batasan penting, serta rekomendasi studi ini pada slide penutup.',
    qa: [
      {
        q: 'Mengapa Hybrid tidak selalu lebih baik daripada SARIMAX?',
        a: 'Koreksi residual berbasis pohon hanya membantu jika pola residual pada periode uji konsisten dengan pola data latih. Pada 14 hari pertama, penambahan koreksi justru sedikit menambah error (+2,95%), sementara pada 90 hari membantu (−2,94%).',
      },
      {
        q: 'Apa yang digunakan untuk menentukan model terbaik?',
        a: 'MAE, RMSE, dan MAPE out-of-sample pada skenario ex-ante dan horizon yang sama — bukan R² in-sample. Tidak dilakukan uji signifikansi statistik formal antarmodel.',
      },
    ],
  },
  {
    slideNumber: 10,
    slideTitle: 'Kesimpulan — Ramalan terbaik tidak harus berasal dari model paling rumit',
    opening:
      'Menutup paparan kami, pelajaran terbesar dari eksperimen ini adalah bahwa representasi fitur yang tepat sering lebih berpengaruh daripada sekadar menambah kompleksitas algoritma.',
    explanation: [
      'Pada pengujian 14 dan 90 hari skenario ex-ante, Regresi Deret Waktu (TSR M7) menghasilkan kesalahan paling kecil (RMSE 8,53 dan 19,22; MAPE 3,14% dan 6,83%).',
      'Hybrid SARIMAX–GB memperbaiki RMSE SARIMAX sebesar 2,94% pada horizon 90 hari, namun memperburuknya 2,95% pada horizon 14 hari.',
      'Kami menyampaikan batasan secara terbuka: pengujian retrospektif pada satu musim panas Australia, suhu masa depan berupa klimatologi historis, dan satuan Demand masih pada skala CSV.',
    ],
    methodReason:
      'Rekomendasi TSR berlaku khusus untuk kondisi data, jendela latih 5 tahun, dan skenario studi ini — bukan klaim keunggulan universal untuk semua wilayah, musim, atau periode pasca-2015.',
    chartMeaning:
      'Gunakan tombol Lihat Perbandingan untuk kembali ke ranking Slide 9, atau Sumber & Catatan untuk membuka daftar pustaka ilmiah dan matriks kontribusi anggota Kelompok 4.',
    transition:
      'Terima kasih atas perhatian Bu Regita dan rekan-rekan. Kami siap menerima pertanyaan dan masukan pada sesi diskusi.',
    qa: [
      {
        q: 'Apakah hasil ini membuktikan TSR selalu terbaik secara universal?',
        a: 'Tidak. Temuan ini spesifik pada satu periode uji retrospektif musim panas (Des 2014–Feb 2015) dengan klimatologi historis. Pengujian lanjutan perlu mencakup berbagai musim, origin baru yang belum pernah dilihat, dan prakiraan cuaca arsip.',
      },
    ],
  },
];
