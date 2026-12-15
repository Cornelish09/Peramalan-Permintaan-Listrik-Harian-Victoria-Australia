import { useMemo, useState } from 'react';
import type { EChartsOption } from 'echarts';
import { ShieldCheck, Code2, RotateCcw } from 'lucide-react';
import {
  formatIdDate,
  formatIdInt,
  formatIdNumber,
  type MotionMode,
  type PresentationDataset,
} from '../data/schema';
import { EChartBox } from '../components/charts/EChartBox';
import { ModalDialog } from '../components/overlays/ModalDialog';

interface Slide03Props {
  data: PresentationDataset;
  motion: MotionMode;
  onOpenCode: () => void;
}

type EdaTab = 'weekly' | 'annual' | 'temp' | 'mstl' | 'overview';

export function Slide03EDA({ data, motion, onOpenCode }: Slide03Props) {
  const [tab, setTab] = useState<EdaTab>('weekly');
  const [scope, setScope] = useState<'train' | 'full'>('train');
  const [auditOpen, setAuditOpen] = useState(false);
  const [zoomKey, setZoomKey] = useState(0);

  const { eda } = data;
  const base = import.meta.env.BASE_URL ?? './';
  const asset = (p: string) => `${base.endsWith('/') ? base : `${base}/`}${p}`;

  const chartMeta: Record<EdaTab, { title: string; subtitle: string; insight: string; bullets: string[] }> = {
    weekly: {
      title: scope === 'train' ? 'Distribusi Demand per Hari (Data Latih Final)' : 'Distribusi Demand per Hari (Seluruh Seri)',
      subtitle: 'Boxplot kuartil & titik rata-rata harian · Satuan: Demand (skala CSV)',
      insight:
        scope === 'train'
          ? 'Pada data latih, rata-rata permintaan hari Minggu (198,91) lebih rendah daripada hari kerja seperti Kamis (240,15).'
          : 'Pada seluruh seri 2002–2015, pola akhir pekan tetap jauh lebih rendah daripada Senin–Jumat.',
      bullets: [
        'Siklus 7 hari menjadi periode musiman utama pada Seasonal Naïve, HW, SARIMA, dan SARIMAX.',
        `Hari libur (latih, n = ${eda.holidayStatsTrain.holidayCount}) rata-rata ${formatIdNumber(eda.holidayStatsTrain.holidayMean, 2)} vs nonlibur ${formatIdNumber(eda.holidayStatsTrain.nonHolidayMean, 2)} (deskriptif).`,
      ],
    },
    annual: {
      title: scope === 'train' ? 'Pola Musiman Bulanan (Data Latih Final)' : 'Pola Musiman Bulanan (Seluruh Seri)',
      subtitle: 'Distribusi 12 bulan menunjukkan puncak musim dingin Australia (Jun–Agu) dan lonjakan musim panas (Jan–Feb)',
      insight:
        scope === 'train'
          ? 'Rata-rata tertinggi pada data latih terjadi di bulan Juli (246,31) dan terendah di April (212,59).'
          : 'Puncak musim dingin (Juni–Agustus) dan ekstrem musim panas (Januari–Februari) konsisten sepanjang 13 tahun.',
      bullets: [
        'Dua puncak tahunan tidak bisa ditangkap hanya dengan siklus mingguan 7 hari.',
        'Model TSR dan SARIMAX menambahkan pasangan Fourier tahunan (K = 2) untuk pola halus ini.',
      ],
    },
    temp: {
      title: 'Hubungan Suhu Rata-Rata Melbourne vs Demand (Data Latih)',
      subtitle: 'Pola berbentuk huruf U: beban naik di bawah 18°C (HDD) dan di atas 21°C (CDD)',
      insight: `Korelasi linear terhadap Tmean mendekati nol (${formatIdNumber(eda.correlationsTrain.demandTmean, 3)}), tetapi korelasi terhadap HDD (${formatIdNumber(eda.correlationsTrain.demandHDD, 3)}) dan CDD (${formatIdNumber(eda.correlationsTrain.demandCDD, 3)}) positif jelas.`,
      bullets: [
        'Kenaikan suhu tidak selalu menaikkan demand: di daerah sejuk kenaikan suhu justru menurunkan kebutuhan pemanas.',
        'Ambang HDD = max(18 − Tmean, 0) dan CDD = max(Tmean − 21, 0) adalah pilihan fitur proyek, bukan standar universal.',
      ],
    },
    mstl: {
      title: 'Dekomposisi MSTL Data Latih (Periode 7 & 365 Hari)',
      subtitle: 'Memisahkan tren jangka menengah, musiman mingguan, musiman tahunan, dan sisa (robust LOESS)',
      insight: 'MSTL mengonfirmasi keberadaan dua siklus musiman sekaligus (mingguan 7 hari dan tahunan ~365 hari) serta tren menurun lembut pada 2010–2014.',
      bullets: [
        'Dekomposisi MSTL dipakai untuk eksplorasi karakteristik data latih, bukan sebagai model ramalan tambahan.',
        'Rentang komponen tahunan mencapai ±50 satuan CSV, sebanding dengan variasi mingguan.',
      ],
    },
    overview: {
      title: 'Deret Waktu Lengkap Permintaan Listrik Victoria (2002–2015)',
      subtitle: '4.807 hari penuh dengan sorotan jendela Training Final (1.826 hari) dan Testing Final (90 hari)',
      insight: `Seluruh seri memiliki rata-rata ${formatIdNumber(eda.summaryFull.Demand.mean, 2)} (min ${formatIdNumber(eda.summaryFull.Demand.min, 2)}, maks ${formatIdNumber(eda.summaryFull.Demand.max, 2)}); pada jendela latih rata-rata ${formatIdNumber(eda.summaryTrain.Demand.mean, 2)}.`,
      bullets: [
        'Tarik slider bawah untuk memperbesar rentang tanggal tertentu; klik Reset Zoom untuk kembali.',
        'Shading biru muda menandai jendela pelatihan akhir; shading biru tua menandai 90 hari uji.',
      ],
    },
  };

  const option = useMemo<EChartsOption>(() => {
    if (tab === 'weekly') {
      const src = scope === 'train' ? eda.weekdayTrain : eda.weekdayFull;
      return {
        grid: { top: 44, right: 24, bottom: 44, left: 66 },
        tooltip: {
          trigger: 'axis',
          confine: true,
          formatter: (params: unknown) => {
            const list = Array.isArray(params) ? params : [];
            const idx = (list[0] as { dataIndex?: number })?.dataIndex ?? 0;
            const d = src[idx];
            if (!d) return '';
            return `<strong>${d.day}</strong> (n = ${d.n})<br/>Rata-rata: <b>${formatIdNumber(d.mean, 2)}</b><br/>Median: ${formatIdNumber(d.median, 2)}<br/>Q1–Q3: ${formatIdNumber(d.q1, 1)} – ${formatIdNumber(d.q3, 1)}<br/>Min–Maks: ${formatIdNumber(d.min, 1)} – ${formatIdNumber(d.max, 1)}`;
          },
        },
        xAxis: {
          type: 'category',
          data: src.map((d) => d.short),
          axisLabel: { fontSize: 15, fontWeight: 700, color: '#10223A' },
          axisLine: { lineStyle: { color: '#CCD9E8' } },
        },
        yAxis: {
          type: 'value',
          name: 'Demand (skala CSV)',
          nameGap: 14,
          nameTextStyle: { fontSize: 13, color: '#435B75', padding: [0, 0, 0, 32] },
          min: 140,
          max: 360,
          splitLine: { lineStyle: { color: '#EAF3FC' } },
          axisLabel: { fontSize: 13.5, color: '#435B75' },
        },
        series: [
          {
            name: 'Distribusi',
            type: 'boxplot',
            data: src.map((d) => [d.whiskerLow, d.q1, d.median, d.q3, d.whiskerHigh]),
            itemStyle: {
              color: '#EAF3FC',
              borderColor: '#0C53C5',
              borderWidth: 2,
            },
          },
          {
            name: 'Rata-rata',
            type: 'scatter',
            symbolSize: 10,
            data: src.map((d) => d.mean),
            itemStyle: { color: '#08264B', borderColor: '#FFFFFF', borderWidth: 2 },
            label: {
              show: true,
              position: 'top',
              distance: 8,
              formatter: (p: unknown) => formatIdNumber((p as { value: number }).value, 1),
              fontSize: 13,
              fontWeight: 800,
              color: '#08264B',
              backgroundColor: 'rgba(255, 255, 255, 0.92)',
              borderColor: '#CCD9E8',
              borderWidth: 1,
              borderRadius: 5,
              padding: [2, 6],
            },
          },
        ],
      };
    }

    if (tab === 'annual') {
      const src = scope === 'train' ? eda.monthlyTrain : eda.monthlyFull;
      return {
        grid: { top: 28, right: 24, bottom: 44, left: 66 },
        tooltip: {
          trigger: 'axis',
          confine: true,
          formatter: (params: unknown) => {
            const list = Array.isArray(params) ? params : [];
            const idx = (list[0] as { dataIndex?: number })?.dataIndex ?? 0;
            const d = src[idx];
            if (!d) return '';
            return `<strong>${d.name}</strong> (n = ${d.n})<br/>Rata-rata: <b>${formatIdNumber(d.mean, 2)}</b><br/>Median: ${formatIdNumber(d.median, 2)}<br/>Q1–Q3: ${formatIdNumber(d.q1, 1)} – ${formatIdNumber(d.q3, 1)}`;
          },
        },
        xAxis: {
          type: 'category',
          data: src.map((d) => d.short),
          axisLabel: { fontSize: 14, fontWeight: 700, color: '#10223A' },
          axisLine: { lineStyle: { color: '#CCD9E8' } },
        },
        yAxis: {
          type: 'value',
          name: 'Demand (skala CSV)',
          nameTextStyle: { fontSize: 13, color: '#435B75', padding: [0, 0, 4, 24] },
          min: 145,
          max: 360,
          splitLine: { lineStyle: { color: '#EAF3FC' } },
          axisLabel: { fontSize: 13.5, color: '#435B75' },
        },
        series: [
          {
            name: 'Distribusi Bulanan',
            type: 'boxplot',
            data: src.map((d) => [d.whiskerLow, d.q1, d.median, d.q3, d.whiskerHigh]),
            itemStyle: { color: '#EAF3FC', borderColor: '#0C53C5', borderWidth: 1.8 },
          },
          {
            name: 'Rata-rata Bulanan',
            type: 'line',
            smooth: 0.25,
            symbol: 'circle',
            symbolSize: 8,
            data: src.map((d) => d.mean),
            lineStyle: { color: '#08264B', width: 2.5 },
            itemStyle: { color: '#08264B' },
          },
        ],
      };
    }

    if (tab === 'temp') {
      const workPts = eda.scatterTrain.filter((p) => !p.weekend && !p.holiday).map((p) => [p.tmean, p.demand, p.date]);
      const wkndPts = eda.scatterTrain.filter((p) => p.weekend || p.holiday).map((p) => [p.tmean, p.demand, p.date]);
      return {
        grid: { top: 38, right: 26, bottom: 48, left: 66 },
        legend: {
          top: 4,
          right: 20,
          textStyle: { fontSize: 13.5, color: '#10223A', fontWeight: 600 },
        },
        tooltip: {
          trigger: 'item',
          confine: true,
          formatter: (p: unknown) => {
            const v = (p as { value: [number, number, string]; seriesName: string }).value;
            const sn = (p as { seriesName: string }).seriesName;
            return `<strong>${formatIdDate(v[2], 'long')}</strong> (${sn})<br/>Tmean: <b>${formatIdNumber(v[0], 1)} °C</b><br/>Demand: <b>${formatIdNumber(v[1], 2)}</b>`;
          },
        },
        xAxis: {
          type: 'value',
          name: 'Suhu rata-rata Melbourne (°C)',
          nameLocation: 'middle',
          nameGap: 30,
          nameTextStyle: { fontSize: 14, fontWeight: 700, color: '#10223A' },
          min: 6,
          max: 35,
          splitLine: { lineStyle: { color: '#EAF3FC' } },
          axisLabel: { fontSize: 13.5, color: '#435B75' },
        },
        yAxis: {
          type: 'value',
          name: 'Demand (skala CSV)',
          nameTextStyle: { fontSize: 13, color: '#435B75', padding: [0, 0, 4, 24] },
          min: 155,
          max: 355,
          splitLine: { lineStyle: { color: '#EAF3FC' } },
          axisLabel: { fontSize: 13.5, color: '#435B75' },
        },
        series: [
          {
            name: 'Hari kerja (nonlibur)',
            type: 'scatter',
            symbolSize: 5.5,
            itemStyle: { color: 'rgba(12, 83, 197, 0.42)' },
            data: workPts,
            markLine: {
              silent: true,
              symbol: 'none',
              lineStyle: { type: 'dashed', width: 1.8, color: '#087B88' },
              label: { fontSize: 12.5, fontWeight: 700, color: '#087B88', formatter: '{b}' },
              data: [
                { xAxis: 18, name: 'HDD < 18°C' },
                { xAxis: 21, name: 'CDD > 21°C' },
              ],
            },
          },
          {
            name: 'Akhir pekan / Libur',
            type: 'scatter',
            symbolSize: 5.5,
            itemStyle: { color: 'rgba(115, 85, 181, 0.48)' },
            data: wkndPts,
          },
        ],
      };
    }

    if (tab === 'mstl') {
      const m = eda.mstlTrain;
      return {
        axisPointer: { link: [{ xAxisIndex: 'all' }] },
        tooltip: {
          trigger: 'axis',
          confine: true,
          formatter: (params: unknown) => {
            const list = Array.isArray(params) ? params : [];
            const idx = (list[0] as { dataIndex?: number })?.dataIndex ?? 0;
            return `<strong>${formatIdDate(m.dates[idx], 'short')}</strong><br/>Tren: ${formatIdNumber(m.trend[idx], 2)}<br/>Musim 7h: ${formatIdNumber(m.seasonal7[idx], 2)}<br/>Musim 365h: ${formatIdNumber(m.seasonal365[idx], 2)}`;
          },
        },
        grid: [
          { top: '6%', height: '24%', left: 66, right: 20 },
          { top: '38%', height: '24%', left: 66, right: 20 },
          { top: '70%', height: '22%', left: 66, right: 20 },
        ],
        xAxis: [
          { type: 'category', gridIndex: 0, data: m.dates, axisLabel: { show: false }, axisTick: { show: false } },
          { type: 'category', gridIndex: 1, data: m.dates, axisLabel: { show: false }, axisTick: { show: false } },
          {
            type: 'category',
            gridIndex: 2,
            data: m.dates,
            axisLabel: { fontSize: 12.5, color: '#435B75', formatter: (v: string) => v.slice(0, 7) },
          },
        ],
        yAxis: [
          { type: 'value', gridIndex: 0, name: 'Tren', scale: true, nameTextStyle: { fontSize: 12, fontWeight: 700, color: '#08264B' }, splitNumber: 3, axisLabel: { fontSize: 12 }, splitLine: { lineStyle: { color: '#EAF3FC' } } },
          { type: 'value', gridIndex: 1, name: 'Musim 365h', nameTextStyle: { fontSize: 12, fontWeight: 700, color: '#087B88' }, splitNumber: 3, axisLabel: { fontSize: 12 }, splitLine: { lineStyle: { color: '#EAF3FC' } } },
          { type: 'value', gridIndex: 2, name: 'Musim 7h', nameTextStyle: { fontSize: 12, fontWeight: 700, color: '#1261C9' }, splitNumber: 3, axisLabel: { fontSize: 12 }, splitLine: { lineStyle: { color: '#EAF3FC' } } },
        ],
        series: [
          { name: 'Tren', type: 'line', xAxisIndex: 0, yAxisIndex: 0, showSymbol: false, lineStyle: { width: 2.2, color: '#08264B' }, data: m.trend },
          { name: 'Musim 365h', type: 'line', xAxisIndex: 1, yAxisIndex: 1, showSymbol: false, lineStyle: { width: 1.4, color: '#087B88' }, data: m.seasonal365 },
          { name: 'Musim 7h', type: 'line', xAxisIndex: 2, yAxisIndex: 2, showSymbol: false, lineStyle: { width: 1, color: '#1261C9' }, data: m.seasonal7 },
        ],
      };
    }

    // Overview full series (4,807 daily points)
    const fs = eda.fullSeries;
    return {
      grid: { top: 34, right: 24, bottom: 68, left: 66 },
      tooltip: {
        trigger: 'axis',
        confine: true,
        formatter: (params: unknown) => {
          const list = Array.isArray(params) ? params : [];
          const idx = (list[0] as { dataIndex?: number })?.dataIndex ?? 0;
          return `<strong>${formatIdDate(fs.dates[idx], 'long')}</strong><br/>Demand: <b>${formatIdNumber(fs.demand[idx], 2)}</b> (skala CSV)<br/>Suhu rata-rata: ${formatIdNumber(fs.tmean[idx], 1)} °C${fs.holiday[idx] ? '<br/><i>Hari libur</i>' : ''}`;
        },
      },
      dataZoom: [
        { type: 'inside', start: 0, end: 100 },
        { type: 'slider', height: 22, bottom: 8, borderColor: '#CCD9E8', fillerColor: 'rgba(12,83,197,0.16)' },
      ],
      xAxis: {
        type: 'category',
        data: fs.dates,
        axisLabel: { fontSize: 13, color: '#435B75', formatter: (v: string) => v.slice(0, 4) },
        axisLine: { lineStyle: { color: '#CCD9E8' } },
      },
      yAxis: {
        type: 'value',
        name: 'Demand (skala CSV)',
        min: 140,
        max: 365,
        nameTextStyle: { fontSize: 13, color: '#435B75', padding: [0, 0, 4, 24] },
        splitLine: { lineStyle: { color: '#EAF3FC' } },
        axisLabel: { fontSize: 13, color: '#435B75' },
      },
      series: [
        {
          name: 'Demand Harian',
          type: 'line',
          showSymbol: false,
          sampling: 'lttb',
          lineStyle: { width: 1.15, color: '#15263C' },
          data: fs.demand,
          markArea: {
            silent: true,
            data: [
              [
                { name: 'Training Final (1.826h)', xAxis: '2009-12-01', itemStyle: { color: 'rgba(40, 123, 238, 0.12)' }, label: { color: '#0C53C5', fontWeight: 700, fontSize: 12.5, position: 'insideTop' } },
                { xAxis: '2014-11-30' },
              ],
              [
                { name: 'Test 90h', xAxis: '2014-12-01', itemStyle: { color: 'rgba(167, 75, 35, 0.22)' }, label: { color: '#A74B23', fontWeight: 800, fontSize: 12, position: 'insideTopRight' } },
                { xAxis: '2015-02-28' },
              ],
            ],
          },
        },
      ],
    };
  }, [tab, scope, eda, zoomKey]);

  const activeMeta = chartMeta[tab];

  return (
    <section className="slide-root slide-root--paper" aria-label="Slide 3: Data dan EDA">
      <div className="slide-topbar" data-safe="true">
        <div className="slide-kicker">
          <span className="slide-kicker-num">03</span>
          <span>Data &amp; Eksplorasi (EDA)</span>
        </div>
        <div className="slide-top-actions">
          <button type="button" className="action-btn" onClick={() => setAuditOpen(true)}>
            <ShieldCheck size={16} /> Audit CSV
          </button>
          <button type="button" className="action-btn" onClick={onOpenCode}>
            <Code2 size={16} /> Lihat kode
          </button>
        </div>
      </div>

      <div className="slide-header" data-safe="true" style={{ marginBottom: 14 }}>
        <div>
          <h1 className="slide-title">Pola mingguan terlihat jelas, suhu juga memberi informasi</h1>
        </div>
        {/* Compact inline KPI strip */}
        <div style={{ display: 'flex', gap: 12, flex: '0 0 auto' }}>
          {[
            { v: formatIdInt(eda.audit.rows), l: 'Baris harian' },
            { v: '0', l: 'Nilai hilang' },
            { v: formatIdInt(eda.audit.trainRows), l: 'Training final' },
          ].map((k) => (
            <div
              key={k.l}
              style={{
                padding: '8px 16px',
                borderRadius: 12,
                background: 'var(--white)',
                border: '1px solid var(--rule)',
                textAlign: 'right',
              }}
            >
              <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--navy)', lineHeight: 1.05 }}>{k.v}</div>
              <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--muted)' }}>{k.l}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="slide-body">
        <div className="grid-12">
          {/* Left 8.5 -> col-8 main interactive chart */}
          <div className="col-8 panel" style={{ padding: '16px 20px' }}>
            <div className="panel-header" style={{ marginBottom: 8 }}>
              <div style={{ minWidth: 0 }}>
                <h2 className="panel-title">{activeMeta.title}</h2>
                <p className="panel-subtitle">{activeMeta.subtitle}</p>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {(tab === 'weekly' || tab === 'annual') && (
                  <div className="segmented" role="group" aria-label="Cakupan data">
                    <button
                      type="button"
                      className="segmented-btn"
                      aria-pressed={scope === 'train'}
                      onClick={() => setScope('train')}
                      style={{ padding: '5px 11px', fontSize: 13.5 }}
                    >
                      Latih (1.826)
                    </button>
                    <button
                      type="button"
                      className="segmented-btn"
                      aria-pressed={scope === 'full'}
                      onClick={() => setScope('full')}
                      style={{ padding: '5px 11px', fontSize: 13.5 }}
                    >
                      Penuh (4.807)
                    </button>
                  </div>
                )}
                {tab === 'overview' && (
                  <button
                    type="button"
                    className="tb-btn"
                    onClick={() => setZoomKey((z) => z + 1)}
                    aria-label="Reset zoom grafik"
                  >
                    <RotateCcw size={14} /> Reset zoom
                  </button>
                )}
              </div>
            </div>

            {/* Tab bar inside chart panel */}
            <div role="tablist" aria-label="Pilih grafik EDA" style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
              {(
                [
                  ['weekly', 'Mingguan'],
                  ['annual', 'Tahunan'],
                  ['temp', 'Suhu (HDD/CDD)'],
                  ['mstl', 'MSTL (7 & 365)'],
                  ['overview', 'Rentang Penuh'],
                ] as Array<[EdaTab, string]>
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={tab === key}
                  onClick={() => setTab(key)}
                  className={`tb-btn ${tab === key ? 'active' : ''}`}
                  style={{ height: 34, fontSize: 14, padding: '0 14px' }}
                >
                  {label}
                </button>
              ))}
            </div>

            <div style={{ flex: '1 1 auto', minHeight: 0 }}>
              <EChartBox
                key={`${tab}-${scope}-${zoomKey}`}
                option={option}
                motion={motion}
                ariaLabel={activeMeta.title}
              />
            </div>
          </div>

          {/* Right 4 columns: dynamic insight + scope stats */}
          <div className="col-4" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="panel panel--ice" style={{ flex: '1 1 auto', gap: 12 }}>
              <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--blue)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                Temuan Utama Tab Aktif
              </div>
              <p style={{ margin: 0, fontSize: 18.5, fontWeight: 700, color: 'var(--navy)', lineHeight: 1.38 }}>
                {activeMeta.insight}
              </p>
              <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 15, color: 'var(--ink)', lineHeight: 1.42 }}>
                {activeMeta.bullets.map((b, i) => (
                  <li key={i}>{b}</li>
                ))}
              </ul>
            </div>

            {/* Compact training summary box */}
            <div className="panel" style={{ flex: '0 0 auto', padding: '16px 18px', gap: 10 }}>
              <div style={{ fontSize: 13.5, fontWeight: 800, color: 'var(--navy)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Ringkasan Data Latih Final (n = 1.826)
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
                {[
                  ['Rata-rata Demand', formatIdNumber(eda.summaryTrain.Demand.mean, 2)],
                  ['Simpangan baku', formatIdNumber(eda.summaryTrain.Demand.std, 2)],
                  ['Min / Maks', `${formatIdNumber(eda.summaryTrain.Demand.min, 1)} / ${formatIdNumber(eda.summaryTrain.Demand.max, 1)}`],
                  ['Rata-rata Tmean', `${formatIdNumber(eda.summaryTrain.Tmean.mean, 2)} °C`],
                ].map(([label, val]) => (
                  <div key={label} style={{ padding: '8px 10px', borderRadius: 10, background: 'var(--paper)' }}>
                    <div style={{ fontSize: 12.5, color: 'var(--muted)', fontWeight: 600 }}>{label}</div>
                    <div style={{ fontSize: 17, fontWeight: 800, color: 'var(--navy)', marginTop: 2 }}>{val}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      <footer className="slide-footer" data-safe="true">
        <div className="slide-footer-takeaway">
          <span className="takeaway-pill">Inti Slide</span>
          <span>Variasi mingguan, tahunan, dan respons nonlinier suhu (HDD/CDD) menjadi dasar pemilihan fitur model.</span>
        </div>
        <div className="slide-footer-source">
          Sumber: vic_daily.csv (SHA-256 terverifikasi) · Satuan: Demand (skala CSV)
        </div>
      </footer>

      <ModalDialog
        open={auditOpen}
        onClose={() => setAuditOpen(false)}
        title="Audit Integritas Data (vic_daily.csv)"
        subtitle="Seluruh 7 notebook memverifikasi hash SHA-256, keutuhan tanggal harian, dan definisi HDD/CDD yang identik."
      >
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 14, marginBottom: 18 }}>
          <div style={{ padding: 14, borderRadius: 12, background: 'var(--paper)', border: '1px solid var(--rule)' }}>
            <div style={{ fontSize: 12.5, fontWeight: 800, color: 'var(--blue)' }}>SHA-256 CSV</div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12, wordBreak: 'break-all', marginTop: 4 }}>
              {eda.audit.sha256}
            </div>
          </div>
          <div style={{ padding: 14, borderRadius: 12, background: 'var(--paper)', border: '1px solid var(--rule)' }}>
            <div style={{ fontSize: 12.5, fontWeight: 800, color: 'var(--blue)' }}>KEUTUHAN SERI</div>
            <div style={{ marginTop: 4, fontWeight: 700 }}>
              {formatIdInt(eda.audit.rows)} hari ({formatIdDate(eda.audit.startDate)} – {formatIdDate(eda.audit.endDate)}) · 0 missing · 0 duplikat · 138 hari libur
            </div>
          </div>
        </div>

        <table className="data-table">
          <thead>
            <tr>
              <th>Variabel</th>
              <th className="num">Rata-rata (Latih)</th>
              <th className="num">SD (Latih)</th>
              <th className="num">Min (Latih)</th>
              <th className="num">Median (Latih)</th>
              <th className="num">Maks (Latih)</th>
            </tr>
          </thead>
          <tbody>
            {['Demand', 'Tmax', 'Tmin', 'Tmean', 'HDD', 'CDD'].map((col) => {
              const s = eda.summaryTrain[col];
              return (
                <tr key={col}>
                  <td><strong>{col}</strong></td>
                  <td className="num">{formatIdNumber(s.mean, 2)}</td>
                  <td className="num">{formatIdNumber(s.std, 2)}</td>
                  <td className="num">{formatIdNumber(s.min, 2)}</td>
                  <td className="num">{formatIdNumber(s.median, 2)}</td>
                  <td className="num">{formatIdNumber(s.max, 2)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <div style={{ marginTop: 16 }}>
          <div style={{ fontSize: 13.5, fontWeight: 800, color: 'var(--navy)', marginBottom: 8 }}>
            Plot Asli MSTL dari Notebook (Naive.ipynb, cell 3)
          </div>
          <img
            src={asset('assets/notebook-plots/02_mstl.png')}
            alt="Plot dekomposisi MSTL asli dari notebook"
            style={{ width: '100%', borderRadius: 10, border: '1px solid var(--rule)' }}
          />
        </div>
      </ModalDialog>
    </section>
  );
}
