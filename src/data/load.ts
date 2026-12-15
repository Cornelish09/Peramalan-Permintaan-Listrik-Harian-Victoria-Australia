import {
  CORE_MODELS,
  type DiagnosticsData,
  type EdaData,
  type EvaluationData,
  type EvaluationRecord,
  type ForecastData,
  type Horizon,
  type ManifestData,
  type Metric,
  type ModelId,
  type PresentationDataset,
  type ProvenanceData,
  type Scenario,
  type ValidationData,
} from './schema';

async function fetchJson<T>(path: string): Promise<T> {
  const res = await fetch(path);
  if (!res.ok) {
    throw new Error(`Gagal memuat data lokal: ${path} (${res.status})`);
  }
  return (await res.json()) as T;
}

export async function loadPresentationDataset(): Promise<PresentationDataset> {
  const base = import.meta.env.BASE_URL ?? './';
  const prefix = `${base.endsWith('/') ? base : `${base}/`}data/`;
  const [manifest, eda, forecast, evaluation, validation, diagnostics, provenance] =
    await Promise.all([
      fetchJson<ManifestData>(`${prefix}manifest.json`),
      fetchJson<EdaData>(`${prefix}eda.json`),
      fetchJson<ForecastData>(`${prefix}forecast.json`),
      fetchJson<EvaluationData>(`${prefix}evaluation.json`),
      fetchJson<ValidationData>(`${prefix}validation.json`),
      fetchJson<DiagnosticsData>(`${prefix}diagnostics.json`),
      fetchJson<ProvenanceData>(`${prefix}provenance.json`),
    ]);

  validateDataset(manifest, eda, forecast, evaluation);
  return { manifest, eda, forecast, evaluation, validation, diagnostics, provenance };
}

export function validateDataset(
  manifest: ManifestData,
  eda: EdaData,
  forecast: ForecastData,
  evaluation: EvaluationData,
): void {
  if (manifest.slideCount !== 10) {
    throw new Error(`Jumlah slide harus 10, ditemukan ${manifest.slideCount}`);
  }
  if (eda.audit.rows !== 4807 || eda.audit.missing !== 0) {
    throw new Error('Integritas audit CSV tidak sesuai (4.807 baris, 0 missing).');
  }
  if (forecast.testRows.length !== 90) {
    throw new Error(`Panjang horizon testing harus 90 hari, ditemukan ${forecast.testRows.length}`);
  }
  const exAnte90 = evaluation.records.filter((r) => r.horizon === 90 && r.scenario === 'ex-ante');
  if (exAnte90.length !== 8) {
    throw new Error(`Harus ada tepat 8 model ex-ante 90 hari, ditemukan ${exAnte90.length}`);
  }
}

/** Deterministic ranking helper: sorts ascending by chosen metric, tie-breaker by RMSE then model id. */
export function rankModels(
  records: EvaluationRecord[],
  horizon: Horizon,
  metric: Metric,
  scenario: Scenario = 'ex-ante',
  coreOnly = false,
): EvaluationRecord[] {
  const filtered = records.filter(
    (r) =>
      r.horizon === horizon &&
      r.scenario === scenario &&
      (!coreOnly || CORE_MODELS.includes(r.model)),
  );
  return [...filtered].sort((a, b) => {
    const diff = a[metric] - b[metric];
    if (Math.abs(diff) > 1e-9) return diff;
    const rmseDiff = a.RMSE - b.RMSE;
    if (Math.abs(rmseDiff) > 1e-9) return rmseDiff;
    return a.model.localeCompare(b.model);
  });
}

export function getEvaluationRow(
  records: EvaluationRecord[],
  model: ModelId,
  horizon: Horizon,
  scenario: Scenario = 'ex-ante',
): EvaluationRecord | undefined {
  return records.find(
    (r) => r.model === model && r.horizon === horizon && r.scenario === scenario,
  );
}
