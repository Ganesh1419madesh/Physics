import { memo } from 'react';
import type { LoaderSize } from './AtomicLoader';

const SIZE_MAP: Record<LoaderSize, number> = {
  sm: 28,
  md: 52,
  lg: 76,
  xl: 96,
};

export interface MolecularLoaderProps {
  size?: LoaderSize;
  label?: string;
  showLabel?: boolean;
  className?: string;
}

const OUTER_NODES = [
  { x: 40, y: 12 },
  { x: 64, y: 26 },
  { x: 64, y: 54 },
  { x: 40, y: 68 },
  { x: 16, y: 54 },
  { x: 16, y: 26 },
];

export const MolecularLoader = memo(function MolecularLoader({
  size = 'md',
  label = 'Loading molecular structure...',
  showLabel = false,
  className = '',
}: MolecularLoaderProps) {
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
        className="overflow-visible drop-shadow-[0_0_10px_rgba(199,224,79,0.25)]"
      >
        <g className="pa-orbit-slow">
          {/* Ring & spoke bonds */}
          {OUTER_NODES.map((node, index) => {
            const next = OUTER_NODES[(index + 1) % OUTER_NODES.length];
            return (
              <g key={`bond-${index}`}>
                <line
                  x1={node.x}
                  y1={node.y}
                  x2={next.x}
                  y2={next.y}
                  stroke="#C7E04F"
                  strokeOpacity="0.45"
                  strokeWidth="1.6"
                />
                <line
                  x1="40"
                  y1="40"
                  x2={node.x}
                  y2={node.y}
                  stroke="#C7E04F"
                  strokeOpacity="0.22"
                  strokeWidth="1.2"
                  strokeDasharray="2 3"
                />
              </g>
            );
          })}

          {/* Outer nodes */}
          {OUTER_NODES.map((node, index) => (
            <circle
              key={`node-${index}`}
              cx={node.x}
              cy={node.y}
              r={index % 2 === 0 ? 4 : 3.2}
              fill={index % 2 === 0 ? '#C7E04F' : '#F5F6F0'}
              fillOpacity={index % 2 === 0 ? 0.95 : 0.75}
            />
          ))}
        </g>

        {/* Central glowing atom */}
        <g className="pa-nucleus-pulse">
          <circle cx="40" cy="40" r="8" fill="#C7E04F" fillOpacity="0.22" />
          <circle cx="40" cy="40" r="4.5" fill="#C7E04F" />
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
