import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RotateCcw } from 'lucide-react';
import { formatIdNumber, type HybridTraceRow, type MotionMode } from '../../data/schema';

export interface HybridStepInfo {
  step: number;
  title: string;
  badge: string;
  desc: string;
  colorHex: number;
  cssColor: string;
}

export const HYBRID_STEPS: HybridStepInfo[] = [
  {
    step: 1,
    title: '1. Ramalan SARIMAX (SX6)',
    badge: 'Base linear',
    desc: 'Orde (1,0,1)(0,1,1)₇ + suhu klimatologi, libur, Fourier K=2, dan suhu kuadrat.',
    colorHex: 0x087b88,
    cssColor: '#087B88',
  },
  {
    step: 2,
    title: '2. Residual Data Latih',
    badge: '1.812 residual',
    desc: 'Aktual dikurangi fitted SARIMAX pada training; 14 hari burn-in awal dibuang.',
    colorHex: 0x1261c9,
    cssColor: '#1261C9',
  },
  {
    step: 3,
    title: '3. Fitur Lag & Kalender',
    badge: '10 fitur · 1.784 baris',
    desc: '5 lag residual (1, 2, 7, 14, 28) + week_sin/cos, year_sin/cos, dan Holiday.',
    colorHex: 0x287bee,
    cssColor: '#287BEE',
  },
  {
    step: 4,
    title: '4. Gradient Boosting (GB1)',
    badge: 'Rekursif · bobot 1,0',
    desc: 'HistGradientBoostingRegressor (60 iterasi, maks 7 daun). Prediksi masuk ulang ke lag.',
    colorHex: 0x7355b5,
    cssColor: '#7355B5',
  },
  {
    step: 5,
    title: '5. Gabungan Hybrid',
    badge: 'SARIMAX + Koreksi',
    desc: 'Penjumlahan langsung tanpa transformasi log; nilai aktual hanya untuk evaluasi.',
    colorHex: 0x08264b,
    cssColor: '#08264B',
  },
];

interface Hybrid3DStackProps {
  activeStep: number; // 1..5
  onSelectStep: (step: number) => void;
  traceRow: HybridTraceRow;
  motion: MotionMode;
  isPrint?: boolean;
}

function hasWebGL(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const c = document.createElement('canvas');
    const context = c.getContext('webgl2');
    return Boolean(context);
  } catch {
    return false;
  }
}

export function Hybrid3DStack({
  activeStep,
  onSelectStep,
  traceRow,
  motion,
  isPrint = false,
}: Hybrid3DStackProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [webglOk, setWebglOk] = useState<boolean>(() => !isPrint && hasWebGL());
  const [force2D, setForce2D] = useState(false);
  const yawRef = useRef(-0.35);
  const draggingRef = useRef(false);
  const lastXRef = useRef(0);
  const updateStepRef = useRef<(step: number) => void>(() => {});
  const renderRef = useRef(() => {});

  const use3D = webglOk && !force2D && !isPrint;

  const resetCamera = () => {
    yawRef.current = -0.35;
    renderRef.current();
  };

  useEffect(() => {
    if (!use3D) return;
    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
    } catch {
      setWebglOk(false);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.cursor = 'grab';
    renderer.domElement.style.touchAction = 'pan-y';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-6.2, 6.2, 3, -3, 0.1, 100);
    const radius = 14;

    const amb = new THREE.HemisphereLight(0xe0f3ff, 0x22395d, 2.2);
    const key = new THREE.DirectionalLight(0xf3f8ff, 2.65);
    key.position.set(-3, 8, 4);
    const rim = new THREE.DirectionalLight(0x73a7ff, 2.2);
    rim.position.set(5, 4, -6);
    scene.add(amb, key, rim);

    const rig = new THREE.Group();
    scene.add(rig);

    const disposables: Array<{ dispose: () => void }> = [];

    const metal = new THREE.MeshStandardMaterial({ color: 0xa7c7e2, roughness: 0.32, metalness: 0.47 });
    const housing = new THREE.MeshStandardMaterial({ color: 0x2a4364, roughness: 0.32, metalness: 0.32 });
    disposables.push(metal, housing);

    const mount = (
      parent: THREE.Group,
      geometry: THREE.BufferGeometry,
      mat: THREE.Material,
      x: number,
      y: number,
      z: number,
    ) => {
      disposables.push(geometry);
      const mesh = new THREE.Mesh(geometry, mat);
      mesh.position.set(x, y, z);
      parent.add(mesh);
    };

    mount(rig, new RoundedBoxGeometry(11.4, 0.23, 3.15, 2, 0.1), housing, 0, -1.13, 0);
    mount(rig, new RoundedBoxGeometry(11.2, 0.13, 2.95, 2, 0.05), metal, 0, -0.97, 0);
    for (const z of [-0.67, 0.67]) {
      mount(rig, new RoundedBoxGeometry(10.9, 0.11, 0.11, 2, 0.04), housing, 0, -0.84, z);
    }

    const xs = [-4.25, -2.12, 0, 2.12, 4.25];
    const modules = HYBRID_STEPS.map((step, index) => {
      const module = new THREE.Group();
      const enamel = new THREE.MeshStandardMaterial({
        color: step.colorHex,
        emissive: step.colorHex,
        emissiveIntensity: 0.09,
        roughness: 0.30,
        metalness: 0.23,
      });
      disposables.push(enamel);
      rig.add(module);
      module.position.set(xs[index], -0.77, 0);
      mount(module, new RoundedBoxGeometry(1.82, 0.24, 1.8, 2, 0.06), housing, 0, 0.12, 0);
      mount(module, new RoundedBoxGeometry(1.64, 0.45, 1.54, 3, 0.08), enamel, 0, 0.39, 0);
      mount(module, new RoundedBoxGeometry(1.57, 0.105, 1.45, 2, 0.04), metal, 0, 0.65, 0);
      for (const x of [-0.59, 0.59]) {
        for (const z of [-0.48, 0.48]) {
          mount(module, new THREE.CylinderGeometry(.055, .055, .035, 8), housing, x, .72, z);
        }
      }
      for (let pin = 0; pin < 6; pin++) {
        mount(module, new RoundedBoxGeometry(.068, .13, .16, 1, .015), metal, -.55 + pin * .22, .28, .80);
      }

      // The modules share a socket and have distinct components above it.
      if (index === 0 || index === 4) {
        mount(module, new THREE.CylinderGeometry(.45, .45, .14, 28), enamel, 0, .78, 0);
        mount(module, new THREE.TorusGeometry(.33, .055, 8, 32).rotateX(Math.PI / 2), metal, 0, .875, 0);
      } else if (index === 2) {
        for (const x of [-.3, .3]) {
          for (const z of [-.25, .25]) {
            mount(module, new RoundedBoxGeometry(.37, .25, .32, 2, .047), enamel, x, .80, z);
          }
        }
      } else {
        for (let fin = 0; fin < 4; fin++) {
          const height = index === 3 ? .21 + fin * .08 : .23;
          mount(module, new RoundedBoxGeometry(.14, height, .89, 2, .04), enamel,
            -.42 + fin * .28, .70 + height / 2, 0);
        }
      }
      return { module, enamel };
    });

    // Recursive feedback loop arc from Step 4 (GB output) back into Step 3 (Lag features)
    const feedbackCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(xs[3], 0.25, -0.48),
      new THREE.Vector3(xs[3] - 0.42, 1.45, -0.48),
      new THREE.Vector3(xs[2] + 0.45, 1.45, -0.48),
      new THREE.Vector3(xs[2], 0.28, -0.48),
    ]);
    const loopGeo = new THREE.TubeGeometry(feedbackCurve, 30, 0.062, 10, false);
    const loopMat = new THREE.MeshStandardMaterial({ color: 0xb198fa, roughness: 0.31, emissive: 0x6440ad, emissiveIntensity: 0.35 });
    disposables.push(loopGeo, loopMat);
    rig.add(new THREE.Mesh(loopGeo, loopMat));

    // Animated signal sphere along pipeline + feedback
    const dotGeo = new THREE.SphereGeometry(0.13, 14, 14);
    const dotMat = new THREE.MeshBasicMaterial({ color: 0x9de4ff });
    disposables.push(dotGeo, dotMat);
    const flowDot = new THREE.Mesh(dotGeo, dotMat);
    rig.add(flowDot);

    const loopDotGeo = new THREE.SphereGeometry(0.1, 12, 12);
    const loopDotMat = new THREE.MeshBasicMaterial({ color: 0xe8dfff });
    disposables.push(loopDotGeo, loopDotMat);
    const loopDot = new THREE.Mesh(loopDotGeo, loopDotMat);
    rig.add(loopDot);

    const canvas = renderer.domElement;
    const onPointerDown = (e: PointerEvent) => {
      draggingRef.current = true;
      lastXRef.current = e.clientX;
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = 'grabbing';
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!draggingRef.current) return;
      const dx = e.clientX - lastXRef.current;
      lastXRef.current = e.clientX;
      yawRef.current = Math.max(-0.85, Math.min(0.55, yawRef.current + dx * 0.006));
      renderRef.current();
    };
    const onPointerUp = () => {
      draggingRef.current = false;
      canvas.style.cursor = 'grab';
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('lostpointercapture', onPointerUp);
    const onContextLost = () => setWebglOk(false);
    canvas.addEventListener('webglcontextlost', onContextLost);

    let rafId = 0;
    let currentStep = 1;
    let phase = 0;

    const draw = () => {
      const yaw = yawRef.current;
      const pitch = 0.49;
      camera.position.set(
        Math.sin(yaw) * Math.cos(pitch) * radius,
        Math.sin(pitch) * radius + 0.5,
        Math.cos(yaw) * Math.cos(pitch) * radius,
      );
      camera.lookAt(0, -0.22, 0);

      modules.forEach(({ module, enamel }, idx) => {
        const selected = idx + 1 === currentStep;
        module.position.y = selected ? -0.34 : -0.77;
        enamel.emissiveIntensity = selected ? .52 : .09;
      });

      flowDot.position.set(xs[0] + (phase % 1) * (xs[4] - xs[0]), -0.69, 0.86);
      loopDot.position.copy(feedbackCurve.getPoint((phase * 2 + .4) % 1));
      renderer.render(scene, camera);
    };

    renderRef.current = draw;
    updateStepRef.current = (step) => {
      currentStep = step;
      draw();
    };
    const resize = () => {
      const width = host.clientWidth;
      const height = host.clientHeight;
      if (!width || !height) return;
      const aspect = width / height;
      const horizontal = Math.max(12.7, 5.3 * aspect);
      camera.left = -horizontal / 2;
      camera.right = horizontal / 2;
      camera.top = horizontal / (2 * aspect);
      camera.bottom = -camera.top;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
      draw();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(host);
    resize();

    if (motion === 'full') {
      const start = performance.now();
      const tick = (now: number) => {
        phase = (now - start) / 4800;
        draw();
        rafId = window.requestAnimationFrame(tick);
      };
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      ro.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('lostpointercapture', onPointerUp);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      draggingRef.current = false;
      renderRef.current = () => {};
      updateStepRef.current = () => {};
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, [use3D, motion]);

  useEffect(() => {
    updateStepRef.current(activeStep);
  }, [activeStep, use3D, motion]);

  const cur = HYBRID_STEPS[activeStep - 1];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, height: '100%', minHeight: 0 }}>
      {/* Top bar inside 3D stage */}
      <div className="hybrid-controls" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div className="hybrid-step-buttons" style={{ display: 'flex', gap: 6 }}>
          {HYBRID_STEPS.map((st) => {
            const active = st.step === activeStep;
            return (
              <button
                key={st.step}
                type="button"
                aria-pressed={active}
                onClick={() => onSelectStep(st.step)}
                style={{
                  border: active ? `2px solid ${st.cssColor}` : '1px solid var(--rule)',
                  background: active ? st.cssColor : 'var(--white)',
                  color: active ? '#FFFFFF' : 'var(--ink)',
                  borderRadius: 9,
                  padding: '5px 11px',
                  fontSize: 13.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Langkah {st.step}
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {use3D && (
            <button
              type="button"
              className="tb-btn"
              onClick={resetCamera}
              title="Reset sudut kamera 3D"
              aria-label="Reset sudut kamera 3D"
              style={{ height: 30, fontSize: 12.5, padding: '0 9px' }}
            >
              <RotateCcw size={13} /> Reset 3D
            </button>
          )}
          {webglOk && !isPrint && (
            <button
              type="button"
              className="tb-btn"
              aria-pressed={force2D}
              onClick={() => setForce2D((v) => !v)}
              style={{ height: 30, fontSize: 12.5, padding: '0 9px' }}
            >
              {force2D ? 'Mode 3D' : 'Skema 2D'}
            </button>
          )}
        </div>
      </div>

      {/* 3D Canvas OR 2D Isometric Cutaway Fallback */}
      <div
        className="hybrid-diagram"
        data-view={use3D ? '3d' : '2d'}
        style={{
          flex: '1 1 auto',
          minHeight: 165,
          borderRadius: 16,
          border: '1px solid var(--rule)',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        {use3D ? (
          <div
            ref={hostRef}
            style={{ position: 'absolute', inset: 0 }}
            aria-label="Diagram 3D interaktif tumpukan model Hybrid SARIMAX-Gradient Boosting"
          />
        ) : (
          <svg
            viewBox="0 0 700 220"
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' }}
            aria-label="Diagram skema 2D alur Hybrid SARIMAX-Gradient Boosting"
          >
            {/* Recursive loop arrow from Step 4 back to Step 3 */}
            <path
              d="M 480 62 C 480 18, 350 18, 350 62"
              fill="none"
              stroke="#7355B5"
              strokeWidth="2.5"
              strokeDasharray="5 4"
            />
            <text x="415" y="24" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#7355B5">
              Lag rekursif (prediksi → input)
            </text>
            {HYBRID_STEPS.map((st, idx) => {
              const x = 22 + idx * 134;
              const isSel = st.step === activeStep;
              return (
                <g key={st.step} style={{ cursor: 'pointer' }} onClick={() => onSelectStep(st.step)}>
                  {idx < 4 && (
                    <line x1={x + 112} y1={122} x2={x + 134} y2={122} stroke="#83C8F1" strokeWidth="3.5" />
                  )}
                  <rect
                    x={x}
                    y={isSel ? 64 : 74}
                    width="112"
                    height={isSel ? 116 : 96}
                    rx="14"
                    fill={isSel ? st.cssColor : '#FFFFFF'}
                    stroke={st.cssColor}
                    strokeWidth={isSel ? 3 : 1.8}
                  />
                  <text
                    x={x + 56}
                    y={isSel ? 98 : 106}
                    textAnchor="middle"
                    fontSize="12"
                    fontWeight="800"
                    fill={isSel ? '#EAF3FC' : st.cssColor}
                  >
                    LANGKAH {st.step}
                  </text>
                  <text
                    x={x + 56}
                    y={isSel ? 124 : 130}
                    textAnchor="middle"
                    fontSize="13.5"
                    fontWeight="800"
                    fill={isSel ? '#FFFFFF' : '#08264B'}
                  >
                    {['SARIMAX', 'Residual', '10 Fitur', 'GB1 (HGB)', 'Hybrid'][idx]}
                  </text>
                  <text
                    x={x + 56}
                    y={isSel ? 150 : 152}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="600"
                    fill={isSel ? '#D8EBF9' : '#435B75'}
                  >
                    {[
                      formatIdNumber(traceRow.sarimax, 1),
                      '1.812 tr',
                      '5 lag + 5 kal',
                      `${traceRow.correction >= 0 ? '+' : ''}${formatIdNumber(traceRow.correction, 2)}`,
                      formatIdNumber(traceRow.hybrid, 1),
                    ][idx]}
                  </text>
                </g>
              );
            })}
          </svg>
        )}

        {/* Crisp callout label pinned at top-left of 3D stage */}
        <div
          style={{
            position: 'absolute',
            top: 10,
            left: 12,
            border: '1px solid var(--rule)',
            borderRadius: 10,
            padding: '5px 11px',
            fontSize: 12.5,
            fontWeight: 700,
            color: 'var(--navy)',
            pointerEvents: 'none',
          }}
          className="hybrid-caption"
        >
          {use3D ? 'Tarik horizontal untuk memutar · ' : ''}
          <span style={{ color: cur.cssColor }}>{cur.badge}</span>
        </div>
      </div>

      {/* Active step explanation + live date equation */}
      <div
        className="hybrid-equation"
        style={{
          padding: '12px 15px',
          borderRadius: 13,
          background: 'var(--paper)',
          border: `1.5px solid ${cur.cssColor}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 14,
        }}
      >
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 16, fontWeight: 800, color: cur.cssColor }}>{cur.title}</div>
          <div style={{ fontSize: 14.5, color: 'var(--ink)', lineHeight: 1.35, marginTop: 2 }}>{cur.desc}</div>
        </div>
        <div
          style={{
            flex: '0 0 auto',
            padding: '8px 13px',
            borderRadius: 10,
            background: 'var(--white)',
            border: '1px solid var(--rule)',
            fontSize: 14.5,
            fontWeight: 800,
            color: 'var(--navy)',
            whiteSpace: 'nowrap',
          }}
        >
          <span style={{ color: 'var(--sarimax)' }}>{formatIdNumber(traceRow.sarimax, 2)}</span>
          {' '}
          {traceRow.correction >= 0 ? '+' : '−'}{' '}
          <span style={{ color: 'var(--hybrid)' }}>{formatIdNumber(Math.abs(traceRow.correction), 2)}</span>
          {' = '}
          <span>{formatIdNumber(traceRow.hybrid, 2)}</span>
        </div>
      </div>
    </div>
  );
}
