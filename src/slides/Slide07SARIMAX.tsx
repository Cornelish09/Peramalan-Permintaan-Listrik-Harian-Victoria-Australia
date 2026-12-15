import { useMemo, useState } from 'react';
import type { EChartsOption } from 'echarts';
import { AlertTriangle, Activity, Code2, Eye, EyeOff } from 'lucide-react';
import {
  formatIdDate,
  formatIdNumber,
  formatIdPercent,
  formatPValue,
  type Horizon,
  type MotionMode,
  type PresentationDataset,
} from '../data/schema';
import { getEvaluationRow } from '../data/load';
import { EChartBox } from '../components/charts/EChartBox';
import { ModalDialog } from '../components/overlays/ModalDialog';

interface Slide07Props {
  data: PresentationDataset;
  horizon: Horizon;
  onChangeHorizon: (h: Horizon) => void;
  motion: MotionMode;
  onOpenCode: () => void;
}

export function Slide07SARIMAX({
  data,
  horizon,
  onChangeHorizon,
  motion,
  onOpenCode,
}: Slide07Props) {
  const [exPost, setExPost] = useState(false);
  const [showActual, setShowActual] = useState(true);
  const [showForecast, setShowForecast] = useState(true);
  const [residOpen, setResidOpen] = useState(false);

  const { forecast, evaluation, diagnostics } = data;
  const sxDiag = diagnostics.sarimax;
  const ev = getEvaluationRow(evaluation.records, 'sarimax', horizon, exPost ? 'ex-post' : 'ex-ante')!;
  const base = import.meta.env.BASE_URL ?? './';
  const asset = (p: string) => `${base.endsWith('/') ? base : `${base}/`}${p}`;

  const chartOption = useMemo<EChartsOption>(() => {
    const slice = forecast.testRows.slice(0, horizon);
    const dates = slice.map((r) => formatIdDate(r.date, 'dayMonth'));
    const actual = slice.map((r) => r.actual);
    const pred = slice.map((r) => (exPost ? r.exPost.sarimax : r.exAnte.sarimax));
    const predName = exPost ? 'SARIMAX SX6 (Ex-post suhu aktual)' : 'SARIMAX SX6 (Ex-ante)';

    return {
      grid: { top: 36, right: 20, bottom: 42, left: 62 },
      legend: { top: 4, right: 12, textStyle: { fontSize: 13.5, fontWeight: 700, color: '#10223A' } },
      tooltip: {
        trigger: 'axis',
        confine: true,
        formatter: (params: unknown) => {
          const list = Array.isArray(params) ? params : [];
          const idx = (list[0] as { dataIndex?: number })?.dataIndex ?? 0;
          const r = slice[idx];
          if (!r) return '';
          const p = pred[idx];
          const err = r.actual - p;
          return `<strong>${formatIdDate(r.date, 'long')}</strong><br/>Aktual: <b>${formatIdNumber(r.actual, 2)}</b><br/>${predName}: <b>${formatIdNumber(p, 2)}</b><br/>Galat: ${err >= 0 ? '+' : ''}${formatIdNumber(err, 2)}`;
        },
      },
      xAxis: {
        type: 'category',
        data: dates,
        axisLabel: { fontSize: 12.5, color: '#435B75', interval: horizon === 14 ? 2 : 12 },
        axisLine: { lineStyle: { color: '#CCD9E8' } },
      },
      yAxis: {
        type: 'value',
        name: 'Demand (skala CSV)',
        min: 155,
        max: 290,
        nameTextStyle: { fontSize: 12.5, color: '#435B75', padding: [0, 0, 4, 24] },
        splitLine: { lineStyle: { color: '#EAF3FC' } },
        axisLabel: { fontSize: 13, color: '#435B75' },
      },
      series: [
        ...(showActual
          ? [
              {
                name: 'Aktual',
                type: 'line' as const,
                showSymbol: horizon === 14,
                symbolSize: 6,
                lineStyle: { width: 2.8, color: '#15263C' },
                itemStyle: { color: '#15263C' },
                data: actual,
              },
            ]
          : []),
        ...(showForecast
          ? [
              {
                name: predName,
                type: 'line' as const,
                showSymbol: horizon === 14,
                symbol: 'diamond',
                symbolSize: 6,
                lineStyle: { width: 2.6, type: 'dashed' as const, color: exPost ? '#A74B23' : '#087B88' },
                itemStyle: { color: exPost ? '#A74B23' : '#087B88' },
                data: pred,
              },
            ]
          : []),
      ],
    };
  }, [forecast.testRows, horizon, exPost, showActual, showForecast]);

  const histOption = useMemo<EChartsOption>(() => {
    const h = sxDiag.residualHistogram;
    return {
      grid: { top: 24, right: 16, bottom: 34, left: 48 },
      xAxis: { type: 'category', data: h.map((b) => formatIdNumber(b.binStart, 0)), axisLabel: { interval: 4, fontSize: 11 } },
      yAxis: { type: 'value', name: 'Frekuensi', axisLabel: { fontSize: 11 } },
      series: [{ type: 'bar', data: h.map((b) => b.count), itemStyle: { color: '#087B88' } }],
    };
  }, [sxDiag.residualHistogram]);

  return (
    <section className="slide-root slide-root--paper" aria-label="Slide 7: Model Wajib 1 SARIMAX">
      <div className="slide-topbar" data-safe="true">
        <div className="slide-kicker">
          <span className="slide-kicker-num">07</span>
          <span>Model Wajib 1 · SARIMAX (SX6)</span>
        </div>
        <div className="slide-top-actions">
          <div className="segmented" role="group" aria-label="Pilih horizon SARIMAX">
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
            className="action-btn action-btn--warn"
            aria-pressed={exPost}
            onClick={() => setExPost((v) => !v)}
          >
            Skenario suhu: {exPost ? 'Ex-post' : 'Ex-ante'}
          </button>
          <button type="button" className="action-btn" onClick={() => setResidOpen(true)}>
            <Activity size={15} /> Residual
          </button>
          <button type="button" className="action-btn" onClick={onOpenCode}>
            <Code2 size={15} /> Lihat kode
          </button>
        </div>
      </div>

      <div className="slide-header" data-safe="true" style={{ marginBottom: 12 }}>
        <div>
          <h1 className="slide-title">Membaca riwayat listrik sekaligus faktor dari luar</h1>
        </div>
      </div>

      <div className="slide-body" style={{ gap: 14 }}>
        {/* Architectural formula & order legend strip */}
        <div
          className="panel"
          style={{
            flex: '0 0 auto',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '12px 20px',
            gap: 16,
            background: 'var(--white)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span style={{ padding: '6px 12px', borderRadius: 10, background: 'var(--ice)', fontWeight: 800, fontSize: 14.5, color: 'var(--navy)' }}>
              Histori &amp; Musim (1,0,1)(0,1,1)₇
            </span>
            <span style={{ fontWeight: 800, fontSize: 18, color: 'var(--sarimax)' }}>+</span>
            <span style={{ padding: '6px 12px', borderRadius: 10, background: '#E6F5F6', fontWeight: 800, fontSize: 14.5, color: 'var(--sarimax)' }}>
              HDD · CDD · Holiday · Fourier K=2 · HDD²/CDD²
            </span>
            <span style={{ fontWeight: 800, fontSize: 18, color: 'var(--navy)' }}>→</span>
            <span style={{ padding: '6px 12px', borderRadius: 10, background: 'var(--navy)', fontWeight: 800, fontSize: 14.5, color: '#FFFFFF' }}>
              SARIMAX SX6
            </span>
          </div>
          <div style={{ fontSize: 13.5, color: 'var(--muted)', fontWeight: 600 }}>
            <strong>(1,0,1)</strong>: 1 AR, 0 diff, 1 MA · <strong>(0,1,1)₇</strong>: 0 SAR, 1 S-diff, 1 SMA (periode 7)
          </div>
        </div>

        <div className="grid-12">
          {/* Left 8 cols: Dominant plot */}
          <div className="col-8 panel" style={{ padding: '15px 18px', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <div>
                <h2 className="panel-title">
                  Aktual vs SARIMAX SX6 — {horizon} Hari ({exPost ? 'Sensitivitas Ex-Post' : 'Ex-Ante Utama'})
                </h2>
                <p className="panel-subtitle">
                  Prediktor dan target distandardisasi memakai statistik data latih (1.826 hari), lalu dikembalikan ke skala CSV.
                </p>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button type="button" className="tb-btn" aria-pressed={showActual} onClick={() => setShowActual((v) => !v)} style={{ height: 30, fontSize: 12.5 }}>
                  {showActual ? <Eye size={13} /> : <EyeOff size={13} />} Aktual
                </button>
                <button type="button" className="tb-btn" aria-pressed={showForecast} onClick={() => setShowForecast((v) => !v)} style={{ height: 30, fontSize: 12.5 }}>
                  {showForecast ? <Eye size={13} /> : <EyeOff size={13} />} Prediksi
                </button>
              </div>
            </div>

            {exPost && (
              <div className="sensitivity-banner" style={{ padding: '7px 12px', fontSize: 14 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <AlertTriangle size={16} /> Suhu aktual — sensitivitas, bukan hasil utama.
                </span>
                <button type="button" className="tb-btn" onClick={() => setExPost(false)} style={{ height: 26, fontSize: 12 }}>
                  Reset ke Ex-ante
                </button>
              </div>
            )}

            <div style={{ flex: '1 1 auto', minHeight: 0 }}>
              <EChartBox option={chartOption} motion={motion} ariaLabel={`Grafik ramalan SARIMAX ${horizon} hari`} />
            </div>
          </div>

          {/* Right 4 cols: Metrics + Ljung-Box Residual Panel */}
          <div className="col-4" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="panel" style={{ padding: '15px 18px', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 13, fontWeight: 800, color: 'var(--sarimax)', textTransform: 'uppercase' }}>
                  Metrik {horizon} Hari ({exPost ? 'Ex-Post' : 'Ex-Ante'})
                </span>
                <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--muted)' }}>
                  AIC {formatIdNumber(sxDiag.aic, 2)}
                </span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
                {[
                  ['RMSE', formatIdNumber(ev.RMSE, 2)],
                  ['MAE', formatIdNumber(ev.MAE, 2)],
                  ['MAPE', formatIdPercent(ev.MAPE, 2)],
                ].map(([l, v]) => (
                  <div key={l} style={{ padding: '9px 10px', borderRadius: 10, background: 'var(--paper)' }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--muted)' }}>{l}</div>
                    <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--navy)' }}>{v}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="panel panel--ice" style={{ flex: '1 1 auto', padding: '16px 18px', gap: 10 }}>
              <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--navy)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Diagnostik Residual Training (n = 1.812)
              </div>
              <table className="data-table" style={{ background: 'var(--white)', borderRadius: 10, overflow: 'hidden', fontSize: 14 }}>
                <thead>
                  <tr>
                    <th>Uji Ljung–Box</th>
                    <th className="num">p-value</th>
                    <th>Keputusan (5%)</th>
                  </tr>
                </thead>
                <tbody>
                  {sxDiag.ljungBox.map((lb) => (
                    <tr key={lb.lag}>
                      <td><strong>Lag {lb.lag}</strong></td>
                      <td className="num">{formatIdNumber(lb.pValue, 5)}</td>
                      <td style={{ fontWeight: 700, color: lb.reject5pct ? 'var(--warning)' : 'var(--sarimax)' }}>
                        {lb.reject5pct ? 'Tolak H₀' : 'Gagal tolak H₀'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div style={{ fontSize: 14.5, fontWeight: 700, color: 'var(--navy)', lineHeight: 1.4 }}>
                Masih ada pola kesalahan pada beberapa lag (lag 7 &amp; 14), dan distribusi tidak normal (Jarque–Bera p &lt; 0,0001).
              </div>
              <div style={{ fontSize: 13.5, color: 'var(--muted)', lineHeight: 1.38 }}>
                Ini menjadi dasar ilmiah untuk menguji koreksi residual Hybrid — bukan bukti otomatis bahwa koreksi pasti berhasil.
              </div>
            </div>
          </div>
        </div>
      </div>

      <footer className="slide-footer" data-safe="true">
        <div className="slide-footer-takeaway">
          <span className="takeaway-pill">Inti Slide</span>
          <span>SARIMAX SX6 jauh melampaui SARIMA (RMSE 8,97 / 21,09), namun residual lag 7 &amp; 14 masih menyisakan autokorelasi.</span>
        </div>
        <div className="slide-footer-source">
          Sumber: SARIMAX.ipynb (SX6, dof = 3) · Seluruh anggota Kelompok 4
        </div>
      </footer>

      <ModalDialog
        open={residOpen}
        onClose={() => setResidOpen(false)}
        title="Detail Koefisien & Diagnostik Residual SARIMAX SX6"
        subtitle={`AIC = ${formatIdNumber(sxDiag.aic, 2)} · BIC = ${formatIdNumber(sxDiag.bic, 2)} · Konvergen · n residual = ${sxDiag.residualCount} (14 burn-in dibuang)`}
      >
        <div style={{ display: 'grid', gridTemplateColumns: '1.1fr 0.9fr', gap: 16, marginBottom: 16 }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Parameter</th>
                <th className="num">Koef. Std</th>
                <th className="num">SE Std</th>
                <th className="num">p-value</th>
              </tr>
            </thead>
            <tbody>
              {sxDiag.coefficients.map((c) => (
                <tr key={c.parameter}>
                  <td><strong>{c.parameter}</strong></td>
                  <td className="num">{formatIdNumber(c.coefStd, 5)}</td>
                  <td className="num">{formatIdNumber(c.seStd, 5)}</td>
                  <td className="num">{formatPValue(c.pValue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--navy)' }}>
              Distribusi Residual (Jarque–Bera = {formatIdNumber(sxDiag.jbStat, 1)}, skew = {formatIdNumber(sxDiag.skew, 3)}, kurtosis = {formatIdNumber(sxDiag.kurtosis, 2)})
            </div>
            <div style={{ height: 220 }}>
              <EChartBox option={histOption} motion={motion} ariaLabel="Histogram residual SARIMAX" />
            </div>
            <div style={{ fontSize: 13.5, color: 'var(--muted)' }}>
              Catatan: suku sin1 tidak signifikan (p = 0,8659), namun pasangan Fourier dipertahankan sesuai validasi.
            </div>
          </div>
        </div>
        <img
          src={asset('assets/notebook-plots/05_diagnostik_sarimax.png')}
          alt="Plot diagnostik residual SARIMAX asli dari notebook"
          style={{ width: '100%', borderRadius: 10, border: '1px solid var(--rule)' }}
        />
      </ModalDialog>
    </section>
  );
}
