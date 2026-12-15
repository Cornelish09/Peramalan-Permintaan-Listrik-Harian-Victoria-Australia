import { useMemo, useState } from 'react';
import type { EChartsOption } from 'echarts';
import { Activity, CloudSun, Code2 } from 'lucide-react';
import {
  formatIdDate,
  formatIdNumber,
  type MotionMode,
  type PresentationDataset,
} from '../data/schema';
import { MethodologyIsoPipeline } from '../components/three/MethodologyIsoPipeline';
import { ModalDialog } from '../components/overlays/ModalDialog';
import { EChartBox } from '../components/charts/EChartBox';

interface Slide04Props {
  data: PresentationDataset;
  motion: MotionMode;
  onOpenCode: () => void;
}

const TOTAL_START_MS = Date.UTC(2002, 0, 1);
const TOTAL_END_MS = Date.UTC(2015, 1, 28);
const TOTAL_SPAN_MS = TOTAL_END_MS - TOTAL_START_MS;

function toPct(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  const ms = Date.UTC(y, m - 1, d);
  return ((ms - TOTAL_START_MS) / TOTAL_SPAN_MS) * 100;
}

export function Slide04Methodology({ data, motion, onOpenCode }: Slide04Props) {
  const [activeStage, setActiveStage] = useState(2);
  const [originIdx, setOriginIdx] = useState(7); // 0..7 (default Origin 8)
  const [statModalOpen, setStatModalOpen] = useState(false);
  const [climModalOpen, setClimModalOpen] = useState(false);

  const { validation, diagnostics, forecast } = data;
  const origin = validation.origins[originIdx] ?? validation.origins[0];
  const base = import.meta.env.BASE_URL ?? './';
  const asset = (p: string) => `${base.endsWith('/') ? base : `${base}/`}${p}`;

  const acfOption = useMemo<EChartsOption>(() => {
    const a = diagnostics.acfPacf;
    return {
      grid: [
        { top: 30, left: 52, right: 16, height: '36%' },
        { top: '58%', left: 52, right: 16, height: '34%' },
      ],
      tooltip: { trigger: 'axis', confine: true },
      xAxis: [
        { type: 'category', gridIndex: 0, data: a.lags.slice(0, 35), axisLabel: { fontSize: 11 } },
        { type: 'category', gridIndex: 1, data: a.lags.slice(0, 35), name: 'Lag (hari)', nameLocation: 'middle', nameGap: 22, axisLabel: { fontSize: 11 } },
      ],
      yAxis: [
        { type: 'value', gridIndex: 0, name: 'ACF Level', min: -0.5, max: 1, nameTextStyle: { fontSize: 12, fontWeight: 700 } },
        { type: 'value', gridIndex: 1, name: 'ACF Diff 7', min: -0.5, max: 1, nameTextStyle: { fontSize: 12, fontWeight: 700 } },
      ],
      series: [
        {
          name: 'ACF Level',
          type: 'bar',
          xAxisIndex: 0,
          yAxisIndex: 0,
          barWidth: 6,
          itemStyle: { color: '#0C53C5' },
          data: a.acfLevel.slice(0, 35),
        },
        {
          name: 'ACF Diff 7',
          type: 'bar',
          xAxisIndex: 1,
          yAxisIndex: 1,
          barWidth: 6,
          itemStyle: { color: '#087B88' },
          data: a.acfDiff7.slice(0, 35),
        },
      ],
    };
  }, [diagnostics.acfPacf]);

  const climOption = useMemo<EChartsOption>(() => {
    const rows = forecast.testRows;
    return {
      grid: { top: 36, right: 20, bottom: 38, left: 56 },
      legend: { top: 4, textStyle: { fontSize: 13 } },
      tooltip: { trigger: 'axis', confine: true },
      xAxis: {
        type: 'category',
        data: rows.map((r) => formatIdDate(r.date, 'dayMonth')),
        axisLabel: { interval: 11, fontSize: 12 },
      },
      yAxis: {
        type: 'value',
        name: 'CDD (°C di atas 21°C)',
        axisLabel: { fontSize: 12 },
        splitLine: { lineStyle: { color: '#EAF3FC' } },
      },
      series: [
        {
          name: 'CDD Klimatologi (Ex-ante)',
          type: 'line',
          showSymbol: false,
          lineStyle: { width: 2.5, color: '#0C53C5' },
          data: rows.map((r) => r.exog.cddClim),
        },
        {
          name: 'CDD Aktual (Sensitivitas Ex-post)',
          type: 'line',
          showSymbol: false,
          lineStyle: { width: 1.8, type: 'dashed', color: '#A74B23' },
          data: rows.map((r) => r.exog.cddActual),
        },
      ],
    };
  }, [forecast.testRows]);

  const trainLeft = toPct(origin.trainStart);
  const trainWidth = toPct(origin.trainEnd) - trainLeft;
  const valLeft = toPct(origin.validStart);
  const valWidth = Math.max(toPct(origin.validEnd90) - valLeft, 1.8);

  const finalTrainLeft = toPct('2009-12-01');
  const finalTrainWidth = toPct('2014-11-30') - finalTrainLeft;
  const finalTestLeft = toPct('2014-12-01');
  const finalTestWidth = Math.max(toPct('2015-02-28') - finalTestLeft, 2.0);

  return (
    <section className="slide-root" aria-label="Slide 4: Metodologi dan Validasi">
      <div className="slide-topbar" data-safe="true">
        <div className="slide-kicker">
          <span className="slide-kicker-num">04</span>
          <span>Metodologi &amp; Protokol Validasi</span>
        </div>
        <div className="slide-top-actions">
          <button type="button" className="action-btn" onClick={() => setStatModalOpen(true)}>
            <Activity size={16} /> Stasioneritas &amp; ACF/PACF
          </button>
          <button type="button" className="action-btn" onClick={() => setClimModalOpen(true)}>
            <CloudSun size={16} /> Bagaimana suhu diperkirakan?
          </button>
          <button type="button" className="action-btn" onClick={onOpenCode}>
            <Code2 size={16} /> Lihat kode
          </button>
        </div>
      </div>

      <div className="slide-header" data-safe="true" style={{ marginBottom: 14 }}>
        <div>
          <h1 className="slide-title">Bagaimana kami menguji ramalan secara adil?</h1>
          <p className="slide-subtitle">
            Validasi jendela bergeser tetap 5 tahun pada 8 origin kronologis, diikuti pengujian multi-langkah ex-ante.
          </p>
        </div>
      </div>

      <div className="slide-body" style={{ gap: 16 }}>
        {/* Top half: 6-stage interactive engineering + 3D isometric pipeline */}
        <MethodologyIsoPipeline
          activeStage={activeStage}
          onSelectStage={setActiveStage}
        />

        {/* Bottom half: 8-origin chronological timeline slider + Ex-ante rules */}
        <div className="grid-12" style={{ flex: '1 1 auto' }}>
          <div className="col-8 panel" style={{ padding: '18px 22px', justifyContent: 'space-between', gap: 12 }}>
            <div className="timeline-heading" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14 }}>
              <div>
                <h2 className="panel-title">Linimasa Kronologis · Rolling Window 5 Tahun (Bukan Random Split)</h2>
                <p className="panel-subtitle">
                  Setiap origin validasi berakhir sebelum 1 Desember 2014 agar holdout tidak terpakai saat seleksi kandidat.
                </p>
              </div>
              <div style={{ display: 'flex', gap: 8, flex: '0 0 auto' }}>
                <span style={{ padding: '5px 12px', borderRadius: 9, background: 'var(--ice)', fontSize: 13.5, fontWeight: 800, color: 'var(--navy)', whiteSpace: 'nowrap' }}>
                  8 origin
                </span>
                <span style={{ padding: '5px 12px', borderRadius: 9, background: 'var(--ice)', fontSize: 13.5, fontWeight: 800, color: 'var(--navy)', whiteSpace: 'nowrap' }}>
                  Jendela 5 tahun
                </span>
              </div>
            </div>

            {/* Interactive Origin 1..8 slider */}
            <div
              className="timeline-slider"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 14,
                padding: '10px 14px',
                borderRadius: 12,
                background: 'var(--paper)',
                border: '1px solid var(--rule)',
              }}
            >
              <label htmlFor="origin-slider" style={{ fontSize: 14.5, fontWeight: 800, color: 'var(--navy)', whiteSpace: 'nowrap' }}>
                Origin Validasi #{origin.index} / 8
              </label>
              <input
                id="origin-slider"
                type="range"
                min={0}
                max={7}
                step={1}
                value={originIdx}
                onChange={(e) => setOriginIdx(Number(e.target.value))}
                style={{ flex: 1, accentColor: '#0C53C5', cursor: 'pointer' }}
              />
              <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--blue)', whiteSpace: 'nowrap' }}>
                Latih: {formatIdDate(origin.trainStart)}–{formatIdDate(origin.trainEnd)} ({origin.trainDays}h)
              </span>
            </div>

            {/* Proportional timeline visual (2002..2015) */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {/* Row 1: Active validation origin */}
              <div>
                <div className="timeline-label" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 700, color: 'var(--muted)', marginBottom: 4 }}>
                  <span>Validasi Origin #{origin.index} (Uji latihan 14 &amp; 90 hari)</span>
                  <span style={{ color: 'var(--navy)' }}>
                    Validasi: {formatIdDate(origin.validStart)} – {formatIdDate(origin.validEnd90)} (14h s.d. {formatIdDate(origin.validEnd14)})
                  </span>
                </div>
                <div style={{ height: 28, borderRadius: 8, background: '#EBF1F8', position: 'relative', overflow: 'hidden' }}>
                  <div
                    style={{
                      position: 'absolute',
                      top: 0,
                      bottom: 0,
                      left: `${trainLeft}%`,
                      width: `${trainWidth}%`,
                      background: '#287BEE',
                      borderRadius: '6px 0 0 6px',
                      transition: 'all var(--dur-reveal) var(--ease-reveal)',
                    }}
                  />
                  <div
                    style={{
                      position: 'absolute',
                      top: 0,
                      bottom: 0,
                      left: `${valLeft}%`,
                      width: `${valWidth}%`,
                      background: '#087B88',
                      borderRadius: '0 6px 6px 0',
                      transition: 'all var(--dur-reveal) var(--ease-reveal)',
                    }}
                  />
                </div>
              </div>

              {/* Row 2: Final fit + Holdout test */}
              <div>
                <div className="timeline-label" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 700, color: 'var(--muted)', marginBottom: 4 }}>
                  <span>Model Akhir &amp; Pengujian Holdout (Retrospektif Musim Panas)</span>
                  <span style={{ color: 'var(--warning)' }}>
                    Test 90h: 1 Des 2014–28 Feb 2015 (14h pertama: 1–14 Des 2014)
                  </span>
                </div>
                <div style={{ height: 28, borderRadius: 8, background: '#EBF1F8', position: 'relative', overflow: 'hidden' }}>
                  <div
                    style={{
                      position: 'absolute',
                      top: 0,
                      bottom: 0,
                      left: `${finalTrainLeft}%`,
                      width: `${finalTrainWidth}%`,
                      background: '#08264B',
                    }}
                  />
                  <div
                    style={{
                      position: 'absolute',
                      top: 0,
                      bottom: 0,
                      left: `${finalTestLeft}%`,
                      width: `${finalTestWidth}%`,
                      background: '#A74B23',
                    }}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, fontWeight: 700, color: 'var(--muted)' }}>
                <span>2002</span>
                <span>2005</span>
                <span>2008</span>
                <span>2010</span>
                <span>2012</span>
                <span>2014</span>
                <span>Feb 2015</span>
              </div>
            </div>
          </div>

          {/* Right 4 cols: Ex-ante rules & stationarity highlight */}
          <div className="col-4" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="panel panel--ice" style={{ flex: '1 1 auto', gap: 9, padding: '16px 18px' }}>
              <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--blue)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                Aturan Skenario Utama (Ex-Ante)
              </div>
              <div style={{ fontSize: 15, color: 'var(--ink)', lineHeight: 1.42 }}>
                <strong>Suhu masa depan</strong> diperkirakan dari pola historis data latih (rata-rata 366 hari + smoothing melingkar 15 hari), <strong>bukan</strong> suhu aktual testing.
              </div>
              <div style={{ fontSize: 15, color: 'var(--ink)', lineHeight: 1.42 }}>
                <strong>Kalender libur</strong> dianggap diketahui di muka. Ramalan bersifat <strong>multi-langkah</strong> dari satu origin (tanpa melihat aktual testing).
              </div>
              <div style={{ fontSize: 14, color: 'var(--warning)', fontWeight: 700, paddingTop: 4, borderTop: '1px solid #c8def5' }}>
                Catatan jujur: holdout 1 Des 2014–28 Feb 2015 bersifat retrospektif &amp; hanya mencakup musim panas Australia.
              </div>
            </div>

            <div className="panel" style={{ flex: '0 0 auto', padding: '14px 18px', gap: 6 }}>
              <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--navy)', textTransform: 'uppercase' }}>
                Ringkasan Stasioneritas (Latih)
              </div>
              <div style={{ fontSize: 14.5, color: 'var(--ink)', lineHeight: 1.38 }}>
                Level memberi <strong>hasil campuran</strong> (ADF p = 0,0003; KPSS p ≤ 0,01). Setelah <strong>Diff 7</strong>, keduanya mendukung stasioneritas (ADF p &lt; 0,0001; KPSS p ≥ 0,10).
              </div>
            </div>
          </div>
        </div>
      </div>

      <footer className="slide-footer" data-safe="true">
        <div className="slide-footer-takeaway">
          <span className="takeaway-pill">Inti Slide</span>
          <span>Seleksi model dilakukan lewat 8 origin kronologis dengan klimatologi data latih, sebelum uji akhir 14 &amp; 90 hari.</span>
        </div>
        <div className="slide-footer-source">
          Sumber: Laporan Bab III (Tabel 4 &amp; 7) · Seluruh 7 notebook (validasi seragam)
        </div>
      </footer>

      {/* Overlay 1: Stationarity ADF/KPSS + ACF/PACF */}
      <ModalDialog
        open={statModalOpen}
        onClose={() => setStatModalOpen(false)}
        title="Uji Stasioneritas (ADF & KPSS) serta ACF/PACF"
        subtitle="Dihitung pada jendela latih final (1.826 hari). ADF H₀: unit root; KPSS H₀: stasioner."
      >
        <table className="data-table" style={{ marginBottom: 16 }}>
          <thead>
            <tr>
              <th>Seri</th>
              <th className="num">Statistik ADF</th>
              <th className="num">p-value ADF</th>
              <th className="num">Statistik KPSS</th>
              <th className="num">p-value KPSS</th>
              <th>Keputusan (α = 5%)</th>
            </tr>
          </thead>
          <tbody>
            {diagnostics.stationarity.map((r) => (
              <tr key={r.series}>
                <td><strong>{r.series}</strong></td>
                <td className="num">{formatIdNumber(r.adfStat, 4)}</td>
                <td className="num">{r.adfP < 0.0001 ? r.adfP.toExponential(2) : formatIdNumber(r.adfP, 6)}</td>
                <td className="num">{formatIdNumber(r.kpssStat, 4)}</td>
                <td className="num">{r.kpssLabel}</td>
                <td>{r.interpretation}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div style={{ height: 290, marginBottom: 14 }}>
          <EChartBox option={acfOption} motion={motion} ariaLabel="Grafik ACF Level dan Diff 7" />
        </div>
        <img
          src={asset('assets/notebook-plots/03_acf_pacf.png')}
          alt="Plot ACF dan PACF asli dari notebook SARIMA"
          style={{ width: '100%', borderRadius: 10, border: '1px solid var(--rule)' }}
        />
      </ModalDialog>

      {/* Overlay 2: Climatology explanation */}
      <ModalDialog
        open={climModalOpen}
        onClose={() => setClimModalOpen(false)}
        title="Bagaimana Suhu Masa Depan Diperkirakan (Ex-Ante vs Ex-Post)?"
        subtitle="Klimatologi dihitung eksklusif dari data latih per tanggal-bulan (%m-%d) dengan smoothing melingkar 15 hari."
      >
        <p style={{ marginTop: 0 }}>
          Saat meramal 14 hingga 90 hari ke depan pada skenario utama (<strong>Ex-ante</strong>), suhu aktual masa depan belum diketahui. Oleh karena itu, setiap model eksogen memakai rata-rata historis HDD dan CDD dari jendela latih 5 tahun per tanggal-bulan (kalender 366 hari) yang dihaluskan dengan jendela melingkar 15 hari.
        </p>
        <p>
          Skenario <strong>Ex-post</strong> (menggunakan suhu aktual periode testing) dipisahkan khusus untuk analisis sensitivitas dan tidak pernah dimasukkan ke peringkat utama.
        </p>
        <div style={{ height: 270 }}>
          <EChartBox option={climOption} motion={motion} ariaLabel="Perbandingan CDD klimatologi vs aktual pada periode uji" />
        </div>
      </ModalDialog>
    </section>
  );
}
