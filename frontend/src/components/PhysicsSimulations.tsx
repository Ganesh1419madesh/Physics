import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Pause, Play, RotateCcw, Zap } from 'lucide-react';
import { apiRequest } from '../api/client';
import { MathText } from './MathText';
import type { ChallengeCategory } from '../shared/types';

export interface SimDefinition {
  id: string;
  title: string;
  unitHint: string;
  formulaLatex: string;
  explanation: string;
  relatedCategory: ChallengeCategory;
  paramA: { label: string; min: number; max: number; step: number; defaultVal: number; unit: string };
  paramB: { label: string; min: number; max: number; step: number; defaultVal: number; unit: string };
}

export const SIMULATIONS: SimDefinition[] = [
  {
    id: 'newton',
    title: "Newton's Second Law & Friction",
    unitHint: 'Mechanics & Gravitation',
    formulaLatex: 'a = \\frac{F - \\mu m g}{m}',
    explanation: 'Net horizontal force minus kinetic friction determines acceleration inversely proportional to mass.',
    relatedCategory: 'numerical_challenge',
    paramA: { label: 'Applied Force F', min: 10, max: 100, step: 5, defaultVal: 50, unit: 'N' },
    paramB: { label: 'Object Mass m', min: 2, max: 20, step: 1, defaultVal: 5, unit: 'kg' },
  },
  {
    id: 'projectile',
    title: 'Projectile Motion',
    unitHint: 'Mechanics & Gravitation',
    formulaLatex: 'R = \\frac{v_0^2 \\sin(2\\theta)}{g}, \\quad H = \\frac{v_0^2 \\sin^2\\theta}{2g}',
    explanation: 'Horizontal velocity remains constant while gravity accelerates the vertical component at -9.8 m/s².',
    relatedCategory: 'numerical_challenge',
    paramA: { label: 'Launch Speed v₀', min: 15, max: 50, step: 1, defaultVal: 32, unit: 'm/s' },
    paramB: { label: 'Launch Angle θ', min: 15, max: 80, step: 1, defaultVal: 45, unit: '°' },
  },
  {
    id: 'pendulum',
    title: 'Simple Pendulum Oscillation',
    unitHint: 'Properties of Matter & Acoustics',
    formulaLatex: 'T = 2\\pi\\sqrt{\\frac{L}{g}}',
    explanation: 'For small angles, oscillation period depends solely on effective string length L and gravity g.',
    relatedCategory: 'equation_challenge',
    paramA: { label: 'Pendulum Length L', min: 0.4, max: 2.5, step: 0.1, defaultVal: 1.2, unit: 'm' },
    paramB: { label: 'Initial Amplitude θ₀', min: 5, max: 35, step: 1, defaultVal: 20, unit: '°' },
  },
  {
    id: 'wave',
    title: 'Transverse Wave Propagation',
    unitHint: 'Properties of Matter & Acoustics',
    formulaLatex: 'y(x,t) = A \\sin(kx - \\omega t), \\quad v = f\\lambda',
    explanation: 'Particles oscillate perpendicular to energy propagation; frequency and wavelength dictate wave speed.',
    relatedCategory: 'physics_quiz',
    paramA: { label: 'Amplitude A', min: 15, max: 65, step: 5, defaultVal: 40, unit: 'px' },
    paramB: { label: 'Frequency f', min: 0.5, max: 3.0, step: 0.1, defaultVal: 1.4, unit: 'Hz' },
  },
  {
    id: 'reflection',
    title: 'Light Reflection & Law of Mirrors',
    unitHint: 'Geometrical & Wave Optics',
    formulaLatex: '\\theta_i = \\theta_r',
    explanation: 'Incident ray, reflected ray, and surface normal are coplanar with equal incidence and reflection angles.',
    relatedCategory: 'true_false',
    paramA: { label: 'Incidence Angle θᵢ', min: 10, max: 75, step: 1, defaultVal: 40, unit: '°' },
    paramB: { label: 'Mirror Tilt', min: -15, max: 15, step: 1, defaultVal: 0, unit: '°' },
  },
  {
    id: 'refraction',
    title: "Refraction & Snell's Law",
    unitHint: 'Geometrical & Wave Optics',
    formulaLatex: 'n_1 \\sin\\theta_1 = n_2 \\sin\\theta_2',
    explanation: 'Rays bend toward the normal entering higher refractive index media and exhibit total internal reflection above critical angle.',
    relatedCategory: 'equation_challenge',
    paramA: { label: 'Incident Angle θ₁', min: 5, max: 80, step: 1, defaultVal: 35, unit: '°' },
    paramB: { label: 'Refractive Index n₂', min: 1.1, max: 2.4, step: 0.05, defaultVal: 1.5, unit: '' },
  },
  {
    id: 'emfield',
    title: 'Electromagnetic Lorentz Force',
    unitHint: 'Electrodynamics & Maxwell Equations',
    formulaLatex: '\\vec{F} = q(\\vec{E} + \\vec{v} \\times \\vec{B})',
    explanation: 'A moving charge in a perpendicular magnetic field experiences centripetal Lorentz deflection with cyclotron radius r = mv/(qB).',
    relatedCategory: 'physics_quiz',
    paramA: { label: 'Magnetic Field B', min: 1, max: 10, step: 0.5, defaultVal: 4, unit: 'mT' },
    paramB: { label: 'Particle Speed v', min: 1, max: 10, step: 0.5, defaultVal: 5, unit: 'km/s' },
  },
  {
    id: 'circuit',
    title: "DC Electric Circuit & Ohm's Law",
    unitHint: 'Electricity & Magnetism',
    formulaLatex: 'I = \\frac{V}{R_1 + R_2}, \\quad P = I^2 R_{eq}',
    explanation: 'Electron drift velocity and series current scale linearly with applied EMF and inversely with total resistance.',
    relatedCategory: 'numerical_challenge',
    paramA: { label: 'Source Voltage V', min: 3, max: 24, step: 1, defaultVal: 12, unit: 'V' },
    paramB: { label: 'Total Resistance R', min: 2, max: 20, step: 1, defaultVal: 6, unit: 'Ω' },
  },
  {
    id: 'magnetic',
    title: 'Solenoid Magnetic Field Lines',
    unitHint: 'Electricity & Magnetism',
    formulaLatex: 'B = \\mu_0 n I',
    explanation: 'Uniform axial magnetic flux inside a solenoid scales directly with coil winding density n and current I.',
    relatedCategory: 'abbreviation',
    paramA: { label: 'Coil Current I', min: 1, max: 12, step: 0.5, defaultVal: 5, unit: 'A' },
    paramB: { label: 'Turn Density n', min: 100, max: 600, step: 50, defaultVal: 300, unit: 'turns/m' },
  },
  {
    id: 'lens',
    title: 'Convex Lens & Ray Tracing',
    unitHint: 'Geometrical & Wave Optics',
    formulaLatex: '\\frac{1}{f} = \\frac{1}{v} - \\frac{1}{u}, \\quad m = \\frac{v}{u}',
    explanation: 'Principal rays passing through optical center and focal points locate real inverted or virtual magnified images.',
    relatedCategory: 'match_formula',
    paramA: { label: 'Object Distance |u|', min: 60, max: 240, step: 5, defaultVal: 150, unit: 'cm' },
    paramB: { label: 'Focal Length f', min: 40, max: 110, step: 5, defaultVal: 70, unit: 'cm' },
  },
];

interface PhysicsSimulationsProps {
  initialSimId?: string;
  onLaunchRelatedChallenge: (category: ChallengeCategory) => void;
}

export function PhysicsSimulations({
  initialSimId,
  onLaunchRelatedChallenge,
}: PhysicsSimulationsProps) {
  const [selectedId, setSelectedId] = useState(
    SIMULATIONS.some((s) => s.id === initialSimId) ? initialSimId! : SIMULATIONS[0].id
  );
  const sim = SIMULATIONS.find((s) => s.id === selectedId) ?? SIMULATIONS[0];

  const [valA, setValA] = useState(sim.paramA.defaultVal);
  const [valB, setValB] = useState(sim.paramB.defaultVal);
  const [playing, setPlaying] = useState(true);
  const [completedIds, setCompletedIds] = useState<string[]>([]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const simStateRef = useRef({ simId: sim.id, valA, valB, playing, t: 0 });

  useEffect(() => {
    apiRequest<{ completedIds: string[] }>('/api/student/simulations/progress')
      .then((res) => setCompletedIds(res.completedIds))
      .catch(() => {});
  }, []);

  const selectSimulation = (nextSim: SimDefinition) => {
    setSelectedId(nextSim.id);
    setValA(nextSim.paramA.defaultVal);
    setValB(nextSim.paramB.defaultVal);
    setPlaying(true);
    simStateRef.current = {
      simId: nextSim.id,
      valA: nextSim.paramA.defaultVal,
      valB: nextSim.paramB.defaultVal,
      playing: true,
      t: 0,
    };
  };

  useEffect(() => {
    simStateRef.current.simId = sim.id;
    simStateRef.current.valA = valA;
    simStateRef.current.valB = valB;
    simStateRef.current.playing = playing;
  }, [sim.id, valA, valB, playing]);

  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      if (simStateRef.current.playing) {
        simStateRef.current.t += dt;
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          renderPhysicsCanvas(
            ctx,
            canvas.width,
            canvas.height,
            simStateRef.current.simId,
            simStateRef.current.valA,
            simStateRef.current.valB,
            simStateRef.current.t
          );
        }
      }
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const markCompleted = async () => {
    try {
      await apiRequest(`/api/student/simulations/${sim.id}/complete`, { method: 'POST' });
      setCompletedIds((prev) => (prev.includes(sim.id) ? prev : [...prev, sim.id]));
    } catch {
      // ignore transient
    }
  };

  const liveReadout = computeLiveTelemetry(sim.id, valA, valB);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold">
            Interactive Physics Simulations Lab
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {completedIds.length}/{SIMULATIONS.length} modules completed · Adjust physical parameters in real time.
          </p>
        </div>
      </div>

      {/* Module Selector Ribbon */}
      <div className="flex flex-wrap gap-2">
        {SIMULATIONS.map((item) => {
          const active = item.id === sim.id;
          const done = completedIds.includes(item.id);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => selectSimulation(item)}
              className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-colors inline-flex items-center gap-1.5 ${
                active
                  ? 'border-cyan-500 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] hover:border-slate-400'
              }`}
            >
              {done && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />}
              <span>{item.title}</span>
            </button>
          );
        })}
      </div>

      {/* Two-Zone Sandbox Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Interactive Canvas Stage (7 cols) */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#060B18] overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between text-xs text-slate-300">
            <span className="font-semibold text-white">{sim.title}</span>
            <span className="font-mono text-cyan-400">{liveReadout}</span>
          </div>
          <div className="relative flex-1 flex items-center justify-center p-3">
            <canvas
              ref={canvasRef}
              width={720}
              height={400}
              data-testid="physics-sim-canvas"
              className="w-full h-auto rounded-lg bg-[#040814]"
            />
          </div>
        </div>

        {/* Control & Concept Deck (5 cols) */}
        <aside className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div>
              <div className="text-xs font-medium text-cyan-600 dark:text-cyan-400">
                Unit Reference · {sim.unitHint}
              </div>
              <h2 className="font-display text-xl font-bold mt-1">{sim.title}</h2>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#060B18] border border-slate-200 dark:border-slate-800 overflow-x-auto">
              <MathText latex={sim.formulaLatex} block />
            </div>

            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {sim.explanation}
            </p>

            {/* Sliders */}
            <div className="space-y-4 pt-2">
              <div>
                <div className="flex justify-between text-xs font-medium mb-1">
                  <label htmlFor="sim-param-a">{sim.paramA.label}</label>
                  <span className="font-mono font-bold text-cyan-600 dark:text-cyan-400 tabular-nums">
                    {valA} {sim.paramA.unit}
                  </span>
                </div>
                <input
                  id="sim-param-a"
                  type="range"
                  min={sim.paramA.min}
                  max={sim.paramA.max}
                  step={sim.paramA.step}
                  value={valA}
                  onChange={(e) => setValA(Number(e.target.value))}
                  className="w-full accent-cyan-500"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-medium mb-1">
                  <label htmlFor="sim-param-b">{sim.paramB.label}</label>
                  <span className="font-mono font-bold text-cyan-600 dark:text-cyan-400 tabular-nums">
                    {valB} {sim.paramB.unit}
                  </span>
                </div>
                <input
                  id="sim-param-b"
                  type="range"
                  min={sim.paramB.min}
                  max={sim.paramB.max}
                  step={sim.paramB.step}
                  value={valB}
                  onChange={(e) => setValB(Number(e.target.value))}
                  className="w-full accent-cyan-500"
                />
              </div>
            </div>
          </div>

          <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-slate-900 dark:bg-slate-800 text-white text-xs font-semibold"
              >
                {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{playing ? 'Pause' : 'Play'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  simStateRef.current.t = 0;
                  setValA(sim.paramA.defaultVal);
                  setValB(sim.paramB.defaultVal);
                }}
                className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
              <button
                type="button"
                onClick={markCompleted}
                className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-emerald-500/50 text-emerald-600 dark:text-emerald-400 text-xs font-semibold"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{completedIds.includes(sim.id) ? 'Completed' : 'Mark Done'}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => onLaunchRelatedChallenge(sim.relatedCategory)}
              className="w-full py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Launch Related Challenge</span>
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}

function computeLiveTelemetry(simId: string, a: number, b: number): string {
  switch (simId) {
    case 'newton': {
      const friction = 0.2 * b * 9.8;
      const net = Math.max(0, a - friction);
      return `a = ${(net / b).toFixed(2)} m/s²`;
    }
    case 'projectile': {
      const rad = (b * Math.PI) / 180;
      const range = ((a * a * Math.sin(2 * rad)) / 9.8).toFixed(1);
      const height = ((a * a * Math.sin(rad) ** 2) / (2 * 9.8)).toFixed(1);
      return `Range = ${range} m · Max H = ${height} m`;
    }
    case 'pendulum': {
      const T = (2 * Math.PI * Math.sqrt(a / 9.8)).toFixed(2);
      return `Period T = ${T} s`;
    }
    case 'wave':
      return `v = ${(b * 1.6).toFixed(2)} m/s · ω = ${(2 * Math.PI * b).toFixed(1)} rad/s`;
    case 'reflection':
      return `θᵢ = ${a}° · θᵣ = ${a}°`;
    case 'refraction': {
      const sin2 = Math.sin((a * Math.PI) / 180) / b;
      if (Math.abs(sin2) > 1) return 'Total Internal Reflection';
      const deg2 = ((Math.asin(sin2) * 180) / Math.PI).toFixed(1);
      return `θ₂ = ${deg2}°`;
    }
    case 'emfield':
      return `Radius r ∝ ${(b / a).toFixed(2)} units`;
    case 'circuit':
      return `I = ${(a / b).toFixed(2)} A · P = ${((a * a) / b).toFixed(1)} W`;
    case 'magnetic': {
      const B = (4 * Math.PI * 1e-7 * b * a * 1000).toFixed(2);
      return `B = ${B} mT`;
    }
    case 'lens': {
      const u = -a;
      const invV = 1 / b + 1 / u;
      if (Math.abs(invV) < 1e-5) return 'Image at Infinity';
      const v = 1 / invV;
      return `v = ${v.toFixed(1)} cm · m = ${(v / u).toFixed(2)}`;
    }
    default:
      return '';
  }
}

function renderPhysicsCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  simId: string,
  a: number,
  b: number,
  t: number
) {
  ctx.clearRect(0, 0, w, h);

  // Subtle scientific grid
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
  ctx.lineWidth = 1;
  for (let x = 0; x < w; x += 36) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y < h; y += 36) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (simId === 'newton') {
    const groundY = h - 70;
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(30, groundY);
    ctx.lineTo(w - 30, groundY);
    ctx.stroke();

    const accel = Math.max(0, (a - 0.2 * b * 9.8) / b);
    const loopT = t % 4.5;
    const xPos = 70 + Math.min(w - 180, 0.5 * accel * 14 * loopT * loopT);

    // Block
    ctx.fillStyle = '#2563EB';
    ctx.fillRect(xPos, groundY - 54, 70, 54);
    ctx.strokeStyle = '#38BDF8';
    ctx.strokeRect(xPos, groundY - 54, 70, 54);

    // Force Arrow
    const arrowLen = Math.min(120, a * 1.1);
    ctx.strokeStyle = '#22D3EE';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(xPos + 70, groundY - 27);
    ctx.lineTo(xPos + 70 + arrowLen, groundY - 27);
    ctx.stroke();

    ctx.fillStyle = '#E2E8F0';
    ctx.font = '12px monospace';
    ctx.fillText(`m=${b}kg`, xPos + 14, groundY - 23);
    ctx.fillText(`F=${a}N`, xPos + 76, groundY - 36);
  } else if (simId === 'projectile') {
    const groundY = h - 55;
    const originX = 60;
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(30, groundY);
    ctx.lineTo(w - 30, groundY);
    ctx.stroke();

    const rad = (b * Math.PI) / 180;
    const vx = a * Math.cos(rad);
    const vy = a * Math.sin(rad);
    const totalFlight = (2 * vy) / 9.8;
    const maxRange = Math.max(10, vx * totalFlight);
    const maxHeight = Math.max(5, (vy * vy) / (2 * 9.8));
    const scaleX = (w - 130) / maxRange;
    const scaleY = (groundY - 60) / maxHeight;
    const scale = Math.min(scaleX, scaleY);

    // Trajectory arc
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.55)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let s = 0; s <= 60; s += 1) {
      const ts = (s / 60) * totalFlight;
      const px = originX + vx * ts * scale;
      const py = groundY - (vy * ts - 0.5 * 9.8 * ts * ts) * scale;
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Apex and range markers
    const apexX = originX + (maxRange / 2) * scale;
    const apexY = groundY - maxHeight * scale;
    ctx.fillStyle = 'rgba(148, 163, 184, 0.85)';
    ctx.font = '12px monospace';
    ctx.fillText(`H = ${maxHeight.toFixed(1)} m`, apexX - 36, Math.max(22, apexY - 12));
    ctx.fillText(`R = ${maxRange.toFixed(1)} m`, originX + maxRange * scale - 45, groundY + 20);

    const curT = t % (totalFlight + 0.5);
    const clampedT = Math.min(curT, totalFlight);
    const ballX = originX + vx * clampedT * scale;
    const ballY = groundY - Math.max(0, vy * clampedT - 0.5 * 9.8 * clampedT * clampedT) * scale;

    ctx.fillStyle = '#22D3EE';
    ctx.beginPath();
    ctx.arc(ballX, ballY, 9, 0, Math.PI * 2);
    ctx.fill();
  } else if (simId === 'pendulum') {
    const pivotX = w / 2;
    const pivotY = 55;
    const lenPx = a * 115;
    const omega = Math.sqrt(9.8 / a);
    const theta0 = (b * Math.PI) / 180;
    const theta = theta0 * Math.cos(omega * t);

    const bobX = pivotX + lenPx * Math.sin(theta);
    const bobY = pivotY + lenPx * Math.cos(theta);

    // Reference vertical
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(pivotX, pivotY);
    ctx.lineTo(pivotX, pivotY + lenPx + 20);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(pivotX, pivotY);
    ctx.lineTo(bobX, bobY);
    ctx.stroke();

    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(bobX, bobY, 16, 0, Math.PI * 2);
    ctx.fill();
  } else if (simId === 'wave') {
    const midY = h / 2;
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(30, midY);
    ctx.lineTo(w - 30, midY);
    ctx.stroke();

    ctx.strokeStyle = '#22D3EE';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = 30; x <= w - 30; x += 4) {
      const y = midY - a * Math.sin(0.032 * (x - 30) - 2 * Math.PI * b * t);
      if (x === 30) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  } else if (simId === 'reflection') {
    const cx = w / 2;
    const cy = h - 90;
    const tiltRad = (b * Math.PI) / 180;
    const incRad = (a * Math.PI) / 180;

    // Mirror plane
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tiltRad);
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-180, 0);
    ctx.lineTo(180, 0);
    ctx.stroke();

    // Normal
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -210);
    ctx.stroke();
    ctx.setLineDash([]);

    // Incident & Reflected rays
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-190 * Math.sin(incRad), -190 * Math.cos(incRad));
    ctx.lineTo(0, 0);
    ctx.lineTo(190 * Math.sin(incRad), -190 * Math.cos(incRad));
    ctx.stroke();
    ctx.restore();
  } else if (simId === 'refraction') {
    const midY = h / 2;
    const cx = w / 2;
    ctx.fillStyle = 'rgba(37, 99, 235, 0.14)';
    ctx.fillRect(0, midY, w, h - midY);

    ctx.strokeStyle = '#64748B';
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(cx, 25);
    ctx.lineTo(cx, h - 25);
    ctx.stroke();
    ctx.setLineDash([]);

    const rad1 = (a * Math.PI) / 180;
    ctx.strokeStyle = '#22D3EE';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 170 * Math.sin(rad1), midY - 170 * Math.cos(rad1));
    ctx.lineTo(cx, midY);
    ctx.stroke();

    const sin2 = Math.sin(rad1) / b;
    if (Math.abs(sin2) <= 1) {
      const rad2 = Math.asin(sin2);
      ctx.strokeStyle = '#60A5FA';
      ctx.beginPath();
      ctx.moveTo(cx, midY);
      ctx.lineTo(cx + 170 * Math.sin(rad2), midY + 170 * Math.cos(rad2));
      ctx.stroke();
    }
  } else if (simId === 'emfield') {
    // Draw B field crosses
    ctx.strokeStyle = 'rgba(139, 92, 246, 0.35)';
    ctx.lineWidth = 1.5;
    for (let x = 80; x < w - 60; x += 64) {
      for (let y = 60; y < h - 50; y += 64) {
        ctx.beginPath();
        ctx.moveTo(x - 5, y - 5);
        ctx.lineTo(x + 5, y + 5);
        ctx.moveTo(x + 5, y - 5);
        ctx.lineTo(x - 5, y + 5);
        ctx.stroke();
      }
    }
    const radius = Math.max(35, Math.min(135, (b / a) * 95));
    const cx = w / 2;
    const cy = h / 2;
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.3)';
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();

    const angle = t * (a * 0.6);
    const px = cx + radius * Math.cos(angle);
    const py = cy + radius * Math.sin(angle);
    ctx.fillStyle = '#22D3EE';
    ctx.beginPath();
    ctx.arc(px, py, 10, 0, Math.PI * 2);
    ctx.fill();
  } else if (simId === 'circuit') {
    const left = 140;
    const right = w - 140;
    const top = 90;
    const bottom = h - 90;

    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 3;
    ctx.strokeRect(left, top, right - left, bottom - top);

    // Battery & Resistor blocks
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(left - 24, h / 2 - 28, 48, 56);
    ctx.strokeStyle = '#38BDF8';
    ctx.strokeRect(left - 24, h / 2 - 28, 48, 56);
    ctx.fillStyle = '#E2E8F0';
    ctx.font = '12px monospace';
    ctx.fillText(`${a}V`, left - 14, h / 2 + 4);

    ctx.fillStyle = '#1E293B';
    ctx.fillRect(w / 2 - 45, top - 16, 90, 32);
    ctx.strokeStyle = '#60A5FA';
    ctx.strokeRect(w / 2 - 45, top - 16, 90, 32);
    ctx.fillStyle = '#E2E8F0';
    ctx.fillText(`${b} Ω`, w / 2 - 14, top + 4);

    // Moving current carriers proportional to I = V/R
    const current = a / b;
    const perim = 2 * (right - left + bottom - top);
    for (let i = 0; i < 12; i += 1) {
      const dist = ((t * current * 45 + (i * perim) / 12) % perim);
      let px = left;
      let py = top;
      const wSpan = right - left;
      const hSpan = bottom - top;
      if (dist < wSpan) {
        px = left + dist;
        py = top;
      } else if (dist < wSpan + hSpan) {
        px = right;
        py = top + (dist - wSpan);
      } else if (dist < 2 * wSpan + hSpan) {
        px = right - (dist - wSpan - hSpan);
        py = bottom;
      } else {
        px = left;
        py = bottom - (dist - 2 * wSpan - hSpan);
      }
      ctx.fillStyle = '#22D3EE';
      ctx.beginPath();
      ctx.arc(px, py, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (simId === 'magnetic') {
    const cx = w / 2;
    const cy = h / 2;
    const density = Math.round(b / 50);
    // Field lines
    ctx.strokeStyle = `rgba(34, 211, 238, ${Math.min(0.95, 0.25 + a * 0.06)})`;
    ctx.lineWidth = 2;
    for (let offset = -50; offset <= 50; offset += 25) {
      ctx.beginPath();
      ctx.moveTo(90, cy + offset);
      ctx.lineTo(w - 90, cy + offset);
      ctx.stroke();
    }
    // Solenoid loops
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 3;
    for (let i = 0; i < density; i += 1) {
      const x = 160 + (i * (w - 320)) / Math.max(1, density - 1);
      ctx.beginPath();
      ctx.ellipse(x, cy, 10, 75, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (simId === 'lens') {
    const cx = w / 2;
    const cy = h / 2;
    // Optical axis
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(30, cy);
    ctx.lineTo(w - 30, cy);
    ctx.stroke();

    // Convex Lens
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 12, 110, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Focal points
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.arc(cx - b, cy, 4, 0, Math.PI * 2);
    ctx.arc(cx + b, cy, 4, 0, Math.PI * 2);
    ctx.fill();

    // Object arrow at u = -a
    const objX = cx - a;
    const objH = 55;
    ctx.strokeStyle = '#22D3EE';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(objX, cy);
    ctx.lineTo(objX, cy - objH);
    ctx.stroke();

    const invV = 1 / b - 1 / a;
    if (Math.abs(invV) > 1e-4) {
      const v = 1 / invV;
      const imgX = cx + v;
      const imgH = objH * (-v / a);
      ctx.strokeStyle = '#A78BFA';
      ctx.beginPath();
      ctx.moveTo(imgX, cy);
      ctx.lineTo(imgX, cy - imgH);
      ctx.stroke();

      // Principal rays
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(objX, cy - objH);
      ctx.lineTo(cx, cy - objH);
      ctx.lineTo(imgX, cy - imgH);
      ctx.moveTo(objX, cy - objH);
      ctx.lineTo(imgX, cy - imgH);
      ctx.stroke();
    }
  }
}
