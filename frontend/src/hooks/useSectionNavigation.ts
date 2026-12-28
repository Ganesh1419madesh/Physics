import { useCallback, useEffect, useRef, useState } from 'react';

export interface SectionNavigationOptions<TSection extends string> {
  initialSection: TSection;
  getLabel: (section: TSection, customTitle?: string) => string;
  onBeforeNavigate?: (section: TSection) => void;
  transitionDurationMs?: number;
  maxSafetyTimeoutMs?: number;
}

export function useSectionNavigation<TSection extends string>({
  initialSection,
  getLabel,
  onBeforeNavigate,
  transitionDurationMs = 260,
  maxSafetyTimeoutMs = 900,
}: SectionNavigationOptions<TSection>) {
  const [section, setSection] = useState<TSection>(initialSection);
  const [transitioning, setTransitioning] = useState(false);
  const [destinationName, setDestinationName] = useState('');
  const [navigationError, setNavigationError] = useState<string | null>(null);

  const sectionRef = useRef<TSection>(initialSection);
  const inFlightRef = useRef<TSection | null>(null);
  const transitionTimerRef = useRef<number | null>(null);
  const safetyTimerRef = useRef<number | null>(null);
  const getLabelRef = useRef(getLabel);
  const onBeforeNavigateRef = useRef(onBeforeNavigate);

  getLabelRef.current = getLabel;
  onBeforeNavigateRef.current = onBeforeNavigate;

  const clearTimers = useCallback(() => {
    if (transitionTimerRef.current !== null) {
      window.clearTimeout(transitionTimerRef.current);
      transitionTimerRef.current = null;
    }
    if (safetyTimerRef.current !== null) {
      window.clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
  }, []);

  const finishTransition = useCallback(() => {
    clearTimers();
    inFlightRef.current = null;
    setTransitioning(false);
  }, [clearTimers]);

  const performTransition = useCallback(
    (
      target: TSection,
      options?: {
        customTitle?: string;
        pushHistory?: boolean;
        skipOverlay?: boolean;
      }
    ) => {
      // Prevent duplicate navigation events to the same active or in-flight target
      if (target === sectionRef.current && inFlightRef.current === null && !options?.customTitle) {
        return;
      }
      if (inFlightRef.current === target) {
        return;
      }

      clearTimers();
      setNavigationError(null);

      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      const label = getLabelRef.current(target, options?.customTitle);
      const shouldShowOverlay = !options?.skipOverlay && !prefersReducedMotion;

      try {
        if (options?.pushHistory !== false && typeof window !== 'undefined' && window.history?.pushState) {
          const nextHash = `#${target}`;
          if (window.location.hash !== nextHash) {
            window.history.pushState({ section: target }, '', nextHash);
          }
        }

        if (!shouldShowOverlay) {
          onBeforeNavigateRef.current?.(target);
          sectionRef.current = target;
          setSection(target);
          inFlightRef.current = null;
          setTransitioning(false);
          return;
        }

        inFlightRef.current = target;
        setDestinationName(label);
        setTransitioning(true);

        // Navigate promptly without blocking; remove overlay once page settles
        transitionTimerRef.current = window.setTimeout(() => {
          try {
            onBeforeNavigateRef.current?.(target);
            sectionRef.current = target;
            setSection(target);
          } catch (err) {
            setNavigationError(err instanceof Error ? err.message : 'Unable to open destination.');
          } finally {
            window.requestAnimationFrame(() => {
              finishTransition();
            });
          }
        }, transitionDurationMs);

        // Hard safety timeout to guarantee no infinite loading state
        safetyTimerRef.current = window.setTimeout(() => {
          finishTransition();
        }, maxSafetyTimeoutMs);
      } catch (err) {
        clearTimers();
        inFlightRef.current = null;
        setTransitioning(false);
        setNavigationError(err instanceof Error ? err.message : 'Navigation failed.');
      }
    },
    [clearTimers, finishTransition, maxSafetyTimeoutMs, transitionDurationMs]
  );

  const navigateTo = useCallback(
    (target: TSection, options?: { customTitle?: string; skipOverlay?: boolean }) => {
      performTransition(target, { ...options, pushHistory: true });
    },
    [performTransition]
  );

  const setImmediateSection = useCallback(
    (target: TSection) => {
      clearTimers();
      inFlightRef.current = null;
      setTransitioning(false);
      setNavigationError(null);
      sectionRef.current = target;
      setSection(target);
      if (typeof window !== 'undefined' && window.history?.replaceState) {
        window.history.replaceState({ section: target }, '', `#${target}`);
      }
    },
    [clearTimers]
  );

  // Support browser back and forward navigation
  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      const stateSection = (event.state as { section?: TSection } | null)?.section;
      const hashSection = window.location.hash.replace(/^#/, '') as TSection;
      const next = stateSection || hashSection || initialSection;
      if (next && next !== sectionRef.current) {
        performTransition(next, { pushHistory: false });
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      clearTimers();
    };
  }, [clearTimers, initialSection, performTransition]);

  return {
    section,
    transitioning,
    destinationName,
    navigationError,
    clearNavigationError: () => setNavigationError(null),
    navigateTo,
    setImmediateSection,
  };
}
