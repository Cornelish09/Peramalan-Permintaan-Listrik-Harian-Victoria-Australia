import { useState } from 'react';
import { CalendarDays, ThermometerSun, Sparkles, Target } from 'lucide-react';
import { formatIdNumber, type PresentationDataset } from '../data/schema';

interface Slide02Props {
  data: PresentationDataset;
}

type FactorKey = 'weekday' | 'weather' | 'holiday';

export function Slide02Context({ data }: Slide02Props) {
  const [activeFactor, setActiveFactor] = useState<FactorKey>('weekday');
  const { eda } = data;
  const base = import.meta.env.BASE_URL ?? './';
  const asset = (p: string) => `${base.endsWith('/') ? base : `${base}/`}${p}`;

  const thuMean = eda.weekdayTrain[3].mean; // Kamis 240.15
  const sunMean = eda.weekdayTrain[6].mean; // Minggu 198.91
  const holMean = eda.holidayStatsTrain.holidayMean; // 194.00
  const nonHolMean = eda.holidayStatsTrain.nonHolidayMean; // 228.52
  const rTmean = eda.correlationsTrain.demandTmean;
  const rHDD = eda.correlationsTrain.demandHDD;
  const rCDD = eda.correlationsTrain.demandCDD;

  const factors: Array<{
    key: FactorKey;
    icon: typeof CalendarDays;
    title: string;
    short: string;
    evidence: string;
    statLabel: string;
    statValue: string;
    statSub: string;
  }> = [
    {
      key: 'weekday',
      icon: CalendarDays,
      title: 'Hari kerja dan akhir pekan',
      short: 'Aktivitas perkantoran, bisnis, dan layanan publik mendorong beban lebih tinggi pada Senin–Jumat.',
      evidence: `Pada data latih (1.826 hari), rata-rata Kamis mencapai ${formatIdNumber(thuMean, 2)} sedangkan Minggu turun ke ${formatIdNumber(sunMean, 2)} (skala CSV).`,
      statLabel: 'Selisih rata-rata Kamis vs Minggu (latih)',
      statValue: `+${formatIdNumber(thuMean - sunMean, 2)}`,
      statSub: 'Demand (skala CSV) · deskriptif',
    },
    {
      key: 'weather',
      icon: ThermometerSun,
      title: 'Musim dan suhu udara',
      short: 'Cuaca dingin memicu pemanas (HDD < 18°C) dan cuaca panas memicu pendingin (CDD > 21°C).',
      evidence: `Korelasi linear terhadap Tmean hanya ${formatIdNumber(rTmean, 3)}, tetapi terpisah jelas saat dipecah menjadi HDD (${formatIdNumber(rHDD, 3)}) dan CDD (${formatIdNumber(rCDD, 3)}).`,
      statLabel: 'Korelasi terhadap HDD / CDD (latih)',
      statValue: `${formatIdNumber(rHDD, 2)} / ${formatIdNumber(rCDD, 2)}`,
      statSub: 'Hubungan berbentuk U · suhu Melbourne',
    },
    {
      key: 'holiday',
      icon: Sparkles,
      title: 'Hari libur nasional',
      short: 'Pola pemakaian pada tanggal merah dan periode Natal–Tahun Baru bergeser menyerupai akhir pekan.',
      evidence: `Rata-rata 53 hari libur pada jendela latih sebesar ${formatIdNumber(holMean, 2)}, lebih rendah dibanding ${formatIdNumber(nonHolMean, 2)} pada 1.773 hari biasa.`,
      statLabel: 'Rata-rata libur vs nonlibur (latih)',
      statValue: `${formatIdNumber(holMean, 1)} vs ${formatIdNumber(nonHolMean, 1)}`,
      statSub: 'Deskriptif, bukan estimasi sebab-akibat',
    },
  ];

  const current = factors.find((f) => f.key === activeFactor) ?? factors[0];

  return (
    <section className="slide-root" aria-label="Slide 2: Latar belakang">
      <div className="slide-topbar" data-safe="true">
        <div className="slide-kicker">
          <span className="slide-kicker-num">02</span>
          <span>Latar Belakang &amp; Rumusan Studi</span>
        </div>
        <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--muted)' }}>
          Konteks Permintaan Listrik Harian · Victoria, Australia
        </div>
      </div>

      <div className="slide-header" data-safe="true">
        <div>
          <h1 className="slide-title">Mengapa kebutuhan listrik berubah setiap hari?</h1>
          <p className="slide-subtitle">
            Aktivitas harian, suhu udara, dan kalender membentuk pola berulang. Kami membandingkan delapan model pada data di luar sampel latih.
          </p>
        </div>
      </div>

      <div className="slide-body">
        <div className="grid-12" style={{ alignItems: 'stretch' }}>
          {/* Left 5 columns: 3 interactive factor selectors + live training evidence card */}
          <div className="col-5" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {factors.map((f) => {
                const Icon = f.icon;
                const selected = f.key === activeFactor;
                return (
                  <button
                    key={f.key}
                    type="button"
                    className="context-factor"
                    aria-pressed={selected}
                    onClick={() => setActiveFactor(f.key)}
                    style={{
                      textAlign: 'left',
                      padding: '15px 18px',
                      borderRadius: 16,
                      border: selected ? '2px solid var(--blue)' : '1px solid var(--rule)',
                      background: selected ? 'var(--ice)' : 'var(--white)',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 14,
                      transition: 'all var(--dur-micro) ease',
                    }}
                  >
                    <div
                      style={{
                        flex: '0 0 auto',
                        width: 40,
                        height: 40,
                        borderRadius: 11,
                        background: selected ? 'var(--blue)' : 'var(--paper)',
                        color: selected ? '#FFFFFF' : 'var(--navy)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Icon size={20} strokeWidth={2} />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 19, fontWeight: 800, color: 'var(--navy)' }}>{f.title}</div>
                      <div style={{ fontSize: 15, color: 'var(--muted)', lineHeight: 1.38, marginTop: 3 }}>
                        {f.short}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active factor real-data evidence callout */}
            <div
              className="panel panel--navy"
              style={{
                flex: '1 1 auto',
                padding: '18px 20px',
                justifyContent: 'space-between',
                gap: 8,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
                <span style={{ fontSize: 13, fontWeight: 700, color: '#83C8F1', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  Bukti Data Latih (1.826 hari)
                </span>
                <span style={{ fontSize: 28, fontWeight: 800, color: '#FFFFFF' }}>{current.statValue}</span>
              </div>
              <div style={{ fontSize: 15.5, color: '#EAF3FC', lineHeight: 1.42 }}>{current.evidence}</div>
              <div style={{ fontSize: 13, color: '#A5C7E8' }}>
                {current.statLabel} · {current.statSub}
              </div>
            </div>
          </div>

          {/* Right 7 columns: Editorial asymmetric architectural photo + objective ribbon */}
          <div className="col-7" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div
              className="context-equipment"
              style={{
                flex: '1 1 auto',
                minHeight: 0,
                position: 'relative',
                borderRadius: 24,
                overflow: 'hidden',
                border: '1px solid var(--rule)',
              }}
            >
              <img
                src={asset('assets/substation-detail.webp')}
                alt="Detail 3D transformator, isolator, dan struktur baja pada miniatur gardu listrik"
                className="equipment-art"
              />
              {/* Asymmetric Blend-Bend top-right white cutout tag */}
              <div
                className="context-equipment-label"
                style={{
                  position: 'absolute',
                  top: 0,
                  right: 0,
                  background: 'var(--white)',
                  borderBottomLeftRadius: 22,
                  padding: '10px 20px 12px 22px',
                  fontSize: 14,
                  fontWeight: 800,
                  color: 'var(--navy)',
                }}
              >
                Ilustrasi Konseptual · Bukan Lokasi Pengukuran Riil
              </div>
              {/* Frosted bottom overlay highlighting scope clarity */}
              <div
                className="context-equipment-scope"
                style={{
                  position: 'absolute',
                  left: 18,
                  right: 18,
                  bottom: 18,
                  background: 'rgba(255, 255, 255, 0.92)',
                  backdropFilter: 'blur(8px)',
                  border: '1px solid rgba(204, 217, 232, 0.9)',
                  borderRadius: 16,
                  padding: '14px 18px',
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                  gap: 14,
                }}
              >
                <div>
                  <div style={{ fontSize: 12.5, fontWeight: 800, color: 'var(--blue)', textTransform: 'uppercase' }}>Cakupan Data</div>
                  <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--navy)', marginTop: 2 }}>
                    Beban operasional Victoria &amp; suhu Melbourne
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 12.5, fontWeight: 800, color: 'var(--blue)', textTransform: 'uppercase' }}>Perbandingan Adil</div>
                  <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--navy)', marginTop: 2 }}>
                    8 implementasi · protokol &amp; tanggal uji seragam
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 12.5, fontWeight: 800, color: 'var(--blue)', textTransform: 'uppercase' }}>Batas Interpretasi</div>
                  <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--navy)', marginTop: 2 }}>
                    Skala CSV · studi historis, bukan proyeksi kini
                  </div>
                </div>
              </div>
            </div>

            {/* Pale-blue research objective strip */}
            <div
              className="panel panel--ice"
              style={{
                flex: '0 0 auto',
                flexDirection: 'row',
                alignItems: 'center',
                gap: 16,
                padding: '15px 20px',
              }}
            >
              <div
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 12,
                  background: 'var(--navy)',
                  color: '#FFFFFF',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flex: '0 0 auto',
                }}
              >
                <Target size={20} />
              </div>
              <div style={{ fontSize: 16.5, lineHeight: 1.4, color: 'var(--navy)', fontWeight: 600 }}>
                <strong>Tujuan penelitian:</strong> mengidentifikasi pola deret waktu dan menguji apakah penambahan fitur kalender, suhu, serta koreksi residual benar-benar menurunkan kesalahan ramalan 14 dan 90 hari.
              </div>
            </div>
          </div>
        </div>
      </div>

      <footer className="slide-footer" data-safe="true">
        <div className="slide-footer-takeaway">
          <span className="takeaway-pill">Inti Slide</span>
          <span>Permintaan berubah menurut hari, suhu, dan libur — tambahan kompleksitas model harus diuji di luar sampel.</span>
        </div>
        <div className="slide-footer-source">
          Sumber: Laporan Bab I &amp; data latih vic_daily.csv (1 Des 2009–30 Nov 2014)
        </div>
      </footer>
    </section>
  );
}
