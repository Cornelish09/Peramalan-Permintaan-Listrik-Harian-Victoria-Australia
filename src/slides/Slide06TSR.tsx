import { useMemo, useState } from 'react';
import type { EChartsOption } from 'echarts';
import { Code2, SlidersHorizontal, AlertTriangle } from 'lucide-react';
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

interface Slide06Props {
  data: PresentationDataset;
  horizon: Horizon;
  onChangeHorizon: (h: Horizon) => void;
  motion: MotionMode;
  onOpenCode: () => void;
}

type RightTab = 'selection' | 'ablation' | 'effects';
type TsrScenarioMode = 'ex-ante' | 'm6' | 'ex-post';

export function Slide06TSR({
  data,
  horizon,
  onChangeHorizon,
  motion,
  onOpenCode,
}: Slide06Props) {
  const [rightTab, setRightTab] = useState<RightTab>('selection');
  const [scenarioMode, setScenarioMode] = useState<TsrScenarioMode>('ex-ante');
  const [showInterval, setShowInterval] = useState(false);
  const [diagOpen, setDiagOpen] = useState(false);

  const { forecast, evaluation, validation, diagnostics } = data;
  const base = import.meta.env.BASE_URL ?? './';
  const asset = (p: string) => `${base.endsWith('/') ? base : `${base}/`}${p}`;

  const activeScenarioKey =
    scenarioMode === 'ex-ante' ? 'ex-ante' : scenarioMode === 'm6' ? 'm6-sensitivity' : 'ex-post';
  const ev = getEvaluationRow(evaluation.records, 'tsr', horizon, activeScenarioKey)!;
  const evMain14 = getEvaluationRow(evaluation.records, 'tsr', 14, 'ex-ante')!;
  const evMain90 = getEvaluationRow(evaluation.records, 'tsr', 90, 'ex-ante')!;

  const mainChartOption = useMemo<EChartsOption>(() => {
    const slice = forecast.testRows.slice(0, horizon);
    const dates = slice.map((r) => formatIdDate(r.date, 'dayMonth'));
    const actual = slice.map((r) => r.actual);
    const pred = slice.map((r) =>
      scenarioMode === 'ex-ante'
        ? r.exAnte.tsr
        : scenarioMode === 'm6'
          ? r.m6Sensitivity.tsr
          : r.exPost.tsr,
    );
    const predLabel =
      scenarioMode === 'ex-ante'
        ? 'TSR M7 (Ex-ante)'
        : scenarioMode === 'm6'
          ? 'TSR M6 (Sensitivitas tanpa kuadrat)'
          : 'TSR M7 (Ex-post suhu aktual)';

    const series: EChartsOption['series'] = [];

    if (showInterval && scenarioMode === 'ex-ante') {
      series.push(
        {
          name: 'Interval bawah',
          type: 'line',
          stack: 'tsr-ci',
          symbol: 'none',
          lineStyle: { opacity: 0 },
          areaStyle: { opacity: 0 },
          data: slice.map((r) => r.tsrInterval.lower),
          tooltip: { show: false },
        },
        {
          name: 'Interval empiris 95% (eksploratif)',
          type: 'line',
          stack: 'tsr-ci',
          symbol: 'none',
          lineStyle: { opacity: 0 },
          areaStyle: { color: 'rgba(18, 97, 201, 0.14)' },
          data: slice.map((r) => r.tsrInterval.upper - r.tsrInterval.lower),
          tooltip: { show: false },
        },
      );
    }

    series.push(
      {
        name: 'Aktual',
        type: 'line',
        showSymbol: horizon === 14,
        symbolSize: 6,
        lineStyle: { width: 2.8, color: '#15263C' },
        itemStyle: { color: '#15263C' },
        data: actual,
      },
      {
        name: predLabel,
        type: 'line',
        showSymbol: horizon === 14,
        symbol: 'circle',
        symbolSize: 6,
        lineStyle: {
          width: 2.6,
          color: scenarioMode === 'ex-post' ? '#A74B23' : '#1261C9',
          type: scenarioMode === 'ex-ante' ? 'solid' : 'dashed',
        },
        itemStyle: { color: scenarioMode === 'ex-post' ? '#A74B23' : '#1261C9' },
        data: pred,
      },
    );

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
          return `<strong>${formatIdDate(r.date, 'long')}</strong>${r.holiday ? ' · <i>Libur</i>' : ''}<br/>Aktual: <b>${formatIdNumber(r.actual, 2)}</b><br/>${predLabel}: <b>${formatIdNumber(p, 2)}</b><br/>Galat: ${err >= 0 ? '+' : ''}${formatIdNumber(err, 2)}`;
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
        min: showInterval && scenarioMode === 'ex-ante' ? 130 : 155,
        max: showInterval && scenarioMode === 'ex-ante' ? 295 : 288,
        nameTextStyle: { fontSize: 12.5, color: '#435B75', padding: [0, 0, 4, 24] },
        splitLine: { lineStyle: { color: '#EAF3FC' } },
        axisLabel: { fontSize: 13, color: '#435B75' },
      },
      series,
    };
  }, [forecast.testRows, horizon, scenarioMode, showInterval]);

  const tempCurveOption = useMemo<EChartsOption>(() => {
    const tc = diagnostics.tsr.tempCurve;
    return {
      grid: { top: 24, right: 16, bottom: 38, left: 50 },
      tooltip: {
        trigger: 'axis',
        confine: true,
        formatter: (params: unknown) => {
          const list = Array.isArray(params) ? params : [];
          const idx = (list[0] as { dataIndex?: number })?.dataIndex ?? 0;
          const p = tc[idx];
          return `Suhu 2 hari: <b>${formatIdNumber(p.temp, 1)} °C</b><br/>Kontribusi suhu: <b>+${formatIdNumber(p.effect, 1)}</b> (skala CSV)`;
        },
      },
      xAxis: {
        type: 'category',
        data: tc.map((p) => `${Math.round(p.temp)}°`),
        axisLabel: { interval: 10, fontSize: 11.5, color: '#435B75' },
      },
      yAxis: {
        type: 'value',
        name: 'Efek suhu',
        nameTextStyle: { fontSize: 11.5, color: '#435B75' },
        axisLabel: { fontSize: 11.5, color: '#435B75' },
        splitLine: { lineStyle: { color: '#EAF3FC' } },
      },
      series: [
        {
          name: 'Respons suhu 2 hari',
          type: 'line',
          smooth: true,
          showSymbol: false,
          lineStyle: { width: 2.8, color: '#1261C9' },
          areaStyle: { color: 'rgba(18, 97, 201, 0.10)' },
          data: tc.map((p) => p.effect),
        },
      ],
    };
  }, [diagnostics.tsr.tempCurve]);

  return (
    <section className="slide-root" aria-label="Slide 6: Regresi Deret Waktu TSR">
      <div className="slide-topbar" data-safe="true">
        <div className="slide-kicker">
          <span className="slide-kicker-num">06</span>
          <span>Model Pilihan Inti · Regresi Deret Waktu (TSR M7)</span>
        </div>
        <div className="slide-top-actions">
          <div className="segmented" role="group" aria-label="Pilih horizon TSR">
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
          <button type="button" className="action-btn" onClick={() => setDiagOpen(true)}>
            <SlidersHorizontal size={15} /> Diagnostik HAC &amp; VIF
          </button>
          <button type="button" className="action-btn" onClick={onOpenCode}>
            <Code2 size={15} /> Lihat kode
          </button>
        </div>
      </div>

      <div className="slide-header" data-safe="true" style={{ marginBottom: 14 }}>
        <div>
          <h1 className="slide-title">Kalender dan suhu membantu model membaca perubahan</h1>
          <p className="slide-subtitle">
            Kandidat M7 (22 koefisien OLS, SE HAC maxlags 14) dipilih lewat validasi 8 origin, bukan data testing.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 12, flex: '0 0 auto' }}>
          <div style={{ padding: '8px 16px', borderRadius: 12, background: 'var(--ice)', border: '1px solid #bcd8f4', textAlign: 'right' }}>
            <div style={{ fontSize: 26, fontWeight: 800, color: 'var(--tsr)', lineHeight: 1.05 }}>
              {formatIdNumber(ev.RMSE, 2)}
            </div>
            <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--navy)' }}>
              RMSE {horizon}h ({scenarioMode === 'ex-ante' ? 'Ex-ante' : scenarioMode === 'm6' ? 'M6' : 'Ex-post'})
            </div>
          </div>
          <div style={{ padding: '8px 16px', borderRadius: 12, background: 'var(--paper)', border: '1px solid var(--rule)', textAlign: 'right' }}>
            <div style={{ fontSize: 26, fontWeight: 800, color: 'var(--navy)', lineHeight: 1.05 }}>
              {formatIdPercent(ev.MAPE, 2)}
            </div>
            <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--muted)' }}>
              MAPE {horizon}h · MAE {formatIdNumber(ev.MAE, 2)}
            </div>
          </div>
        </div>
      </div>

      <div className="slide-body">
        <div className="grid-12">
          {/* Left 7 cols: Main Actual vs TSR chart + scenario & interval toggles */}
          <div className="col-7 panel" style={{ padding: '15px 18px', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
              <div className="segmented" role="group" aria-label="Skenario TSR">
                {(
                  [
                    ['ex-ante', 'M7 Ex-ante (Utama)'],
                    ['m6', 'M6 (Sensitivitas)'],
                    ['ex-post', 'Ex-post Suhu Aktual'],
                  ] as Array<[TsrScenarioMode, string]>
                ).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    className="segmented-btn"
                    aria-pressed={scenarioMode === k}
                    onClick={() => setScenarioMode(k)}
                    style={{ padding: '5px 10px', fontSize: 13 }}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {scenarioMode === 'ex-ante' && (
                <button
                  type="button"
                  className={`tb-btn ${showInterval ? 'active' : ''}`}
                  aria-pressed={showInterval}
                  onClick={() => setShowInterval((v) => !v)}
                  style={{ height: 31, fontSize: 12.5 }}
                >
                  Interval empiris 95%
                </button>
              )}
            </div>

            {scenarioMode !== 'ex-ante' && (
              <div className="sensitivity-banner" style={{ padding: '7px 12px', fontSize: 13.5 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <AlertTriangle size={15} />
                  {scenarioMode === 'ex-post'
                    ? 'Suhu aktual — analisis sensitivitas, bukan hasil peramalan utama.'
                    : 'Sensitivitas M6 tanpa suku kuadrat HDD²/CDD² (bukan kandidat terpilih validasi).'}
                </span>
                <button
                  type="button"
                  className="tb-btn"
                  onClick={() => setScenarioMode('ex-ante')}
                  style={{ height: 26, fontSize: 12 }}
                >
                  Kembali Ex-ante
                </button>
              </div>
            )}

            <div style={{ flex: '1 1 auto', minHeight: 0 }}>
              <EChartBox option={mainChartOption} motion={motion} ariaLabel={`Grafik ramalan TSR ${horizon} hari`} />
            </div>

            <div style={{ fontSize: 12.5, color: 'var(--muted)', display: 'flex', justifyContent: 'space-between' }}>
              <span>
                Hasil utama ex-ante: RMSE 14h = <strong>{formatIdNumber(evMain14.RMSE, 2)}</strong> · 90h = <strong>{formatIdNumber(evMain90.RMSE, 2)}</strong>
              </span>
              {showInterval && scenarioMode === 'ex-ante' && (
                <span>Cakupan eksploratif: 100% (14h) &amp; 94,44% (90h) — tidak dijamin nominal</span>
              )}
            </div>
          </div>

          {/* Right 5 cols: M1-M7 Feature Ladder / Ablation / Temperature Effect */}
          <div className="col-5 panel panel--paper" style={{ padding: '16px 18px', gap: 10 }}>
            <div className="tsr-detail-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <div role="tablist" aria-label="Detail TSR" style={{ display: 'flex', gap: 6 }}>
                {(
                  [
                    ['selection', 'Seleksi M1–M7'],
                    ['ablation', 'Ablasi'],
                    ['effects', 'Respons Suhu'],
                  ] as Array<[RightTab, string]>
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    role="tab"
                    aria-selected={rightTab === k}
                    onClick={() => setRightTab(k)}
                    className={`tb-btn ${rightTab === k ? 'active' : ''}`}
                    style={{ height: 32, fontSize: 13.5, padding: '0 12px' }}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <span style={{ fontSize: 12.5, fontWeight: 800, color: 'var(--tsr)' }}>M7 terpilih validasi</span>
            </div>

            {rightTab === 'selection' && (
              <div style={{ flex: '1 1 auto', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 6 }}>
                <div style={{ fontSize: 13.5, color: 'var(--muted)' }}>
                  Rata-rata RMSE pada 8 origin kronologis (skor seleksi):
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {validation.tsrCandidates.map((c) => {
                    const isBest = c.code === 'M7';
                    const pct = Math.min(100, (c.meanRMSE / 20) * 100);
                    return (
                      <div
                        key={c.code}
                        style={{
                          padding: '7px 11px',
                          borderRadius: 10,
                          background: isBest ? 'var(--navy)' : 'var(--white)',
                          color: isBest ? '#FFFFFF' : 'var(--ink)',
                          border: isBest ? '1.5px solid var(--navy)' : '1px solid var(--rule)',
                          display: 'grid',
                          gridTemplateColumns: '40px 1fr 64px',
                          alignItems: 'center',
                          gap: 8,
                        }}
                      >
                        <span style={{ fontWeight: 800, fontSize: 14, color: isBest ? '#83C8F1' : 'var(--blue)' }}>{c.code}</span>
                        <div>
                          <div style={{ fontSize: 13.5, fontWeight: 700 }}>{c.components}</div>
                          <div style={{ height: 4, borderRadius: 4, background: isBest ? 'rgba(255,255,255,0.2)' : '#EAF3FC', marginTop: 4 }}>
                            <div style={{ width: `${pct}%`, height: '100%', borderRadius: 4, background: isBest ? '#83C8F1' : '#1261C9' }} />
                          </div>
                        </div>
                        <span style={{ textAlign: 'right', fontWeight: 800, fontSize: 14.5 }}>
                          {formatIdNumber(c.meanRMSE, 2)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {rightTab === 'ablation' && (
              <div style={{ flex: '1 1 auto', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 8 }}>
                <div style={{ fontSize: 14, color: 'var(--ink)' }}>
                  Uji penghapusan komponen (RMSE validasi rata-rata 8 origin): menghapus <strong>tren</strong> menaikkan error terbesar.
                </div>
                <table className="data-table" style={{ background: 'var(--white)', borderRadius: 10, overflow: 'hidden' }}>
                  <thead>
                    <tr>
                      <th>Variasi Fitur</th>
                      <th className="num">14 hari</th>
                      <th className="num">90 hari</th>
                    </tr>
                  </thead>
                  <tbody>
                    {validation.tsrAblation.map((row) => (
                      <tr key={row.variation} className={row.variation === 'Lengkap' ? 'row-highlight' : ''}>
                        <td>{row.variation}</td>
                        <td className="num">{formatIdNumber(row.rmse14, 2)}</td>
                        <td className="num">{formatIdNumber(row.rmse90, 2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div style={{ fontSize: 13, color: 'var(--muted)' }}>
                  Penghapusan lag suhu sedikit menurunkan RMSE validasi; manfaat tiap blok fitur tidak seragam.
                </div>
              </div>
            )}

            {rightTab === 'effects' && (
              <div style={{ flex: '1 1 auto', display: 'flex', flexDirection: 'column', gap: 8, minHeight: 0 }}>
                <div style={{ fontSize: 13.5, color: 'var(--ink)', lineHeight: 1.38 }}>
                  <strong>Efek suhu bertahan 2 hari</strong> (bukan klaim kausal): suku kuadrat membuat efek marginal tidak konstan; puncak beban naik di suhu dingin dan panas ekstrem.
                </div>
                <div style={{ flex: '1 1 auto', minHeight: 180, background: 'var(--white)', borderRadius: 12, border: '1px solid var(--rule)', padding: 6 }}>
                  <EChartBox option={tempCurveOption} motion={motion} ariaLabel="Kurva efek suhu dua hari TSR" />
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                  Koefisien hari (acuan Senin): Sabtu −28,23 · Minggu −35,81 · Holiday −31,95 · Natal–Tahun Baru −17,44.
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <footer className="slide-footer" data-safe="true">
        <div className="slide-footer-takeaway">
          <span className="takeaway-pill">Inti Slide</span>
          <span>Representasi eksplisit kalender, hari libur, tren, dan kuadrat suhu menghasilkan RMSE 8,53 (14h) &amp; 19,22 (90h).</span>
        </div>
        <div className="slide-footer-source">
          Sumber: Time_Series_Regression.ipynb (Devika Widya Vania) · R² latih = 0,9253 (bukan metrik uji)
        </div>
      </footer>

      <ModalDialog
        open={diagOpen}
        onClose={() => setDiagOpen(false)}
        title="Diagnostik TSR M7 (OLS + SE HAC Newey–West, maxlags = 14)"
        subtitle="HAC dipakai untuk inferensi yang tahan autokorelasi & heteroskedastisitas, bukan untuk menghilangkan autokorelasi."
      >
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 10, marginBottom: 16 }}>
          {[
            ['R² / Adj R² (latih)', `${formatIdNumber(diagnostics.tsr.r2, 4)} / ${formatIdNumber(diagnostics.tsr.adjR2, 4)}`],
            ['Durbin–Watson', formatIdNumber(diagnostics.tsr.dw, 3)],
            ['Breusch–Godfrey p', formatPValue(diagnostics.tsr.bgP)],
            ['Breusch–Pagan p', formatPValue(diagnostics.tsr.bpP)],
          ].map(([k, v]) => (
            <div key={k} style={{ padding: 12, borderRadius: 10, background: 'var(--paper)', border: '1px solid var(--rule)' }}>
              <div style={{ fontSize: 12, color: 'var(--muted)', fontWeight: 700 }}>{k}</div>
              <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--navy)', marginTop: 3 }}>{v}</div>
            </div>
          ))}
        </div>

        <table className="data-table" style={{ marginBottom: 16 }}>
          <thead>
            <tr>
              <th>Variabel Inti</th>
              <th className="num">Koefisien</th>
              <th className="num">SE HAC</th>
              <th className="num">p HAC</th>
              <th className="num">VIF</th>
            </tr>
          </thead>
          <tbody>
            {diagnostics.tsr.coefficients
              .filter((c) => ['dow5', 'dow6', 'Holiday', 'HDD', 'CDD', 'HDD2', 'CDD2', 'HDD_l1', 'CDD_l1', 'natal_tahunbaru', 'tren'].includes(c.variable))
              .map((c) => (
                <tr key={c.variable}>
                  <td><strong>{c.variable}</strong></td>
                  <td className="num">{formatIdNumber(c.coef, 3)}</td>
                  <td className="num">{formatIdNumber(c.seHAC, 3)}</td>
                  <td className="num">{formatPValue(c.pHAC)}</td>
                  <td className="num">{c.vif !== null ? formatIdNumber(c.vif, 2) : '—'}</td>
                </tr>
              ))}
          </tbody>
        </table>
        <p style={{ fontSize: 13.5, color: 'var(--muted)' }}>
          VIF HDD = 18,68 dan HDD² = 12,93 menunjukkan kolinearitas suku polinomial; koefisien suhu individual jangan ditafsirkan terpisah sebagai efek global.
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <img src={asset('assets/notebook-plots/10_efek_tsr.png')} alt="Plot efek komponen TSR asli" style={{ width: '100%', borderRadius: 10, border: '1px solid var(--rule)' }} />
          <img src={asset('assets/notebook-plots/11_interval_tsr.png')} alt="Plot interval empiris TSR asli" style={{ width: '100%', borderRadius: 10, border: '1px solid var(--rule)' }} />
        </div>
      </ModalDialog>
    </section>
  );
}
