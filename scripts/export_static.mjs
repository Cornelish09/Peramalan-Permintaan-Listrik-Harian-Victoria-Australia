import PptxGenJS from 'pptxgenjs';
import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PROJECT_DIR = resolve(__dirname, '..');
const SHOTS_DIR = resolve(PROJECT_DIR, 'qa', 'screenshots');
const QA_DIR = resolve(PROJECT_DIR, 'qa');

const SLIDE_NOTES_SUMMARY = [
  'Slide 01 Cover: Peramalan Permintaan Listrik Harian Victoria, Australia — Kelompok 4 S1 Sains Data Telkom University Surabaya. Dataset 4.807 hari (2002-2015), horizon 14 & 90 hari, skala CSV.',
  'Slide 02 Latar Belakang: Permintaan listrik harian berubah menurut aktivitas hari kerja/akhir pekan, musim & suhu (HDD/CDD), dan hari libur nasional. Kompleksitas model harus diuji di luar sampel.',
  'Slide 03 Data & EDA: 4.807 baris, 0 missing, SHA-256 terverifikasi. Data latih (1.826 hari): Kamis 240,15 vs Minggu 198,91; Juli 246,31 vs April 212,59; korelasi Tmean -0,027 namun HDD 0,315 & CDD 0,406.',
  'Slide 04 Metodologi: Rolling fixed-length window 5 tahun pada 8 origin kronologis (Nov 2012-Agu 2014). Skenario utama ex-ante memakai klimatologi 15 hari data latih; holdout Des 2014-Feb 2015 bersifat retrospektif musim panas.',
  'Slide 05 Model Pembanding: Lima model univariat (Naive, Seasonal Naive, MA14 rekursif, Holt-Winters HW-2, SARIMA SA4). SARIMA terbaik (RMSE 12,77 / 24,28); HW-2 ditampilkan jujur (RMSE 26,73 / 33,68, bias negatif).',
  'Slide 06 TSR: M7 dipilih lewat validasi 8 origin (14,63). 22 koefisien OLS + SE HAC maxlags 14. Ex-ante RMSE 8,53 (14h) & 19,22 (90h). R2 latih 0,9253 bukan metrik uji.',
  'Slide 07 SARIMAX: SX6 (1,0,1)(0,1,1)7 + HDD/CDD/Holiday/Fourier K=2/HDD2/CDD2. Ex-ante RMSE 8,97 (14h) & 21,09 (90h). Ljung-Box lag 7 (p=0,00052) & lag 14 (p=0,01113) tolak H0 -> alasan uji koreksi residual.',
  'Slide 08 Hybrid: SARIMAX SX6 + HistGradientBoostingRegressor GB1 (bobot 1,0; 1.784 baris latih; 5 lag residual + 5 kalender; bukan NN/LSTM/XGBoost). Lag masa depan diprediksi rekursif tanpa aktual testing.',
  'Slide 09 Evaluasi: TSR peringkat #1 pada RMSE, MAE, MAPE di 14 & 90 hari. Dibanding SARIMAX, Hybrid memperbesar RMSE 14h (+2,95%: 8,97->9,24) dan memperkecil RMSE 90h (-2,94%: 21,09->20,47).',
  'Slide 10 Kesimpulan: TSR direkomendasikan pada skenario studi ini. Batasan: retrospektif musim panas, suhu klimatologi, satuan skala CSV, tanpa uji signifikansi formal. Terima kasih — Diskusi.',
];

async function main() {
  for (let i = 1; i <= 10; i++) {
    const p = resolve(SHOTS_DIR, `slide-${String(i).padStart(2, '0')}.png`);
    if (!existsSync(p)) {
      throw new Error(`Screenshot belum ada: ${p}. Jalankan npm run qa:browser terlebih dahulu.`);
    }
  }

  // 1. Export 10-slide static PPTX fallback (16:9 widescreen) with presenter notes
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE'; // 13.333 x 7.5 in (exact 16:9)
  pptx.author = 'Kelompok 4 — S1 Sains Data Telkom University Surabaya';
  pptx.title = 'Peramalan Permintaan Listrik Harian Victoria, Australia';
  pptx.subject = 'CDK3EAB3 — Analisis Deret Waktu (10 Slide Fallback)';

  for (let i = 1; i <= 10; i++) {
    const slide = pptx.addSlide();
    const imgPath = resolve(SHOTS_DIR, `slide-${String(i).padStart(2, '0')}.png`);
    slide.addImage({ path: imgPath, x: 0, y: 0, w: '100%', h: '100%' });
    slide.addNotes(SLIDE_NOTES_SUMMARY[i - 1]);
  }

  const pptxOut = resolve(QA_DIR, 'Victoria_Kel4_10Slide.pptx');
  await pptx.writeFile({ fileName: pptxOut });
  console.log('[EXPORT] Wrote 10-slide PPTX fallback:', pptxOut);

  // 2. Build 10-slide contact sheet (2 columns x 5 rows) via Python Pillow script
  const scriptPath = resolve(PROJECT_DIR, 'scripts', 'make_contact_sheet.py');
  execSync(`python "${scriptPath}"`, { stdio: 'inherit' });
}

main().catch((err) => {
  console.error('[EXPORT ERROR]', err);
  process.exit(1);
});
