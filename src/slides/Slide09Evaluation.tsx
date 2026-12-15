import { useMemo, useState } from 'react';
import type { EChartsOption } from 'echarts';
import { LineChart, Table2, Code2, ArrowDownRight, ArrowUpRight } from 'lucide-react';
import {
  CORE_MODELS,
  formatIdDate,
  formatIdNumber,
  formatIdPercent,
  MODEL_META,
  type Horizon,
  type Metric,
  type ModelId,
  type MotionMode,
  type PresentationDataset,
} from '../data/schema';
import { getEvaluationRow, rankModels } from '../data/load';
import { EChartBox } from '../components/charts/EChartBox';
import { ModalDialog } from '../components/overlays/ModalDialog';

interface Slide09Props {
  data: PresentationDataset;
  horizon: Horizon;
  onChangeHorizon: (h: Horizon) => void;
  metric: Metric;
  onChangeMetric: (m: Metric) => void;
  motion: MotionMode;
  onOpenCode: () => void;
}

export function Slide09Evaluation({
  data,
  horizon,
  onChangeHorizon,
  metric,
  onChangeMetric,
  motion,
  onOpenCode,
}: Slide09Props) {
  const [coreOnly, setCoreOnly] = useState(false);
  const [evalSource, setEvalSource] = useState<'testing' | 'validation'>('testing');
  const [tableOpen, setTableOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareModels, setCompareModels] = useState<ModelId[]>(['tsr', 'sarimax', 'hybrid']);

  const { evaluation, validation, forecast } = data;

  const rankedTesting = useMemo(
    () => rankModels(evaluation.records, horizon, metric, 'ex-ante', coreOnly),
    [evaluation.records, horizon, metric, coreOnly],
  );

  const rankedValidation = useMemo(() => {
    const filtered = validation.selectedSummary.filter((v) => !coreOnly || CORE_MODELS.includes(v.model));
    return [...filtered].sort((a, b) => {
      const av = horizon === 14 ? a.mean14 : a.mean90;
      const bv = horizon === 14 ? b.mean14 : b.mean90;
      return av - bv;
    });
  }, [validation.selectedSummary, horizon, coreOnly]);

  const sx14 = getEvaluationRow(evaluation.records, 'sarimax', 14, 'ex-ante')!;
  const hy14 = getEvaluationRow(evaluation.records, 'hybrid', 14, 'ex-ante')!;
  const sx90 = getEvaluationRow(evaluation.records, 'sarimax', 90, 'ex-ante')!;
  const hy90 = getEvaluationRow(evaluation.records, 'hybrid', 90, 'ex-ante')!;
  const tsr14 = getEvaluationRow(evaluation.records, 'tsr', 14, 'ex-ante')!;
  const tsr90 = getEvaluationRow(evaluation.records, 'tsr', 90, 'ex-ante')!;

  const unitLabel = evalSource === 'validation' ? 'RMSE Validasi (skala CSV)' : metric === 'MAPE' ? 'MAPE (%)' : `${metric} (skala CSV)`;

  const barOption = useMemo<EChartsOption>(() => {
    const items =
      evalSource === 'testing'
        ? rankedTesting.map((r) => ({
            model: r.model,
            label: `${MODEL_META[r.model].shortName}`,
            value: r[metric],
            isCore: MODEL_META[r.model].isCore,
            color: MODEL_META[r.model].color,
          }))
        : rankedValidation.map((v) => ({
            model: v.model,
            label: `${MODEL_META[v.model].shortName}`,
            value: horizon === 14 ? v.mean14 : v.mean90,
            isCore: MODEL_META[v.model].isCore,
            color: MODEL_META[v.model].color,
          }));

    // Reverse so #1 (smallest error) sits at the very top of the horizontal bar chart
    const ordered = [...items].reverse();

    return {
      grid: { top: 20, right: 78, bottom: 42, left: 158 },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        confine: true,
        formatter: (params: unknown) => {
          const list = Array.isArray(params) ? params : [];
          const idx = (list[0] as { dataIndex?: number })?.dataIndex ?? 0;
          const it = ordered[idx];
          if (!it) return '';
          const m = MODEL_META[it.model];
          if (evalSource === 'validation') {
            return `<strong>${m.name} (${m.candidate})</strong><br/>Mean RMSE Validasi ${horizon}h (8 origin): <b>${formatIdNumber(it.value, 4)}</b>`;
          }
          const rec = getEvaluationRow(evaluation.records, it.model, horizon, 'ex-ante')!;
          return `<strong>${m.name} (${m.candidate})</strong><br/>RMSE: <b>${formatIdNumber(rec.RMSE, 4)}</b><br/>MAE: <b>${formatIdNumber(rec.MAE, 4)}</b><br/>MAPE: <b>${formatIdPercent(rec.MAPE, 4)}</b><br/>MASE: ${formatIdNumber(rec.MASE, 3)} · Bias: ${formatIdNumber(rec.Bias, 2)}`;
        },
      },
      xAxis: {
        type: 'value',
        min: 0, // Strict zero baseline!
        name: unitLabel,
        nameLocation: 'middle',
        nameGap: 26,
        nameTextStyle: { fontSize: 13.5, fontWeight: 700, color: '#10223A' },
        splitLine: { lineStyle: { color: '#EAF3FC' } },
        axisLabel: { fontSize: 13, color: '#435B75', hideOverlap: true },
      },
      yAxis: {
        type: 'category',
        data: ordered.map((d) => d.label),
        axisLine: { lineStyle: { color: '#CCD9E8' } },
        axisLabel: {
          fontSize: 14.5,
          fontWeight: 700,
          color: '#08264B',
        },
      },
      series: [
        {
          name: unitLabel,
          type: 'bar',
          barMaxWidth: 32,
          data: ordered.map((d) => ({
            value: d.value,
            itemStyle: {
              color: {
                type: 'linear',
                x: 0,
                y: 0,
                x2: 0,
                y2: 1,
                colorStops: [
                  { offset: 0, color: d.color },
                  { offset: 1, color: `${d.color}ad` },
                ],
              },
              borderRadius: [0, 5, 5, 0],
              opacity: d.isCore ? 1 : 0.82,
            },
          })),
          label: {
            show: true,
            position: 'right',
            distance: 8,
            fontSize: 14.5,
            fontWeight: 800,
            color: '#08264B',
            formatter: (p: unknown) => {
              const v = (p as { value: number }).value;
              return evalSource === 'testing' && metric === 'MAPE'
                ? formatIdPercent(v, 2)
                : formatIdNumber(v, 2);
            },
          },
        },
      ],
      media: [{
        query: { maxWidth: 460 },
        option: {
          grid: { left: 105, right: 47, bottom: 38, top: 10 },
          xAxis: { splitNumber: 4, nameGap: 21, axisLabel: { fontSize: 11 } },
          yAxis: { axisLabel: { fontSize: 11, interval: 0 } },
          series: [{ barMaxWidth: 21, label: { fontSize: 11, distance: 4 } }],
        },
      }],
    };
  }, [rankedTesting, rankedValidation, evalSource, metric, horizon, unitLabel, evaluation.records]);

  const compareOption = useMemo<EChartsOption>(() => {
    const slice = forecast.testRows.slice(0, horizon);
    return {
      grid: { top: 38, right: 20, bottom: 42, left: 60 },
      legend: { top: 4, textStyle: { fontSize: 13, fontWeight: 700 } },
      tooltip: { trigger: 'axis', confine: true },
      xAxis: {
        type: 'category',
        data: slice.map((r) => formatIdDate(r.date, 'dayMonth')),
        axisLabel: { interval: horizon === 14 ? 2 : 12, fontSize: 12 },
      },
      yAxis: { type: 'value', name: 'Demand (skala CSV)', min: 155, max: 290, splitLine: { lineStyle: { color: '#EAF3FC' } } },
      series: [
        {
          name: 'Aktual',
          type: 'line',
          showSymbol: false,
          lineStyle: { width: 2.8, color: '#15263C' },
          data: slice.map((r) => r.actual),
        },
        ...compareModels.map((mid) => ({
          name: MODEL_META[mid].shortName,
          type: 'line' as const,
          showSymbol: false,
          lineStyle: {
            width: 2.3,
            color: MODEL_META[mid].color,
            type: MODEL_META[mid].lineDash,
          },
          data: slice.map((r) => r.exAnte[mid]),
        })),
      ],
    };
  }, [forecast.testRows, horizon, compareModels]);

  const toggleCompareModel = (id: ModelId) => {
    setCompareModels((prev) => {
      if (prev.includes(id)) return prev.length > 1 ? prev.filter((x) => x !== id) : prev;
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  return (
    <section className="slide-root slide-root--paper" aria-label="Slide 9: Evaluasi dan Peringkat Seluruh Model">
      <div className="slide-topbar" data-safe="true">
        <div className="slide-kicker">
          <span className="slide-kicker-num">09</span>
          <span>Evaluasi Out-of-Sample &amp; Peringkat</span>
        </div>
        <div className="slide-top-actions">
          <div className="segmented" role="group" aria-label="Horizon evaluasi">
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
          {evalSource === 'testing' && (
            <div className="segmented" role="group" aria-label="Metrik evaluasi">
              {(['RMSE', 'MAE', 'MAPE'] as Metric[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  className="segmented-btn"
                  aria-pressed={metric === m}
                  onClick={() => onChangeMetric(m)}
                >
                  {m}
                </button>
              ))}
            </div>
          )}
          <button type="button" className="action-btn" onClick={() => setCompareOpen(true)}>
            <LineChart size={15} /> Lihat ramalan
          </button>
          <button type="button" className="action-btn" onClick={() => setTableOpen(true)}>
            <Table2 size={15} /> Tabel
          </button>
          <button type="button" className="action-btn" onClick={onOpenCode}>
            <Code2 size={15} /> Kode
          </button>
        </div>
      </div>

      <div className="slide-header" data-safe="true" style={{ marginBottom: 12 }}>
        <div>
          <h1 className="slide-title">TSR paling konsisten pada pengujian ini</h1>
        </div>
        <div className="evaluation-filters" style={{ display: 'flex', gap: 8, flex: '0 0 auto' }}>
          <div className="segmented" role="group" aria-label="Filter model">
            <button type="button" className="segmented-btn" aria-pressed={!coreOnly} onClick={() => setCoreOnly(false)} style={{ padding: '6px 12px', fontSize: 13.5 }}>
              Semua 8 model
            </button>
            <button type="button" className="segmented-btn" aria-pressed={coreOnly} onClick={() => setCoreOnly(true)} style={{ padding: '6px 12px', fontSize: 13.5 }}>
              3 model inti
            </button>
          </div>
          <div className="segmented" role="group" aria-label="Sumber evaluasi">
            <button type="button" className="segmented-btn" aria-pressed={evalSource === 'testing'} onClick={() => setEvalSource('testing')} style={{ padding: '6px 12px', fontSize: 13.5 }}>
              Testing Ex-Ante
            </button>
            <button type="button" className="segmented-btn" aria-pressed={evalSource === 'validation'} onClick={() => setEvalSource('validation')} style={{ padding: '6px 12px', fontSize: 13.5 }}>
              Validasi 8 Origin
            </button>
          </div>
        </div>
      </div>

      <div className="slide-body">
        <div className="grid-12">
          {/* Left 8 cols: Zero-baseline horizontal bar ranking */}
          <div className="col-8 panel" style={{ padding: '16px 20px' }}>
            <div className="panel-header" style={{ marginBottom: 6 }}>
              <div>
                <h2 className="panel-title">
                  {evalSource === 'testing'
                    ? `Peringkat ${metric} Out-of-Sample (${horizon} Hari, Skenario Ex-Ante)`
                    : `Rata-Rata RMSE Validasi 8 Origin (${horizon} Hari — Terpisah dari Testing)`}
                </h2>
                <p className="panel-subtitle">
                  {evalSource === 'testing'
                    ? 'Nilai lebih kecil lebih baik · Sumbu mulai dari 0 · 3 model inti disorot penuh.'
                    : 'Skor validasi lintas 8 origin kronologis (Nov 2012–Agu 2014) yang dipakai untuk seleksi kandidat.'}
                </p>
              </div>
              <span style={{ padding: '4px 10px', borderRadius: 8, background: 'var(--ice)', fontSize: 12.5, fontWeight: 800, color: 'var(--navy)' }}>
                Lebih kecil lebih baik
              </span>
            </div>

            <div style={{ flex: '1 1 auto', minHeight: 0 }}>
              <EChartBox
                option={barOption}
                motion={motion}
                ariaLabel={`Grafik batang horizontal peringkat model ${metric} ${horizon} hari`}
              />
            </div>
          </div>

          {/* Right 4 cols: Editorial Scorecard + SARIMAX vs Hybrid contrast */}
          <div className="col-4" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {/* TSR #1 card */}
            <div className="panel panel--navy" style={{ padding: '16px 18px', gap: 8 }}>
              <div style={{ fontSize: 12.5, fontWeight: 800, color: '#83C8F1', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                Peringkat #1 · Kedua Horizon &amp; 3 Metrik
              </div>
              <div style={{ fontSize: 22, fontWeight: 800 }}>Time Series Regression (M7)</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 2 }}>
                <div style={{ padding: '8px 10px', borderRadius: 10, background: 'rgba(255,255,255,0.1)' }}>
                  <div style={{ fontSize: 12, color: '#B4D6F4' }}>14 Hari Ex-Ante</div>
                  <div style={{ fontSize: 21, fontWeight: 800 }}>RMSE {formatIdNumber(tsr14.RMSE, 2)}</div>
                  <div style={{ fontSize: 12.5, color: '#D8EBF9' }}>MAPE {formatIdPercent(tsr14.MAPE, 2)}</div>
                </div>
                <div style={{ padding: '8px 10px', borderRadius: 10, background: 'rgba(255,255,255,0.1)' }}>
                  <div style={{ fontSize: 12, color: '#B4D6F4' }}>90 Hari Ex-Ante</div>
                  <div style={{ fontSize: 21, fontWeight: 800 }}>RMSE {formatIdNumber(tsr90.RMSE, 2)}</div>
                  <div style={{ fontSize: 12.5, color: '#D8EBF9' }}>MAPE {formatIdPercent(tsr90.MAPE, 2)}</div>
                </div>
              </div>
            </div>

            {/* SARIMAX vs Hybrid card */}
            <div className="panel" style={{ flex: '1 1 auto', padding: '16px 18px', justifyContent: 'space-between', gap: 10 }}>
              <div>
                <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--hybrid)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Kontras Model Wajib: SARIMAX vs Hybrid
                </div>
                <p style={{ margin: '6px 0 0 0', fontSize: 16, fontWeight: 800, color: 'var(--navy)', lineHeight: 1.35 }}>
                  Hybrid membantu pada ramalan 90 hari, tetapi tidak pada 14 hari.
                </p>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ padding: '10px 12px', borderRadius: 11, background: '#FDF2EC', border: '1px solid #E4B59C', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontSize: 12.5, fontWeight: 800, color: 'var(--warning)' }}>HORIZON 14 HARI</div>
                    <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--ink)' }}>
                      {formatIdNumber(sx14.RMSE, 2)} → {formatIdNumber(hy14.RMSE, 2)}
                    </div>
                  </div>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 17, fontWeight: 800, color: 'var(--warning)' }}>
                    <ArrowUpRight size={18} /> +{formatIdPercent(Math.abs(evaluation.comparisons.hybridVsSarimax14Pct), 2)}
                  </span>
                </div>

                <div style={{ padding: '10px 12px', borderRadius: 11, background: '#EAF6F7', border: '1px solid #A8DCE0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontSize: 12.5, fontWeight: 800, color: 'var(--sarimax)' }}>HORIZON 90 HARI</div>
                    <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--ink)' }}>
                      {formatIdNumber(sx90.RMSE, 2)} → {formatIdNumber(hy90.RMSE, 2)}
                    </div>
                  </div>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 17, fontWeight: 800, color: 'var(--sarimax)' }}>
                    <ArrowDownRight size={18} /> −{formatIdPercent(Math.abs(evaluation.comparisons.hybridVsSarimax90Pct), 2)}
                  </span>
                </div>
              </div>

              <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                Perubahan dihitung dari angka sebelum pembulatan. Tanpa uji signifikansi formal antarmodel.
              </div>
            </div>
          </div>
        </div>
      </div>

      <footer className="slide-footer" data-safe="true">
        <div className="slide-footer-takeaway">
          <span className="takeaway-pill">Inti Slide</span>
          <span>TSR unggul konsisten di seluruh metrik; Hybrid mengurangi RMSE SARIMAX 2,94% di 90h namun menaikkan 2,95% di 14h.</span>
        </div>
        <div className="slide-footer-source">
          Sumber: 16_evaluasi seluruh 7 notebook (Ex-ante) · Satuan: Demand (skala CSV) &amp; %
        </div>
      </footer>

      {/* Modal 1: Overlay Forecast Comparison (max 3 models + actual) */}
      <ModalDialog
        open={compareOpen}
        onClose={() => setCompareOpen(false)}
        title={`Perbandingan Kurva Ramalan (${horizon} Hari Ex-Ante)`}
        subtitle="Pilih hingga 3 model untuk dibandingkan langsung terhadap seri Aktual."
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
          {(['tsr', 'sarimax', 'hybrid', 'sarima', 'seasonal-naive', 'hw', 'ma', 'naive'] as ModelId[]).map((mid) => {
            const on = compareModels.includes(mid);
            return (
              <button
                key={mid}
                type="button"
                aria-pressed={on}
                onClick={() => toggleCompareModel(mid)}
                className={`tb-btn ${on ? 'active' : ''}`}
              >
                {MODEL_META[mid].shortName}
              </button>
            );
          })}
        </div>
        <div style={{ height: 380 }}>
          <EChartBox option={compareOption} motion={motion} ariaLabel="Overlay grafik perbandingan model terpilih" />
        </div>
      </ModalDialog>

      {/* Modal 2: Full Accessible Table */}
      <ModalDialog
        open={tableOpen}
        onClose={() => setTableOpen(false)}
        title={`Tabel Evaluasi Lengkap — Horizon ${horizon} Hari (Skenario Ex-Ante)`}
        subtitle="Diurutkan berdasarkan RMSE terkecil. Presisi penuh berasal dari seri ramalan terverifikasi."
      >
        <table className="data-table">
          <thead>
            <tr>
              <th>Model</th>
              <th>Kandidat</th>
              <th className="num">MAE</th>
              <th className="num">RMSE</th>
              <th className="num">MAPE (%)</th>
              <th className="num">MASE</th>
              <th className="num">Bias</th>
            </tr>
          </thead>
          <tbody>
            {rankModels(evaluation.records, horizon, 'RMSE', 'ex-ante', false).map((r) => (
              <tr key={r.model} className={r.model === 'tsr' ? 'row-highlight' : ''}>
                <td><strong>{MODEL_META[r.model].name}</strong></td>
                <td>{MODEL_META[r.model].candidate}</td>
                <td className="num">{formatIdNumber(r.MAE, 2)}</td>
                <td className="num"><strong>{formatIdNumber(r.RMSE, 2)}</strong></td>
                <td className="num">{formatIdNumber(r.MAPE, 2)}</td>
                <td className="num">{formatIdNumber(r.MASE, 2)}</td>
                <td className="num">{formatIdNumber(r.Bias, 2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </ModalDialog>
    </section>
  );
}
