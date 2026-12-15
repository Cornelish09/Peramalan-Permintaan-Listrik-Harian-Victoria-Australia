import { useEffect, useMemo, useState } from 'react';
import type { EChartsOption } from 'echarts';
import { Play, Pause, Activity, Code2, Eye, EyeOff } from 'lucide-react';
import {
  formatIdDate,
  formatIdNumber,
  type Horizon,
  type MotionMode,
  type PresentationDataset,
} from '../data/schema';
import { Hybrid3DStack } from '../components/three/Hybrid3DStack';
import { EChartBox } from '../components/charts/EChartBox';
import { ModalDialog } from '../components/overlays/ModalDialog';

interface Slide08Props {
  data: PresentationDataset;
  horizon: Horizon;
  onChangeHorizon: (h: Horizon) => void;
  motion: MotionMode;
  onOpenCode: () => void;
  isPrint?: boolean;
}

export function Slide08Hybrid({
  data,
  horizon,
  onChangeHorizon,
  motion,
  onOpenCode,
  isPrint = false,
}: Slide08Props) {
  const [activeStep, setActiveStep] = useState(4);
  const [playing, setPlaying] = useState(false); // Default PAUSED per spec
  const [dateIdx, setDateIdx] = useState(24); // 2014-12-25 (Hari Natal: koreksi GB signifikan -8,46)
  const [showCorrection, setShowCorrection] = useState(true);
  const [acfOpen, setAcfOpen] = useState(false);

  const { forecast, diagnostics } = data;
  const maxDayIdx = horizon - 1;
  const safeDayIdx = Math.min(dateIdx, maxDayIdx);
  const traceRow = forecast.hybridTrace[safeDayIdx] ?? forecast.hybridTrace[0];
  const base = import.meta.env.BASE_URL ?? './';
  const asset = (p: string) => `${base.endsWith('/') ? base : `${base}/`}${p}`;

  useEffect(() => {
    if (!playing || motion === 'off') return;
    const id = window.setInterval(() => {
      setActiveStep((s) => (s >= 5 ? 1 : s + 1));
    }, 1800);
    return () => window.clearInterval(id);
  }, [playing, motion]);

  const topChartOption = useMemo<EChartsOption>(() => {
    const slice = forecast.testRows.slice(0, horizon);
    const dates = slice.map((r) => formatIdDate(r.date, 'dayMonth'));
    const selectedDateLabel = formatIdDate(traceRow.date, 'dayMonth');

    return {
      grid: { top: 32, right: 16, bottom: 28, left: 56 },
      legend: { top: 2, right: 10, textStyle: { fontSize: 12.5, fontWeight: 700, color: '#10223A' } },
      tooltip: {
        trigger: 'axis',
        confine: true,
        formatter: (params: unknown) => {
          const list = Array.isArray(params) ? params : [];
          const idx = (list[0] as { dataIndex?: number })?.dataIndex ?? 0;
          const r = slice[idx];
          if (!r) return '';
          return `<strong>${formatIdDate(r.date, 'long')}</strong><br/>Aktual (evaluasi): <b>${formatIdNumber(r.actual, 2)}</b><br/>SARIMAX: <b>${formatIdNumber(r.exAnte.sarimax, 2)}</b><br/>Hybrid: <b>${formatIdNumber(r.exAnte.hybrid, 2)}</b><br/>Koreksi GB: <b>${r.correctionGB >= 0 ? '+' : ''}${formatIdNumber(r.correctionGB, 2)}</b>`;
        },
      },
      xAxis: {
        type: 'category',
        data: dates,
        axisLabel: { fontSize: 11.5, color: '#435B75', interval: horizon === 14 ? 2 : 14 },
        axisLine: { lineStyle: { color: '#CCD9E8' } },
      },
      yAxis: {
        type: 'value',
        name: 'Demand',
        min: 160,
        max: 285,
        nameTextStyle: { fontSize: 11.5, color: '#435B75' },
        axisLabel: { fontSize: 11.5, color: '#435B75' },
        splitLine: { lineStyle: { color: '#EAF3FC' } },
      },
      series: [
        {
          name: 'Aktual',
          type: 'line',
          showSymbol: false,
          lineStyle: { width: 2.2, color: '#15263C' },
          itemStyle: { color: '#15263C' },
          data: slice.map((r) => r.actual),
          markLine: {
            silent: true,
            symbol: 'none',
            lineStyle: { type: 'dotted', color: '#0C53C5', width: 1.6 },
            label: { show: false },
            data: [{ xAxis: selectedDateLabel }],
          },
        },
        {
          name: 'SARIMAX',
          type: 'line',
          showSymbol: false,
          lineStyle: { width: 2.1, type: 'dashed', color: '#087B88' },
          itemStyle: { color: '#087B88' },
          data: slice.map((r) => r.exAnte.sarimax),
        },
        {
          name: 'Hybrid (GB1)',
          type: 'line',
          showSymbol: false,
          lineStyle: { width: 2.4, color: '#7355B5' },
          itemStyle: { color: '#7355B5' },
          data: slice.map((r) => r.exAnte.hybrid),
        },
      ],
    };
  }, [forecast.testRows, horizon, traceRow.date]);

  const corrChartOption = useMemo<EChartsOption>(() => {
    const slice = forecast.testRows.slice(0, horizon);
    const dates = slice.map((r) => formatIdDate(r.date, 'dayMonth'));
    const selectedDateLabel = formatIdDate(traceRow.date, 'dayMonth');

    return {
      grid: { top: 34, right: 20, bottom: 28, left: 56 },
      tooltip: {
        trigger: 'axis',
        confine: true,
        formatter: (params: unknown) => {
          const list = Array.isArray(params) ? params : [];
          const idx = (list[0] as { dataIndex?: number })?.dataIndex ?? 0;
          const r = slice[idx];
          if (!r) return '';
          return `<strong>${formatIdDate(r.date, 'long')}</strong><br/>Koreksi GB: <b>${r.correctionGB >= 0 ? '+' : ''}${formatIdNumber(r.correctionGB, 2)}</b> (skala CSV)`;
        },
      },
      xAxis: {
        type: 'category',
        data: dates,
        axisLabel: { fontSize: 11.5, color: '#435B75', interval: horizon === 14 ? 2 : 14 },
        axisLine: { lineStyle: { color: '#CCD9E8' } },
      },
      yAxis: {
        type: 'value',
        name: 'Koreksi GB',
        min: -10,
        max: 4,
        nameTextStyle: { fontSize: 11.5, color: '#7355B5', fontWeight: 700 },
        axisLabel: { fontSize: 11.5, color: '#435B75' },
        splitLine: { lineStyle: { color: '#EAF3FC' } },
      },
      series: [
        {
          name: 'Koreksi_GB',
          type: 'line',
          showSymbol: horizon === 14,
          symbolSize: 5,
          lineStyle: { width: 2.3, color: '#7355B5' },
          itemStyle: { color: '#7355B5' },
          areaStyle: { color: 'rgba(115, 85, 181, 0.12)' },
          data: slice.map((r) => r.correctionGB),
          markLine: {
            silent: true,
            symbol: 'none',
            data: [
              { yAxis: 0, lineStyle: { type: 'dashed', color: '#435B75', width: 1.4 }, label: { formatter: '0', fontSize: 11 } },
              { xAxis: selectedDateLabel, lineStyle: { type: 'dotted', color: '#0C53C5', width: 1.5 }, label: { show: false } },
            ],
          },
        },
      ],
    };
  }, [forecast.testRows, horizon, traceRow.date]);

  const lagEntries = Object.entries(traceRow.lags);

  return (
    <section className="slide-root" aria-label="Slide 8: Model Wajib 2 Hybrid SARIMAX-Gradient Boosting">
      <div className="slide-topbar" data-safe="true">
        <div className="slide-kicker">
          <span className="slide-kicker-num">08</span>
          <span>Model Wajib 2 · Hybrid SARIMAX–Gradient Boosting (GB1)</span>
        </div>
        <div className="slide-top-actions">
          <div className="segmented" role="group" aria-label="Pilih horizon Hybrid">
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
            className={`action-btn ${playing ? 'action-btn--primary' : ''}`}
            aria-pressed={playing}
            disabled={motion === 'off'}
            onClick={() => setPlaying((p) => !p)}
          >
            {playing ? <Pause size={14} /> : <Play size={14} />} {playing ? 'Jeda' : 'Putar langkah'}
          </button>
          <button type="button" className="action-btn" onClick={() => setAcfOpen(true)}>
            <Activity size={15} /> ACF Residual
          </button>
          <button type="button" className="action-btn" onClick={onOpenCode}>
            <Code2 size={15} /> Lihat kode
          </button>
        </div>
      </div>

      <div className="slide-header" data-safe="true" style={{ marginBottom: 12 }}>
        <div>
          <h1 className="slide-title">Bisakah model belajar dari kesalahan SARIMAX?</h1>
        </div>
        <div
          className="hybrid-formula"
          style={{
            padding: '10px 18px',
            borderRadius: 14,
            background: 'var(--navy)',
            color: '#FFFFFF',
            fontSize: 16.5,
            fontWeight: 800,
            whiteSpace: 'nowrap',
          }}
        >
          Ramalan Hybrid = <span style={{ color: '#83C8F1' }}>Ramalan SARIMAX</span> +{' '}
          <span style={{ color: '#D3C3FA' }}>Koreksi residual</span>
        </div>
      </div>

      <div className="slide-body" style={{ gap: 14 }}>
        <div className="grid-12">
          {/* Left 6 cols: Interactive 3D stack + live recursive date inspector */}
          <div className="col-6 panel" style={{ padding: '14px 16px', gap: 10 }}>
            <div style={{ flex: '1 1 auto', minHeight: 0 }}>
              <Hybrid3DStack
                activeStep={activeStep}
                onSelectStep={setActiveStep}
                traceRow={traceRow}
                motion={motion}
                isPrint={isPrint}
              />
            </div>

            {/* Live date slider + recursive lag provenance badges */}
            <div
              style={{
                padding: '11px 14px',
                borderRadius: 13,
                background: 'var(--ice)',
                border: '1px solid #bcd8f4',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div className="hybrid-date" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <label htmlFor="hybrid-date-slider" style={{ fontSize: 13.5, fontWeight: 800, color: 'var(--navy)', whiteSpace: 'nowrap' }}>
                  Tanggal Uji (Hari #{traceRow.step}): {formatIdDate(traceRow.date, 'long')}
                </label>
                <input
                  id="hybrid-date-slider"
                  type="range"
                  min={0}
                  max={maxDayIdx}
                  step={1}
                  value={safeDayIdx}
                  onChange={(e) => setDateIdx(Number(e.target.value))}
                  style={{ flex: 1, accentColor: '#7355B5', cursor: 'pointer' }}
                />
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                  {lagEntries.map(([lagKey, info]) => {
                    const isRec = info.source === 'predicted_recursive';
                    return (
                      <span
                        key={lagKey}
                        title={isRec ? 'Berasal dari prediksi koreksi sebelumnya (rekursif)' : 'Berasal dari residual data latih'}
                        style={{
                          padding: '3px 8px',
                          borderRadius: 7,
                          fontSize: 12,
                          fontWeight: 700,
                          background: isRec ? '#EFEAF9' : '#FFFFFF',
                          border: `1px solid ${isRec ? '#7355B5' : '#CCD9E8'}`,
                          color: isRec ? '#5B3E9E' : '#10223A',
                        }}
                      >
                        {lagKey.replace('_', ' ')}: {formatIdNumber(info.value, 1)} ({isRec ? 'rekursif' : 'latih'})
                      </span>
                    );
                  })}
                </div>
                <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--muted)' }}>
                  Aktual: {formatIdNumber(traceRow.actual, 2)} (evaluasi saja)
                </span>
              </div>
            </div>
          </div>

          {/* Right 6 cols: Synchronized 2D charts (Forecast top, Separate Correction zero-line bottom) */}
          <div className="col-6 panel panel--paper" style={{ padding: '14px 16px', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <div>
                <h2 className="panel-title">Perbandingan SARIMAX vs Hybrid ({horizon} Hari Ex-Ante)</h2>
                <p className="panel-subtitle">
                  HistGradientBoostingRegressor (GB1, 1.784 baris latih, bobot 1,0) — bukan NN/LSTM/XGBoost.
                </p>
              </div>
              <button
                type="button"
                className="tb-btn"
                aria-pressed={showCorrection}
                onClick={() => setShowCorrection((v) => !v)}
                style={{ height: 30, fontSize: 12.5 }}
              >
                {showCorrection ? <Eye size={13} /> : <EyeOff size={13} />} Panel koreksi
              </button>
            </div>

            <div style={{ flex: showCorrection ? '1.35 1 0' : '1 1 0', minHeight: 0, background: 'var(--white)', borderRadius: 12, border: '1px solid var(--rule)', padding: 4 }}>
              <EChartBox option={topChartOption} motion={motion} ariaLabel="Grafik Aktual, SARIMAX, dan Hybrid" />
            </div>

            {showCorrection && (
              <div style={{ flex: '0.85 1 0', minHeight: 0, background: 'var(--white)', borderRadius: 12, border: '1px solid var(--rule)', padding: 4 }}>
                <EChartBox option={corrChartOption} motion={motion} ariaLabel="Grafik terpisah koreksi residual Gradient Boosting dengan garis nol" />
              </div>
            )}
          </div>
        </div>
      </div>

      <footer className="slide-footer" data-safe="true">
        <div className="slide-footer-takeaway">
          <span className="takeaway-pill">Inti Slide</span>
          <span>GB1 memprediksi koreksi residual secara rekursif tanpa menyentuh aktual testing — efeknya berbeda di 14 vs 90 hari.</span>
        </div>
        <div className="slide-footer-source">
          Sumber: Hybrid_Models.ipynb (1.784 baris latih GB, 10 fitur) · Bobot koreksi = 1,0
        </div>
      </footer>

      <ModalDialog
        open={acfOpen}
        onClose={() => setAcfOpen(false)}
        title="Diagnostik Residual SARIMAX vs Hybrid (Fitted / In-Sample)"
        subtitle="ACF residual Hybrid bersifat in-sample (fitted) sehingga bukan bukti generalisasi out-of-sample."
      >
        <p style={{ marginTop: 0 }}>
          Model Hybrid melatih <strong>HistGradientBoostingRegressor</strong> (<code>max_iter=60, max_leaf_nodes=7, min_samples_leaf=30, l2_regularization=5.0, learning_rate=0.05</code>) pada {diagnostics.hybrid.gbTrainingRows} observasi residual setelah membuang 14 burn-in dan 28 lag awal.
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 14 }}>
          <img
            src={asset('assets/notebook-plots/13_residual_hybrid.png')}
            alt="Plot ACF residual SARIMAX vs Hybrid fitted asli dari notebook"
            style={{ width: '100%', borderRadius: 10, border: '1px solid var(--rule)' }}
          />
          <img
            src={asset('assets/notebook-plots/07_koreksi_hybrid.png')}
            alt="Plot pengaruh koreksi hybrid asli dari notebook"
            style={{ width: '100%', borderRadius: 10, border: '1px solid var(--rule)' }}
          />
        </div>
      </ModalDialog>
    </section>
  );
}
