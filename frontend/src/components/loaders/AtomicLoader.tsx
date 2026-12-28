import { memo } from 'react';

export type LoaderSize = 'sm' | 'md' | 'lg' | 'xl';

const SIZE_MAP: Record<LoaderSize, number> = {
  sm: 24,
  md: 48,
  lg: 72,
  xl: 96,
};

export interface AtomicLoaderProps {
  size?: LoaderSize;
  label?: string;
  showLabel?: boolean;
  className?: string;
}

export const AtomicLoader = memo(function AtomicLoader({
  size = 'md',
  label = 'Loading...',
  showLabel = false,
  className = '',
}: AtomicLoaderProps) {
  const px = SIZE_MAP[size];

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      className={`inline-flex flex-col items-center justify-center gap-2.5 ${className}`}
    >
      <svg
        width={px}
        height={px}
        viewBox="0 0 80 80"
        fill="none"
        aria-hidden="true"
        className="overflow-visible drop-shadow-[0_0_12px_rgba(199,224,79,0.28)]"
      >
        {/* Subtle ambient field */}
        <circle cx="40" cy="40" r="34" fill="#16180D" fillOpacity="0.65" stroke="#C7E04F" strokeOpacity="0.12" strokeWidth="1" />

        {/* Orbit 1 */}
        <g transform="rotate(-24 40 40)">
          <g className="pa-orbit-cw">
            <ellipse cx="40" cy="40" rx="30" ry="11" stroke="#C7E04F" strokeOpacity="0.45" strokeWidth="1.5" />
            <circle cx="70" cy="40" r="3.2" fill="#C7E04F" />
          </g>
        </g>

        {/* Orbit 2 */}
        <g transform="rotate(36 40 40)">
          <g className="pa-orbit-ccw">
            <ellipse cx="40" cy="40" rx="30" ry="11" stroke="#C7E04F" strokeOpacity="0.35" strokeWidth="1.5" />
            <circle cx="10" cy="40" r="2.8" fill="#E4F298" />
          </g>
        </g>

        {/* Orbit 3 */}
        <g transform="rotate(96 40 40)">
          <g className="pa-orbit-slow">
            <ellipse cx="40" cy="40" rx="30" ry="11" stroke="#C7E04F" strokeOpacity="0.28" strokeWidth="1.4" />
            <circle cx="70" cy="40" r="2.6" fill="#C7E04F" />
          </g>
        </g>

        {/* Glowing Nucleus */}
        <g className="pa-nucleus-pulse">
          <circle cx="40" cy="40" r="9.5" fill="#C7E04F" fillOpacity="0.22" />
          <circle cx="40" cy="40" r="5.5" fill="#C7E04F" />
          <circle cx="38.5" cy="38.5" r="1.8" fill="#F5F6F0" fillOpacity="0.85" />
        </g>
      </svg>

      {showLabel ? (
        <span className="text-xs font-medium tracking-wide text-[#F5F6F0]/85">{label}</span>
      ) : (
        <span className="sr-only">{label}</span>
      )}
    </div>
  );
});
