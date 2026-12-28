import { memo, useEffect, useState } from 'react';
import type { LoaderSize } from './AtomicLoader';

const EQUATIONS = [
  'E = mc²',
  'F = ma',
  'λ = h / p',
  'Δx · Δp ≥ ħ / 2',
  '∇ × E = -∂B / ∂t',
  'KE = ½mv²',
];

const SIZE_CLASSES: Record<LoaderSize, string> = {
  sm: 'text-xs px-2.5 py-1',
  md: 'text-base px-4 py-2',
  lg: 'text-xl px-5 py-2.5',
  xl: 'text-2xl px-6 py-3',
};

export interface EquationLoaderProps {
  size?: LoaderSize;
  label?: string;
  showLabel?: boolean;
  className?: string;
}

export const EquationLoader = memo(function EquationLoader({
  size = 'md',
  label = 'Computing physics equations...',
  showLabel = false,
  className = '',
}: EquationLoaderProps) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % EQUATIONS.length);
    }, 2200);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      className={`inline-flex flex-col items-center justify-center gap-2 ${className}`}
    >
      <div
        className={`relative inline-flex items-center justify-center rounded-xl border border-[#C7E04F]/25 bg-[#16180D]/90 font-mono font-bold tracking-wider text-[#C7E04F] shadow-[0_0_18px_rgba(199,224,79,0.14)] ${SIZE_CLASSES[size]}`}
        aria-hidden="true"
      >
        <span key={index} className="pa-equation-cycle inline-block">
          {EQUATIONS[index]}
        </span>
      </div>

      {showLabel ? (
        <span className="text-xs font-medium tracking-wide text-[#9CA3AF]">{label}</span>
      ) : (
        <span className="sr-only">{label}</span>
      )}
    </div>
  );
});
