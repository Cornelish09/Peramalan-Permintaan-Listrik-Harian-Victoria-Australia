import { ArrowUpRight } from 'lucide-react';
import { formatIdInt, type MotionMode, type PresentationDataset } from '../data/schema';

interface Slide01Props {
  data: PresentationDataset;
  motion: MotionMode;
  onStart: () => void;
  isPrint?: boolean;
}

export function Slide01Cover({ data, motion, onStart, isPrint = false }: Slide01Props) {
  const { manifest, eda, provenance } = data;
  const asset = (path: string) => `${import.meta.env.BASE_URL}${path}`;
  const metrics = [
    [formatIdInt(eda.audit.rows), 'Rentang 2002–2015 · 0 missing'],
    ['14', 'Horizon uji jangka pendek'],
    ['90', 'Horizon uji jangka panjang'],
  ];

  return (
    <section className="slide-root slide-root--cover" aria-label="Slide 1: Cover">
      <header className="cover-header" data-safe="true">
        <div className="cover-institution">
          {provenance.telkomLogo.path && (
            <img src={asset(provenance.telkomLogo.path)} alt="Logo Telkom University" />
          )}
          <div>
            <strong>{manifest.course}</strong>
            <span>{manifest.institution} · Dosen: {manifest.lecturer}</span>
          </div>
        </div>
        <div className="cover-edition">
          <strong>Tugas Besar 2026</strong>
          <span>Victoria, Australia (2002–2015)</span>
        </div>
      </header>

      <div className="cover-layout">
        <div className="cover-copy" data-safe="true">
          <div className="cover-kicker">Studi Kasus Peramalan Beban Harian</div>
          <h1 className="cover-title">
            Peramalan Permintaan <br className="cover-line-break" />
            Listrik Harian <br className="cover-line-break" />
            <span>Victoria, Australia</span>
          </h1>
          <p className="cover-subtitle">
            {manifest.subtitle} — menguji delapan implementasi statistik dan Hybrid SARIMAX–Gradient Boosting secara kronologis.
          </p>
        </div>

        <figure className="cover-figure" data-parallax={motion === 'full' && !isPrint}>
          <div className="cover-figure-grid" aria-hidden="true" />
          <img
            src={asset('assets/substation-scale.webp')}
            alt="Miniatur 3D gardu listrik dengan menara kisi, saluran transmisi, dan transformator"
            decoding="async"
            fetchPriority={isPrint ? 'auto' : 'high'}
          />
          <figcaption><span /> Skema Jaringan Konseptual <small>Ilustrasi</small></figcaption>
        </figure>

        <div className="cover-details" data-safe="true">
          <dl className="cover-metrics">
            {metrics.map(([value, label]) => (
              <div key={value}>
                <dt>{value} <span>hari</span></dt>
                <dd>{label}</dd>
              </div>
            ))}
          </dl>
          <div className="cover-team">
            <div>
              <strong>{manifest.group} · S1 Sains Data</strong>
              <p>{provenance.team.map(({ name }) => name).join(' · ')}</p>
            </div>
            <button type="button" className="action-btn cover-start" onClick={onStart}>
              Mulai presentasi <ArrowUpRight size={20} />
            </button>
          </div>
        </div>
      </div>

      <footer className="slide-footer cover-footer" data-safe="true">
        <div className="slide-footer-takeaway">
          <span className="takeaway-pill">Pertanyaan Utama</span>
          <span>Model mana yang paling tepat memperkirakan kebutuhan listrik 14 dan 90 hari ke depan?</span>
        </div>
        <div className="slide-footer-source">
          Sumber: vic_daily.csv (4.807 hari, skala CSV) &amp; Laporan Final Kelompok 4 (2026)
        </div>
      </footer>
    </section>
  );
}
