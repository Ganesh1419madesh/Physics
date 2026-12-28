import { memo } from 'react';
import { AtomicLoader } from './loaders/AtomicLoader';

export interface NavigationTransitionOverlayProps {
  visible: boolean;
  destinationName: string;
  error?: string | null;
  onDismissError?: () => void;
}

export const NavigationTransitionOverlay = memo(function NavigationTransitionOverlay({
  visible,
  destinationName,
  error,
  onDismissError,
}: NavigationTransitionOverlayProps) {
  if (!visible && !error) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy={visible}
      className="pa-transition-overlay fixed inset-0 z-[90] flex items-center justify-center bg-[#090907]/85 px-4 backdrop-blur-md"
    >
      <div className="flex w-full max-w-xs flex-col items-center gap-4 rounded-2xl border border-[#C7E04F]/25 bg-[#16180D]/95 p-6 text-center shadow-[0_0_40px_rgba(199,224,79,0.14)]">
        {error ? (
          <>
            <p className="text-sm font-semibold text-red-300">Navigation interrupted</p>
            <p className="text-xs text-[#9CA3AF]">{error}</p>
            {onDismissError && (
              <button
                type="button"
                onClick={onDismissError}
                className="rounded-lg border border-[#C7E04F]/35 bg-[#C7E04F]/15 px-4 py-1.5 text-xs font-semibold text-[#C7E04F] hover:bg-[#C7E04F]/25"
              >
                Continue
              </button>
            )}
          </>
        ) : (
          <>
            <AtomicLoader size="lg" label={`Navigating to ${destinationName}`} />
            <div className="space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#C7E04F]/85">
                Entering Module
              </div>
              <div className="font-display text-base font-bold text-[#F5F6F0]">
                {destinationName}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
});
