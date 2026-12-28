import { memo } from 'react';
import { SkeletonBlock } from './SkeletonBase';

export const QuizSkeleton = memo(function QuizSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading quiz challenge"
      className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6"
    >
      <span className="sr-only">Loading quiz challenge...</span>

      {/* Top progress & timer bar */}
      <div className="flex items-center justify-between gap-4 rounded-2xl border border-[#C7E04F]/10 bg-[#090907]/90 p-4">
        <SkeletonBlock className="h-5 w-28 rounded-md" />
        <SkeletonBlock className="h-2.5 flex-1 max-w-md rounded-full" />
        <SkeletonBlock className="h-8 w-20 rounded-xl" />
      </div>

      {/* Question Card */}
      <div className="rounded-2xl border border-[#C7E04F]/10 bg-[#090907]/90 p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between">
          <SkeletonBlock className="h-5 w-24 rounded-full" />
          <SkeletonBlock className="h-5 w-32 rounded-full" />
        </div>

        <div className="space-y-2.5">
          <SkeletonBlock className="h-6 w-full rounded-lg" />
          <SkeletonBlock className="h-6 w-4/5 rounded-lg" />
        </div>

        {/* 4 Option Buttons */}
        <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <SkeletonBlock key={i} className="h-14 w-full rounded-xl" />
          ))}
        </div>

        {/* Action footer */}
        <div className="flex items-center justify-between pt-2">
          <SkeletonBlock className="h-10 w-28 rounded-xl" />
          <SkeletonBlock className="h-10 w-36 rounded-xl" />
        </div>
      </div>
    </div>
  );
});
