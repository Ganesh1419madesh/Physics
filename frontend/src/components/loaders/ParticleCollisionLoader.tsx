import { memo } from 'react';
import type { LoaderSize } from './AtomicLoader';

const SIZE_MAP: Record<LoaderSize, number> = {
  sm: 36,
  md: 64,
  lg: 88,
  xl: 112,
};

export interface ParticleCollisionLoaderProps {
  size?: LoaderSize;
  label?: string;
  showLabel?: boolean;
  className?: string;
}

export const ParticleCollisionLoader = memo(function ParticleCollisionLoader({
  size = 'md',
  label = 'Colliding particles...',
  showLabel = false,
  className = '',
}: ParticleCollisionLoaderProps) {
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
        height={px * 0.72}
        viewBox="0 0 96 68"
        fill="none"
        aria-hidden="true"
        className="overflow-visible drop-shadow-[0_0_12px_rgba(199,224,79,0.28)]"
      >
        {/* Collider Beam Axis */}
        <line x1="8" y1="34" x2="88" y2="34" stroke="#C7E04F" strokeOpacity="0.16" strokeWidth="1" strokeDasharray="3 3" />

        {/* Collision Shockwave */}
        <circle
          cx="48"
          cy="34"
          r="14"
          stroke="#C7E04F"
          strokeWidth="2"
          fill="#C7E04F"
          fillOpacity="0.15"
          className="pa-collision-flash"
        />

        {/* Incoming Left & Right Particles */}
        <circle cx="48" cy="34" r="4.5" fill="#C7E04F" className="pa-collide-left" />
        <circle cx="48" cy="34" r="4.5" fill="#F5F6F0" className="pa-collide-right" />

        {/* Explosion Scatter Particles */}
        <circle cx="48" cy="34" r="2.2" fill="#C7E04F" className="pa-scatter-ne" />
        <circle cx="48" cy="34" r="2.2" fill="#E4F298" className="pa-scatter-nw" />
        <circle cx="48" cy="34" r="2.2" fill="#E4F298" className="pa-scatter-se" />
        <circle cx="48" cy="34" r="2.2" fill="#C7E04F" className="pa-scatter-sw" />
      </svg>

      {showLabel ? (
        <span className="text-xs font-medium tracking-wide text-[#F5F6F0]/85">{label}</span>
      ) : (
        <span className="sr-only">{label}</span>
      )}
    </div>
  );
});
