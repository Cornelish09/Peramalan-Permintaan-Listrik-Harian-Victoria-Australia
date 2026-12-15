export type ModelId =
  | 'naive'
  | 'seasonal-naive'
  | 'ma'
  | 'hw'
  | 'sarima'
  | 'tsr'
  | 'sarimax'
  | 'hybrid';

export type Horizon = 14 | 90;
export type Scenario = 'ex-ante' | 'ex-post' | 'm6-sensitivity';
export type Metric = 'RMSE' | 'MAE' | 'MAPE';
export type MotionMode = 'full' | 'reduced' | 'off';

export interface ModelMeta {
  id: ModelId;
  name: string;
  shortName: string;
  candidate: string;
  family: string;
  isCore: boolean;
  isMandatory: boolean;
  color: string;
  lineDash: 'solid' | 'dashed' | 'dotted';
  symbol: string;
  owner: string;
  summary: string;
}

export const MODEL_ORDER: ModelId[] = [
  'naive',
  'seasonal-naive',
  'ma',
  'hw',
  'sarima',
  'tsr',
  'sarimax',
  'hybrid',
];

export const CORE_MODELS: ModelId[] = ['tsr', 'sarimax', 'hybrid'];

export const MODEL_META: Record<ModelId, ModelMeta> = {
  naive: {
    id: 'naive',
    name: 'Naïve',
    shortName: 'Naïve',
    candidate: 'Naive',
    family: 'Pembanding sederhana',
    isCore: false,
    isMandatory: false,
    color: '#91A3B9',
    lineDash: 'dotted',
    symbol: 'circle',
    owner: 'Aeesha Pink Mahardika',
    summary: 'Mengulang nilai permintaan hari terakhir data latih untuk seluruh horizon.',
  },
  'seasonal-naive': {
    id: 'seasonal-naive',
    name: 'Seasonal Naïve',
    shortName: 'S. Naïve',
    candidate: 'Seasonal Naive',
    family: 'Pembanding sederhana',
    isCore: false,
    isMandatory: false,
    color: '#637C99',
    lineDash: 'dashed',
    symbol: 'diamond',
    owner: 'Aeesha Pink Mahardika',
    summary: 'Mengulang 7 nilai terakhir data latih sesuai pola mingguan (periode 7 hari).',
  },
  ma: {
    id: 'ma',
    name: 'Moving Average',
    shortName: 'MA14',
    candidate: 'MA14',
    family: 'Pembanding sederhana',
    isCore: false,
    isMandatory: false,
    color: '#7A8FA8',
    lineDash: 'dotted',
    symbol: 'triangle',
    owner: 'Cornelish Yoseptanu',
    summary: 'Rata-rata bergerak 14 hari terakhir secara rekursif (prediksi masuk kembali ke jendela).',
  },
  hw: {
    id: 'hw',
    name: 'Holt–Winters',
    shortName: 'HW-2',
    candidate: 'HW-2',
    family: 'Exponential Smoothing',
    isCore: false,
    isMandatory: false,
    color: '#A74B23',
    lineDash: 'dashed',
    symbol: 'rect',
    owner: 'Cornelish Yoseptanu',
    summary: 'Tren aditif teredam (φ = 0,8) & musim aditif 7 hari; α ≈ 1, β = 0, γ ≈ 0.',
  },
  sarima: {
    id: 'sarima',
    name: 'SARIMA',
    shortName: 'SARIMA',
    candidate: 'SA4',
    family: 'ARIMA Musiman',
    isCore: false,
    isMandatory: false,
    color: '#287BEE',
    lineDash: 'dashed',
    symbol: 'roundRect',
    owner: 'Sofia',
    summary: 'SARIMA (1,0,1)(0,1,1)₇ pada skala terstandardisasi tanpa variabel eksternal.',
  },
  tsr: {
    id: 'tsr',
    name: 'Time Series Regression',
    shortName: 'TSR (M7)',
    candidate: 'M7',
    family: 'Regresi Deret Waktu',
    isCore: true,
    isMandatory: false,
    color: '#1261C9',
    lineDash: 'solid',
    symbol: 'circle',
    owner: 'Devika Widya Vania',
    summary: 'OLS (SE HAC) dengan kalender, libur, HDD/CDD, lag 1 hari, kuadrat suhu, Fourier K=2, dan tren.',
  },
  sarimax: {
    id: 'sarimax',
    name: 'SARIMAX',
    shortName: 'SARIMAX (SX6)',
    candidate: 'SX6',
    family: 'Model Wajib 1',
    isCore: true,
    isMandatory: true,
    color: '#087B88',
    lineDash: 'dashed',
    symbol: 'diamond',
    owner: 'Kelompok 4 (bersama)',
    summary: 'Orde (1,0,1)(0,1,1)₇ dengan eksogen HDD/CDD, Holiday, Fourier tahunan K=2, dan HDD²/CDD².',
  },
  hybrid: {
    id: 'hybrid',
    name: 'Hybrid SARIMAX–GB',
    shortName: 'Hybrid (GB1)',
    candidate: 'GB1@1',
    family: 'Model Wajib 2',
    isCore: true,
    isMandatory: true,
    color: '#7355B5',
    lineDash: 'solid',
    symbol: 'triangle',
    owner: 'Kelompok 4 (bersama)',
    summary: 'SARIMAX SX6 ditambah koreksi residual HistGradientBoostingRegressor (GB1, bobot 1,0) rekursif.',
  },
};

export interface ManifestData {
  projectTitle: string;
  shortTitle: string;
  subtitle: string;
  course: string;
  institution: string;
  lecturer: string;
  group: string;
  year: number;
  slideCount: number;
  unit: string;
  defaultScenario: Scenario;
  defaultMetric: Metric;
  csvSha256: string;
  files: string[];
}

export interface SeriesSummary {
  count: number;
  mean: number;
  std: number;
  min: number;
  q25: number;
  median: number;
  q75: number;
  max: number;
}

export interface BoxStat {
  min: number;
  whiskerLow: number;
  q1: number;
  median: number;
  mean: number;
  q3: number;
  whiskerHigh: number;
  max: number;
  n: number;
}

export interface EdaData {
  audit: {
    rows: number;
    columns: string[];
    missing: number;
    duplicates: number;
    sha256: string;
    startDate: string;
    endDate: string;
    historyRows: number;
    trainStart: string;
    trainEnd: string;
    trainRows: number;
    testStart: string;
    testEnd: string;
    testRows: number;
    shortHorizon: number;
    longHorizon: number;
    holidaysFull: number;
    nonHolidaysFull: number;
    holidaysTrain: number;
    nonHolidaysTrain: number;
    unit: string;
  };
  summaryFull: Record<string, SeriesSummary>;
  summaryTrain: Record<string, SeriesSummary>;
  holidayStatsTrain: {
    holidayMean: number;
    holidayCount: number;
    nonHolidayMean: number;
    nonHolidayCount: number;
  };
  holidayStatsFull: {
    holidayMean: number;
    holidayCount: number;
    nonHolidayMean: number;
    nonHolidayCount: number;
  };
  correlationsTrain: {
    demandTmean: number;
    demandHDD: number;
    demandCDD: number;
  };
  weekdayTrain: Array<BoxStat & { day: string; short: string }>;
  weekdayFull: Array<BoxStat & { day: string; short: string }>;
  monthlyTrain: Array<BoxStat & { month: number; name: string; short: string }>;
  monthlyFull: Array<BoxStat & { month: number; name: string; short: string }>;
  scatterTrain: Array<{
    date: string;
    tmean: number;
    demand: number;
    holiday: number;
    weekend: number;
  }>;
  fullSeries: {
    dates: string[];
    demand: number[];
    tmean: number[];
    holiday: number[];
  };
  mstlTrain: {
    dates: string[];
    observed: number[];
    trend: number[];
    seasonal7: number[];
    seasonal365: number[];
    resid: number[];
  };
}

export interface ForecastRow {
  date: string;
  dayIndex: number;
  actual: number;
  holiday: number;
  tmean: number;
  exAnte: Record<ModelId, number>;
  exPost: { tsr: number; sarimax: number; hybrid: number };
  m6Sensitivity: { tsr: number };
  correctionGB: number;
  exog: {
    hddClim: number;
    cddClim: number;
    hddActual: number;
    cddActual: number;
  };
  tsrInterval: {
    lower: number;
    upper: number;
    covered: boolean;
  };
}

export interface HybridTraceRow {
  date: string;
  step: number;
  holiday: number;
  weekSin: number;
  weekCos: number;
  yearSin: number;
  yearCos: number;
  lags: Record<string, { value: number; source: 'train_residual' | 'predicted_recursive' }>;
  correction: number;
  sarimax: number;
  hybrid: number;
  actual: number;
}

export interface ForecastData {
  unit: string;
  trainTail14: Array<{ date: string; actual: number }>;
  testRows: ForecastRow[];
  hybridTrace: HybridTraceRow[];
}

export interface EvaluationRecord {
  model: ModelId;
  label: string;
  horizon: Horizon;
  scenario: Scenario;
  MAE: number;
  MSE: number;
  RMSE: number;
  MAPE: number;
  MASE: number;
  Bias: number;
  savedRMSE: number;
  savedMAE: number;
  savedMAPE: number;
  source: string;
}

export interface EvaluationData {
  unit: string;
  records: EvaluationRecord[];
  comparisons: {
    hybridVsSarimax14Pct: number;
    hybridVsSarimax90Pct: number;
    tsrVsSarimax14Pct: number;
    tsrVsSarimax90Pct: number;
  };
  notableDays: Array<{
    date: string;
    label: string;
    actual: number;
    tsr: number;
    sarimax: number;
    hybrid: number;
  }>;
}

export interface ValidationOrigin {
  index: number;
  origin: string;
  trainStart: string;
  trainEnd: string;
  trainDays: number;
  validStart: string;
  validEnd14: string;
  validEnd90: string;
}

export interface ValidationData {
  windowYears: number;
  originsCount: number;
  origins: ValidationOrigin[];
  selectedSummary: Array<{
    model: ModelId;
    candidate: string;
    meanScore: number;
    savedMeanScore: number;
    mean14: number;
    std14: number;
    min14: number;
    max14: number;
    mean90: number;
    std90: number;
    min90: number;
    max90: number;
  }>;
  perOrigin: Array<{
    originIndex: number;
    origin: string;
    model: ModelId;
    horizon: Horizon;
    RMSE: number;
  }>;
  tsrCandidates: Array<{
    code: string;
    components: string;
    meanRMSE: number;
    mean14: number;
    mean90: number;
  }>;
  tsrAblation: Array<{
    variation: string;
    rmse14: number;
    rmse90: number;
  }>;
  maCandidates: Array<{ code: string; window: number; meanRMSE: number }>;
  hwCandidates: Array<{ code: string; spec: string; meanRMSE: number }>;
  sarimaCandidates: Array<{ code: string; order: string; meanRMSE: number }>;
  sarimaxCandidates: Array<{ code: string; spec: string; meanRMSE: number }>;
  hybridCandidates: Array<{ code: string; gb: string; weight: number; meanRMSE: number }>;
}

export interface DiagnosticsData {
  stationarity: Array<{
    series: string;
    adfStat: number;
    adfP: number;
    kpssStat: number;
    kpssP: number;
    kpssLabel: string;
    interpretation: string;
    note: string;
  }>;
  acfPacf: {
    lags: number[];
    confLevel: number;
    confDiff7: number;
    acfLevel: number[];
    pacfLevel: number[];
    acfDiff7: number[];
    pacfDiff7: number[];
  };
  hw: {
    candidate: string;
    params: { alpha: number; beta: number; gamma: number; phi: number };
    ljungBox: Array<{ lag: number; stat: number; pValue: number }>;
    jarqueBeraP: number;
  };
  sarima: {
    candidate: string;
    order: string;
    aic: number;
    bic: number;
    params: Array<{ parameter: string; coef: number; se: number; pValue: number }>;
    ljungBox: Array<{ lag: number; stat: number; pValue: number }>;
    jarqueBeraP: number;
  };
  tsr: {
    candidate: string;
    r2: number;
    adjR2: number;
    robustF: number;
    robustFP: number;
    dw: number;
    bgP: number;
    bpP: number;
    jbP: number;
    coefficients: Array<{
      variable: string;
      coef: number;
      seHAC: number;
      pHAC: number;
      ciLow: number;
      ciHigh: number;
      vif: number | null;
    }>;
    dowEffect: Array<{ day: string; value: number }>;
    tempCurve: Array<{ temp: number; effect: number }>;
    annualCurve: Array<{ doy: number; effect: number }>;
    intervalCoverage: {
      h14Pct: number;
      h14Days: number;
      h14MeanWidth: number;
      h90Pct: number;
      h90Days: number;
      h90MeanWidth: number;
    };
  };
  sarimax: {
    candidate: string;
    order: string;
    aic: number;
    bic: number;
    converged: boolean;
    residualCount: number;
    burnCount: number;
    residualMean: number;
    jbStat: number;
    jbP: number;
    skew: number;
    kurtosis: number;
    ljungBox: Array<{ lag: number; stat: number; pValue: number; reject5pct: boolean }>;
    coefficients: Array<{
      parameter: string;
      coefStd: number;
      seStd: number;
      pValue: number;
      coefOrig: number;
    }>;
    residualHistogram: Array<{ binStart: number; binEnd: number; count: number }>;
    residualAcf: {
      lags: number[];
      conf: number;
      sarimax: number[];
      hybridFitted: number[];
    };
  };
  hybrid: {
    baseModel: string;
    residualModel: string;
    weight: number;
    rawResiduals: number;
    burnDropped: number;
    gbTrainingRows: number;
    lags: number[];
    calendarFeatures: string[];
    hyperparams: Record<string, number | boolean>;
  };
}

export interface CodeSnippet {
  id: string;
  slide: number;
  title: string;
  notebook: string;
  cell: number;
  lines: string;
  code: string;
}

export interface ProvenanceData {
  generatedAt: string;
  durationSeconds: number;
  csvPath: string;
  csvSha256: string;
  reproMethod: string;
  notebookSavedVersions: Record<string, string>;
  localReproVersions: Record<string, string>;
  maxAbsRmseDiffVsSaved: number;
  telkomLogo: { status: string; path?: string; source?: string };
  extractedPlots: Record<string, { path: string; notebook: string; cell: number; outputIndex: number; label: string }>;
  codeSnippets: CodeSnippet[];
  references: Array<{ authors: string; year: number | null; title: string; venue: string; doi: string }>;
  team: Array<{ name: string; nim: string; models: string; details: string }>;
  sharedWork: string;
}

export interface PresentationDataset {
  manifest: ManifestData;
  eda: EdaData;
  forecast: ForecastData;
  evaluation: EvaluationData;
  validation: ValidationData;
  diagnostics: DiagnosticsData;
  provenance: ProvenanceData;
}

const MONTHS_ID_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
];

const MONTHS_ID_LONG = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

export function formatIdNumber(val: number, decimals = 2): string {
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(val);
}

export function formatIdInt(val: number): string {
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(val);
}

export function formatIdPercent(val: number, decimals = 2): string {
  return `${formatIdNumber(val, decimals)}%`;
}

/** Parse YYYY-MM-DD strictly as date-only (never shifts by local timezone). */
export function formatIdDate(iso: string, mode: 'short' | 'long' | 'dayMonth' = 'short'): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  if (mode === 'dayMonth') {
    return `${d} ${MONTHS_ID_SHORT[m - 1]}`;
  }
  if (mode === 'long') {
    return `${d} ${MONTHS_ID_LONG[m - 1]} ${y}`;
  }
  return `${d} ${MONTHS_ID_SHORT[m - 1]} ${y}`;
}

export function formatPValue(p: number): string {
  if (p < 0.0001) return '<0,0001';
  if (p < 0.001) return formatIdNumber(p, 5);
  return formatIdNumber(p, 4);
}
