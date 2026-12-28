import { memo, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, RefreshCw } from 'lucide-react';

const AI_MESSAGES = [
  'Analyzing your request...',
  'Understanding physics concepts...',
  'Generating questions...',
  'Preparing your challenge...',
];

export interface AILoaderProps {
  status?: 'loading' | 'success' | 'error';
  progress?: number;
  message?: string;
  successMessage?: string;
  errorMessage?: string;
  onRetry?: () => void;
  compact?: boolean;
  className?: string;
}

export const AILoader = memo(function AILoader({
  status = 'loading',
  progress,
  message,
  successMessage = 'AI response ready.',
  errorMessage = 'AI request could not be completed.',
  onRetry,
  compact = false,
  className = '',
}: AILoaderProps) {
  const [msgIndex, setMsgIndex] = useState(0);

  useEffect(() => {
    if (status !== 'loading' || message) return;
    const interval = window.setInterval(() => {
      setMsgIndex((prev) => (prev + 1) % AI_MESSAGES.length);
    }, 2400);
    return () => window.clearInterval(interval);
  }, [status, message]);

  const hasProgress = typeof progress === 'number' && Number.isFinite(progress);
  const clampedProgress = hasProgress ? Math.max(0, Math.min(100, Math.round(progress))) : null;
  const activeText =
    status === 'error'
      ? errorMessage
      : status === 'success'
      ? successMessage
      : message || AI_MESSAGES[msgIndex];

  if (status === 'error') {
    return (
      <div
        role="alert"
        className={`flex items-center justify-between gap-3 rounded-2xl border border-red-500/35 bg-[#090907]/95 px-4 py-3 text-xs text-red-200 shadow-lg ${className}`}
      >
        <div className="flex items-center gap-2.5">
          <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
          <span>{activeText}</span>
        </div>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-red-400/30 bg-red-500/15 px-3 py-1.5 text-[11px] font-semibold text-red-100 hover:bg-red-500/25"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        )}
      </div>
    );
  }

  if (status === 'success') {
    return (
      <div
        role="status"
        aria-live="polite"
        className={`flex items-center gap-2.5 rounded-2xl border border-[#C7E04F]/35 bg-[#16180D]/90 px-4 py-3 text-xs font-medium text-[#F5F6F0] ${className}`}
      >
        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#C7E04F]" />
        <span>{activeText}</span>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className={`flex ${compact ? 'flex-row items-center gap-3 px-4 py-2.5' : 'flex-col items-center justify-center gap-4 px-6 py-6'} rounded-2xl border border-[#C7E04F]/25 bg-[#090907]/95 text-center shadow-[0_0_28px_rgba(199,224,79,0.1)] ${className}`}
    >
      {/* Pulsating Core + Orbiting Particles */}
      <div className="relative flex h-14 w-14 shrink-0 items-center justify-center" aria-hidden="true">
        <svg width="56" height="56" viewBox="0 0 64 64" fill="none" className="overflow-visible">
          <g className="pa-orbit-cw">
            <circle cx="32" cy="32" r="26" stroke="#C7E04F" strokeOpacity="0.28" strokeWidth="1.2" strokeDasharray="4 4" />
            <circle cx="58" cy="32" r="2.6" fill="#C7E04F" />
            <circle cx="6" cy="32" r="2.2" fill="#E4F298" />
          </g>
          <g className="pa-orbit-ccw">
            <circle cx="32" cy="32" r="18" stroke="#C7E04F" strokeOpacity="0.2" strokeWidth="1" />
            <circle cx="32" cy="14" r="2.2" fill="#F5F6F0" />
          </g>
          <g className="pa-nucleus-pulse">
            <circle cx="32" cy="32" r="11" fill="#C7E04F" fillOpacity="0.2" />
            <circle cx="32" cy="32" r="6" fill="#C7E04F" />
          </g>
        </svg>
      </div>

      {/* Waveform + Rotating Status */}
      <div className={`flex flex-col ${compact ? 'items-start text-left' : 'items-center text-center'} gap-2`}>
        <div className="flex h-4 items-end gap-1" aria-hidden="true">
          {[0, 120, 240, 360, 480].map((delay) => (
            <span
              key={delay}
              style={{ animationDelay: `${delay}ms` }}
              className="pa-ai-wave-bar h-3.5 w-1 rounded-full bg-[#C7E04F]"
            />
          ))}
        </div>

        <p className="text-xs font-semibold tracking-wide text-[#F5F6F0]">
          {activeText}
          {clampedProgress !== null && (
            <span className="ml-2 font-mono text-[#C7E04F]">{clampedProgress}%</span>
          )}
        </p>

        {clampedProgress !== null && (
          <div className="h-1.5 w-44 overflow-hidden rounded-full bg-[#16180D]">
            <div
              className="h-full rounded-full bg-[#C7E04F] transition-[width] duration-300"
              style={{ width: `${clampedProgress}%` }}
            />
          </div>
        )}
      </div>
    </div>
  );
});
