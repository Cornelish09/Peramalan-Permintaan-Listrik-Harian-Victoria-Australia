import { Activity, CalendarRange, ChartNoAxesCombined, Database, Gauge, SlidersHorizontal } from 'lucide-react';

const stages = [
  {
    icon: Database,
    label: 'Data Harian',
    metric: '4.807 hari',
    detail: 'Seri harian Victoria & suhu Melbourne (1 Jan 2002–28 Feb 2015), 8 kolom lengkap.',
  },
  {
    icon: Activity,
    label: 'Audit & EDA',
    metric: '0 missing',
    detail: 'SHA-256 terverifikasi, MSTL (7 & 365 hari), ADF/KPSS, dan ACF/PACF pada jendela latih.',
  },
  {
    icon: CalendarRange,
    label: 'Validasi 8 Origin',
    metric: 'Rolling 5 thn',
    detail: '8 origin kronologis (Nov 2012–Agu 2014), skor seleksi rata-rata 16 RMSE (14 & 90 hari).',
  },
  {
    icon: SlidersHorizontal,
    label: 'Fit Akhir',
    metric: '1.826 hari',
    detail: 'Estimasi ulang kandidat terpilih pada jendela 1 Des 2009–30 Nov 2014 tanpa melihat uji.',
  },
  {
    icon: ChartNoAxesCombined,
    label: 'Testing Ex-Ante',
    metric: '14 & 90 hari',
    detail: 'Ramalan multi-langkah 1 Des 2014–28 Feb 2015 memakai klimatologi latih & kalender libur.',
  },
  {
    icon: Gauge,
    label: 'Evaluasi Adil',
    metric: 'RMSE/MAE/MAPE',
    detail: 'Perbandingan 8 implementasi pada horizon sama; skenario ex-post dipisahkan untuk sensitivitas.',
  },
] as const;

interface Props {
  activeStage: number;
  onSelectStage: (index: number) => void;
}

export function MethodologyIsoPipeline({ activeStage, onSelectStage }: Props) {
  const stage = stages[activeStage];

  return (
    <div className="pipeline">
      <div className="pipeline-track" role="group" aria-label="Tahapan metodologi penelitian">
        {stages.map(({ icon: Icon, label, metric }, index) => (
          <button
            key={label}
            type="button"
            className="pipeline-step"
            aria-pressed={index === activeStage}
            aria-controls="methodology-stage-detail"
            onClick={() => onSelectStage(index)}
          >
            <span className="pipeline-isometric" aria-hidden="true">
              <span className="pipeline-block">
                <Icon size={25} strokeWidth={1.65} />
              </span>
            </span>
            <span className="pipeline-step-heading">
              <span className="pipeline-number">{String(index + 1).padStart(2, '0')}</span>
              <strong>{label}</strong>
            </span>
            <span className="pipeline-metric">{metric}</span>
          </button>
        ))}
      </div>
      <div id="methodology-stage-detail" className="pipeline-detail" aria-live="polite">
        <strong>Fokus Tahap {String(activeStage + 1).padStart(2, '0')} · {stage.label}</strong>
        <span>{stage.detail}</span>
      </div>
    </div>
  );
}
