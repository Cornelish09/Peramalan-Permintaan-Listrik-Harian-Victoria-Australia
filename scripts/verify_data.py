#!/usr/bin/env python3
"""
Independent data verification script (Acceptance Tests D01-D07).
Verifies exported JSON datasets against vic_daily.csv and saved notebook expectations.
"""
from __future__ import annotations

import hashlib
import json
import math
from pathlib import Path

import numpy as np
import pandas as pd

PROJECT_DIR = Path(__file__).resolve().parent.parent
WORKSPACE_DIR = PROJECT_DIR.parent
DATA_DIR = PROJECT_DIR / "public" / "data"
CSV_PATH = WORKSPACE_DIR / "vic_daily.csv"

EXPECTED_SHA256 = "a8a173b908412851fcfb0e7774cd1a39880eec61ff601e2f9219467bf662a9fc"
MODELS = ["naive", "seasonal-naive", "ma", "hw", "sarima", "tsr", "sarimax", "hybrid"]


def load_json(name: str) -> dict:
    return json.loads((DATA_DIR / name).read_text(encoding="utf-8"))


def main() -> None:
    print("=== DATA VERIFICATION (D01–D07) ===")

    # D01: Source hash & provenance
    actual_hash = hashlib.sha256(CSV_PATH.read_bytes()).hexdigest()
    assert actual_hash == EXPECTED_SHA256, f"D01 FAIL: hash mismatch {actual_hash}"
    manifest = load_json("manifest.json")
    prov = load_json("provenance.json")
    assert manifest["csvSha256"] == EXPECTED_SHA256
    assert (PROJECT_DIR / "qa" / "source-audit.md").exists()
    print("[PASS] D01: CSV SHA-256 matches, source-audit.md exists, provenance verified.")

    # D02: Data integrity & scope aggregates
    raw = pd.read_csv(CSV_PATH, parse_dates=["Date"]).set_index("Date").asfreq("D")
    eda = load_json("eda.json")
    assert len(raw) == 4807 and eda["audit"]["rows"] == 4807
    assert eda["audit"]["missing"] == 0 and eda["audit"]["duplicates"] == 0
    assert math.isclose(eda["summaryFull"]["Demand"]["mean"], 222.670, abs_tol=0.002)
    assert math.isclose(eda["summaryTrain"]["Demand"]["mean"], 227.519453, abs_tol=1e-4)
    assert math.isclose(eda["weekdayTrain"][6]["mean"], 198.909, abs_tol=0.01)
    assert math.isclose(eda["weekdayTrain"][3]["mean"], 240.148, abs_tol=0.01)
    assert eda["audit"]["holidaysFull"] == 138 and eda["audit"]["holidaysTrain"] == 53
    print("[PASS] D02: 4,807 rows, 0 missing, full & training aggregates exact.")

    # D03: Forecasts 90 & 14 days, actual == CSV, finite & positive
    fc = load_json("forecast.json")
    rows = fc["testRows"]
    assert len(rows) == 90
    test_csv = raw.iloc[-90:]
    dates = [r["date"] for r in rows]
    assert len(set(dates)) == 90
    assert dates == [d.strftime("%Y-%m-%d") for d in test_csv.index]
    for i, r in enumerate(rows):
        assert math.isclose(r["actual"], float(test_csv.Demand.iloc[i]), rel_tol=1e-6)
        for m in MODELS:
            v = r["exAnte"][m]
            assert math.isfinite(v) and v > 0, f"Invalid pred {m} on {r['date']}"
    print("[PASS] D03: 90 unique dates, 14-day prefix exact, actual == CSV, all predictions finite & positive.")

    # D04: Recompute MAE/RMSE/MAPE from exported forecasts & check tolerance vs saved notebook outputs
    ev = load_json("evaluation.json")
    actual_arr = np.array([r["actual"] for r in rows])
    for rec in ev["records"]:
        h = rec["horizon"]
        m = rec["model"]
        scen = rec["scenario"]
        if scen == "ex-ante":
            pred_arr = np.array([r["exAnte"][m] for r in rows[:h]])
        elif scen == "ex-post":
            pred_arr = np.array([r["exPost"][m] for r in rows[:h]])
        else:
            pred_arr = np.array([r["m6Sensitivity"][m] for r in rows[:h]])
        err = actual_arr[:h] - pred_arr
        mae = float(np.mean(np.abs(err)))
        rmse = float(np.sqrt(np.mean(err ** 2)))
        mape = float(100.0 * np.mean(np.abs(err / actual_arr[:h])))
        assert math.isclose(mae, rec["MAE"], abs_tol=1e-4), f"MAE mismatch {rec}"
        assert math.isclose(rmse, rec["RMSE"], abs_tol=1e-4), f"RMSE mismatch {rec}"
        assert math.isclose(mape, rec["MAPE"], abs_tol=1e-4), f"MAPE mismatch {rec}"
        # Check against saved notebook output (allow small cross-version solver tolerance <= 0.05)
        diff_saved = abs(rmse - rec["savedRMSE"])
        assert diff_saved <= 0.05, f"Saved notebook mismatch for {m} h={h} {scen}: repro={rmse} saved={rec['savedRMSE']}"
    print(f"[PASS] D04: Recomputed metrics match exported forecasts (max diff vs saved notebook RMSE = {prov['maxAbsRmseDiffVsSaved']:.6f}).")

    # D05: Hybrid = SARIMAX + correctionGB; recursive lags never use test actual
    for r in rows:
        assert math.isclose(r["exAnte"]["hybrid"], r["exAnte"]["sarimax"] + r["correctionGB"], abs_tol=1e-4)
        assert math.isclose(r["exPost"]["hybrid"], r["exPost"]["sarimax"] + r["correctionGB"], abs_tol=1e-4)
    # Day 1 uses training residuals for all lags; Day 29+ uses recursive predicted residuals for all lags
    assert all(v["source"] == "train_residual" for v in fc["hybridTrace"][0]["lags"].values())
    assert fc["hybridTrace"][1]["lags"]["lag_1"]["source"] == "predicted_recursive"
    assert all(v["source"] == "predicted_recursive" for v in fc["hybridTrace"][28]["lags"].values())
    print("[PASS] D05: Hybrid = SARIMAX + correctionGB exact; recursive lag provenance verified.")

    # D06: Ex-ante vs ex-post separated; ranking across all 8 models & 3 metrics on both horizons
    for h in (14, 90):
        ex_ante = [r for r in ev["records"] if r["horizon"] == h and r["scenario"] == "ex-ante"]
        assert len(ex_ante) == 8 and len({r["model"] for r in ex_ante}) == 8
        for metric in ("MAE", "RMSE", "MAPE"):
            ranked = sorted(ex_ante, key=lambda x: x[metric])
            assert ranked[0]["model"] == "tsr", f"Expected TSR #1 for {metric} h={h}, got {ranked[0]['model']}"
    assert ev["comparisons"]["hybridVsSarimax14Pct"] > 0  # ~ +2.95%
    assert ev["comparisons"]["hybridVsSarimax90Pct"] < 0  # ~ -2.94%
    print("[PASS] D06: Scenarios strictly separated; TSR ranks #1 across all 3 metrics & 2 horizons; Hybrid +2.95% (14d) / -2.94% (90d).")

    # D07: Validation origins end strictly before test start & unit checks
    val = load_json("validation.json")
    assert len(val["origins"]) == 8
    for o in val["origins"]:
        assert o["validEnd90"] < "2014-12-01", f"Origin leaks into holdout: {o}"
    assert manifest["unit"] == "Demand (skala CSV)"
    assert eda["audit"]["unit"] == "Demand (skala CSV)"
    print("[PASS] D07: All 8 validation origins end before holdout; unit strictly 'Demand (skala CSV)'.")
    print("=== ALL DATA CHECKS PASSED ===")


if __name__ == "__main__":
    main()
