import { memo } from 'react';
import type { LoaderSize } from './AtomicLoader';

const SIZE_MAP: Record<LoaderSize, number> = {
  sm: 28,
  md: 52,
  lg: 76,
  xl: 96,
};

export interface EnergyRingLoaderProps {
  progress?: number;
  size?: LoaderSize;
  label?: string;
  showLabel?: boolean;
  className?: string;
}

export const EnergyRingLoader = memo(function EnergyRingLoader({
  progress,
  size = 'md',
  label = 'Loading...',
  showLabel = false,
  className = '',
}: EnergyRingLoaderProps) {
  const px = SIZE_MAP[size];
  const radius = 32;
  const circumference = 2 * Math.PI * radius;
  const hasProgress = typeof progress === 'number' && Number.isFinite(progress);
  const clamped = hasProgress ? Math.max(0, Math.min(100, Math.round(progress))) : 0;
  const dashOffset = hasProgress
    ? circumference - (clamped / 100) * circumference
    : circumference * 0.72;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={hasProgress ? `${label} ${clamped}%` : label}
      className={`inline-flex flex-col items-center justify-center gap-2 ${className}`}
    >
      <div className="relative inline-flex items-center justify-center" style={{ width: px, height: px }}>
        <svg
          width={px}
          height={px}
          viewBox="0 0 80 80"
          fill="none"
          aria-hidden="true"
          className={!hasProgress ? 'pa-orbit-cw' : undefined}
        >
          <circle
            cx="40"
            cy="40"
            r={radius}
            stroke="#16180D"
            strokeWidth="6"
          />
          <circle
            cx="40"
            cy="40"
            r={radius}
            stroke="#C7E04F"
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            transform="rotate(-90 40 40)"
            className="transition-[stroke-dashoffset] duration-300 ease-out drop-shadow-[0_0_8px_rgba(199,224,79,0.45)]"
          />
        </svg>

        {hasProgress && px >= 44 && (
          <span className="absolute text-[11px] font-bold tabular-nums text-[#F5F6F0]">
            {clamped}%
          </span>
        )}
      </div>

      {showLabel ? (
        <span className="text-xs font-medium tracking-wide text-[#9CA3AF]">
          {hasProgress ? `${label} (${clamped}%)` : label}
        </span>
      ) : (
        <span className="sr-only">{hasProgress ? `${label} ${clamped}%` : label}</span>
      )}
    </div>
  );
});
