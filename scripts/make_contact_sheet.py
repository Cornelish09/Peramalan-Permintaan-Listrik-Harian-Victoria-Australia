#!/usr/bin/env python3
"""Generate a clean 2x5 contact sheet of all 10 rendered slide screenshots."""
from pathlib import Path
from PIL import Image, ImageDraw

PROJECT_DIR = Path(__file__).resolve().parent.parent
SHOTS_DIR = PROJECT_DIR / "qa" / "screenshots"
OUT_PATH = PROJECT_DIR / "qa" / "contact-sheet-10slides.png"

def main() -> None:
    shots = [
        Image.open(SHOTS_DIR / f"slide-{i:02d}.png").convert("RGB").resize((640, 360), Image.Resampling.LANCZOS)
        for i in range(1, 11)
    ]
    pad = 24
    cols, rows = 2, 5
    w = cols * 640 + (cols + 1) * pad
    h = rows * 360 + (rows + 1) * pad + 64
    sheet = Image.new("RGB", (w, h), (234, 243, 252))
    draw = ImageDraw.Draw(sheet)
    draw.text(
        (pad, 24),
        "CONTACT SHEET — 10 SLIDE PRESENTASI VICTORIA ELECTRICITY DEMAND (KELOMPOK 4, ADW 2026)",
        fill=(8, 38, 75),
    )
    for idx, im in enumerate(shots):
        r, c = divmod(idx, cols)
        x = pad + c * (640 + pad)
        y = 64 + pad + r * (360 + pad)
        sheet.paste(im, (x, y))
        draw.rectangle([x - 1, y - 1, x + 640, y + 360], outline=(180, 200, 224), width=2)
    sheet.save(OUT_PATH, optimize=True)
    print(f"[EXPORT] Wrote contact sheet: {OUT_PATH} ({sheet.size[0]}x{sheet.size[1]}, {OUT_PATH.stat().st_size:,} bytes)")

if __name__ == "__main__":
    main()
