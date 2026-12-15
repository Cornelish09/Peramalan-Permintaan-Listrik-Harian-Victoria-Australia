@echo off
setlocal
cd /d "%~dp0"

echo ============================================================================
echo   VICTORIA ELECTRICITY DEMAND FORECASTING — PRESENTASI INTERAKTIF (10 SLIDE)
echo   Kelompok 4 · CDK3EAB3 Analisis Deret Waktu · Telkom University Surabaya
echo ============================================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js tidak ditemukan di PATH. Pasang Node.js v18+ terlebih dahulu.
  pause
  exit /b 1
)

if not exist "dist\index.html" (
  echo [INFO] Folder dist belum tersedia. Menjalankan build lokal...
  call npm run build
  if errorlevel 1 (
    echo [ERROR] Build gagal. Periksa log di atas.
    pause
    exit /b 1
  )
)

set PORT=4173
echo [OK] Menjalankan server lokal offline pada http://127.0.0.1:%PORT%/
echo [OK] Tekan Ctrl+C di jendela ini untuk menghentikan server saat presentasi selesai.
echo.
call npm run preview -- --host 127.0.0.1 --port %PORT% --open
endlocal
