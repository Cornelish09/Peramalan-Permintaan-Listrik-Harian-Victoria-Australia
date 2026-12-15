import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion as fm } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  Grid2x2,
  Maximize2,
  Minimize2,
  MessageSquareText,
  Printer,
  RotateCcw,
  Sparkles,
  Code2,
} from 'lucide-react';
import type { Horizon, Metric, MotionMode, PresentationDataset } from '../data/schema';
import { loadPresentationDataset } from '../data/load';
import { Stage } from './Stage';
import {
  clampSlide,
  isInteractiveTarget,
  readSlideFromHash,
  TOTAL_SLIDES,
  writeSlideToHash,
} from './navigation';
import { Slide01Cover } from '../slides/Slide01Cover';
import { Slide02Context } from '../slides/Slide02Context';
import { Slide03EDA } from '../slides/Slide03EDA';
import { Slide04Methodology } from '../slides/Slide04Methodology';
import { Slide05Baselines } from '../slides/Slide05Baselines';
import { Slide06TSR } from '../slides/Slide06TSR';
import { Slide07SARIMAX } from '../slides/Slide07SARIMAX';
import { Slide08Hybrid } from '../slides/Slide08Hybrid';
import { Slide09Evaluation } from '../slides/Slide09Evaluation';
import { Slide10Conclusion } from '../slides/Slide10Conclusion';
import { PresenterNotesDrawer } from '../components/overlays/PresenterNotesDrawer';
import { SlideOverviewModal, SLIDE_REGISTRY } from '../components/overlays/SlideOverviewModal';
import { CodeViewerModal } from '../components/overlays/CodeViewerModal';

function getInitialMotion(): MotionMode {
  if (typeof window === 'undefined') return 'full';
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'reduced' : 'full';
}

export function Presentation() {
  const [data, setData] = useState<PresentationDataset | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [slideIndex, setSlideIndex] = useState<number>(() => readSlideFromHash());
  const [direction, setDirection] = useState<number>(1);
  const [horizon, setHorizon] = useState<Horizon>(90);
  const [metric, setMetric] = useState<Metric>('RMSE');
  const [motionMode, setMotionMode] = useState<MotionMode>(getInitialMotion);

  const [notesOpen, setNotesOpen] = useState(false);
  const [overviewOpen, setOverviewOpen] = useState(false);
  const [codeOpen, setCodeOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [printReady, setPrintReady] = useState(false);

  const touchStart = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    loadPresentationDataset()
      .then((ds) => setData(ds))
      .catch((err: unknown) => setError(err instanceof Error ? err.message : String(err)));
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-motion', motionMode);
  }, [motionMode]);

  useEffect(() => {
    writeSlideToHash(slideIndex);
  }, [slideIndex]);

  useEffect(() => {
    const onHash = () => setSlideIndex(readSlideFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Ensure print deck mounts automatically when browser enters print mode
  useEffect(() => {
    const onBeforePrint = () => setPrintReady(true);
    const onAfterPrint = () => setPrintReady(false);
    window.addEventListener('beforeprint', onBeforePrint);
    window.addEventListener('afterprint', onAfterPrint);
    const mq = window.matchMedia?.('print');
    const onMq = (e: MediaQueryListEvent) => setPrintReady(e.matches);
    mq?.addEventListener?.('change', onMq);
    if (new URLSearchParams(window.location.search).get('print') === '1') {
      setPrintReady(true);
    }
    return () => {
      window.removeEventListener('beforeprint', onBeforePrint);
      window.removeEventListener('afterprint', onAfterPrint);
      mq?.removeEventListener?.('change', onMq);
    };
  }, []);

  const goTo = useCallback((next: number) => {
    setSlideIndex((prev) => {
      const clamped = clampSlide(next);
      if (clamped !== prev) setDirection(clamped > prev ? 1 : -1);
      return clamped;
    });
  }, []);

  const nextSlide = useCallback(() => goTo(slideIndex + 1), [goTo, slideIndex]);
  const prevSlide = useCallback(() => goTo(slideIndex - 1), [goTo, slideIndex]);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {
        /* Fallback silently if browser blocks fullscreen */
      });
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  const cycleMotion = useCallback(() => {
    setMotionMode((prev) => (prev === 'full' ? 'reduced' : prev === 'reduced' ? 'off' : 'full'));
  }, []);

  const triggerPrint = useCallback(() => {
    setPrintReady(true);
    window.setTimeout(() => window.print(), 280);
  }, []);

  // Keyboard shortcuts (do not intercept inside dialogs or form inputs)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (overviewOpen || codeOpen) {
        if (e.key === 'Escape') {
          setOverviewOpen(false);
          setCodeOpen(false);
        }
        return;
      }
      const inControl = isInteractiveTarget(e.target);

      if (e.key === 'Escape') {
        if (notesOpen) setNotesOpen(false);
        return;
      }
      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        if (e.target instanceof HTMLInputElement) return;
        e.preventDefault();
        nextSlide();
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        if (e.target instanceof HTMLInputElement) return;
        e.preventDefault();
        prevSlide();
      } else if (e.key === 'Home') {
        if (inControl) return;
        e.preventDefault();
        goTo(0);
      } else if (e.key === 'End') {
        if (inControl) return;
        e.preventDefault();
        goTo(TOTAL_SLIDES - 1);
      } else if (e.key === ' ' && !inControl) {
        e.preventDefault();
        nextSlide();
      } else if (!inControl && (e.key === 'n' || e.key === 'N')) {
        e.preventDefault();
        setNotesOpen((v) => !v);
      } else if (!inControl && (e.key === 'g' || e.key === 'G')) {
        e.preventDefault();
        setOverviewOpen((v) => !v);
      } else if (!inControl && (e.key === 'm' || e.key === 'M')) {
        e.preventDefault();
        cycleMotion();
      } else if (!inControl && (e.key === 'f' || e.key === 'F')) {
        e.preventDefault();
        toggleFullscreen();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [nextSlide, prevSlide, goTo, notesOpen, overviewOpen, codeOpen, cycleMotion, toggleFullscreen]);

  if (error) {
    return (
      <div style={{ padding: 40, fontFamily: 'var(--font-sans)', color: 'var(--navy)' }}>
        <h1>Gagal Memuat Dataset Presentasi</h1>
        <p>{error}</p>
        <p>Pastikan aplikasi dijalankan melalui server lokal (<code>npm run preview</code> atau <code>START_PRESENTATION.bat</code>).</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--navy)',
          fontWeight: 700,
          fontSize: 18,
        }}
      >
        Memuat dataset lokal Victoria (4.807 hari)…
      </div>
    );
  }

  const renderSlide = (idx: number, isPrint = false) => {
    const m: MotionMode = isPrint ? 'off' : motionMode;
    switch (idx) {
      case 0:
        return <Slide01Cover data={data} motion={m} onStart={() => goTo(1)} isPrint={isPrint} />;
      case 1:
        return <Slide02Context data={data} />;
      case 2:
        return <Slide03EDA data={data} motion={m} onOpenCode={() => setCodeOpen(true)} />;
      case 3:
        return <Slide04Methodology data={data} motion={m} onOpenCode={() => setCodeOpen(true)} />;
      case 4:
        return (
          <Slide05Baselines
            data={data}
            horizon={horizon}
            onChangeHorizon={setHorizon}
            motion={m}
            onOpenCode={() => setCodeOpen(true)}
          />
        );
      case 5:
        return (
          <Slide06TSR
            data={data}
            horizon={horizon}
            onChangeHorizon={setHorizon}
            motion={m}
            onOpenCode={() => setCodeOpen(true)}
          />
        );
      case 6:
        return (
          <Slide07SARIMAX
            data={data}
            horizon={horizon}
            onChangeHorizon={setHorizon}
            motion={m}
            onOpenCode={() => setCodeOpen(true)}
          />
        );
      case 7:
        return (
          <Slide08Hybrid
            data={data}
            horizon={horizon}
            onChangeHorizon={setHorizon}
            motion={m}
            onOpenCode={() => setCodeOpen(true)}
            isPrint={isPrint}
          />
        );
      case 8:
        return (
          <Slide09Evaluation
            data={data}
            horizon={horizon}
            onChangeHorizon={setHorizon}
            metric={metric}
            onChangeMetric={setMetric}
            motion={m}
            onOpenCode={() => setCodeOpen(true)}
          />
        );
      case 9:
      default:
        return (
          <Slide10Conclusion
            data={data}
            onGoToComparison={() => goTo(8)}
            onRestart={() => goTo(0)}
          />
        );
    }
  };

  const currentReg = SLIDE_REGISTRY[slideIndex];
  const transitionDur = motionMode === 'full' ? 0.34 : motionMode === 'reduced' ? 0.14 : 0;
  const shiftPx = motionMode === 'full' ? 20 : 0;

  return (
    <>
      <div
        className="deck-shell"
        onTouchStart={(e) => {
          const touch = e.touches[0];
          const target = e.target;
          touchStart.current = touch && e.touches.length === 1
            && target instanceof Element
            && !target.closest('button, input, select, a, canvas, [role="dialog"]')
            ? { x: touch.clientX, y: touch.clientY }
            : null;
        }}
        onTouchEnd={(e) => {
          const start = touchStart.current;
          touchStart.current = null;
          const end = e.changedTouches[0];
          if (!start || !end) return;
          const dx = end.clientX - start.x;
          const dy = end.clientY - start.y;
          if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5) {
            if (dx < 0) nextSlide();
            else prevSlide();
          }
        }}
        onTouchCancel={() => { touchStart.current = null; }}
      >
        <Stage slideIndex={slideIndex}>
          <AnimatePresence mode="wait" initial={false}>
            <fm.div
              key={slideIndex}
              initial={{ opacity: transitionDur === 0 ? 1 : 0, x: direction * shiftPx }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: transitionDur === 0 ? 1 : 0, x: -direction * shiftPx }}
              transition={{ duration: transitionDur, ease: [0.22, 1, 0.36, 1] }}
              className="slide-frame"
            >
              {renderSlide(slideIndex, false)}
            </fm.div>
          </AnimatePresence>
        </Stage>

        {/* Global Navigation Shell strictly OUTSIDE the 1600x900 slide stage */}
        <nav className="deck-toolbar" aria-label="Navigasi presentasi">
          <div className="toolbar-group">
            <div className="toolbar-brand">
              <span className="toolbar-brand-dot" />
              <span>CURRENT / 04</span>
            </div>
            <span className="toolbar-slide-name" title={currentReg.title}>
              {currentReg.kicker} — {currentReg.title}
            </span>
          </div>

          <div className="toolbar-group">
            <button
              type="button"
              className="tb-btn tb-btn-icon"
              onClick={() => goTo(0)}
              disabled={slideIndex === 0}
              title="Kembali ke Cover (Home)"
              aria-label="Kembali ke Cover"
            >
              <RotateCcw size={15} />
            </button>
            <button
              type="button"
              className="tb-btn"
              onClick={prevSlide}
              disabled={slideIndex === 0}
              aria-label="Slide sebelumnya"
            >
              <ChevronLeft size={16} /> <span className="toolbar-label">Prev</span>
            </button>

            <div className="toolbar-progress-wrap">
              <span className="toolbar-counter" data-testid="slide-counter">
                {String(slideIndex + 1).padStart(2, '0')} / {TOTAL_SLIDES}
              </span>
              <div className="toolbar-progress-track" aria-hidden="true">
                <div
                  className="toolbar-progress-fill"
                  style={{ width: `${((slideIndex + 1) / TOTAL_SLIDES) * 100}%` }}
                />
              </div>
            </div>

            <button
              type="button"
              className="tb-btn toolbar-next"
              onClick={nextSlide}
              disabled={slideIndex === TOTAL_SLIDES - 1}
              aria-label="Slide berikutnya"
            >
              <span className="toolbar-label">Next</span> <ChevronRight size={16} />
            </button>
          </div>

          <div className="toolbar-group">
            <button
              type="button"
              className={`tb-btn ${overviewOpen ? 'active' : ''}`}
              aria-pressed={overviewOpen}
              onClick={() => setOverviewOpen((v) => !v)}
              title="Daftar 10 Slide (G)"
              aria-label="Daftar 10 Slide"
            >
              <Grid2x2 size={15} /> <span className="toolbar-label">Slide</span>
            </button>
            <button
              type="button"
              className={`tb-btn ${codeOpen ? 'active' : ''}`}
              aria-pressed={codeOpen}
              onClick={() => setCodeOpen((v) => !v)}
              title="Cuplikan kode Python asli"
              aria-label="Kode"
            >
              <Code2 size={15} /> <span className="toolbar-label">Kode</span>
            </button>
            <button
              type="button"
              className={`tb-btn ${notesOpen ? 'active' : ''}`}
              aria-pressed={notesOpen}
              onClick={() => setNotesOpen((v) => !v)}
              title="Catatan Presenter (N)"
              aria-label="Catatan Presenter"
            >
              <MessageSquareText size={15} /> <span className="toolbar-label">Notes</span>
            </button>
            <button
              type="button"
              className={`tb-btn ${motionMode === 'off' ? 'active' : ''}`}
              aria-pressed={motionMode !== 'full'}
              onClick={cycleMotion}
              title="Ubah mode animasi (M): Penuh / Ringan / Mati"
              aria-label={`Animasi: ${motionMode === 'full' ? 'Penuh' : motionMode === 'reduced' ? 'Ringan' : 'Mati'}`}
            >
              <Sparkles size={15} /> <span className="toolbar-label">Animasi: {motionMode === 'full' ? 'Penuh' : motionMode === 'reduced' ? 'Ringan' : 'Mati'}</span>
            </button>
            <button
              type="button"
              className="tb-btn tb-btn-icon"
              onClick={triggerPrint}
              title="Cetak / Ekspor PDF 10 Halaman 16:9"
              aria-label="Cetak 10 halaman"
            >
              <Printer size={15} />
            </button>
            <button
              type="button"
              className={`tb-btn tb-btn-icon ${isFullscreen ? 'active' : ''}`}
              aria-pressed={isFullscreen}
              onClick={toggleFullscreen}
              title="Layar penuh (F)"
              aria-label={isFullscreen ? 'Keluar layar penuh' : 'Masuk layar penuh'}
            >
              {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            </button>
          </div>
        </nav>

        <PresenterNotesDrawer open={notesOpen} onClose={() => setNotesOpen(false)} slideIndex={slideIndex} />
        <SlideOverviewModal
          open={overviewOpen}
          onClose={() => setOverviewOpen(false)}
          currentSlide={slideIndex}
          onSelectSlide={goTo}
        />
        <CodeViewerModal
          open={codeOpen}
          onClose={() => setCodeOpen(false)}
          snippets={data.provenance.codeSnippets}
          currentSlide={slideIndex + 1}
        />
      </div>

      {/* Dedicated 10-page 16:9 Print Deck (rendered cleanly for Ctrl+P / headless PDF export) */}
      {printReady && (
        <div className="print-deck-only" data-testid="print-deck">
          {Array.from({ length: TOTAL_SLIDES }, (_, i) => (
            <div key={i} className="print-page" data-print-slide={i + 1}>
              {renderSlide(i, true)}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
