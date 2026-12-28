import { memo } from 'react';
import { SkeletonBlock } from './SkeletonBase';

export const LeaderboardSkeleton = memo(function LeaderboardSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading leaderboard standings"
      className="divide-y divide-[#C7E04F]/10"
    >
      <span className="sr-only">Loading leaderboard standings...</span>

      {/* Table Header */}
      <div className="grid grid-cols-12 gap-3 px-4 py-3.5">
        <SkeletonBlock className="col-span-1 h-3.5 w-10 rounded" />
        <SkeletonBlock className="col-span-5 h-3.5 w-32 rounded" />
        <SkeletonBlock className="col-span-2 h-3.5 w-16 rounded" />
        <SkeletonBlock className="col-span-2 h-3.5 w-16 rounded" />
        <SkeletonBlock className="col-span-2 h-3.5 w-16 rounded" />
      </div>

      {/* Table Rows */}
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="grid grid-cols-12 items-center gap-3 px-4 py-3.5">
          <div className="col-span-1">
            <SkeletonBlock className="h-7 w-7 rounded-lg" />
          </div>
          <div className="col-span-5 flex items-center gap-3">
            <SkeletonBlock className="h-8 w-8 shrink-0 rounded-full" />
            <div className="space-y-1.5 flex-1">
              <SkeletonBlock className="h-3.5 w-32 sm:w-44 rounded" />
              <SkeletonBlock className="h-2.5 w-20 rounded" />
            </div>
          </div>
          <div className="col-span-2">
            <SkeletonBlock className="h-4 w-16 rounded" />
          </div>
          <div className="col-span-2">
            <SkeletonBlock className="h-4 w-12 rounded" />
          </div>
          <div className="col-span-2">
            <SkeletonBlock className="h-4 w-12 rounded" />
          </div>
        </div>
      ))}
    </div>
  );
});
