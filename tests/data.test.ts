import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { rankModels, validateDataset } from '../src/data/load';
import { formatIdDate, formatIdNumber, type EvaluationData, type ForecastData, type ManifestData, type EdaData } from '../src/data/schema';

const dataDir = resolve(__dirname, '../public/data');
const readJson = <T,>(name: string): T => JSON.parse(readFileSync(resolve(dataDir, name), 'utf-8')) as T;

describe('Victoria Presentation Dataset Integrity', () => {
  const manifest = readJson<ManifestData>('manifest.json');
  const eda = readJson<EdaData>('eda.json');
  const forecast = readJson<ForecastData>('forecast.json');
  const evaluation = readJson<EvaluationData>('evaluation.json');

  it('passes runtime schema & invariant validation (D01-D03)', () => {
    expect(() => validateDataset(manifest, eda, forecast, evaluation)).not.toThrow();
    expect(manifest.slideCount).toBe(10);
    expect(eda.audit.rows).toBe(4807);
    expect(eda.audit.missing).toBe(0);
    expect(forecast.testRows).toHaveLength(90);
    expect(forecast.testRows[0].date).toBe('2014-12-01');
    expect(forecast.testRows[89].date).toBe('2015-02-28');
  });

  it('verifies Hybrid = SARIMAX + correctionGB across all 90 test days (D05)', () => {
    for (const row of forecast.testRows) {
      expect(row.exAnte.hybrid).toBeCloseTo(row.exAnte.sarimax + row.correctionGB, 4);
      expect(row.exPost.hybrid).toBeCloseTo(row.exPost.sarimax + row.correctionGB, 4);
    }
  });

  it('ranks TSR #1 across all 3 metrics and both horizons on ex-ante (D06)', () => {
    for (const h of [14, 90] as const) {
      for (const m of ['RMSE', 'MAE', 'MAPE'] as const) {
        const ranked = rankModels(evaluation.records, h, m, 'ex-ante', false);
        expect(ranked).toHaveLength(8);
        expect(ranked[0].model).toBe('tsr');
        // Non-decreasing deterministic order
        for (let i = 1; i < ranked.length; i++) {
          expect(ranked[i][m]).toBeGreaterThanOrEqual(ranked[i - 1][m] - 1e-9);
        }
      }
    }
  });

  it('preserves SARIMAX vs Hybrid directional change (+2.95% at 14d, -2.94% at 90d)', () => {
    expect(evaluation.comparisons.hybridVsSarimax14Pct).toBeCloseTo(2.95, 1);
    expect(evaluation.comparisons.hybridVsSarimax90Pct).toBeCloseTo(-2.94, 1);
  });

  it('formats Indonesian dates without timezone drift and Indonesian decimals', () => {
    expect(formatIdDate('2014-12-01', 'long')).toBe('1 Desember 2014');
    expect(formatIdDate('2015-02-28', 'short')).toBe('28 Feb 2015');
    expect(formatIdNumber(8.530277, 2)).toBe('8,53');
  });
});
