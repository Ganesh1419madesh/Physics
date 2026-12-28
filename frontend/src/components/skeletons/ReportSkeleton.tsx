import { memo } from 'react';
import { SkeletonBlock } from './SkeletonBase';

export const ReportSkeleton = memo(function ReportSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading analytics report"
      className="space-y-6"
    >
      <span className="sr-only">Loading analytics report...</span>

      {/* Two Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#C7E04F]/10 bg-[#090907]/90 p-5 space-y-4">
          <SkeletonBlock className="h-4 w-40 rounded" />
          <SkeletonBlock className="h-56 w-full rounded-xl" />
        </div>
        <div className="rounded-2xl border border-[#C7E04F]/10 bg-[#090907]/90 p-5 space-y-4">
          <SkeletonBlock className="h-4 w-40 rounded" />
          <SkeletonBlock className="h-56 w-full rounded-xl" />
        </div>
      </div>

      {/* Report Table Rows */}
      <div className="rounded-2xl border border-[#C7E04F]/10 bg-[#090907]/90 p-4 space-y-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="grid grid-cols-12 items-center gap-3 py-2">
            <SkeletonBlock className="col-span-3 h-4 rounded" />
            <SkeletonBlock className="col-span-3 h-4 rounded" />
            <SkeletonBlock className="col-span-2 h-4 rounded" />
            <SkeletonBlock className="col-span-2 h-4 rounded" />
            <SkeletonBlock className="col-span-2 h-4 rounded" />
          </div>
        ))}
      </div>
    </div>
  );
});
