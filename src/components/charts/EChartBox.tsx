import { useEffect, useRef } from 'react';
import * as echarts from 'echarts';
import type { ECharts, EChartsOption } from 'echarts';
import type { MotionMode } from '../../data/schema';

interface EChartBoxProps {
  option: EChartsOption;
  motion: MotionMode;
  className?: string;
  style?: React.CSSProperties;
  ariaLabel: string;
  renderer?: 'canvas' | 'svg';
  onChartReady?: (chart: ECharts) => void;
}

export function EChartBox({
  option,
  motion,
  className,
  style,
  ariaLabel,
  renderer = 'canvas',
  onChartReady,
}: EChartBoxProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<ECharts | null>(null);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;

    const dpr = typeof window !== 'undefined' ? Math.min(Math.max(window.devicePixelRatio || 1, 1.5), 2) : 2;
    const chart = echarts.init(el, undefined, {
      renderer,
      devicePixelRatio: dpr,
    });
    chartRef.current = chart;
    onChartReady?.(chart);

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 10 && height > 10 && !chart.isDisposed()) {
          chart.resize();
        }
      }
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      if (!chart.isDisposed()) {
        chart.dispose();
      }
      chartRef.current = null;
    };
  }, [renderer]);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || chart.isDisposed()) return;

    const animEnabled = motion !== 'off';
    const animDur = motion === 'full' ? 460 : motion === 'reduced' ? 160 : 0;

    chart.setOption(
      {
        textStyle: {
          fontFamily: "'Manrope', 'Segoe UI', Arial, sans-serif",
          color: '#10223A',
        },
        animation: animEnabled,
        animationDuration: animDur,
        animationDurationUpdate: animEnabled ? Math.round(animDur * 0.7) : 0,
        animationEasing: 'cubicOut',
        ...option,
      },
      { notMerge: true, lazyUpdate: false },
    );
  }, [option, motion]);

  return (
    <div
      ref={hostRef}
      role="img"
      aria-label={ariaLabel}
      className={className ? `echart-box ${className}` : 'echart-box'}
      style={style}
    />
  );
}
