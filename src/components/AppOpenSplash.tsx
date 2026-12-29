import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { BRAND_LOGO_SRC } from './BrandMark';

const AUTO_EXIT_MS = 1650;
const REOPEN_BACKGROUND_THRESHOLD_MS = 30_000;
const SILK_EASE = [0.16, 1, 0.3, 1] as const;
const CURTAIN_EASE = [0.76, 0, 0.24, 1] as const;

export function AppOpenSplash() {
  const prefersReduced = useReducedMotion();
  const [visible, setVisible] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      return true;
    }
  });
  const [ready, setReady] = useState(false);
  const [runId, setRunId] = useState(1);
  const [logoFailed, setLogoFailed] = useState(false);
  const hiddenAtRef = useRef<number | null>(null);
  const dismissedRef = useRef(false);

  const dismiss = useCallback(() => {
    if (dismissedRef.current) return;
    dismissedRef.current = true;
    setVisible(false);
  }, []);

  // Pre-decode the emblem so animation starts smoothly with zero mid-frame image pop
  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    let rafId = 0;

    const markReady = () => {
      if (cancelled) return;
      rafId = window.requestAnimationFrame(() => {
        if (!cancelled) setReady(true);
      });
    };

    const img = new Image();
    img.src = BRAND_LOGO_SRC;
    const timeoutId = window.setTimeout(markReady, 140);

    if (typeof img.decode === 'function') {
      img
        .decode()
        .then(markReady)
        .catch(markReady);
    } else {
      markReady();
    }

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [visible, runId]);

  // Auto-exit timer and keyboard skip once the sequence begins
  useEffect(() => {
    if (!visible || !ready) return;
    dismissedRef.current = false;

    const timer = window.setTimeout(dismiss, AUTO_EXIT_MS);
    const onKeyDown = () => dismiss();
    window.addEventListener('keydown', onKeyDown, { once: true });

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [visible, ready, runId, dismiss]);

  // Smooth replay when returning to an installed app after sitting in background (>30s)
  useEffect(() => {
    const onVisibilityChange = () => {
      if (prefersReduced) return;
      if (document.visibilityState === 'hidden') {
        hiddenAtRef.current = Date.now();
      } else if (document.visibilityState === 'visible' && hiddenAtRef.current !== null) {
        const awayMs = Date.now() - hiddenAtRef.current;
        hiddenAtRef.current = null;
        if (awayMs >= REOPEN_BACKGROUND_THRESHOLD_MS) {
          dismissedRef.current = false;
          setLogoFailed(false);
          setReady(false);
          setRunId((n) => n + 1);
          setVisible(true);
        }
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [prefersReduced]);

  if (prefersReduced) return null;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key={`gamer-adda-splash-${runId}`}
          onPointerDown={dismiss}
          role="presentation"
          aria-label="Gamer Adda opening animation — tap to skip"
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-hidden cursor-pointer select-none touch-manipulation"
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={{
            opacity: 1,
            pointerEvents: 'none',
            transition: { duration: 0.64 },
          }}
        >
          {/* Seamless Obsidian Split Curtains (compositor transform only, +2px overlap prevents seam flash) */}
          <motion.div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-[calc(50%+2px)] bg-[#050507] will-change-transform transform-gpu"
            initial={{ y: '0%' }}
            animate={{ y: '0%' }}
            exit={{
              y: '-102%',
              transition: { duration: 0.52, delay: 0.12, ease: CURTAIN_EASE },
            }}
          />
          <motion.div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-[calc(50%+2px)] bg-[#050507] will-change-transform transform-gpu"
            initial={{ y: '0%' }}
            animate={{ y: '0%' }}
            exit={{
              y: '102%',
              transition: { duration: 0.52, delay: 0.12, ease: CURTAIN_EASE },
            }}
          />

          {/* Subtle Center Ambient Violet Aura (opacity + scale only, zero CSS blur filter) */}
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(147,51,234,0.26)_0%,rgba(147,51,234,0.07)_30%,transparent_60%)]"
            initial={{ opacity: 0, scale: 0.88 }}
            animate={ready ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.88 }}
            exit={{
              opacity: 0,
              scale: 1.06,
              transition: { duration: 0.22, ease: [0.4, 0, 1, 1] },
            }}
            transition={{ duration: 0.72, ease: SILK_EASE }}
          />

          {/* Center Hairline Seam Flare on Exit */}
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-px bg-gradient-to-r from-transparent via-[#C084FC]/85 to-transparent"
            initial={{ opacity: 0, scaleX: 0.1 }}
            animate={{ opacity: 0, scaleX: 0.1 }}
            exit={{
              opacity: [0, 0.9, 0],
              scaleX: [0.15, 1, 1.08],
              transition: { duration: 0.34, ease: SILK_EASE },
            }}
          />

          {/* Center Emblem + Wordmark Stage */}
          <motion.div
            className="relative z-10 flex flex-col items-center gap-5 px-6 will-change-[transform,opacity] transform-gpu"
            initial={{ opacity: 1, scale: 1 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{
              opacity: 0,
              scale: 0.94,
              y: -6,
              transition: { duration: 0.2, ease: [0.4, 0, 1, 1] },
            }}
          >
            {/* Emblem Assembly */}
            <div className="relative flex items-center justify-center w-36 h-36 sm:w-40 sm:h-40">
              {/* Soft Expanding Halo Pulse (single smooth pass) */}
              <motion.div
                aria-hidden="true"
                className="pointer-events-none absolute inset-4 rounded-3xl bg-[#A855F7]/25"
                initial={{ scale: 0.85, opacity: 0 }}
                animate={
                  ready
                    ? { scale: [0.88, 1.32], opacity: [0, 0.42, 0] }
                    : { scale: 0.85, opacity: 0 }
                }
                transition={{ duration: 0.95, delay: 0.16, ease: SILK_EASE }}
              />

              {/* Single Precision Rotating Arc */}
              <motion.svg
                aria-hidden="true"
                viewBox="0 0 144 144"
                className="pointer-events-none absolute inset-0 w-full h-full transform-gpu"
                initial={{ opacity: 0, rotate: -70, scale: 0.9 }}
                animate={
                  ready
                    ? { opacity: 0.95, rotate: 110, scale: 1 }
                    : { opacity: 0, rotate: -70, scale: 0.9 }
                }
                transition={{ duration: 1.55, ease: SILK_EASE }}
              >
                <defs>
                  <linearGradient id="ga-arc-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#E9D5FF" stopOpacity="0.9" />
                    <stop offset="55%" stopColor="#A855F7" stopOpacity="0.7" />
                    <stop offset="100%" stopColor="#9333EA" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <circle
                  cx="72"
                  cy="72"
                  r="66"
                  fill="none"
                  stroke="#261C3B"
                  strokeWidth="1"
                  strokeOpacity="0.75"
                />
                <circle
                  cx="72"
                  cy="72"
                  r="66"
                  fill="none"
                  stroke="url(#ga-arc-grad)"
                  strokeWidth="2"
                  strokeDasharray="130 290"
                  strokeLinecap="round"
                />
              </motion.svg>

              {/* Hero Logo Card with Contained Specular Sheen */}
              <motion.div
                aria-hidden="true"
                className="relative w-24 h-24 sm:w-[108px] sm:h-[108px] rounded-[22px] overflow-hidden bg-black border border-[#A855F7]/60 shadow-[0_12px_40px_rgba(147,51,234,0.34)] flex items-center justify-center transform-gpu"
                initial={{ scale: 0.82, opacity: 0 }}
                animate={
                  ready
                    ? { scale: 1, opacity: 1 }
                    : { scale: 0.82, opacity: 0 }
                }
                transition={{ duration: 0.56, ease: SILK_EASE }}
              >
                {logoFailed ? (
                  <span className="font-[family-name:var(--font-display)] text-4xl font-extrabold text-[#C084FC]">
                    GA
                  </span>
                ) : (
                  <img
                    src={BRAND_LOGO_SRC}
                    alt="Gamer Adda"
                    loading="eager"
                    decoding="async"
                    fetchPriority="high"
                    referrerPolicy="no-referrer"
                    onError={() => setLogoFailed(true)}
                    className="w-full h-full object-contain bg-black"
                  />
                )}

                {/* Contained Metallic Light Sheen (GPU-cheap, clipped inside logo frame) */}
                <motion.div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 w-10 bg-gradient-to-r from-transparent via-white/25 to-transparent -skew-x-[24deg]"
                  initial={{ x: '-160%' }}
                  animate={ready ? { x: '360%' } : { x: '-160%' }}
                  transition={{ duration: 0.72, delay: 0.34, ease: [0.25, 1, 0.5, 1] }}
                />
              </motion.div>
            </div>

            {/* Wordmark & Progress Beam */}
            <div className="flex flex-col items-center gap-2.5">
              <div className="overflow-hidden px-1">
                <div className="flex items-baseline gap-2.5 font-[family-name:var(--font-display)] text-4xl sm:text-5xl font-extrabold italic tracking-wider uppercase leading-none">
                  <motion.span
                    className="text-white inline-block transform-gpu"
                    initial={{ y: '108%', opacity: 0 }}
                    animate={
                      ready ? { y: '0%', opacity: 1 } : { y: '108%', opacity: 0 }
                    }
                    transition={{ duration: 0.48, delay: 0.16, ease: SILK_EASE }}
                  >
                    GAMER
                  </motion.span>
                  <motion.span
                    className="text-[#C084FC] inline-block transform-gpu"
                    initial={{ y: '108%', opacity: 0 }}
                    animate={
                      ready ? { y: '0%', opacity: 1 } : { y: '108%', opacity: 0 }
                    }
                    transition={{ duration: 0.48, delay: 0.24, ease: SILK_EASE }}
                  >
                    ADDA
                  </motion.span>
                </div>
              </div>

              {/* Center-Outward Energy Line */}
              <div className="w-40 sm:w-48 h-[2px] rounded-full bg-[#261C3B]/80 overflow-hidden">
                <motion.div
                  aria-hidden="true"
                  className="h-full w-full origin-left bg-gradient-to-r from-[#9333EA] via-[#C084FC] to-[#F3E8FF] transform-gpu"
                  initial={{ scaleX: 0 }}
                  animate={ready ? { scaleX: 1 } : { scaleX: 0 }}
                  transition={{ duration: 1.32, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
                />
              </div>

              <motion.p
                className="text-[11px] font-semibold tracking-[0.22em] uppercase text-[#A49EBD]"
                initial={{ opacity: 0, y: 6 }}
                animate={ready ? { opacity: 1, y: 0 } : { opacity: 0, y: 6 }}
                transition={{ duration: 0.42, delay: 0.34, ease: SILK_EASE }}
              >
                Tournament Arena
              </motion.p>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
