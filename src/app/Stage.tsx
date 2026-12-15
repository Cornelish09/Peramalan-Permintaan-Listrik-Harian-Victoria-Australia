import { useEffect, useRef, useState, type ReactNode } from 'react';

interface StageProps {
  children: ReactNode;
  slideIndex: number;
}

const STAGE_W = 1600;
const STAGE_H = 900;

/**
 * Virtual 1600x900 16:9 presentation stage scaled strictly using ResizeObserver
 * on the available viewport (after subtracting external toolbar height).
 * Outer wrapper has exact scaled dimensions; inner stage scales from top-left.
 */
export function Stage({ children, slideIndex }: StageProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(0.75);

  useEffect(() => {
    if (viewportRef.current) viewportRef.current.scrollTop = 0;
  }, [slideIndex]);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;

    const recompute = () => {
      const style = window.getComputedStyle(el);
      const padX = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
      const padY = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
      const availW = Math.max(el.clientWidth - padX, 240);
      const availH = Math.max(el.clientHeight - padY, 135);
      const next = Math.min(availW / STAGE_W, availH / STAGE_H);
      setScale(Number(next.toFixed(5)));
    };

    recompute();
    const ro = new ResizeObserver(recompute);
    ro.observe(el);
    window.addEventListener('resize', recompute);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', recompute);
    };
  }, []);

  const scaledW = Math.floor(STAGE_W * scale);
  const scaledH = Math.floor(STAGE_H * scale);

  return (
    <main ref={viewportRef} className="deck-viewport" aria-label="Area kanvas presentasi">
      <div
        className="stage-outer"
        data-stage-outer="true"
        style={{ width: `${scaledW}px`, height: `${scaledH}px` }}
      >
        <div
          className="stage-inner"
          data-stage-inner="true"
          data-scale={scale}
          style={{ transform: `scale(${scale})` }}
        >
          {children}
        </div>
      </div>
    </main>
  );
}
