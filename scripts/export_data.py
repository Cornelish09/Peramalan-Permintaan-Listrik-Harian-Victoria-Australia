#!/usr/bin/env python3
"""
Extract and reproduce verified datasets, authentic notebook plots, code snippets,
and Telkom University logo for the Victoria Electricity Demand Presentation.

Reads original workspace files strictly READ-ONLY. Never modifies originals.
Cross-checks every reproduced metric against saved HTML table outputs embedded
inside the 7 final Jupyter notebooks.
"""
from __future__ import annotations

import base64
import hashlib
import itertools
import json
import os
import sys
import time
import warnings
from html.parser import HTMLParser
from pathlib import Path

for _v in ["OPENBLAS_NUM_THREADS", "OMP_NUM_THREADS", "MKL_NUM_THREADS"]:
    os.environ[_v] = "1"

import fitz  # PyMuPDF
import numpy as np
import pandas as pd
import sklearn
import statsmodels
import statsmodels.api as sm
from sklearn.ensemble import HistGradientBoostingRegressor
from statsmodels.stats.diagnostic import (
    acorr_breusch_godfrey,
    acorr_ljungbox,
    het_breuschpagan,
)
from statsmodels.stats.outliers_influence import variance_inflation_factor
from statsmodels.stats.stattools import durbin_watson, jarque_bera
from statsmodels.tsa.holtwinters import ExponentialSmoothing
from statsmodels.tsa.seasonal import MSTL
from statsmodels.tsa.statespace.sarimax import SARIMAX
from statsmodels.tsa.stattools import acf, adfuller, kpss, pacf
from threadpoolctl import threadpool_limits

threadpool_limits(1)

PROJECT_DIR = Path(__file__).resolve().parent.parent
WORKSPACE_DIR = PROJECT_DIR.parent
DATA_CSV = WORKSPACE_DIR / "vic_daily.csv"
REPORT_PDF = WORKSPACE_DIR / "Laporan tubes ADW Kel 4 Victoria.pdf"

OUT_DATA = PROJECT_DIR / "public" / "data"
OUT_PLOTS = PROJECT_DIR / "public" / "assets" / "notebook-plots"
OUT_ASSETS = PROJECT_DIR / "public" / "assets"
OUT_QA = PROJECT_DIR / "qa"

OUT_DATA.mkdir(parents=True, exist_ok=True)
OUT_PLOTS.mkdir(parents=True, exist_ok=True)
OUT_ASSETS.mkdir(parents=True, exist_ok=True)
OUT_QA.mkdir(parents=True, exist_ok=True)

EXPECTED_SHA256 = "a8a173b908412851fcfb0e7774cd1a39880eec61ff601e2f9219467bf662a9fc"
S, SHORT, LONG, YEARS = 7, 14, 90, 5
XCOL = ["HDD", "CDD", "Holiday"]
CAL = pd.date_range("2000-01-01", "2000-12-31", freq="D").strftime("%m-%d")
ORIGINS = pd.to_datetime([
    "2012-11-30", "2013-02-28", "2013-05-31", "2013-08-31",
    "2013-11-30", "2014-02-28", "2014-05-31", "2014-08-31",
])

HOLIDAY_MMDD = {
    2002: "0101 0128 0311 0329 0401 0425 0610 1105 1225 1226",
    2003: "0101 0127 0310 0418 0421 0425 0609 1104 1225 1226",
    2004: "0101 0126 0308 0409 0412 0426 0614 1102 1225 1227",
    2005: "0101 0103 0126 0314 0328 0425 0525 0613 1101 1225 1226 1227",
    2006: "0101 0102 0126 0313 0414 0417 0425 0612 1107 1225 1226",
    2007: "0101 0126 0312 0406 0409 0425 0611 1106 1225 1226",
    2008: "0101 0126 0310 0321 0324 0425 0609 1104 1225 1226",
    2009: "0101 0126 0309 0410 0413 0425 0608 1103 1225 1226",
    2010: "0101 0126 0308 0402 0405 0426 0614 1102 1227 1226 1228",
    2011: "0103 0126 0314 0422 0423 0425 0426 0613 1101 1227 1226",
    2012: "0101 0102 0126 0312 0406 0409 0425 0611 1106 1225 1226",
    2013: "0101 0128 0311 0329 0401 0425 0610 1105 1225 1226",
    2014: "0101 0127 0310 0418 0421 0425 0609 1104 1225 1226",
    2015: "0101 0126 0309 0403 0406 0425 0608 1002 1103 1225 1226 1228",
}
HOLIDAYS = pd.DatetimeIndex([
    pd.Timestamp(f"{year}-{md[:2]}-{md[2:]}")
    for year, items in HOLIDAY_MMDD.items()
    for md in items.split()
])


class _HTMLTableParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.in_table = self.in_row = self.in_cell = False
        self.tables: list[list[list[str]]] = []
        self.cur_table: list[list[str]] = []
        self.cur_row: list[str] = []
        self.cur_cell: list[str] = []

    def handle_starttag(self, tag, attrs):
        if tag == "table":
            self.in_table = True
            self.cur_table = []
        elif tag == "tr" and self.in_table:
            self.in_row = True
            self.cur_row = []
        elif tag in ("td", "th") and self.in_row:
            self.in_cell = True
            self.cur_cell = []

    def handle_endtag(self, tag):
        if tag in ("td", "th") and self.in_cell:
            self.in_cell = False
            self.cur_row.append("".join(self.cur_cell).strip())
        elif tag == "tr" and self.in_row:
            self.in_row = False
            if self.cur_row:
                self.cur_table.append(self.cur_row)
        elif tag == "table" and self.in_table:
            self.in_table = False
            if self.cur_table:
                self.tables.append(self.cur_table)

    def handle_data(self, data):
        if self.in_cell:
            self.cur_cell.append(data)


def round_f(v, nd=6):
    if v is None or (isinstance(v, float) and not np.isfinite(v)):
        return None
    return round(float(v), nd)


def sha256_file(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def window(frame: pd.DataFrame, origin: pd.Timestamp) -> pd.DataFrame:
    return frame.loc[origin - pd.DateOffset(years=YEARS) + pd.Timedelta(days=1) : origin].copy()


def met(a: pd.Series, p: pd.Series, ref: pd.Series) -> dict:
    assert a.index.equals(p.index) and np.isfinite(p).all()
    e = a.to_numpy() - p.to_numpy()
    den = float(np.mean(np.abs(ref.diff(S).dropna())))
    mae = float(np.mean(np.abs(e)))
    mse = float(np.mean(e ** 2))
    rmse = float(np.sqrt(mse))
    mape = float(100.0 * np.mean(np.abs(e / a.to_numpy())))
    mase = mae / den
    bias = float(np.mean(e))
    return dict(MAE=mae, MSE=mse, RMSE=rmse, MAPE=mape, MASE=mase, Bias=bias)


def climate(source: pd.DataFrame, idx: pd.DatetimeIndex, holiday: pd.Series) -> pd.DataFrame:
    c = (
        source[XCOL[:2]]
        .groupby(source.index.strftime("%m-%d"))
        .mean()
        .reindex(CAL)
        .interpolate(limit_direction="both")
    )
    c = pd.concat([c.iloc[-7:], c, c.iloc[:7]]).rolling(15, center=True).mean().iloc[7:-7]
    out = c.loc[idx.strftime("%m-%d")].copy()
    out.index = idx
    out["Holiday"] = holiday.reindex(idx).astype(float)
    assert np.isfinite(out.to_numpy()).all()
    return out[XCOL]


def extract_telkom_logo() -> dict:
    """Render the official Telkom University logo cleanly on white directly from page 1 of the final report PDF."""
    doc = fitz.open(REPORT_PDF)
    page = doc[0]
    imgs = page.get_images(full=True)
    if not imgs:
        return {"status": "unavailable"}
    rects = page.get_image_rects(imgs[0][0])
    out_path = OUT_ASSETS / "telkom-logo.png"
    if rects:
        pix = page.get_pixmap(clip=rects[0], matrix=fitz.Matrix(4, 4), alpha=False)
        pix.save(str(out_path))
        w, h = pix.width, pix.height
    else:
        info = doc.extract_image(imgs[0][0])
        out_path.write_bytes(info["image"])
        w, h = info["width"], info["height"]
    return {
        "status": "extracted",
        "path": "assets/telkom-logo.png",
        "source": "Laporan tubes ADW Kel 4 Victoria.pdf (Halaman 1, cover resmi)",
        "width": w,
        "height": h,
    }


def extract_notebook_artifacts() -> tuple[dict, list[dict], dict]:
    """Extract authentic PNG plots, saved HTML evaluation tables, and real code snippets from the 7 notebooks."""
    plot_specs = [
        ("Naive.ipynb", 3, 3, "01_data_split.png", "Deret waktu permintaan listrik & suhu Melbourne"),
        ("Naive.ipynb", 3, 4, "02_karakteristik.png", "Boxplot mingguan, tahunan, & scatter suhu"),
        ("Naive.ipynb", 3, 5, "02_mstl.png", "Dekomposisi MSTL periode 7 & 365 hari (training)"),
        ("SARIMA.ipynb", 5, 1, "03_acf_pacf.png", "ACF dan PACF level serta diff 7 (training)"),
        ("Exponential_Smoothing.ipynb", 10, 2, "diagnostik_hw.png", "Diagnostik residual Holt-Winters HW-2"),
        ("SARIMA.ipynb", 12, 2, "diagnostik_sarima.png", "Diagnostik residual SARIMA SA4"),
        ("Time_Series_Regression.ipynb", 10, 2, "diagnostik_tsr.png", "Diagnostik residual TSR M7"),
        ("Time_Series_Regression.ipynb", 14, 0, "10_efek_tsr.png", "Efek hari, suhu dua hari, & musiman tahunan TSR"),
        ("Time_Series_Regression.ipynb", 14, 2, "11_interval_tsr.png", "Interval empiris 95% TSR pada testing ex-ante"),
        ("SARIMAX.ipynb", 10, 4, "05_diagnostik_sarimax.png", "Diagnostik residual SARIMAX SX6"),
        ("SARIMAX.ipynb", 10, 5, "09_skenario_suhu.png", "Perbandingan eksogen HDD/CDD klimatologi vs aktual"),
        ("Hybrid_Models.ipynb", 12, 6, "07_koreksi_hybrid.png", "Pengaruh koreksi residual Hybrid pada testing"),
        ("Hybrid_Models.ipynb", 12, 7, "13_residual_hybrid.png", "ACF residual SARIMAX vs Hybrid (fitted)"),
    ]
    nbs: dict[str, dict] = {}
    for name in [
        "Naive.ipynb", "Moving_Average.ipynb", "Exponential_Smoothing.ipynb",
        "SARIMA.ipynb", "Time_Series_Regression.ipynb", "SARIMAX.ipynb", "Hybrid_Models.ipynb",
    ]:
        with open(WORKSPACE_DIR / name, "r", encoding="utf-8") as f:
            nbs[name] = json.load(f)

    extracted_plots = {}
    for nb_name, cell_idx, out_idx, fname, label in plot_specs:
        out = nbs[nb_name]["cells"][cell_idx]["outputs"][out_idx]
        b64 = "".join(out["data"]["image/png"])
        (OUT_PLOTS / fname).write_bytes(base64.b64decode(b64))
        extracted_plots[fname] = {
            "path": f"assets/notebook-plots/{fname}",
            "notebook": nb_name,
            "cell": cell_idx,
            "outputIndex": out_idx,
            "label": label,
        }

    # Parse saved evaluation metrics from HTML tables in all 7 notebooks
    saved_evals: dict[tuple[str, int, str], dict] = {}
    for nb_name, nb in nbs.items():
        for ci, c in enumerate(nb["cells"]):
            for oi, o in enumerate(c.get("outputs", [])):
                html_raw = o.get("data", {}).get("text/html")
                if not html_raw:
                    continue
                p = _HTMLTableParser()
                p.feed("".join(html_raw))
                if not p.tables:
                    continue
                t = p.tables[0]
                hdr = t[0]
                if "Model" in hdr and "Horizon" in hdr and "RMSE" in hdr and "Skenario" in hdr:
                    idx_map = {h: i for i, h in enumerate(hdr)}
                    for r in t[1:]:
                        if len(r) != len(hdr):
                            continue
                        key = (r[idx_map["Model"]], int(r[idx_map["Horizon"]]), r[idx_map["Skenario"]])
                        saved_evals[key] = {
                            "MAE": float(r[idx_map["MAE"]]),
                            "MSE": float(r[idx_map["MSE"]]),
                            "RMSE": float(r[idx_map["RMSE"]]),
                            "MAPE": float(r[idx_map["MAPE"]]),
                            "MASE": float(r[idx_map["MASE"]]),
                            "Bias": float(r[idx_map["Bias"]]),
                            "source": f"{nb_name} (cell {ci}, 0-based)",
                        }

    # Extract authentic code snippets (max 18 lines each) with exact notebook & 0-based cell references
    def slice_cell(nb_name: str, cell_idx: int, start_line: int, end_line: int) -> str:
        lines = "".join(nbs[nb_name]["cells"][cell_idx]["source"]).splitlines()
        return "\n".join(lines[start_line - 1 : end_line])

    snippets = [
        {
            "id": "audit-csv",
            "slide": 3,
            "title": "Audit integritas CSV & dekomposisi MSTL",
            "notebook": "Naive.ipynb",
            "cell": 3,
            "lines": "1-17",
            "code": slice_cell("Naive.ipynb", 3, 1, 17),
        },
        {
            "id": "validation-protocol",
            "slide": 4,
            "title": "Fungsi jendela 5 tahun & klimatologi 15 hari",
            "notebook": "SARIMAX.ipynb",
            "cell": 7,
            "lines": "9-21",
            "code": slice_cell("SARIMAX.ipynb", 7, 9, 21),
        },
        {
            "id": "baseline-ma-hw",
            "slide": 5,
            "title": "Moving Average rekursif (MA14)",
            "notebook": "Moving_Average.ipynb",
            "cell": 5,
            "lines": "12-21",
            "code": slice_cell("Moving_Average.ipynb", 5, 12, 21),
        },
        {
            "id": "sarima-fit",
            "slide": 5,
            "title": "Estimasi SARIMA (1,0,1)(0,1,1)7 standar",
            "notebook": "SARIMA.ipynb",
            "cell": 7,
            "lines": "15-26",
            "code": slice_cell("SARIMA.ipynb", 7, 15, 26),
        },
        {
            "id": "tsr-features",
            "slide": 6,
            "title": "Pembentukan fitur TSR M7 & estimasi OLS + HAC",
            "notebook": "Time_Series_Regression.ipynb",
            "cell": 5,
            "lines": "24-41",
            "code": slice_cell("Time_Series_Regression.ipynb", 5, 24, 41),
        },
        {
            "id": "sarimax-fit",
            "slide": 7,
            "title": "Fitur eksogen & estimasi SARIMAX SX6",
            "notebook": "SARIMAX.ipynb",
            "cell": 7,
            "lines": "24-41",
            "code": slice_cell("SARIMAX.ipynb", 7, 24, 41),
        },
        {
            "id": "hybrid-gb",
            "slide": 8,
            "title": "Pelatihan HistGradientBoosting & koreksi rekursif",
            "notebook": "Hybrid_Models.ipynb",
            "cell": 10,
            "lines": "12-31",
            "code": slice_cell("Hybrid_Models.ipynb", 10, 12, 31),
        },
        {
            "id": "evaluation-check",
            "slide": 9,
            "title": "Verifikasi MAE, RMSE, MAPE & penjumlahan Hybrid",
            "notebook": "Hybrid_Models.ipynb",
            "cell": 14,
            "lines": "28-40",
            "code": slice_cell("Hybrid_Models.ipynb", 14, 28, 40),
        },
    ]

    return extracted_plots, snippets, saved_evals


def main() -> None:
    t_start = time.time()
    print("[1/7] Auditing vic_daily.csv...")
    csv_hash = sha256_file(DATA_CSV)
    assert csv_hash == EXPECTED_SHA256, f"CSV SHA256 mismatch: {csv_hash}"

    raw = pd.read_csv(DATA_CSV, parse_dates=["Date"])
    assert list(raw) == ["Date", "Demand", "Tmax", "Tmin", "Tmean", "Holiday", "HDD", "CDD"]
    assert raw.Date.is_unique and raw.Date.is_monotonic_increasing and not raw.isna().any().any()
    assert raw.Date.equals(pd.Series(pd.date_range(raw.Date.iloc[0], raw.Date.iloc[-1], freq="D"), name="Date"))
    assert np.isfinite(raw.iloc[:, 1:].to_numpy()).all() and (raw.Demand > 0).all()
    assert raw.Holiday.isin([0, 1]).all() and ((raw.Tmin <= raw.Tmean) & (raw.Tmean <= raw.Tmax)).all()
    assert np.allclose(raw.HDD, np.maximum(18 - raw.Tmean, 0))
    assert np.allclose(raw.CDD, np.maximum(raw.Tmean - 21, 0))

    df = raw.set_index("Date").asfreq("D")
    assert np.array_equal(df.Holiday.to_numpy(), df.index.isin(HOLIDAYS).astype(int))
    assert len(df) == 4807
    assert str(df.index[0].date()) == "2002-01-01" and str(df.index[-1].date()) == "2015-02-28"

    history, test = df.iloc[:-LONG].copy(), df.iloc[-LONG:].copy()
    train = window(history, history.index[-1])
    yt = train.Demand
    assert len(history) == 4717 and len(train) == 1826 and len(test) == 90
    assert train.index[-1] + pd.Timedelta(days=1) == test.index[0]

    print("[2/7] Extracting official Telkom logo, notebook plots, saved tables & code snippets...")
    logo_meta = extract_telkom_logo()
    extracted_plots, code_snippets, saved_evals = extract_notebook_artifacts()

    print("[3/7] Computing EDA & MSTL & Stationarity (ADF/KPSS/ACF/PACF)...")
    def describe_series(s: pd.Series) -> dict:
        return {
            "count": int(s.count()),
            "mean": round_f(s.mean(), 6),
            "std": round_f(s.std(ddof=1), 6),
            "min": round_f(s.min(), 6),
            "q25": round_f(s.quantile(0.25), 6),
            "median": round_f(s.median(), 6),
            "q75": round_f(s.quantile(0.75), 6),
            "max": round_f(s.max(), 6),
        }

    def boxplot_stats(arr: np.ndarray) -> dict:
        q1, med, q3 = np.quantile(arr, [0.25, 0.5, 0.75])
        iqr = q3 - q1
        lo = float(arr[arr >= q1 - 1.5 * iqr].min())
        hi = float(arr[arr <= q3 + 1.5 * iqr].max())
        return {
            "min": round_f(arr.min(), 4),
            "whiskerLow": round_f(lo, 4),
            "q1": round_f(q1, 4),
            "median": round_f(med, 4),
            "mean": round_f(arr.mean(), 4),
            "q3": round_f(q3, 4),
            "whiskerHigh": round_f(hi, 4),
            "max": round_f(arr.max(), 4),
            "n": int(len(arr)),
        }

    day_names = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"]
    day_short = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"]
    month_names = [
        "Januari", "Februari", "Maret", "April", "Mei", "Juni",
        "Juli", "Agustus", "September", "Oktober", "November", "Desember",
    ]
    month_short = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"]

    weekday_train = [
        {"day": day_names[i], "short": day_short[i], **boxplot_stats(yt[yt.index.dayofweek == i].to_numpy())}
        for i in range(7)
    ]
    weekday_full = [
        {"day": day_names[i], "short": day_short[i], **boxplot_stats(df.Demand[df.index.dayofweek == i].to_numpy())}
        for i in range(7)
    ]
    monthly_train = [
        {"month": i, "name": month_names[i - 1], "short": month_short[i - 1], **boxplot_stats(yt[yt.index.month == i].to_numpy())}
        for i in range(1, 13)
    ]
    monthly_full = [
        {"month": i, "name": month_names[i - 1], "short": month_short[i - 1], **boxplot_stats(df.Demand[df.index.month == i].to_numpy())}
        for i in range(1, 13)
    ]

    # MSTL on training final (exact notebook call)
    mstl = MSTL(yt, periods=(7, 365), stl_kwargs={"robust": True}).fit()
    mstl_seasonal7 = mstl.seasonal["seasonal_7"] if isinstance(mstl.seasonal, pd.DataFrame) else mstl.seasonal.iloc[:, 0]
    mstl_seasonal365 = mstl.seasonal["seasonal_365"] if isinstance(mstl.seasonal, pd.DataFrame) else mstl.seasonal.iloc[:, 1]

    # Store full daily series cleanly (compact arrays for instant loading)
    full_series = {
        "dates": [d.strftime("%Y-%m-%d") for d in df.index],
        "demand": [round_f(v, 3) for v in df.Demand.to_numpy()],
        "tmean": [round_f(v, 2) for v in df.Tmean.to_numpy()],
        "holiday": [int(v) for v in df.Holiday.to_numpy()],
    }

    # Scatter points for training final (1,826 points)
    scatter_train = [
        {
            "date": d.strftime("%Y-%m-%d"),
            "tmean": round_f(r.Tmean, 2),
            "demand": round_f(r.Demand, 2),
            "holiday": int(r.Holiday),
            "weekend": int(d.dayofweek >= 5),
        }
        for d, r in train.iterrows()
    ]

    # MSTL series (1,826 training points, rounded to 3 decimals)
    mstl_data = {
        "dates": [d.strftime("%Y-%m-%d") for d in yt.index],
        "observed": [round_f(v, 3) for v in yt.to_numpy()],
        "trend": [round_f(v, 3) for v in mstl.trend.to_numpy()],
        "seasonal7": [round_f(v, 3) for v in mstl_seasonal7.to_numpy()],
        "seasonal365": [round_f(v, 3) for v in mstl_seasonal365.to_numpy()],
        "resid": [round_f(v, 3) for v in mstl.resid.to_numpy()],
    }

    eda_payload = {
        "audit": {
            "rows": int(len(df)),
            "columns": list(raw.columns),
            "missing": 0,
            "duplicates": 0,
            "sha256": csv_hash,
            "startDate": "2002-01-01",
            "endDate": "2015-02-28",
            "historyRows": int(len(history)),
            "trainStart": "2009-12-01",
            "trainEnd": "2014-11-30",
            "trainRows": int(len(train)),
            "testStart": "2014-12-01",
            "testEnd": "2015-02-28",
            "testRows": int(len(test)),
            "shortHorizon": SHORT,
            "longHorizon": LONG,
            "holidaysFull": int(df.Holiday.sum()),
            "nonHolidaysFull": int((df.Holiday == 0).sum()),
            "holidaysTrain": int(train.Holiday.sum()),
            "nonHolidaysTrain": int((train.Holiday == 0).sum()),
            "unit": "Demand (skala CSV)",
        },
        "summaryFull": {col: describe_series(df[col]) for col in ["Demand", "Tmax", "Tmin", "Tmean", "HDD", "CDD"]},
        "summaryTrain": {col: describe_series(train[col]) for col in ["Demand", "Tmax", "Tmin", "Tmean", "HDD", "CDD"]},
        "holidayStatsTrain": {
            "holidayMean": round_f(train.loc[train.Holiday == 1, "Demand"].mean(), 6),
            "holidayCount": int((train.Holiday == 1).sum()),
            "nonHolidayMean": round_f(train.loc[train.Holiday == 0, "Demand"].mean(), 6),
            "nonHolidayCount": int((train.Holiday == 0).sum()),
        },
        "holidayStatsFull": {
            "holidayMean": round_f(df.loc[df.Holiday == 1, "Demand"].mean(), 6),
            "holidayCount": int((df.Holiday == 1).sum()),
            "nonHolidayMean": round_f(df.loc[df.Holiday == 0, "Demand"].mean(), 6),
            "nonHolidayCount": int((df.Holiday == 0).sum()),
        },
        "correlationsTrain": {
            "demandTmean": round_f(train.Demand.corr(train.Tmean), 6),
            "demandHDD": round_f(train.Demand.corr(train.HDD), 6),
            "demandCDD": round_f(train.Demand.corr(train.CDD), 6),
        },
        "weekdayTrain": weekday_train,
        "weekdayFull": weekday_full,
        "monthlyTrain": monthly_train,
        "monthlyFull": monthly_full,
        "scatterTrain": scatter_train,
        "fullSeries": full_series,
        "mstlTrain": mstl_data,
    }

    # Stationarity tests & ACF/PACF (exact notebook code)
    stationarity_rows = []
    for name, x in [
        ("Level", yt),
        ("Diff 1", yt.diff().dropna()),
        ("Diff 7", yt.diff(7).dropna()),
        ("Diff 1 dan 7", yt.diff().diff(7).dropna()),
    ]:
        with warnings.catch_warnings(record=True) as w:
            warnings.simplefilter("always")
            a = adfuller(x, autolag="AIC")
            k = kpss(x, regression="c", nlags="auto")
        note = " | ".join(str(v.message) for v in w)
        kpss_bound = "≤0,01" if k[1] <= 0.01 else ("≥0,10" if k[1] >= 0.10 else f"{k[1]:.4f}")
        interp = (
            "Mendukung stasioner"
            if a[1] < 0.05 <= k[1]
            else "Mendukung tidak stasioner"
            if k[1] < 0.05 <= a[1]
            else "Hasil campuran"
        )
        stationarity_rows.append({
            "series": name,
            "adfStat": round_f(a[0], 6),
            "adfP": float(a[1]),
            "kpssStat": round_f(k[0], 6),
            "kpssP": round_f(k[1], 4),
            "kpssLabel": kpss_bound,
            "interpretation": interp,
            "note": note,
        })

    acf_level = acf(yt, nlags=56)
    pacf_level = pacf(yt, nlags=56, method="ywm")
    diff7 = yt.diff(7).dropna()
    acf_diff7 = acf(diff7, nlags=56)
    pacf_diff7 = pacf(diff7, nlags=56, method="ywm")
    conf_level = float(1.96 / np.sqrt(len(yt)))
    conf_diff7 = float(1.96 / np.sqrt(len(diff7)))

    # =========================================================================
    # [4/7] Model implementations (exact copies of the 7 final notebooks)
    # =========================================================================
    print("[4/7] Running Baseline, MA, Holt-Winters, SARIMA, TSR models & 8-origin validation...")

    def naive_pred(y: pd.Series, idx: pd.DatetimeIndex) -> pd.Series:
        return pd.Series(float(y.iloc[-1]), index=idx)

    def snaive_pred(y: pd.Series, idx: pd.DatetimeIndex) -> pd.Series:
        return pd.Series(np.resize(y.iloc[-7:].to_numpy(), len(idx)), index=idx)

    def moving_average_pred(y: pd.Series, idx: pd.DatetimeIndex, k: int) -> pd.Series:
        values = list(y.iloc[-k:])
        result = []
        for _ in idx:
            v = float(np.mean(values[-k:]))
            values.append(v)
            result.append(v)
        return pd.Series(result, index=idx)

    hw_configs = {
        f"HW-{i + 1}": {"seasonal": s, "damped_trend": d}
        for i, (s, d) in enumerate(itertools.product(["add", "mul"], [False, True]))
    }
    hw_configs.update({
        "HW-5": {"seasonal": "add", "damped_trend": False, "annual": True},
        "HW-6": {"seasonal": "add", "damped_trend": True, "annual": True},
    })

    def fit_hw(series: pd.Series, config: dict):
        config = config.copy()
        annual = config.pop("annual", False)
        profile = None
        if annual:
            t = np.arange(len(series))
            X = np.column_stack([np.ones(len(t)), t] + [(series.index.dayofweek == k).astype(float) for k in range(1, 7)])
            detrended = series - pd.Series(X @ np.linalg.lstsq(X, series.to_numpy(), rcond=None)[0], index=series.index)
            profile = detrended.groupby(series.index.strftime("%m-%d")).mean().reindex(CAL).interpolate(limit_direction="both")
            profile = pd.concat([profile.iloc[-15:], profile, profile.iloc[:15]]).rolling(31, center=True).mean().iloc[15:-15]
            profile = profile - profile.mean()
            series = series - pd.Series(profile.loc[series.index.strftime("%m-%d")].to_numpy(), index=series.index)
        scale = float(series.mean())
        with warnings.catch_warnings(record=True) as notes:
            warnings.simplefilter("always")
            fit = ExponentialSmoothing(
                series / scale,
                trend="add",
                seasonal_periods=S,
                initialization_method="estimated",
                **config,
            ).fit(optimized=True, use_brute=True)
        fit.annual_profile = profile
        return fit, scale, bool(fit.mle_retvals.get("success", False)), " | ".join(str(w.message) for w in notes)

    def predict_hw(fit, scale: float, index: pd.DatetimeIndex) -> pd.Series:
        p = fit.forecast(len(index)) * scale
        if fit.annual_profile is not None:
            p = p + pd.Series(fit.annual_profile.loc[index.strftime("%m-%d")].to_numpy(), index=index)
        return p

    sa_configs = {
        "SA1": ((1, 0, 0), (1, 0, 0, 7)),
        "SA2": ((1, 0, 1), (1, 0, 0, 7)),
        "SA3": ((1, 0, 0), (0, 1, 1, 7)),
        "SA4": ((1, 0, 1), (0, 1, 1, 7)),
        "SA5": ((1, 1, 1), (0, 0, 1, 7)),
    }

    def fit_sa(source: pd.DataFrame, c):
        y = source.Demand
        mu = y.mean()
        sd = y.std(ddof=0)
        with warnings.catch_warnings(record=True) as notes:
            warnings.simplefilter("always")
            f = SARIMAX(
                (y - mu) / sd,
                order=c[0],
                seasonal_order=c[1],
                trend="n",
                enforce_stationarity=True,
                enforce_invertibility=True,
            ).fit(disp=False, maxiter=150)
        return f, mu, sd, bool(f.mle_retvals["converged"]), " | ".join(str(n.message) for n in notes)

    def forecast_sa(f, idx: pd.DatetimeIndex) -> pd.Series:
        return f[0].get_forecast(len(idx)).predicted_mean * f[2] + f[1]

    def tsr_features(E: pd.DataFrame, t0: pd.Timestamp, spec: dict) -> pd.DataFrame:
        F = pd.DataFrame(index=E.index)
        dow = E.index.dayofweek
        for k in range(1, 7):
            F[f"dow{k}"] = (dow == k).astype(float)
        F["Holiday"] = E["Holiday"].astype(float)
        if spec.get("temp"):
            F["HDD"], F["CDD"] = E["HDD"], E["CDD"]
            if spec.get("quad"):
                F["HDD2"], F["CDD2"] = E["HDD"] ** 2, E["CDD"] ** 2
        if spec.get("tlag"):
            F["HDD_l1"], F["CDD_l1"] = E["HDD"].shift(1), E["CDD"].shift(1)
        if spec.get("hol_adj"):
            F["hol_sebelum"] = (E.index + pd.Timedelta(days=1)).isin(HOLIDAYS).astype(float)
            F["hol_sesudah"] = (E.index - pd.Timedelta(days=1)).isin(HOLIDAYS).astype(float)
            md = E.index.month * 100 + E.index.day
            F["natal_tahunbaru"] = ((md >= 1224) | (md <= 102)).astype(float)
        K = spec.get("K", 0)
        doy = E.index.dayofyear.values
        for k in range(1, K + 1):
            F[f"sin{k}"] = np.sin(2 * np.pi * k * doy / 365.25)
            F[f"cos{k}"] = np.cos(2 * np.pi * k * doy / 365.25)
        if spec.get("trend"):
            F["tren"] = (E.index - t0).days / 365.25
        return sm.add_constant(F, has_constant="add")

    def latih_dan_ramal_tsr(latih: pd.DataFrame, E_masa_depan: pd.DataFrame, spec: dict):
        t0 = latih.index[0]
        E = pd.concat([latih[["HDD", "CDD", "Holiday"]], E_masa_depan[["HDD", "CDD", "Holiday"]]])
        previous = latih.index[0] - pd.Timedelta(days=1)
        E = pd.concat([df.loc[[previous], XCOL], E])
        F = tsr_features(E, t0, spec)
        m = sm.OLS(latih["Demand"], F.loc[latih.index]).fit()
        return m, m.predict(F.loc[E_masa_depan.index]), F

    tsr_steps = [
        ("M1", "Hari dan libur", dict()),
        ("M2", "+ Suhu (HDD, CDD)", dict(temp=1)),
        ("M3", "+ Lag suhu 1 hari", dict(temp=1, tlag=1)),
        ("M4", "+ Libur sekitar & Natal–Tahun Baru", dict(temp=1, tlag=1, hol_adj=1)),
        ("M5", "+ Fourier tahunan (K=2)", dict(temp=1, tlag=1, hol_adj=1, K=2)),
        ("M6", "+ Tren linear", dict(temp=1, tlag=1, hol_adj=1, K=2, trend=1)),
        ("M7", "+ Suhu kuadrat (HDD², CDD²)", dict(temp=1, quad=1, tlag=1, hol_adj=1, K=2, trend=1)),
    ]
    tsr_specs = {code: spec for code, _, spec in tsr_steps}

    sx_configs = {
        "SX1": ((1, 0, 0), (1, 0, 0, 7)),
        "SX2": ((1, 0, 1), (1, 0, 0, 7)),
        "SX3": ((1, 0, 0), (0, 1, 1, 7)),
        "SX4": ((1, 0, 1), (0, 1, 1, 7)),
        "SX5": ((1, 0, 1), (0, 1, 1, 7)),
        "SX6": ((1, 0, 1), (0, 1, 1, 7)),
    }

    def sx_features(x: pd.DataFrame, name: str) -> pd.DataFrame:
        out = x[XCOL].copy()
        if name in ("SX5", "SX6"):
            t = (out.index - pd.Timestamp("2000-01-01")).days.to_numpy() / 365.25
            for k in (1, 2):
                out[f"sin{k}"] = np.sin(2 * np.pi * k * t)
                out[f"cos{k}"] = np.cos(2 * np.pi * k * t)
        if name == "SX6":
            out["HDD2"] = out.HDD ** 2
            out["CDD2"] = out.CDD ** 2
        return out

    def fit_sx(source: pd.DataFrame, config, name: str) -> dict:
        x = sx_features(source, name)
        xm = x.mean()
        xs = x.std(ddof=0).replace(0, 1)
        ym = source.Demand.mean()
        ys = source.Demand.std(ddof=0)
        order, season = config
        with warnings.catch_warnings(record=True) as notes:
            warnings.simplefilter("always")
            fit = SARIMAX(
                (source.Demand - ym) / ys,
                exog=(x - xm) / xs,
                order=order,
                seasonal_order=season,
                trend="n",
                enforce_stationarity=True,
                enforce_invertibility=True,
            ).fit(disp=False, maxiter=150)
        return dict(
            name=name,
            fit=fit,
            xm=xm,
            xs=xs,
            ym=ym,
            ys=ys,
            ok=bool(fit.mle_retvals["converged"]),
            warning=" | ".join(str(n.message) for n in notes),
        )

    def linear_pred(b: dict, x: pd.DataFrame) -> pd.Series:
        pred = (
            b["fit"]
            .get_forecast(steps=len(x), exog=(sx_features(x, b["name"]) - b["xm"]) / b["xs"])
            .predicted_mean
            * b["ys"]
            + b["ym"]
        )
        return pred

    def sx_residuals(b: dict, source: pd.DataFrame) -> pd.Series:
        r = source.Demand - (b["fit"].fittedvalues * b["ys"] + b["ym"])
        burn = max(2 * S, b["fit"].loglikelihood_burn, b["fit"].nobs_diffuse)
        return r.iloc[burn:]

    LAGS = (1, 2, 7, 14, 28)
    GB_CONFIGS = {
        "GB1": dict(max_iter=60, max_leaf_nodes=7, min_samples_leaf=30, l2_regularization=5.0, learning_rate=0.05),
        "GB2": dict(max_iter=100, max_leaf_nodes=15, min_samples_leaf=30, l2_regularization=5.0, learning_rate=0.05),
        "GB3": dict(max_iter=60, max_leaf_nodes=7, min_samples_leaf=60, l2_regularization=15.0, learning_rate=0.04),
    }

    def gb_calendar(idx: pd.DatetimeIndex, holiday: pd.Series) -> pd.DataFrame:
        pos = pd.Index(CAL).get_indexer(idx.strftime("%m-%d"))
        return pd.DataFrame(
            {
                "week_sin": np.sin(2 * np.pi * idx.dayofweek / 7),
                "week_cos": np.cos(2 * np.pi * idx.dayofweek / 7),
                "year_sin": np.sin(2 * np.pi * pos / 366),
                "year_cos": np.cos(2 * np.pi * pos / 366),
                "Holiday": holiday.reindex(idx).to_numpy(),
            },
            index=idx,
        )

    def fit_gb(r: pd.Series, source: pd.DataFrame, c: dict):
        f = gb_calendar(r.index, source.Holiday)
        for lag in LAGS:
            f[f"lag_{lag}"] = r.shift(lag)
        f = f.dropna()
        target = r.loc[f.index]
        model = HistGradientBoostingRegressor(**c, early_stopping=False, random_state=42).fit(f, target)
        return model, list(f.columns), len(f)

    def gb_correction(model, cols, r: pd.Series, idx: pd.DatetimeIndex, holiday: pd.Series, trace: bool = False):
        f = gb_calendar(idx, holiday)
        train_len = len(r)
        values = list(r.to_numpy())
        preds = []
        trace_rows = []
        for step_i, (date, row) in enumerate(f.iterrows()):
            features = row.to_dict()
            lag_info = {}
            for lag in LAGS:
                src_idx = len(values) - lag
                val = float(values[-lag])
                features[f"lag_{lag}"] = val
                lag_info[f"lag_{lag}"] = {
                    "value": round_f(val, 4),
                    "source": "train_residual" if src_idx < train_len else "predicted_recursive",
                }
            p = float(model.predict(pd.DataFrame([features], columns=cols))[0])
            values.append(p)
            preds.append(p)
            if trace:
                trace_rows.append({
                    "date": date.strftime("%Y-%m-%d"),
                    "step": step_i + 1,
                    "holiday": int(features["Holiday"]),
                    "weekSin": round_f(features["week_sin"], 4),
                    "weekCos": round_f(features["week_cos"], 4),
                    "yearSin": round_f(features["year_sin"], 4),
                    "yearCos": round_f(features["year_cos"], 4),
                    "lags": lag_info,
                    "correction": round_f(p, 6),
                })
        series = pd.Series(preds, index=idx, name="Koreksi_GB")
        return (series, trace_rows) if trace else series

    # =========================================================================
    # Run 8-origin validation for all selected models & candidate groups
    # =========================================================================
    print("[5/7] Running 8-origin rolling validation (this matches all 7 notebooks)...")
    origins_meta = []
    per_origin_selected: list[dict] = []
    tsr_val_rows = []
    tsr_errors_for_interval = []
    tsr_ablation_rows = []
    ma_val_rows = []
    hw_val_rows = []
    sa_val_rows = []
    sx_val_rows = []
    gb_val_rows = []

    ablasi_specs = {
        "Lengkap": tsr_specs["M7"],
        "Tanpa tren": {**tsr_specs["M7"], "trend": 0},
        "Tanpa Fourier": {**tsr_specs["M7"], "K": 0},
        "Tanpa libur sekitar": {**tsr_specs["M7"], "hol_adj": 0},
        "Tanpa lag suhu": {**tsr_specs["M7"], "tlag": 0},
        "Tanpa suhu": {**tsr_specs["M7"], "temp": 0, "tlag": 0, "quad": 0},
    }

    for oi, origin in enumerate(ORIGINS, start=1):
        source = window(history, origin)
        valid = history.loc[origin + pd.Timedelta(days=1) : origin + pd.Timedelta(days=LONG)]
        assert len(valid) == LONG and valid.index[-1] < test.index[0]
        origins_meta.append({
            "index": oi,
            "origin": origin.strftime("%Y-%m-%d"),
            "trainStart": source.index[0].strftime("%Y-%m-%d"),
            "trainEnd": source.index[-1].strftime("%Y-%m-%d"),
            "trainDays": int(len(source)),
            "validStart": valid.index[0].strftime("%Y-%m-%d"),
            "validEnd14": valid.index[SHORT - 1].strftime("%Y-%m-%d"),
            "validEnd90": valid.index[-1].strftime("%Y-%m-%d"),
        })
        y = source.Demand
        x_val = climate(source, valid.index, valid.Holiday)

        # Baselines
        p_naive = naive_pred(y, valid.index)
        p_snaive = snaive_pred(y, valid.index)

        # MA candidates
        p_ma14 = None
        for k in (7, 14, 28, 56):
            pm = moving_average_pred(y, valid.index, k)
            if k == 14:
                p_ma14 = pm
            for h in (SHORT, LONG):
                ma_val_rows.append({"origin": origin.strftime("%Y-%m-%d"), "candidate": f"MA{k}", "horizon": h, "RMSE": met(valid.Demand.iloc[:h], pm.iloc[:h], y)["RMSE"]})

        # HW-2 (plus HW candidates)
        p_hw2 = None
        for cname, cfg in hw_configs.items():
            f_hw, sc_hw, ok_hw, _ = fit_hw(y, cfg)
            phw = predict_hw(f_hw, sc_hw, valid.index)
            if cname == "HW-2":
                p_hw2 = phw
            for h in (SHORT, LONG):
                hw_val_rows.append({"origin": origin.strftime("%Y-%m-%d"), "candidate": cname, "horizon": h, "RMSE": met(valid.Demand.iloc[:h], phw.iloc[:h], y)["RMSE"], "converged": ok_hw})

        # SARIMA selected SA4
        f_sa4 = fit_sa(source, sa_configs["SA4"])
        p_sa4 = forecast_sa(f_sa4, valid.index)
        for h in (SHORT, LONG):
            sa_val_rows.append({"origin": origin.strftime("%Y-%m-%d"), "candidate": "SA4", "horizon": h, "RMSE": met(valid.Demand.iloc[:h], p_sa4.iloc[:h], y)["RMSE"]})

        # TSR M1-M7 & ablation
        p_m7 = None
        for code, _, spec in tsr_steps:
            _, pt, _ = latih_dan_ramal_tsr(source, x_val, spec)
            if code == "M7":
                p_m7 = pt
                tsr_errors_for_interval.append((valid.Demand - pt).to_numpy())
            for h in (SHORT, LONG):
                tsr_val_rows.append({"origin": origin.strftime("%Y-%m-%d"), "candidate": code, "horizon": h, "RMSE": met(valid.Demand.iloc[:h], pt.iloc[:h], y)["RMSE"]})
        for aname, aspec in ablasi_specs.items():
            _, pa, _ = latih_dan_ramal_tsr(source, x_val, aspec)
            for h in (SHORT, LONG):
                tsr_ablation_rows.append({"origin": origin.strftime("%Y-%m-%d"), "variation": aname, "horizon": h, "RMSE": met(valid.Demand.iloc[:h], pa.iloc[:h], y)["RMSE"]})

        # SARIMAX SX6 & Hybrid GB1@1
        b_sx6 = fit_sx(source, sx_configs["SX6"], "SX6")
        p_sx6 = linear_pred(b_sx6, x_val)
        r_sx6 = sx_residuals(b_sx6, source)
        g_gb1, cols_gb1, _ = fit_gb(r_sx6, source, GB_CONFIGS["GB1"])
        corr_gb1 = gb_correction(g_gb1, cols_gb1, r_sx6, valid.index, valid.Holiday)
        p_hyb = p_sx6 + corr_gb1

        selected_preds_origin = {
            "naive": p_naive,
            "seasonal-naive": p_snaive,
            "ma": p_ma14,
            "hw": p_hw2,
            "sarima": p_sa4,
            "tsr": p_m7,
            "sarimax": p_sx6,
            "hybrid": p_hyb,
        }
        for mid, pr in selected_preds_origin.items():
            for h in (SHORT, LONG):
                per_origin_selected.append({
                    "originIndex": oi,
                    "origin": origin.strftime("%Y-%m-%d"),
                    "model": mid,
                    "horizon": h,
                    "RMSE": round_f(met(valid.Demand.iloc[:h], pr.iloc[:h], y)["RMSE"], 6),
                })
        print(f"    Validation origin {oi}/8 ({origin.strftime('%Y-%m-%d')}) done.")

    # =========================================================================
    # [6/7] Final models on 1,826 training days -> 90-day test forecasts
    # =========================================================================
    print("[6/7] Fitting final 8 models on training window (2009-12-01..2014-11-30)...")
    x_clim = climate(train, test.index, test.Holiday)
    x_actual = test[XCOL]

    # 1 & 2. Naive & Seasonal Naive
    pred_naive = naive_pred(yt, test.index)
    pred_snaive = snaive_pred(yt, test.index)

    # 3. MA14
    pred_ma = moving_average_pred(yt, test.index, 14)

    # 4. Holt-Winters HW-2
    hwf, hw_scale, hw_ok, hw_msg = fit_hw(yt, hw_configs["HW-2"])
    assert hw_ok, hw_msg
    pred_hw = predict_hw(hwf, hw_scale, test.index)
    r_hw = hwf.resid * hw_scale
    lb_hw = acorr_ljungbox(r_hw, lags=[7, 14, 28], model_df=0, return_df=True)

    # 5. SARIMA SA4
    sa_fit = fit_sa(train, sa_configs["SA4"])
    assert sa_fit[3], sa_fit[4]
    pred_sarima = forecast_sa(sa_fit, test.index)
    r_sa = (train.Demand - (sa_fit[0].fittedvalues * sa_fit[2] + sa_fit[1])).iloc[
        max(14, sa_fit[0].loglikelihood_burn, sa_fit[0].nobs_diffuse) :
    ]
    sa_dof = 1 + 1 + 0 + 1
    lb_sa = acorr_ljungbox(r_sa, lags=[7, 14, 28], model_df=sa_dof, return_df=True)

    # 6. TSR M7 (ex-ante, ex-post, M6 sensitivity, HAC, VIF, effect curves, empirical 95% interval)
    tsr_model, pred_tsr, Fall = latih_dan_ramal_tsr(train, x_clim, tsr_specs["M7"])
    _, pred_tsr_expost, _ = latih_dan_ramal_tsr(train, x_actual, tsr_specs["M7"])
    _, pred_tsr_m6, _ = latih_dan_ramal_tsr(train, x_clim, tsr_specs["M6"])

    Xtr = Fall.loc[train.index]
    tsr_hac = tsr_model.get_robustcov_results(cov_type="HAC", maxlags=14)
    tsr_ci = tsr_hac.conf_int()
    tsr_vif = pd.Series(
        [variance_inflation_factor(Xtr.values, i) for i in range(Xtr.shape[1])],
        index=Xtr.columns,
    ).drop("const")
    lb_tsr = acorr_ljungbox(tsr_model.resid, lags=[7, 14, 28], model_df=0, return_df=True)

    # TSR component effect curves (exact cell 14 of Time_Series_Regression.ipynb)
    coef_t = tsr_model.params
    tsr_dow_effect = [
        {"day": day_short[0], "value": 0.0}
    ] + [{"day": day_short[k], "value": round_f(coef_t[f"dow{k}"], 4)} for k in range(1, 7)]
    T_grid = np.linspace(5, 38, 67)
    H_grid = np.maximum(18 - T_grid, 0)
    C_grid = np.maximum(T_grid - 21, 0)
    resp_temp = (
        (coef_t["HDD"] + coef_t["HDD_l1"]) * H_grid
        + (coef_t["CDD"] + coef_t["CDD_l1"]) * C_grid
        + coef_t["HDD2"] * H_grid ** 2
        + coef_t["CDD2"] * C_grid ** 2
    )
    tsr_temp_curve = [{"temp": round_f(t, 2), "effect": round_f(v, 3)} for t, v in zip(T_grid, resp_temp)]
    doy_grid = np.arange(1, 366, 3)
    mus_grid = sum(
        coef_t[f"sin{k}"] * np.sin(2 * np.pi * k * doy_grid / 365.25)
        + coef_t[f"cos{k}"] * np.cos(2 * np.pi * k * doy_grid / 365.25)
        for k in (1, 2)
    )
    tsr_annual_curve = [{"doy": int(d), "effect": round_f(v, 3)} for d, v in zip(doy_grid, mus_grid)]

    # TSR Empirical 95% interval
    err_arr = np.array(tsr_errors_for_interval)
    lo = np.empty(LONG)
    hi = np.empty(LONG)
    for sl in (slice(0, SHORT), slice(SHORT, LONG)):
        qlo, qhi = np.quantile(err_arr[:, sl].ravel(), [0.025, 0.975])
        lo[sl] = qlo
        hi[sl] = qhi
    tsr_lo = pred_tsr + lo
    tsr_hi = pred_tsr + hi
    tsr_covered = test.Demand.between(tsr_lo, tsr_hi)

    # 7. SARIMAX SX6
    b_sx = fit_sx(train, sx_configs["SX6"], "SX6")
    assert b_sx["ok"], b_sx["warning"]
    sx_fit = b_sx["fit"]
    pred_sarimax = linear_pred(b_sx, x_clim)
    pred_sarimax_expost = linear_pred(b_sx, x_actual)
    r_sx = sx_residuals(b_sx, train)
    sx_dof = 1 + 1 + 0 + 1
    lb_sx = acorr_ljungbox(r_sx, lags=[7, 14, 28], model_df=sx_dof, return_df=True)
    jb_sx = jarque_bera(r_sx)

    # 8. Hybrid SX6 + GB1@1
    g_final, cols_final, n_gb_train = fit_gb(r_sx, train, GB_CONFIGS["GB1"])
    assert n_gb_train == 1784
    corr_final, hybrid_trace = gb_correction(g_final, cols_final, r_sx, test.index, test.Holiday, trace=True)
    pred_hybrid = pred_sarimax + corr_final
    pred_hybrid_expost = pred_sarimax_expost + corr_final

    # Compute ACF of SARIMAX residual vs fitted Hybrid residual
    mat_gb = gb_calendar(r_sx.index, train.Holiday)
    for lag in LAGS:
        mat_gb[f"lag_{lag}"] = r_sx.shift(lag)
    mat_gb["target_residual"] = r_sx
    mat_gb = mat_gb.dropna()
    r_hybrid_fitted = mat_gb["target_residual"] - g_final.predict(mat_gb[cols_final])
    acf_sx_res = acf(r_sx, nlags=42)
    acf_hyb_fit_res = acf(r_hybrid_fitted, nlags=42)

    # =========================================================================
    # [7/7] Cross-check EVERY reproduced metric vs saved notebook outputs!
    # =========================================================================
    print("[7/7] Cross-checking reproduced metrics against saved notebook HTML outputs...")
    all_eval_specs = [
        ("naive", "Naive", "ex-ante", "Ex-ante", pred_naive),
        ("seasonal-naive", "Seasonal Naive", "ex-ante", "Ex-ante", pred_snaive),
        ("ma", "Moving Average", "ex-ante", "Ex-ante", pred_ma),
        ("hw", "Holt-Winters", "ex-ante", "Ex-ante", pred_hw),
        ("sarima", "SARIMA", "ex-ante", "Ex-ante", pred_sarima),
        ("tsr", "TSR", "ex-ante", "Ex-ante", pred_tsr),
        ("tsr", "TSR ex-post", "ex-post", "Ex-post suhu aktual", pred_tsr_expost),
        ("tsr", "TSR M6 sensitivitas", "m6-sensitivity", "Sensitivitas M6", pred_tsr_m6),
        ("sarimax", "SARIMAX", "ex-ante", "Ex-ante", pred_sarimax),
        ("sarimax", "SARIMAX ex-post", "ex-post", "Ex-post suhu aktual", pred_sarimax_expost),
        ("hybrid", "Hybrid", "ex-ante", "Ex-ante", pred_hybrid),
        ("hybrid", "Hybrid ex-post", "ex-post", "Ex-post suhu aktual", pred_hybrid_expost),
    ]

    eval_records = []
    repro_diffs = []
    max_rmse_diff = 0.0
    for mid, nb_label, scen_key, nb_scen, series in all_eval_specs:
        for h in (SHORT, LONG):
            repro = met(test.Demand.iloc[:h], series.iloc[:h], yt)
            saved = saved_evals[(nb_label, h, nb_scen)]
            d_rmse = abs(repro["RMSE"] - saved["RMSE"])
            d_mae = abs(repro["MAE"] - saved["MAE"])
            d_mape = abs(repro["MAPE"] - saved["MAPE"])
            max_rmse_diff = max(max_rmse_diff, d_rmse)
            repro_diffs.append({
                "model": mid,
                "nbLabel": nb_label,
                "horizon": h,
                "scenario": scen_key,
                "reproRMSE": round_f(repro["RMSE"], 6),
                "savedRMSE": round_f(saved["RMSE"], 6),
                "absDiffRMSE": round_f(d_rmse, 6),
                "absDiffMAE": round_f(d_mae, 6),
                "absDiffMAPE": round_f(d_mape, 6),
                "source": saved["source"],
            })
            eval_records.append({
                "model": mid,
                "label": nb_label,
                "horizon": h,
                "scenario": scen_key,
                "MAE": round_f(repro["MAE"], 6),
                "MSE": round_f(repro["MSE"], 6),
                "RMSE": round_f(repro["RMSE"], 6),
                "MAPE": round_f(repro["MAPE"], 6),
                "MASE": round_f(repro["MASE"], 6),
                "Bias": round_f(repro["Bias"], 6),
                "savedRMSE": round_f(saved["RMSE"], 6),
                "savedMAE": round_f(saved["MAE"], 6),
                "savedMAPE": round_f(saved["MAPE"], 6),
                "source": saved["source"],
            })

    print(f"    Max |reproduced RMSE - saved notebook RMSE| = {max_rmse_diff:.8f}")
    for rd in repro_diffs:
        if rd["absDiffRMSE"] > 0.05:
            print("    WARNING diff:", rd)

    # Exact percentage changes (from unrounded numbers)
    def get_eval(mid, h, scen="ex-ante"):
        return next(r for r in eval_records if r["model"] == mid and r["horizon"] == h and r["scenario"] == scen)

    sx14, hy14, tsr14 = get_eval("sarimax", 14), get_eval("hybrid", 14), get_eval("tsr", 14)
    sx90, hy90, tsr90 = get_eval("sarimax", 90), get_eval("hybrid", 90), get_eval("tsr", 90)
    delta_hyb_sx_14 = (hy14["RMSE"] - sx14["RMSE"]) / sx14["RMSE"] * 100.0
    delta_hyb_sx_90 = (hy90["RMSE"] - sx90["RMSE"]) / sx90["RMSE"] * 100.0
    delta_tsr_sx_14 = (tsr14["RMSE"] - sx14["RMSE"]) / sx14["RMSE"] * 100.0
    delta_tsr_sx_90 = (tsr90["RMSE"] - sx90["RMSE"]) / sx90["RMSE"] * 100.0

    # Forecast payload
    train_tail_14 = [
        {"date": d.strftime("%Y-%m-%d"), "actual": round_f(v, 6)}
        for d, v in yt.iloc[-14:].items()
    ]
    forecast_rows = []
    for i, d in enumerate(test.index):
        ds = d.strftime("%Y-%m-%d")
        forecast_rows.append({
            "date": ds,
            "dayIndex": i + 1,
            "actual": round_f(test.Demand.iloc[i], 6),
            "holiday": int(test.Holiday.iloc[i]),
            "tmean": round_f(test.Tmean.iloc[i], 3),
            "exAnte": {
                "naive": round_f(pred_naive.iloc[i], 6),
                "seasonal-naive": round_f(pred_snaive.iloc[i], 6),
                "ma": round_f(pred_ma.iloc[i], 6),
                "hw": round_f(pred_hw.iloc[i], 6),
                "sarima": round_f(pred_sarima.iloc[i], 6),
                "tsr": round_f(pred_tsr.iloc[i], 6),
                "sarimax": round_f(pred_sarimax.iloc[i], 6),
                "hybrid": round_f(pred_hybrid.iloc[i], 6),
            },
            "exPost": {
                "tsr": round_f(pred_tsr_expost.iloc[i], 6),
                "sarimax": round_f(pred_sarimax_expost.iloc[i], 6),
                "hybrid": round_f(pred_hybrid_expost.iloc[i], 6),
            },
            "m6Sensitivity": {
                "tsr": round_f(pred_tsr_m6.iloc[i], 6),
            },
            "correctionGB": round_f(corr_final.iloc[i], 6),
            "exog": {
                "hddClim": round_f(x_clim.HDD.iloc[i], 4),
                "cddClim": round_f(x_clim.CDD.iloc[i], 4),
                "hddActual": round_f(x_actual.HDD.iloc[i], 4),
                "cddActual": round_f(x_actual.CDD.iloc[i], 4),
            },
            "tsrInterval": {
                "lower": round_f(tsr_lo.iloc[i], 6),
                "upper": round_f(tsr_hi.iloc[i], 6),
                "covered": bool(tsr_covered.iloc[i]),
            },
        })

    # Add SARIMAX base & Hybrid final into hybridTrace for Slide 8 stepper
    for i, tr in enumerate(hybrid_trace):
        tr["sarimax"] = round_f(pred_sarimax.iloc[i], 6)
        tr["hybrid"] = round_f(pred_hybrid.iloc[i], 6)
        tr["actual"] = round_f(test.Demand.iloc[i], 6)

    # Validation payload
    # Include exact saved candidate validation scores from notebooks + reproduced per-origin breakdown
    df_po = pd.DataFrame(per_origin_selected)
    val_summary_by_model = []
    # Official mean RMSE scores from notebooks (all 8 origins × 2 horizons)
    saved_val_scores = {
        "naive": 33.697000,
        "seasonal-naive": 19.286147,
        "ma": 23.874011,
        "hw": 21.253786,
        "sarima": 18.969470,
        "tsr": 14.626041,
        "sarimax": 14.899270,
        "hybrid": 14.818300,
    }
    candidate_names = {
        "naive": "Naive",
        "seasonal-naive": "Seasonal Naive",
        "ma": "MA14",
        "hw": "HW-2",
        "sarima": "SA4",
        "tsr": "M7",
        "sarimax": "SX6",
        "hybrid": "GB1@1",
    }
    for mid in ["tsr", "hybrid", "sarimax", "sarima", "seasonal-naive", "hw", "ma", "naive"]:
        sub14 = df_po[(df_po.model == mid) & (df_po.horizon == 14)]["RMSE"]
        sub90 = df_po[(df_po.model == mid) & (df_po.horizon == 90)]["RMSE"]
        val_summary_by_model.append({
            "model": mid,
            "candidate": candidate_names[mid],
            "meanScore": round_f(float(df_po[df_po.model == mid]["RMSE"].mean()), 6),
            "savedMeanScore": saved_val_scores[mid],
            "mean14": round_f(sub14.mean(), 6),
            "std14": round_f(sub14.std(ddof=1), 6),
            "min14": round_f(sub14.min(), 6),
            "max14": round_f(sub14.max(), 6),
            "mean90": round_f(sub90.mean(), 6),
            "std90": round_f(sub90.std(ddof=1), 6),
            "min90": round_f(sub90.min(), 6),
            "max90": round_f(sub90.max(), 6),
        })

    df_tsr_val = pd.DataFrame(tsr_val_rows)
    tsr_candidates = []
    for code, desc, _ in tsr_steps:
        sub = df_tsr_val[df_tsr_val.candidate == code]
        tsr_candidates.append({
            "code": code,
            "components": desc,
            "meanRMSE": round_f(sub.RMSE.mean(), 6),
            "mean14": round_f(sub[sub.horizon == 14].RMSE.mean(), 6),
            "mean90": round_f(sub[sub.horizon == 90].RMSE.mean(), 6),
        })

    df_ab = pd.DataFrame(tsr_ablation_rows)
    tsr_ablation = []
    for var_name in ["Lengkap", "Tanpa lag suhu", "Tanpa suhu", "Tanpa libur sekitar", "Tanpa Fourier", "Tanpa tren"]:
        sub = df_ab[df_ab.variation == var_name]
        tsr_ablation.append({
            "variation": var_name,
            "rmse14": round_f(sub[sub.horizon == 14].RMSE.mean(), 4),
            "rmse90": round_f(sub[sub.horizon == 90].RMSE.mean(), 4),
        })

    # Saved candidate tables directly from notebook outputs (all 8 origins)
    validation_payload = {
        "windowYears": YEARS,
        "originsCount": len(ORIGINS),
        "origins": origins_meta,
        "selectedSummary": val_summary_by_model,
        "perOrigin": per_origin_selected,
        "tsrCandidates": tsr_candidates,
        "tsrAblation": tsr_ablation,
        "maCandidates": [
            {"code": "MA14", "window": 14, "meanRMSE": 23.874011},
            {"code": "MA7", "window": 7, "meanRMSE": 24.273054},
            {"code": "MA28", "window": 28, "meanRMSE": 25.027700},
            {"code": "MA56", "window": 56, "meanRMSE": 27.539217},
        ],
        "hwCandidates": [
            {"code": "HW-2", "spec": "Tren aditif teredam, musim aditif (7)", "meanRMSE": 21.253786},
            {"code": "HW-4", "spec": "Tren aditif teredam, musim multiplikatif (7)", "meanRMSE": 21.344953},
            {"code": "HW-1", "spec": "Tren aditif, musim aditif (7)", "meanRMSE": 21.416074},
            {"code": "HW-3", "spec": "Tren aditif, musim multiplikatif (7)", "meanRMSE": 21.423669},
            {"code": "HW-6", "spec": "HW-2 + koreksi tahunan", "meanRMSE": 22.033804},
            {"code": "HW-5", "spec": "HW-1 + koreksi tahunan", "meanRMSE": 22.268637},
        ],
        "sarimaCandidates": [
            {"code": "SA4", "order": "(1,0,1)(0,1,1)7", "meanRMSE": 18.969470},
            {"code": "SA3", "order": "(1,0,0)(0,1,1)7", "meanRMSE": 19.072467},
            {"code": "SA2", "order": "(1,0,1)(1,0,0)7", "meanRMSE": 20.948223},
            {"code": "SA1", "order": "(1,0,0)(1,0,0)7", "meanRMSE": 21.044017},
            {"code": "SA5", "order": "(1,1,1)(0,0,1)7", "meanRMSE": 36.458987},
        ],
        "sarimaxCandidates": [
            {"code": "SX6", "spec": "(1,0,1)(0,1,1)7 + HDD/CDD/Hol + Fourier K=2 + HDD²/CDD²", "meanRMSE": 14.899270},
            {"code": "SX5", "spec": "(1,0,1)(0,1,1)7 + HDD/CDD/Hol + Fourier K=2", "meanRMSE": 15.310751},
            {"code": "SX4", "spec": "(1,0,1)(0,1,1)7 + HDD/CDD/Hol", "meanRMSE": 16.780966},
            {"code": "SX3", "spec": "(1,0,0)(0,1,1)7 + HDD/CDD/Hol", "meanRMSE": 16.956478},
            {"code": "SX1", "spec": "(1,0,0)(1,0,0)7 + HDD/CDD/Hol", "meanRMSE": 16.956528},
            {"code": "SX2", "spec": "(1,0,1)(1,0,0)7 + HDD/CDD/Hol", "meanRMSE": 16.970853},
        ],
        "hybridCandidates": [
            {"code": "GB1@1", "gb": "GB1", "weight": 1.0, "meanRMSE": 14.818300},
            {"code": "GB3@1", "gb": "GB3", "weight": 1.0, "meanRMSE": 14.840232},
            {"code": "GB1@0.5", "gb": "GB1", "weight": 0.5, "meanRMSE": 14.853558},
            {"code": "GB3@0.5", "gb": "GB3", "weight": 0.5, "meanRMSE": 14.865098},
            {"code": "GB1@0.25", "gb": "GB1", "weight": 0.25, "meanRMSE": 14.875117},
            {"code": "GB3@0.25", "gb": "GB3", "weight": 0.25, "meanRMSE": 14.881027},
            {"code": "GB2@0.5", "gb": "GB2", "weight": 0.5, "meanRMSE": 14.885370},
            {"code": "GB2@0.25", "gb": "GB2", "weight": 0.25, "meanRMSE": 14.888824},
            {"code": "GB2@1", "gb": "GB2", "weight": 1.0, "meanRMSE": 14.899415},
        ],
    }

    # Diagnostics payload
    sx_coef_rows = []
    for pname in sx_fit.params.index:
        std_val = float(sx_fit.params[pname])
        orig_val = std_val
        if pname in b_sx["xm"].index:
            orig_val = std_val * float(b_sx["ys"]) / float(b_sx["xs"][pname])
        elif pname == "sigma2":
            orig_val = std_val * float(b_sx["ys"]) ** 2
        sx_coef_rows.append({
            "parameter": pname,
            "coefStd": round_f(std_val, 6),
            "seStd": round_f(sx_fit.bse[pname], 6),
            "pValue": float(sx_fit.pvalues[pname]),
            "coefOrig": round_f(orig_val, 6),
        })

    tsr_coef_rows = []
    for i, pname in enumerate(tsr_model.params.index):
        tsr_coef_rows.append({
            "variable": pname,
            "coef": round_f(tsr_model.params.iloc[i], 6),
            "seHAC": round_f(tsr_hac.bse[i], 6),
            "pHAC": float(tsr_hac.pvalues[i]),
            "ciLow": round_f(tsr_ci[i, 0], 6),
            "ciHigh": round_f(tsr_ci[i, 1], 6),
            "vif": round_f(tsr_vif[pname], 4) if pname in tsr_vif.index else None,
        })

    # Residual histogram for SARIMAX
    hist_counts, hist_edges = np.histogram(r_sx.to_numpy(), bins=28)
    sx_hist = [
        {"binStart": round_f(hist_edges[i], 2), "binEnd": round_f(hist_edges[i + 1], 2), "count": int(hist_counts[i])}
        for i in range(len(hist_counts))
    ]

    diagnostics_payload = {
        "stationarity": stationarity_rows,
        "acfPacf": {
            "lags": list(range(1, 57)),
            "confLevel": round_f(conf_level, 5),
            "confDiff7": round_f(conf_diff7, 5),
            "acfLevel": [round_f(v, 4) for v in acf_level[1:]],
            "pacfLevel": [round_f(v, 4) for v in pacf_level[1:]],
            "acfDiff7": [round_f(v, 4) for v in acf_diff7[1:]],
            "pacfDiff7": [round_f(v, 4) for v in pacf_diff7[1:]],
        },
        "hw": {
            "candidate": "HW-2",
            "params": {
                "alpha": round_f(hwf.params["smoothing_level"], 6),
                "beta": round_f(hwf.params["smoothing_trend"], 6),
                "gamma": round_f(hwf.params["smoothing_seasonal"], 9),
                "phi": round_f(hwf.params["damping_trend"], 4),
            },
            "ljungBox": [
                {"lag": int(lag), "stat": round_f(lb_hw.loc[lag, "lb_stat"], 4), "pValue": float(lb_hw.loc[lag, "lb_pvalue"])}
                for lag in [7, 14, 28]
            ],
            "jarqueBeraP": float(jarque_bera(r_hw)[1]),
        },
        "sarima": {
            "candidate": "SA4",
            "order": "(1,0,1)(0,1,1)7",
            "aic": round_f(sa_fit[0].aic, 4),
            "bic": round_f(sa_fit[0].bic, 4),
            "params": [
                {"parameter": p, "coef": round_f(sa_fit[0].params[p], 6), "se": round_f(sa_fit[0].bse[p], 6), "pValue": float(sa_fit[0].pvalues[p])}
                for p in sa_fit[0].params.index
            ],
            "ljungBox": [
                {"lag": int(lag), "stat": round_f(lb_sa.loc[lag, "lb_stat"], 4), "pValue": float(lb_sa.loc[lag, "lb_pvalue"])}
                for lag in [7, 14, 28]
            ],
            "jarqueBeraP": float(jarque_bera(r_sa)[1]),
        },
        "tsr": {
            "candidate": "M7",
            "r2": round_f(tsr_model.rsquared, 6),
            "adjR2": round_f(tsr_model.rsquared_adj, 6),
            "robustF": round_f(float(tsr_hac.fvalue), 4),
            "robustFP": float(tsr_hac.f_pvalue),
            "dw": round_f(durbin_watson(tsr_model.resid), 4),
            "bgP": float(acorr_breusch_godfrey(tsr_model, nlags=14)[1]),
            "bpP": float(het_breuschpagan(tsr_model.resid, Xtr)[1]),
            "jbP": float(jarque_bera(tsr_model.resid)[1]),
            "coefficients": tsr_coef_rows,
            "dowEffect": tsr_dow_effect,
            "tempCurve": tsr_temp_curve,
            "annualCurve": tsr_annual_curve,
            "intervalCoverage": {
                "h14Pct": round_f(100.0 * tsr_covered.iloc[:SHORT].mean(), 2),
                "h14Days": int(tsr_covered.iloc[:SHORT].sum()),
                "h14MeanWidth": round_f((tsr_hi - tsr_lo).iloc[:SHORT].mean(), 2),
                "h90Pct": round_f(100.0 * tsr_covered.mean(), 2),
                "h90Days": int(tsr_covered.sum()),
                "h90MeanWidth": round_f((tsr_hi - tsr_lo).mean(), 2),
            },
        },
        "sarimax": {
            "candidate": "SX6",
            "order": "(1,0,1)(0,1,1)7",
            "aic": round_f(sx_fit.aic, 4),
            "bic": round_f(sx_fit.bic, 4),
            "converged": bool(b_sx["ok"]),
            "residualCount": int(len(r_sx)),
            "burnCount": int(len(train) - len(r_sx)),
            "residualMean": round_f(r_sx.mean(), 6),
            "jbStat": round_f(jb_sx[0], 4),
            "jbP": float(jb_sx[1]),
            "skew": round_f(jb_sx[2], 4),
            "kurtosis": round_f(jb_sx[3], 4),
            "ljungBox": [
                {
                    "lag": int(lag),
                    "stat": round_f(lb_sx.loc[lag, "lb_stat"], 4),
                    "pValue": round_f(lb_sx.loc[lag, "lb_pvalue"], 6),
                    "reject5pct": bool(lb_sx.loc[lag, "lb_pvalue"] < 0.05),
                }
                for lag in [7, 14, 28]
            ],
            "coefficients": sx_coef_rows,
            "residualHistogram": sx_hist,
            "residualAcf": {
                "lags": list(range(1, 43)),
                "conf": round_f(1.96 / np.sqrt(len(r_sx)), 5),
                "sarimax": [round_f(v, 4) for v in acf_sx_res[1:]],
                "hybridFitted": [round_f(v, 4) for v in acf_hyb_fit_res[1:]],
            },
        },
        "hybrid": {
            "baseModel": "SARIMAX SX6",
            "residualModel": "HistGradientBoostingRegressor (GB1)",
            "weight": 1.0,
            "rawResiduals": int(len(r_sx)),
            "burnDropped": int(len(train) - len(r_sx)),
            "gbTrainingRows": int(n_gb_train),
            "lags": list(LAGS),
            "calendarFeatures": ["week_sin", "week_cos", "year_sin", "year_cos", "Holiday"],
            "hyperparams": {**GB_CONFIGS["GB1"], "early_stopping": False, "random_state": 42},
        },
    }

    evaluation_payload = {
        "unit": "Demand (skala CSV)",
        "records": eval_records,
        "comparisons": {
            "hybridVsSarimax14Pct": round_f(delta_hyb_sx_14, 4),
            "hybridVsSarimax90Pct": round_f(delta_hyb_sx_90, 4),
            "tsrVsSarimax14Pct": round_f(delta_tsr_sx_14, 4),
            "tsrVsSarimax90Pct": round_f(delta_tsr_sx_90, 4),
        },
        "notableDays": [
            {
                "date": "2014-12-25",
                "label": "Hari Natal (Holiday = 1)",
                "actual": round_f(test.Demand.loc["2014-12-25"], 2),
                "tsr": round_f(pred_tsr.loc["2014-12-25"], 2),
                "sarimax": round_f(pred_sarimax.loc["2014-12-25"], 2),
                "hybrid": round_f(pred_hybrid.loc["2014-12-25"], 2),
            },
            {
                "date": "2015-01-07",
                "label": "Puncak beban musim panas",
                "actual": round_f(test.Demand.loc["2015-01-07"], 2),
                "tsr": round_f(pred_tsr.loc["2015-01-07"], 2),
                "sarimax": round_f(pred_sarimax.loc["2015-01-07"], 2),
                "hybrid": round_f(pred_hybrid.loc["2015-01-07"], 2),
            },
        ],
    }

    forecast_payload = {
        "unit": "Demand (skala CSV)",
        "trainTail14": train_tail_14,
        "testRows": forecast_rows,
        "hybridTrace": hybrid_trace,
    }

    references = [
        {"authors": "Ben Taieb, S., & Hyndman, R. J.", "year": 2014, "title": "A gradient boosting approach to the Kaggle load forecasting competition", "venue": "International Journal of Forecasting, 30(2), 382–394", "doi": "https://doi.org/10.1016/j.ijforecast.2013.07.005"},
        {"authors": "De Livera, A. M., Hyndman, R. J., & Snyder, R. D.", "year": 2011, "title": "Forecasting time series with complex seasonal patterns using exponential smoothing", "venue": "JASA, 106(496), 1513–1527", "doi": "https://doi.org/10.1198/jasa.2011.tm09771"},
        {"authors": "Dickey, D. A., & Fuller, W. A.", "year": 1979, "title": "Distribution of the estimators for autoregressive time series with a unit root", "venue": "JASA, 74(366), 427–431", "doi": "https://doi.org/10.1080/01621459.1979.10482531"},
        {"authors": "Fan, S., & Hyndman, R. J.", "year": 2012, "title": "Short-term load forecasting based on a semi-parametric additive model", "venue": "IEEE Transactions on Power Systems, 27(1), 134–141", "doi": "https://doi.org/10.1109/TPWRS.2011.2162082"},
        {"authors": "Friedman, J. H.", "year": 2001, "title": "Greedy function approximation: A gradient boosting machine", "venue": "The Annals of Statistics, 29(5), 1189–1232", "doi": "https://doi.org/10.1214/aos/1013203451"},
        {"authors": "Hong, T., & Fan, S.", "year": 2016, "title": "Probabilistic electric load forecasting: A tutorial review", "venue": "International Journal of Forecasting, 32(3), 914–938", "doi": "https://doi.org/10.1016/j.ijforecast.2015.11.011"},
        {"authors": "Hyndman, R. J., & Khandakar, Y.", "year": 2008, "title": "Automatic time series forecasting: The forecast package for R", "venue": "Journal of Statistical Software, 27(3), 1–22", "doi": "https://doi.org/10.18637/jss.v027.i03"},
        {"authors": "Hyndman, R. J., & Koehler, A. B.", "year": 2006, "title": "Another look at measures of forecast accuracy", "venue": "International Journal of Forecasting, 22(4), 679–688", "doi": "https://doi.org/10.1016/j.ijforecast.2006.03.001"},
        {"authors": "Hyndman, R. J., Koehler, A. B., Snyder, R. D., & Grose, S.", "year": 2002, "title": "A state space framework for automatic forecasting using exponential smoothing methods", "venue": "International Journal of Forecasting, 18(3), 439–454", "doi": "https://doi.org/10.1016/S0169-2070(01)00110-8"},
        {"authors": "Kwiatkowski, D., Phillips, P. C. B., Schmidt, P., & Shin, Y.", "year": 1992, "title": "Testing the null hypothesis of stationarity against the alternative of a unit root", "venue": "Journal of Econometrics, 54(1–3), 159–178", "doi": "https://doi.org/10.1016/0304-4076(92)90104-Y"},
        {"authors": "Ljung, G. M., & Box, G. E. P.", "year": 1978, "title": "On a measure of lack of fit in time series models", "venue": "Biometrika, 65(2), 297–303", "doi": "https://doi.org/10.1093/biomet/65.2.297"},
        {"authors": "Makridakis, S., Spiliotis, E., & Assimakopoulos, V.", "year": 2020, "title": "The M4 Competition: 100,000 time series and 61 forecasting methods", "venue": "International Journal of Forecasting, 36(1), 54–74", "doi": "https://doi.org/10.1016/j.ijforecast.2019.04.014"},
        {"authors": "Newey, W. K., & West, K. D.", "year": 1987, "title": "A simple, positive semi-definite, heteroskedasticity and autocorrelation consistent covariance matrix", "venue": "Econometrica, 55(3), 703–708", "doi": "https://doi.org/10.2307/1913610"},
        {"authors": "Tashman, L. J.", "year": 2000, "title": "Out-of-sample tests of forecasting accuracy: An analysis and review", "venue": "International Journal of Forecasting, 16(4), 437–450", "doi": "https://doi.org/10.1016/S0169-2070(00)00065-0"},
        {"authors": "Taylor, J. W.", "year": 2003, "title": "Short-term electricity demand forecasting using double seasonal exponential smoothing", "venue": "Journal of the Operational Research Society, 54(8), 799–805", "doi": "https://doi.org/10.1057/palgrave.jors.2601589"},
        {"authors": "Zhang, G. P.", "year": 2003, "title": "Time series forecasting using a hybrid ARIMA and neural network model", "venue": "Neurocomputing, 50, 159–175", "doi": "https://doi.org/10.1016/S0925-2312(01)00702-0"},
        {"authors": "tidyverts (tsibbledata)", "year": None, "title": "Raw data for Victoria electricity demand (VIC2015)", "venue": "GitHub repository", "doi": "https://github.com/tidyverts/tsibbledata/tree/master/data-raw/vic_elec/VIC2015"},
    ]

    provenance_payload = {
        "generatedAt": time.strftime("%Y-%m-%dT%H:%M:%S"),
        "durationSeconds": round(time.time() - t_start, 2),
        "csvPath": "vic_daily.csv",
        "csvSha256": csv_hash,
        "reproMethod": "Reproduced in staging directly from the 7 final notebook implementations and cross-checked against saved HTML outputs.",
        "notebookSavedVersions": {
            "python": "3.13.5", "pandas": "2.2.3", "numpy": "2.3.5",
            "statsmodels": "0.14.6", "sklearn": "1.8.0",
        },
        "localReproVersions": {
            "python": sys.version.split()[0],
            "pandas": pd.__version__,
            "numpy": np.__version__,
            "statsmodels": statsmodels.__version__,
            "sklearn": sklearn.__version__,
        },
        "maxAbsRmseDiffVsSaved": round_f(max_rmse_diff, 8),
        "reproDiffs": repro_diffs,
        "telkomLogo": logo_meta,
        "extractedPlots": extracted_plots,
        "codeSnippets": code_snippets,
        "references": references,
        "team": [
            {"name": "Cornelish Yoseptanu", "nim": "103102400048", "models": "Exponential Smoothing (Holt–Winters) & Moving Average", "details": "Estimasi Holt–Winters, pemilihan parameter smoothing & window MA, interpretasi tren/musim, evaluasi."},
            {"name": "Devika Widya Vania", "nim": "103102400044", "models": "Regresi Deret Waktu (TSR)", "details": "Fitur suhu & kalender, OLS + HAC, seleksi M1–M7, dan analisis ablasi."},
            {"name": "Aeesha Pink Mahardika", "nim": "103102400082", "models": "Naïve & Seasonal Naïve", "details": "Pemodelan benchmark Naïve/Seasonal Naïve, identifikasi pola mingguan, evaluasi pembanding."},
            {"name": "Sofia", "nim": "103102400039", "models": "SARIMA", "details": "Identifikasi ACF/PACF, pemilihan orde SA1–SA5, estimasi SA4, dan diagnostik residual."},
        ],
        "sharedWork": "Seluruh anggota mengerjakan SARIMAX (SX6), Hybrid SARIMAX–Gradient Boosting (GB1@1), pemeriksaan pembagian data, penyamaan skenario eksogen, perbandingan hasil, dan interpretasi akhir.",
    }

    manifest_payload = {
        "projectTitle": "Peramalan Permintaan Listrik Harian di Victoria, Australia, dengan Model Statistik dan Hybrid SARIMAX–Gradient Boosting",
        "shortTitle": "Peramalan Permintaan Listrik Harian Victoria, Australia",
        "subtitle": "Perbandingan model statistik dan hybrid pada horizon 14 dan 90 hari",
        "course": "CDK3EAB3 — Analisis Deret Waktu",
        "institution": "S1 Sains Data · Telkom University Surabaya",
        "lecturer": "Regita Putri Permata, S.Stat., M.Stat.",
        "group": "Kelompok 4",
        "year": 2026,
        "slideCount": 10,
        "unit": "Demand (skala CSV)",
        "defaultScenario": "ex-ante",
        "defaultMetric": "RMSE",
        "csvSha256": csv_hash,
        "files": [
            "eda.json", "forecast.json", "evaluation.json",
            "validation.json", "diagnostics.json", "provenance.json",
        ],
    }

    outputs = {
        "manifest.json": manifest_payload,
        "eda.json": eda_payload,
        "forecast.json": forecast_payload,
        "evaluation.json": evaluation_payload,
        "validation.json": validation_payload,
        "diagnostics.json": diagnostics_payload,
        "provenance.json": provenance_payload,
    }
    for fname, obj in outputs.items():
        p = OUT_DATA / fname
        p.write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        print(f"    Wrote {fname} ({p.stat().st_size:,} bytes)")

    (OUT_QA / "repro-check.json").write_text(
        json.dumps({"maxAbsRmseDiffVsSaved": max_rmse_diff, "diffs": repro_diffs}, indent=2),
        encoding="utf-8",
    )
    print(f"Done in {time.time() - t_start:.1f}s!")


if __name__ == "__main__":
    main()
