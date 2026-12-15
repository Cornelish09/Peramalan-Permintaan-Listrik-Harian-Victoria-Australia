import { useState } from 'react';
import { BarChart3, BookOpen, RotateCcw, AlertCircle, Compass } from 'lucide-react';
import { formatIdNumber, formatIdPercent, type PresentationDataset } from '../data/schema';
import { getEvaluationRow } from '../data/load';
import { ModalDialog } from '../components/overlays/ModalDialog';

interface Slide10Props {
  data: PresentationDataset;
  onGoToComparison: () => void;
  onRestart: () => void;
}

export function Slide10Conclusion({ data, onGoToComparison, onRestart }: Slide10Props) {
  const [refsOpen, setRefsOpen] = useState(false);
  const { evaluation, provenance, manifest } = data;
  const base = import.meta.env.BASE_URL ?? './';
  const asset = (p: string) => `${base.endsWith('/') ? base : `${base}/`}${p}`;

  const tsr14 = getEvaluationRow(evaluation.records, 'tsr', 14, 'ex-ante')!;
  const tsr90 = getEvaluationRow(evaluation.records, 'tsr', 90, 'ex-ante')!;

  return (
    <section className="slide-root" aria-label="Slide 10: Kesimpulan dan Penutup">
      <div className="slide-topbar" data-safe="true">
        <div className="slide-kicker">
          <span className="slide-kicker-num">10</span>
          <span>Kesimpulan, Batasan &amp; Saran</span>
        </div>
        <div className="slide-top-actions">
          <button type="button" className="action-btn" onClick={onGoToComparison}>
            <BarChart3 size={15} /> Lihat perbandingan
          </button>
          <button type="button" className="action-btn" onClick={() => setRefsOpen(true)}>
            <BookOpen size={15} /> Sumber &amp; catatan
          </button>
          <button type="button" className="action-btn action-btn--primary" onClick={onRestart}>
            <RotateCcw size={15} /> Ulangi
          </button>
        </div>
      </div>

      <div className="slide-header" data-safe="true" style={{ marginBottom: 14 }}>
        <div>
          <h1 className="slide-title">Ramalan terbaik tidak harus berasal dari model paling rumit</h1>
        </div>
      </div>

      <div className="slide-body">
        <div className="grid-12">
          {/* Left 7 cols: 3 headline metric cards + concise synthesis + limitations + next steps */}
          <div className="col-7" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {/* 3 headline numbers (explicitly including both 90d improvement AND 14d degradation!) */}
            <div className="conclusion-metrics" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12 }}>
              <div className="panel panel--ice" style={{ padding: '14px 16px' }}>
                <div style={{ fontSize: 12.5, fontWeight: 800, color: 'var(--tsr)', textTransform: 'uppercase' }}>
                  TSR · 14 Hari
                </div>
                <div style={{ fontSize: 34, fontWeight: 800, color: 'var(--navy)', lineHeight: 1.05, marginTop: 4 }}>
                  {formatIdNumber(tsr14.RMSE, 2)}
                </div>
                <div style={{ fontSize: 13.5, color: 'var(--muted)', marginTop: 4 }}>
                  RMSE terendah (MAPE {formatIdPercent(tsr14.MAPE, 2)})
                </div>
              </div>

              <div className="panel panel--ice" style={{ padding: '14px 16px' }}>
                <div style={{ fontSize: 12.5, fontWeight: 800, color: 'var(--tsr)', textTransform: 'uppercase' }}>
                  TSR · 90 Hari
                </div>
                <div style={{ fontSize: 34, fontWeight: 800, color: 'var(--navy)', lineHeight: 1.05, marginTop: 4 }}>
                  {formatIdNumber(tsr90.RMSE, 2)}
                </div>
                <div style={{ fontSize: 13.5, color: 'var(--muted)', marginTop: 4 }}>
                  RMSE terendah (MAPE {formatIdPercent(tsr90.MAPE, 2)})
                </div>
              </div>

              <div className="panel" style={{ padding: '14px 16px', background: '#F6F4FC', borderColor: '#D6CBF0' }}>
                <div style={{ fontSize: 12.5, fontWeight: 800, color: 'var(--hybrid)', textTransform: 'uppercase' }}>
                  Hybrid vs SARIMAX
                </div>
                <div style={{ fontSize: 28, fontWeight: 800, color: 'var(--sarimax)', lineHeight: 1.1, marginTop: 4 }}>
                  −{formatIdPercent(Math.abs(evaluation.comparisons.hybridVsSarimax90Pct), 2)} <span style={{ fontSize: 13.5, fontWeight: 700 }}>(90h)</span>
                </div>
                <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--warning)', marginTop: 4 }}>
                  +{formatIdPercent(Math.abs(evaluation.comparisons.hybridVsSarimax14Pct), 2)} memburuk (14h)
                </div>
              </div>
            </div>

            {/* Recommended concise academic conclusion */}
            <div className="panel" style={{ padding: '16px 20px', gap: 8 }}>
              <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--blue)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                Rekomendasi Studi Ini (Skenario Ex-Ante)
              </div>
              <p style={{ margin: 0, fontSize: 17, fontWeight: 600, color: 'var(--ink)', lineHeight: 1.46 }}>
                Pada pengujian 14 dan 90 hari, <strong>Regresi Deret Waktu (TSR M7)</strong> menghasilkan kesalahan paling kecil. Koreksi residual membantu SARIMAX pada horizon 90 hari (−2,94%), tetapi belum memberi perbaikan pada 14 hari (+2,95%). Hasil ini menjadi bahan pertimbangan pemilihan model untuk kondisi pengujian studi ini, bukan klaim keunggulan universal.
              </p>
            </div>

            {/* Limitations & Recommendations side-by-side */}
            <div className="conclusion-details" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, flex: '1 1 auto' }}>
              <div className="panel" style={{ padding: '15px 18px', background: '#FDF7F4', borderColor: '#EBD1C4', gap: 6 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 13.5, fontWeight: 800, color: 'var(--warning)', textTransform: 'uppercase' }}>
                  <AlertCircle size={15} /> Keterbatasan Material
                </div>
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14.5, lineHeight: 1.42, color: 'var(--ink)', display: 'flex', flexDirection: 'column', gap: 5 }}>
                  <li>Pengujian retrospektif pada satu musim panas Australia (Des 2014–Feb 2015).</li>
                  <li>Suhu masa depan memakai klimatologi historis, bukan arsip prakiraan cuaca.</li>
                  <li>Satuan Demand dibaca pada skala CSV; belum ada uji signifikansi formal antarmodel.</li>
                </ul>
              </div>

              <div className="panel panel--paper" style={{ padding: '15px 18px', gap: 6 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 13.5, fontWeight: 800, color: 'var(--navy)', textTransform: 'uppercase' }}>
                  <Compass size={15} /> Saran Pengembangan
                </div>
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14.5, lineHeight: 1.42, color: 'var(--ink)', display: 'flex', flexDirection: 'column', gap: 5 }}>
                  <li>Uji lebih banyak musim dan origin holdout baru yang belum pernah dilihat.</li>
                  <li>Gunakan arsip prakiraan cuaca operasional &amp; konfirmasi satuan agregasi mentah.</li>
                  <li>Evaluasi ketidakpastian prediksi dengan data kalibrasi terpisah.</li>
                </ul>
              </div>
            </div>
          </div>

          {/* Right 5 cols: Calm blue-hour editorial closing panel */}
          <div
            className="col-5 closing-equipment"
            style={{
              position: 'relative',
              borderRadius: 24,
              overflow: 'hidden',
              border: '1px solid var(--rule)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <img
              src={asset('assets/substation-tower.webp')}
              alt="Detail 3D menara transmisi baja pada miniatur gardu listrik"
              className="equipment-art"
            />
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background:
                  'linear-gradient(180deg, #06152bef 0%, #061a3650 43%, #071e3ad1 100%)',
              }}
            />

            <div style={{ position: 'relative', zIndex: 2, padding: '26px 26px 0 26px', color: '#FFFFFF' }}>
              <div style={{ fontSize: 13, fontWeight: 800, letterSpacing: '0.09em', color: '#83C8F1', textTransform: 'uppercase' }}>
                {manifest.course}
              </div>
              <div style={{ fontSize: 40, fontWeight: 800, lineHeight: 1.1, marginTop: 10 }}>
                Terima kasih — Diskusi
              </div>
              <p style={{ margin: '12px 0 0 0', fontSize: 16, lineHeight: 1.45, color: '#DCEBF9' }}>
                Kami terbuka terhadap pertanyaan terkait protokol validasi, spesifikasi model, maupun hasil evaluasi.
              </p>
            </div>

            <div
              style={{
                position: 'relative',
                zIndex: 2,
                margin: 22,
                padding: '16px 18px',
                borderRadius: 16,
                background: 'rgba(255, 255, 255, 0.94)',
                color: 'var(--navy)',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
              }}
            >
              <div style={{ fontSize: 12.5, fontWeight: 800, color: 'var(--blue)', textTransform: 'uppercase' }}>
                {manifest.group} · {manifest.institution}
              </div>
              {provenance.team.map((m) => (
                <div key={m.nim} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, fontWeight: 700 }}>
                  <span>{m.name}</span>
                  <span style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)', fontSize: 12.5 }}>{m.nim}</span>
                </div>
              ))}
              <div style={{ fontSize: 12.5, color: 'var(--muted)', paddingTop: 4, borderTop: '1px solid var(--rule)' }}>
                Dosen Pengampu: {manifest.lecturer}
              </div>
            </div>
          </div>
        </div>
      </div>

      <footer className="slide-footer" data-safe="true">
        <div className="slide-footer-takeaway">
          <span className="takeaway-pill">Ringkasan</span>
          <span>Struktur prediktor yang sesuai karakteristik data lebih menentukan daripada menambah kompleksitas tanpa evaluasi.</span>
        </div>
        <div className="slide-footer-source">
          Sumber: Laporan Bab V &amp; 7 notebook final · Daftar pustaka pada tombol Sumber &amp; catatan
        </div>
      </footer>

      <ModalDialog
        open={refsOpen}
        onClose={() => setRefsOpen(false)}
        title="Sumber Pustaka, Kontribusi Kelompok 4 & Reproduktibilitas"
        subtitle="Seluruh sitasi terverifikasi sesuai Daftar Pustaka Laporan Final (Halaman 29–30)."
      >
        <h3 style={{ marginTop: 0, color: 'var(--navy)' }}>Matriks Kontribusi Anggota Kelompok 4</h3>
        <table className="data-table" style={{ marginBottom: 16 }}>
          <thead>
            <tr>
              <th>Nama / NIM</th>
              <th>Model Utama</th>
              <th>Tanggung Jawab Khusus</th>
            </tr>
          </thead>
          <tbody>
            {provenance.team.map((m) => (
              <tr key={m.nim}>
                <td><strong>{m.name}</strong><br /><span style={{ fontSize: 12.5, color: 'var(--muted)' }}>{m.nim}</span></td>
                <td>{m.models}</td>
                <td>{m.details}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p style={{ fontSize: 14, color: 'var(--navy)', background: 'var(--ice)', padding: '10px 14px', borderRadius: 10 }}>
          <strong>Kerja bersama:</strong> {provenance.sharedWork}
        </p>

        <h3 style={{ color: 'var(--navy)', marginTop: 18 }}>Daftar Pustaka Ilmiah</h3>
        <ol style={{ paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13.5 }}>
          {provenance.references.map((r, idx) => (
            <li key={idx}>
              <strong>{r.authors}</strong> ({r.year ?? 'n.d.'}). <em>{r.title}</em>. {r.venue}.{' '}
              <span style={{ color: 'var(--blue)', wordBreak: 'break-all' }}>{r.doi}</span>
            </li>
          ))}
        </ol>
      </ModalDialog>
    </section>
  );
}
