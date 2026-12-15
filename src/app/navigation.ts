export const TOTAL_SLIDES = 10;

export function clampSlide(index: number): number {
  return Math.max(0, Math.min(TOTAL_SLIDES - 1, index));
}

export function readSlideFromHash(): number {
  if (typeof window === 'undefined') return 0;
  const match = window.location.hash.match(/slide=(\d+)/i);
  if (!match) return 0;
  const num = Number(match[1]);
  if (!Number.isFinite(num)) return 0;
  return clampSlide(num - 1);
}

export function writeSlideToHash(index: number): void {
  if (typeof window === 'undefined') return;
  const target = `#slide=${index + 1}`;
  if (window.location.hash !== target) {
    window.history.replaceState(null, '', target);
  }
}

export function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON' || tag === 'A') {
    return true;
  }
  if (target.isContentEditable) return true;
  return Boolean(target.closest('button, a, input, select, textarea, [role="slider"], [role="dialog"]'));
}
