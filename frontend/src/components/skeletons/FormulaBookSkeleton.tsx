import { memo } from 'react';
import { SkeletonBlock } from './SkeletonBase';

export const FormulaBookSkeleton = memo(function FormulaBookSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading formula book"
      className="mx-auto max-w-[1480px] space-y-6 px-4 py-8 sm:px-6 lg:px-8"
    >
      <span className="sr-only">Loading formula book...</span>

      {/* Header + Filter bar */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-2">
          <SkeletonBlock className="h-3.5 w-28 rounded" />
          <SkeletonBlock className="h-7 w-56 rounded-lg" />
        </div>
        <div className="flex gap-2">
          <SkeletonBlock className="h-10 w-20 rounded-xl" />
          <SkeletonBlock className="h-10 w-24 rounded-xl" />
          <SkeletonBlock className="h-10 w-24 rounded-xl" />
        </div>
      </div>

      {/* Formula Cards Grid */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="min-h-[240px] rounded-[16px] border border-[#C7E04F]/10 bg-[#090907]/90 p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#C7E04F]/10 pb-3">
              <SkeletonBlock className="h-5 w-16 rounded-full" />
              <SkeletonBlock className="h-3.5 w-24 rounded" />
            </div>
            <SkeletonBlock className="h-12 w-full rounded-xl" />
            <div className="space-y-2">
              <SkeletonBlock className="h-3.5 w-full rounded" />
              <SkeletonBlock className="h-3.5 w-3/4 rounded" />
            </div>
            <SkeletonBlock className="h-9 w-full rounded-lg" />
          </div>
        ))}
      </div>
    </div>
  );
});
