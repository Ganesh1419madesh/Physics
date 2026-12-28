import { memo } from 'react';
import type { LoaderSize } from './AtomicLoader';

const WIDTH_MAP: Record<LoaderSize, number> = {
  sm: 56,
  md: 96,
  lg: 136,
  xl: 176,
};

export interface WaveLoaderProps {
  size?: LoaderSize;
  label?: string;
  showLabel?: boolean;
  className?: string;
}

export const WaveLoader = memo(function WaveLoader({
  size = 'md',
  label = 'Loading wave simulation...',
  showLabel = false,
  className = '',
}: WaveLoaderProps) {
  const width = WIDTH_MAP[size];
  const height = Math.round(width * 0.44);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      className={`inline-flex flex-col items-center justify-center gap-2.5 ${className}`}
    >
      <div
        style={{ width, height }}
        className="relative overflow-hidden rounded-xl border border-[#C7E04F]/15 bg-[#16180D]/80 px-1"
        aria-hidden="true"
      >
        <svg
          width="200%"
          height="100%"
          viewBox="0 0 240 48"
          preserveAspectRatio="none"
          className="pa-wave-track drop-shadow-[0_0_8px_rgba(199,224,79,0.35)]"
        >
          <path
            d="M 0 24 Q 15 6, 30 24 T 60 24 T 90 24 T 120 24 T 150 24 T 180 24 T 210 24 T 240 24"
            fill="none"
            stroke="#C7E04F"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </svg>
        <svg
          width="200%"
          height="100%"
          viewBox="0 0 240 48"
          preserveAspectRatio="none"
          className="pa-wave-track-slow absolute inset-0 opacity-45"
        >
          <path
            d="M 0 24 Q 15 40, 30 24 T 60 24 T 90 24 T 120 24 T 150 24 T 180 24 T 210 24 T 240 24"
            fill="none"
            stroke="#F5F6F0"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
      </div>

      {showLabel ? (
        <span className="text-xs font-medium tracking-wide text-[#F5F6F0]/85">{label}</span>
      ) : (
        <span className="sr-only">{label}</span>
      )}
    </div>
  );
});
