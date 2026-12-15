import { useMemo, useState } from 'react';
import type { EChartsOption } from 'echarts';
import { Code2, Eye, EyeOff } from 'lucide-react';
import {
  formatIdDate,
  formatIdNumber,
  formatIdPercent,
  MODEL_META,
  type Horizon,
  type ModelId,
  type MotionMode,
  type PresentationDataset,
} from '../data/schema';
import { getEvaluationRow } from '../data/load';
import { EChartBox } from '../components/charts/EChartBox';

interface Slide05Props {
  data: PresentationDataset;
  horizon: Horizon;
  onChangeHorizon: (h: Horizon) => void;
  motion: MotionMode;
  onOpenCode: () => void;
}

const BASELINE_IDS: ModelId[] = ['naive', 'seasonal-naive', 'ma', 'hw', 'sarima'];

function MechanismDiagram({ modelId }: { modelId: ModelId }) {
  if (modelId === 'naive') {
    return (
      <svg viewBox="0 0 280 92" style={{ width: '100%', height: 92 }} aria-label="Ilustrasi cara kerja Naïve">
        <polyline points="12,62 46,44 80,52 114,34" fill="none" stroke="#15263C" strokeWidth="2.4" />
        <line x1="114" y1="12" x2="114" y2="82" stroke="#CCD9E8" strokeDasharray="3 3" />
        <circle cx="114" cy="34" r="4.5" fill="#0C53C5" />
        <line x1="114" y1="34" x2="264" y2="34" stroke="#0C53C5" strokeWidth="2.4" strokeDasharray="5 4" />
        <text x="122" y="25" fontSize="11" fontWeight="700" fill="#0C53C5">Nilai terakhir diulang datar</text>
      </svg>
    );
  }
  if (modelId === 'seasonal-naive') {
    return (
      <svg viewBox="0 0 280 92" style={{ width: '100%', height: 92 }} aria-label="Ilustrasi cara kerja Seasonal Naïve">
        <polyline points="12,34 32,26 52,28 72,30 92,62 112,68" fill="none" stroke="#15263C" strokeWidth="2.4" />
        <line x1="114" y1="12" x2="114" y2="82" stroke="#CCD9E8" strokeDasharray="3 3" />
        <polyline points="116,34 136,26 156,28 176,30 196,62 216,68 236,34 256,26" fill="none" stroke="#0C53C5" strokeWidth="2.4" strokeDasharray="5 4" />
        <text x="122" y="18" fontSize="11" fontWeight="700" fill="#0C53C5">Pola 7 hari terakhir berulang</text>
      </svg>
    );
  }
  if (modelId === 'ma') {
    return (
      <svg viewBox="0 0 280 92" style={{ width: '100%', height: 92 }} aria-label="Ilustrasi cara kerja Moving Average MA14 rekursif">
        <rect x="26" y="20" width="88" height="52" rx="6" fill="rgba(40,123,238,0.12)" stroke="#287BEE" strokeDasharray="3 2" />
        <polyline points="12,56 38,32 64,48 90,28 114,50" fill="none" stroke="#15263C" strokeWidth="2.2" />
        <polyline points="114,42 152,43 190,44 228,44 264,44" fill="none" stroke="#0C53C5" strokeWidth="2.4" strokeDasharray="5 4" />
        <text x="32" y="15" fontSize="10.5" fontWeight="700" fill="#08264B">Jendela 14 hari</text>
        <text x="126" y="28" fontSize="10.5" fontWeight="700" fill="#0C53C5">Rata-rata rekursif (≠ MA ARIMA)</text>
      </svg>
    );
  }
  if (modelId === 'hw') {
    return (
      <svg viewBox="0 0 280 92" style={{ width: '100%', height: 92 }} aria-label="Ilustrasi cara kerja Holt-Winters HW-2">
        <rect x="10" y="16" width="76" height="28" rx="7" fill="#EAF3FC" stroke="#0C53C5" />
        <text x="48" y="34" textAnchor="middle" fontSize="11" fontWeight="700" fill="#08264B">Level α≈1</text>
        <rect x="100" y="16" width="80" height="28" rx="7" fill="#EAF3FC" stroke="#0C53C5" />
        <text x="140" y="34" textAnchor="middle" fontSize="11" fontWeight="700" fill="#08264B">Tren φ=0,8</text>
        <rect x="194" y="16" width="76" height="28" rx="7" fill="#EAF3FC" stroke="#0C53C5" />
        <text x="232" y="34" textAnchor="middle" fontSize="11" fontWeight="700" fill="#08264B">Musim 7h</text>
        <text x="140" y="72" textAnchor="middle" fontSize="11" fontWeight="700" fill="#A74B23">Bias uji negatif: ramalan terlalu tinggi</text>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 280 92" style={{ width: '100%', height: 92 }} aria-label="Ilustrasi cara kerja SARIMA SA4">
      <rect x="12" y="16" width="118" height="32" rx="8" fill="#EAF3FC" stroke="#287BEE" />
      <text x="71" y="36" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="#08264B">Non-musim (1,0,1)</text>
      <text x="140" y="36" textAnchor="middle" fontSize="14" fontWeight="800" fill="#0C53C5">×</text>
      <rect x="150" y="16" width="118" height="32" rx="8" fill="#08264B" />
      <text x="209" y="36" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="#FFFFFF">Musim (0,1,1)₇</text>
      <text x="140" y="72" textAnchor="middle" fontSize="11" fontWeight="700" fill="#435B75">
        AR(1) 0,72 · MA(1) 0,16 · MA.S7 −0,98
      </text>
    </svg>
  );
}

export function Slide05Baselines({
  data,
  horizon,
  onChangeHorizon,
  motion,
  onOpenCode,
}: Slide05Props) {
  const [selected, setSelected] = useState<ModelId>('sarima');
  const [showActual, setShowActual] = useState(true);
  const [showForecast, setShowForecast] = useState(true);

  const { forecast, evaluation, validation } = data;
  const meta = MODEL_META[selected];
  const ev = getEvaluationRow(evaluation.records, selected, horizon, 'ex-ante')!;
  const valRow = validation.selectedSummary.find((v) => v.model === selected);

  const option = useMemo<EChartsOption>(() => {
    const tail = forecast.trainTail14;
    const testSlice = forecast.testRows.slice(0, horizon);
    const allDates = [...tail.map((t) => t.date), ...testSlice.map((r) => r.date)];
    const tailValues = [...tail.map((t) => t.actual), ...testSlice.map(() => null)];
    const actualValues = [...tail.map(() => null), ...testSlice.map((r) => r.actual)];
    const predValues = [...tail.map(() => null), ...testSlice.map((r) => r.exAnte[selected])];

    return {
      grid: { top: 46, right: 20, bottom: 44, left: 64 },
      legend: { top: 4, right: 14, textStyle: { fontSize: 13.5, fontWeight: 700, color: '#10223A' } },
      tooltip: {
        trigger: 'axis',
        confine: true,
        formatter: (params: unknown) => {
          const list = Array.isArray(params) ? params : [];
          const idx = (list[0] as { dataIndex?: number })?.dataIndex ?? 0;
          const date = allDates[idx];
          if (idx < tail.length) {
            return `<strong>${formatIdDate(date, 'long')}</strong> (Training)<br/>Aktual: <b>${formatIdNumber(tail[idx].actual, 2)}</b>`;
          }
          const r = testSlice[idx - tail.length];
          const p = r.exAnte[selected];
          const err = r.actual - p;
          return `<strong>${formatIdDate(r.date, 'long')}</strong> (Hari ke-${r.dayIndex})<br/>Aktual: <b>${formatIdNumber(r.actual, 2)}</b><br/>${meta.name}: <b>${formatIdNumber(p, 2)}</b><br/>Galat (Aktual − Pred): <b>${err >= 0 ? '+' : ''}${formatIdNumber(err, 2)}</b>`;
        },
      },
      xAxis: {
        type: 'category',
        data: allDates.map((d) => formatIdDate(d, 'dayMonth')),
        axisLabel: {
          fontSize: 12.5,
          color: '#435B75',
          interval: horizon === 14 ? 3 : 13,
        },
        axisLine: { lineStyle: { color: '#CCD9E8' } },
      },
      yAxis: {
        type: 'value',
        name: 'Demand (skala CSV)',
        min: 155,
        max: 290,
        nameTextStyle: { fontSize: 13, color: '#435B75', padding: [0, 0, 4, 24] },
        splitLine: { lineStyle: { color: '#EAF3FC' } },
        axisLabel: { fontSize: 13, color: '#435B75' },
      },
      series: [
        {
          name: 'Training (14h akhir)',
          type: 'line',
          showSymbol: false,
          lineStyle: { width: 1.6, color: '#91A3B9' },
          data: tailValues,
        },
        ...(showActual
          ? [
              {
                name: 'Aktual',
                type: 'line' as const,
                showSymbol: horizon === 14,
                symbolSize: 6,
                lineStyle: { width: 2.8, color: '#15263C' },
                itemStyle: { color: '#15263C' },
                data: actualValues,
                markLine: {
                  silent: true,
                  symbol: 'none',
                  lineStyle: { type: 'dotted' as const, color: '#435B75', width: 1.5 },
                  label: { formatter: 'Mulai Testing', fontSize: 12, color: '#435B75', fontWeight: 700 },
                  data: [{ xAxis: formatIdDate('2014-12-01', 'dayMonth') }],
                },
              },
            ]
          : []),
        ...(showForecast
          ? [
              {
                name: `${meta.name} (${meta.candidate})`,
                type: 'line' as const,
                showSymbol: horizon === 14,
                symbol: meta.symbol,
                symbolSize: 6,
                lineStyle: { width: 2.6, type: 'dashed' as const, color: meta.color },
                itemStyle: { color: meta.color },
                data: predValues,
              },
            ]
          : []),
      ],
    };
  }, [forecast, horizon, selected, meta, showActual, showForecast]);

  return (
    <section className="slide-root slide-root--paper" aria-label="Slide 5: Model pembanding sederhana dan SARIMA">
      <div className="slide-topbar" data-safe="true">
        <div className="slide-kicker">
          <span className="slide-kicker-num">05</span>
          <span>Model Pembanding (Univariat)</span>
        </div>
        <div className="slide-top-actions">
          <div className="segmented" role="group" aria-label="Pilih horizon ramalan">
            {([14, 90] as Horizon[]).map((h) => (
              <button
                key={h}
                type="button"
                className="segmented-btn"
                aria-pressed={horizon === h}
                onClick={() => onChangeHorizon(h)}
              >
                {h} hari
              </button>
            ))}
          </div>
          <button
            type="button"
            className="action-btn"
            aria-pressed={showActual}
            onClick={() => setShowActual((v) => !v)}
          >
            {showActual ? <Eye size={15} /> : <EyeOff size={15} />} Aktual
          </button>
          <button
            type="button"
            className="action-btn"
            aria-pressed={showForecast}
            onClick={() => setShowForecast((v) => !v)}
          >
            {showForecast ? <Eye size={15} /> : <EyeOff size={15} />} Prediksi
          </button>
          <button type="button" className="action-btn" onClick={onOpenCode}>
            <Code2 size={15} /> Lihat kode
          </button>
        </div>
      </div>

      <div className="slide-header" data-safe="true" style={{ marginBottom: 14 }}>
        <div>
          <h1 className="slide-title">Seberapa baik model sederhana membaca pola?</h1>
          <p className="slide-subtitle">
            Lima model berbasis histori permintaan listrik tanpa faktor suhu maupun hari libur — termasuk evaluasi jujur Holt–Winters.
          </p>
        </div>
      </div>

      <div className="slide-body">
        <div className="grid-12">
          {/* Left 3 cols: Catalog selector of 5 models */}
          <div className="col-3" style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            {BASELINE_IDS.map((id) => {
              const m = MODEL_META[id];
              const row = getEvaluationRow(evaluation.records, id, horizon, 'ex-ante')!;
              const isAct = id === selected;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={isAct}
                  onClick={() => setSelected(id)}
                  style={{
                    flex: '1 1 0',
                    textAlign: 'left',
                    padding: '12px 15px',
                    borderRadius: 14,
                    border: isAct ? `2px solid ${m.color}` : '1px solid var(--rule)',
                    background: isAct ? 'var(--navy)' : 'var(--white)',
                    color: isAct ? '#FFFFFF' : 'var(--ink)',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    gap: 3,
                    transition: 'all var(--dur-micro) ease',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 16.5, fontWeight: 800 }}>{m.name}</span>
                    <span
                      style={{
                        fontSize: 14.5,
                        fontWeight: 800,
                        color: isAct ? '#83C8F1' : id === 'hw' ? 'var(--warning)' : 'var(--blue)',
                      }}
                    >
                      {formatIdNumber(row.RMSE, 2)}
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, color: isAct ? '#C6DCF3' : 'var(--muted)' }}>
                    <span>{m.candidate} · {m.owner.split(' ')[0]}</span>
                    <span>RMSE {horizon}h</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Center 6 cols: Large focused chart */}
          <div className="col-6 panel" style={{ padding: '16px 18px' }}>
            <div className="panel-header" style={{ marginBottom: 6 }}>
              <div>
                <h2 className="panel-title">
                  Aktual vs {meta.name} ({meta.candidate}) — {horizon} Hari Ex-Ante
                </h2>
                <p className="panel-subtitle">
                  Pengujian {horizon === 14 ? '1–14 Desember 2014' : '1 Desember 2014–28 Februari 2015'} · Satuan: Demand (skala CSV)
                </p>
              </div>
            </div>
            <div style={{ flex: '1 1 auto', minHeight: 0 }}>
              <EChartBox option={option} motion={motion} ariaLabel={`Grafik ramalan ${meta.name} ${horizon} hari`} />
            </div>
          </div>

          {/* Right 3 cols: Mechanism + metrics + honest note */}
          <div className="col-3" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="panel" style={{ padding: '15px 16px', gap: 8 }}>
              <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--blue)', textTransform: 'uppercase' }}>
                Metrik Uji ({horizon} Hari)
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
                {[
                  ['RMSE', formatIdNumber(ev.RMSE, 2)],
                  ['MAE', formatIdNumber(ev.MAE, 2)],
                  ['MAPE', formatIdPercent(ev.MAPE, 2)],
                  ['Bias', `${ev.Bias >= 0 ? '+' : ''}${formatIdNumber(ev.Bias, 2)}`],
                ].map(([l, v]) => (
                  <div key={l} style={{ padding: '8px 10px', borderRadius: 10, background: 'var(--paper)' }}>
                    <div style={{ fontSize: 12, color: 'var(--muted)', fontWeight: 700 }}>{l}</div>
                    <div style={{ fontSize: 19, fontWeight: 800, color: 'var(--navy)' }}>{v}</div>
                  </div>
                ))}
              </div>
              {valRow && (
                <div style={{ fontSize: 12.5, color: 'var(--muted)', fontWeight: 600 }}>
                  Skor validasi (8 origin): <strong>{formatIdNumber(valRow.savedMeanScore, 2)}</strong>
                </div>
              )}
            </div>

            <div className="panel panel--ice" style={{ flex: '1 1 auto', padding: '15px 16px', gap: 8 }}>
              <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--navy)', textTransform: 'uppercase' }}>
                Cara Kerja · {meta.candidate}
              </div>
              <MechanismDiagram modelId={selected} />
              <div style={{ fontSize: 14, color: 'var(--ink)', lineHeight: 1.4 }}>{meta.summary}</div>
              {selected === 'hw' && (
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--warning)' }}>
                  HW-2 lebih buruk dari baseline pada uji (bias {formatIdNumber(ev.Bias, 2)}) — tetap ditampilkan jujur.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <footer className="slide-footer" data-safe="true">
        <div className="slide-footer-takeaway">
          <span className="takeaway-pill">Inti Slide</span>
          <span>SARIMA SA4 terbaik di kelompok univariat (RMSE 12,77 / 24,28), namun belum membaca suhu &amp; hari libur.</span>
        </div>
        <div className="slide-footer-source">
          Sumber: Naive, Moving_Average, Exponential_Smoothing, &amp; SARIMA.ipynb
        </div>
      </footer>
    </section>
  );
}
