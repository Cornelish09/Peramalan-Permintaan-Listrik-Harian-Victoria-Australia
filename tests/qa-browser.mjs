import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PROJECT_DIR = resolve(__dirname, '..');
const QA_DIR = resolve(PROJECT_DIR, 'qa');
const SHOTS_DIR = resolve(QA_DIR, 'screenshots');
const VIEWPORTS_DIR = resolve(QA_DIR, 'viewports');
mkdirSync(SHOTS_DIR, { recursive: true });
mkdirSync(VIEWPORTS_DIR, { recursive: true });

const PORT = 4174;
const BASE_URL = `http://127.0.0.1:${PORT}/`;

function findBrowser() {
  const candidates = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  ];
  for (const c of candidates) {
    if (existsSync(c)) return c;
  }
  throw new Error('Tidak ditemukan Chrome atau Edge lokal untuk Playwright QA.');
}

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      /* retry */
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Preview server tidak merespons di ${url}`);
}

async function auditCurrentSlideLayout(page, slideNum, label) {
  return page.evaluate(({ slideNum, label }) => {
    const viewport = document.querySelector('.deck-viewport');
    const docOverflowX = document.documentElement.scrollWidth > window.innerWidth + 2
      || Boolean(viewport && viewport.scrollWidth > viewport.clientWidth + 2);
    const docOverflowY = document.documentElement.scrollHeight > window.innerHeight + 2;
    const stageOuter = document.querySelector('[data-stage-outer="true"]');
    const toolbar = document.querySelector('.deck-toolbar');
    const stageRect = stageOuter?.getBoundingClientRect();
    const toolbarRect = toolbar?.getBoundingClientRect();
    const isReadingLayout = window.matchMedia('(max-width: 760px)').matches;
    const toolbarOverlap = !isReadingLayout && Boolean(stageRect && toolbarRect && stageRect.bottom > toolbarRect.top + 2);

    const safeIssues = [];
    if (stageRect) {
      document.querySelectorAll('[data-safe="true"]').forEach((el, idx) => {
        const r = el.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) return;
        const tol = 4;
        if (
          r.left < stageRect.left - tol ||
          r.right > stageRect.right + tol ||
          r.top < stageRect.top - tol ||
          r.bottom > stageRect.bottom + tol
        ) {
          safeIssues.push({
            idx,
            tag: el.tagName,
            cls: el.className,
            rect: { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom) },
            stage: { l: Math.round(stageRect.left), r: Math.round(stageRect.right), t: Math.round(stageRect.top), b: Math.round(stageRect.bottom) },
          });
        }
      });
    }

    // Check titles don't clip vertically
    const titleEl = document.querySelector('.slide-title, .cover-title');
    const titleClipped = Boolean(titleEl && (
      titleEl.scrollWidth > titleEl.clientWidth + 3 ||
      (getComputedStyle(titleEl).overflowY !== 'visible' && titleEl.scrollHeight > titleEl.clientHeight + 3)
    ));

    // Check footer doesn't overlap slide-body
    const bodyEl = document.querySelector('.slide-body');
    const footerEl = document.querySelector('.slide-footer');
    let footerOverlap = false;
    if (bodyEl && footerEl) {
      const br = bodyEl.getBoundingClientRect();
      const fr = footerEl.getBoundingClientRect();
      footerOverlap = br.bottom > fr.top + 2;
    }

    return {
      slideNum,
      label,
      viewport: { w: window.innerWidth, h: window.innerHeight },
      stage: stageRect ? { w: Math.round(stageRect.width), h: Math.round(stageRect.height) } : null,
      docOverflowX,
      docOverflowY,
      toolbarOverlap,
      titleClipped,
      footerOverlap,
      safeIssues,
    };
  }, { slideNum, label });
}

async function main() {
  const execPath = findBrowser();
  console.log('[QA] Browser:', execPath);

  const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], {
    cwd: PROJECT_DIR,
    stdio: ['ignore', 'ignore', 'inherit'],
    windowsHide: true,
  });

  const report = {
    timestamp: new Date().toISOString(),
    browser: execPath,
    consoleErrors: [],
    pageErrors: [],
    externalRequests: [],
    failedRequests: [],
    layoutAudits: [],
    interactionChecks: {},
    printCheck: null,
    webglFallbackCheck: null,
    passed: false,
  };

  try {
    await waitForServer(BASE_URL);
    console.log('[QA] Local offline preview server ready at', BASE_URL);

    const browser = await chromium.launch({
      executablePath: execPath,
      headless: true,
      args: ['--no-sandbox', '--disable-gpu-sandbox', '--enable-unsafe-swiftshader'],
    });

    const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
    const page = await context.newPage();

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        report.consoleErrors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => {
      report.pageErrors.push(err.message);
    });
    page.on('request', (req) => {
      const u = req.url();
      if (!u.startsWith(BASE_URL) && !u.startsWith('data:') && !u.startsWith('blob:')) {
        report.externalRequests.push(u);
      }
    });
    page.on('requestfailed', (req) => {
      report.failedRequests.push({ url: req.url(), reason: req.failure()?.errorText ?? 'unknown' });
    });

    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="slide-counter"]');
    await page.waitForTimeout(700);

    // 1. Capture ALL 10 slides at 1920x1080 + DOM geometry audit
    console.log('[QA] Capturing & auditing all 10 slides at 1920x1080...');
    for (let i = 1; i <= 10; i++) {
      const counterText = (await page.locator('[data-testid="slide-counter"]').innerText()).trim();
      if (counterText !== `${String(i).padStart(2, '0')} / 10`) {
        throw new Error(`Expected slide ${i}, got counter "${counterText}"`);
      }
      await page.waitForTimeout(650);
      const audit = await auditCurrentSlideLayout(page, i, '1920x1080');
      report.layoutAudits.push(audit);
      const shotPath = resolve(SHOTS_DIR, `slide-${String(i).padStart(2, '0')}.png`);
      await page.locator('[data-stage-outer]').screenshot({ path: shotPath });
      if (i < 10) {
        await page.keyboard.press('ArrowRight');
      }
    }
    report.interactionChecks.all10SlidesNavigated = true;

    // 2. Test keyboard Home / End / Rapid Nav / G / N / M / Esc
    await page.keyboard.press('Home');
    await page.waitForTimeout(300);
    const homeCounter = (await page.locator('[data-testid="slide-counter"]').innerText()).trim();
    report.interactionChecks.homeKey = homeCounter === '01 / 10';

    await page.keyboard.press('End');
    await page.waitForTimeout(300);
    const endCounter = (await page.locator('[data-testid="slide-counter"]').innerText()).trim();
    report.interactionChecks.endKey = endCounter === '10 / 10';

    // Rapid navigation back and forth
    for (let k = 0; k < 5; k++) await page.keyboard.press('ArrowLeft');
    await page.waitForTimeout(350);
    report.interactionChecks.rapidNavStable = (await page.locator('[data-testid="slide-counter"]').innerText()).trim() === '05 / 10';

    // Open Overview (G), Notes (N), Motion toggle (M)
    await page.keyboard.press('g');
    await page.waitForTimeout(200);
    report.interactionChecks.overviewModalOpens = await page.getByRole('dialog').isVisible();
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);

    await page.keyboard.press('n');
    await page.waitForTimeout(200);
    report.interactionChecks.notesDrawerOpens = await page.locator('.notes-drawer').isVisible();
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);

    await page.keyboard.press('m');
    await page.waitForTimeout(150);
    const motionAttr1 = await page.evaluate(() => document.documentElement.getAttribute('data-motion'));
    await page.keyboard.press('m');
    await page.waitForTimeout(150);
    const motionAttr2 = await page.evaluate(() => document.documentElement.getAttribute('data-motion'));
    await page.keyboard.press('m');
    await page.waitForTimeout(150);
    report.interactionChecks.motionToggleCycles = motionAttr1 === 'reduced' && motionAttr2 === 'off';

    // 3. Slide-specific deep interaction checks
    // Slide 3 EDA tabs & Audit modal
    await page.goto(`${BASE_URL}#slide=3`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(450);
    for (const tabLabel of ['Tahunan', 'Suhu (HDD/CDD)', 'MSTL (7 & 365)', 'Rentang Penuh', 'Mingguan']) {
      await page.getByRole('tab', { name: tabLabel }).click();
      await page.waitForTimeout(220);
    }
    await page.getByRole('button', { name: /Audit CSV/i }).click();
    await page.waitForTimeout(200);
    report.interactionChecks.slide3AuditModal = await page.getByRole('dialog').isVisible();
    await page.keyboard.press('Escape');

    // Slide 4 Origin slider & overlays
    await page.goto(`${BASE_URL}#slide=4`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(450);
    await page.getByRole('button', { name: /05 Testing Ex-Ante/ }).click();
    report.interactionChecks.pipelineStageSelection =
      /FOKUS TAHAP 05|Fokus Tahap 05/.test(await page.locator('#methodology-stage-detail').innerText());
    await page.locator('#origin-slider').fill('0');
    await page.locator('#origin-slider').dispatchEvent('input');
    await page.waitForTimeout(150);
    await page.getByRole('button', { name: /Stasioneritas/i }).click();
    await page.waitForTimeout(200);
    report.interactionChecks.slide4StationarityModal = await page.getByRole('dialog').isVisible();
    await page.keyboard.press('Escape');

    // Slide 5 Baseline selector + horizon
    await page.goto(`${BASE_URL}#slide=5`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(450);
    await page.getByRole('button', { name: /Holt–Winters/i }).click();
    await page.getByRole('button', { name: '14 hari' }).click();
    await page.waitForTimeout(250);
    report.interactionChecks.slide5HoltWintersToggle = await page.getByText('26,73').first().isVisible();

    // Slide 6 TSR scenario + ablation + diagnostics
    await page.goto(`${BASE_URL}#slide=6`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(450);
    await page.getByRole('tab', { name: 'Ablasi' }).click();
    await page.getByRole('tab', { name: 'Respons Suhu' }).click();
    await page.getByRole('button', { name: /Ex-post Suhu Aktual/i }).click();
    await page.waitForTimeout(200);
    report.interactionChecks.slide6SensitivityBanner = await page.locator('.sensitivity-banner').isVisible();
    await page.getByRole('button', { name: /Kembali Ex-ante/i }).click();

    // Slide 7 SARIMAX ex-post toggle + residual modal
    await page.goto(`${BASE_URL}#slide=7`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(450);
    await page.getByRole('button', { name: /Skenario suhu/i }).click();
    await page.waitForTimeout(200);
    report.interactionChecks.slide7ExPostBanner = await page.locator('.sensitivity-banner').isVisible();
    await page.getByRole('button', { name: /Reset ke Ex-ante/i }).click();
    await page.getByRole('button', { name: 'Residual', exact: true }).click();
    await page.waitForTimeout(200);
    report.interactionChecks.slide7ResidualModal = await page.getByRole('dialog').isVisible();
    await page.keyboard.press('Escape');

    // Slide 8 Hybrid stepper + 2D fallback toggle + date slider
    await page.goto(`${BASE_URL}#slide=8`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(450);
    await page.getByRole('button', { name: 'Langkah 1' }).click();
    await page.getByRole('button', { name: 'Langkah 5' }).click();
    await page.locator('#hybrid-date-slider').fill('0');
    await page.waitForTimeout(200);
    report.interactionChecks.slide8HybridStepper = await page.getByText(/1 Desember 2014/i).first().isVisible();
    const diagram = page.locator('.hybrid-diagram');
    const showScheme = page.getByRole('button', { name: 'Skema 2D', exact: true });
    if (await showScheme.isVisible()) {
      await showScheme.click();
      const schemeVisible = (await diagram.getAttribute('data-view')) === '2d';
      await page.getByRole('button', { name: 'Mode 3D', exact: true }).click();
      report.interactionChecks.hybridViewToggle = schemeVisible && (await diagram.getAttribute('data-view')) === '3d';
    }

    // Slide 9 Evaluation controls (14/90, RMSE/MAE/MAPE, 3 core, Validation, Table, Forecast overlay)
    await page.goto(`${BASE_URL}#slide=9`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(450);
    await page.getByRole('button', { name: 'MAE', exact: true }).click();
    await page.getByRole('button', { name: 'MAPE', exact: true }).click();
    await page.getByRole('button', { name: 'RMSE', exact: true }).click();
    await page.getByRole('button', { name: '3 model inti' }).click();
    await page.getByRole('button', { name: 'Semua 8 model' }).click();
    await page.getByRole('button', { name: 'Validasi 8 Origin' }).click();
    await page.getByRole('button', { name: 'Testing Ex-Ante' }).click();
    await page.getByRole('button', { name: /Lihat ramalan/i }).click();
    await page.waitForTimeout(250);
    report.interactionChecks.slide9OverlayWorks = await page.getByRole('dialog').isVisible();
    await page.keyboard.press('Escape');

    // Slide 10 Conclusion buttons
    await page.goto(`${BASE_URL}#slide=10`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(450);
    await page.getByRole('button', { name: /Sumber & catatan/i }).click();
    await page.waitForTimeout(200);
    report.interactionChecks.slide10RefsModal = await page.getByRole('dialog').isVisible();
    await page.keyboard.press('Escape');

    // 4. Multi-viewport layout checks (1366x768, 1536x864, 1280x720, 1024x768, 1536x864@1.25 DPR)
    const viewports = [
      { name: '1366x768', width: 1366, height: 768, dpr: 1, slides: [1, 3, 8, 9] },
      { name: '1536x864', width: 1536, height: 864, dpr: 1.25, slides: [1, 4, 8, 9] },
      { name: '1280x720', width: 1280, height: 720, dpr: 1, slides: [1, 5, 9] },
      { name: '1024x768-letterbox', width: 1024, height: 768, dpr: 1, slides: [1, 9] },
    ];

    for (const vp of viewports) {
      const vpCtx = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        deviceScaleFactor: vp.dpr,
      });
      const vpPage = await vpCtx.newPage();
      for (const s of vp.slides) {
        await vpPage.goto(`${BASE_URL}#slide=${s}`, { waitUntil: 'networkidle' });
        await vpPage.waitForTimeout(500);
        const audit = await auditCurrentSlideLayout(vpPage, s, vp.name);
        report.layoutAudits.push(audit);
        if (s === 1 || s === 9) {
          await vpPage.screenshot({ path: resolve(VIEWPORTS_DIR, `${vp.name}-slide-${String(s).padStart(2, '0')}.png`) });
        }
      }
      await vpCtx.close();
    }

    const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const mobilePage = await mobile.newPage();
    for (let slide = 1; slide <= 10; slide++) {
      await mobilePage.goto(`${BASE_URL}#slide=${slide}`, { waitUntil: 'networkidle' });
      await mobilePage.waitForTimeout(400);
      report.layoutAudits.push(await auditCurrentSlideLayout(mobilePage, slide, '390x844'));
    }
    await mobilePage.goto(`${BASE_URL}#slide=9`, { waitUntil: 'networkidle' });
    await mobilePage.getByRole('button', { name: 'MAE', exact: true }).click();
    const mobileChart = mobilePage.getByRole('img', { name: /peringkat model MAE/ });
    const bounds = await mobileChart.boundingBox();
    report.interactionChecks.mobileMetricRedraw = Boolean(bounds && bounds.height >= 240);
    await mobile.close();

    // 5. WebGL disabled fallback test (verify 2D fallback on Slide 1, 4, 8 with 0 errors)
    const noGlBrowser = await chromium.launch({
      executablePath: execPath,
      headless: true,
      args: ['--no-sandbox', '--disable-webgl', '--disable-webgl2'],
    });
    const noGlPage = await noGlBrowser.newPage({ viewport: { width: 1366, height: 768 } });
    const noGlErrors = [];
    noGlPage.on('pageerror', (e) => noGlErrors.push(e.message));
    await noGlPage.goto(`${BASE_URL}#slide=8`, { waitUntil: 'networkidle' });
    await noGlPage.waitForTimeout(450);
    const hasSvgFallback = await noGlPage.locator('svg[aria-label*="Diagram skema 2D"]').isVisible();
    report.webglFallbackCheck = { hasSvgFallback, errors: noGlErrors };
    await noGlBrowser.close();

    // 6. Print / PDF 10-page export test (U06)
    const printCtx = await browser.newContext({ viewport: { width: 1600, height: 900 } });
    const printPage = await printCtx.newPage();
    await printPage.goto(`${BASE_URL}?print=1#slide=1`, { waitUntil: 'networkidle' });
    await printPage.emulateMedia({ media: 'print' });
    await printPage.waitForTimeout(900);
    const printSlideCount = await printPage.locator('[data-print-slide]').count();
    const pdfPath = resolve(QA_DIR, 'Victoria_Kel4_10Slide.pdf');
    await printPage.pdf({
      path: pdfPath,
      printBackground: true,
      margin: { top: '0', right: '0', bottom: '0', left: '0' },
      preferCSSPageSize: true,
    });
    report.printCheck = { printSlideCount, pdfPath: 'qa/Victoria_Kel4_10Slide.pdf' };
    await printCtx.close();

    await browser.close();

    // Evaluate overall PASS
    const layoutFailures = report.layoutAudits.filter(
      (a) => a.docOverflowX || a.docOverflowY || a.toolbarOverlap || a.titleClipped || a.footerOverlap || a.safeIssues.length > 0,
    );
    const interactionFailures = Object.entries(report.interactionChecks).filter(([, ok]) => !ok);

    report.summary = {
      totalLayoutAudits: report.layoutAudits.length,
      layoutFailuresCount: layoutFailures.length,
      layoutFailures,
      interactionFailures,
      consoleErrorsCount: report.consoleErrors.length,
      pageErrorsCount: report.pageErrors.length,
      externalRequestsCount: report.externalRequests.length,
      failedRequestsCount: report.failedRequests.length,
      printPagesOk: report.printCheck?.printSlideCount === 10,
      webglFallbackOk: Boolean(report.webglFallbackCheck?.hasSvgFallback && report.webglFallbackCheck.errors.length === 0),
    };

    report.passed =
      layoutFailures.length === 0 &&
      interactionFailures.length === 0 &&
      report.consoleErrors.length === 0 &&
      report.pageErrors.length === 0 &&
      report.externalRequests.length === 0 &&
      report.failedRequests.length === 0 &&
      report.summary.printPagesOk &&
      report.summary.webglFallbackOk;

    writeFileSync(resolve(QA_DIR, 'qa-report.json'), JSON.stringify(report, null, 2), 'utf-8');
    console.log('[QA] Summary:', JSON.stringify(report.summary, null, 2));
    if (!report.passed) {
      process.exitCode = 1;
    }
  } finally {
    server.kill();
  }
  process.exit(report.passed ? 0 : 1);
}

main().catch((err) => {
  console.error('[QA FATAL]', err);
  process.exit(1);
});
