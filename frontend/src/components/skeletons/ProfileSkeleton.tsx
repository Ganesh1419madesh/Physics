import { memo } from 'react';
import { SkeletonBlock } from './SkeletonBase';

export const ProfileSkeleton = memo(function ProfileSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading profile and achievements"
      className="mx-auto max-w-[1380px] space-y-6 px-4 py-8 sm:px-6 lg:px-8"
    >
      <span className="sr-only">Loading profile...</span>

      {/* Profile Summary Header */}
      <div className="flex flex-col gap-4 rounded-[22px] border border-[#C7E04F]/10 bg-[#090907]/90 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <SkeletonBlock className="h-16 w-16 shrink-0 rounded-2xl" />
          <div className="space-y-2">
            <SkeletonBlock className="h-6 w-48 rounded-lg" />
            <SkeletonBlock className="h-3.5 w-32 rounded" />
          </div>
        </div>
        <div className="flex gap-3">
          <SkeletonBlock className="h-12 w-28 rounded-xl" />
          <SkeletonBlock className="h-12 w-28 rounded-xl" />
        </div>
      </div>

      {/* Achievement / Badge Grid */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="rounded-[16px] border border-[#C7E04F]/10 bg-[#090907]/90 p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <SkeletonBlock className="h-6 w-6 rounded-lg" />
              <SkeletonBlock className="h-3.5 w-16 rounded-full" />
            </div>
            <SkeletonBlock className="h-4 w-32 rounded" />
            <SkeletonBlock className="h-3 w-full rounded" />
          </div>
        ))}
      </div>
    </div>
  );
});
