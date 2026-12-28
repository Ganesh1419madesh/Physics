import { memo } from 'react';
import { SkeletonBlock } from './SkeletonBase';

export const DashboardSkeleton = memo(function DashboardSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading student dashboard"
      className="mx-auto max-w-[1480px] space-y-6 px-4 py-6 sm:px-6 lg:px-8"
    >
      <span className="sr-only">Loading student dashboard...</span>

      {/* Hero Banner */}
      <div className="rounded-[24px] border border-[#C7E04F]/10 bg-[#090907]/90 p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="space-y-3">
            <SkeletonBlock className="h-4 w-36 rounded-full" />
            <SkeletonBlock className="h-8 w-64 sm:w-80" />
            <SkeletonBlock className="h-4 w-48 sm:w-72" />
          </div>
          <div className="flex items-center gap-4">
            <SkeletonBlock className="h-14 w-36 rounded-2xl" />
            <SkeletonBlock className="h-14 w-36 rounded-2xl" />
          </div>
        </div>
        <SkeletonBlock className="mt-5 h-2.5 w-full rounded-full" />
      </div>

      {/* 6 Stats Grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="rounded-[20px] border border-[#C7E04F]/10 bg-[#090907]/85 p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <SkeletonBlock className="h-3 w-16 rounded-md" />
              <SkeletonBlock className="h-5 w-5 rounded-lg" />
            </div>
            <SkeletonBlock className="h-7 w-20 rounded-lg" />
          </div>
        ))}
      </div>

      {/* Arena Cards + Missions Split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          <SkeletonBlock className="h-5 w-40 rounded-md" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="rounded-[20px] border border-[#C7E04F]/10 bg-[#090907]/85 p-5 space-y-3"
              >
                <SkeletonBlock className="h-9 w-9 rounded-xl" />
                <SkeletonBlock className="h-5 w-36 rounded-md" />
                <SkeletonBlock className="h-3.5 w-48 rounded-md" />
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-4 lg:col-span-4">
          <SkeletonBlock className="h-5 w-32 rounded-md" />
          <div className="rounded-[20px] border border-[#C7E04F]/10 bg-[#090907]/85 p-5 space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <SkeletonBlock key={i} className="h-14 w-full rounded-xl" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
});
