import { memo } from 'react';

export interface SkeletonBlockProps {
  className?: string;
}

export const SkeletonBlock = memo(function SkeletonBlock({ className = '' }: SkeletonBlockProps) {
  return <div aria-hidden="true" className={`pa-skeleton-surface rounded-xl ${className}`} />;
});
