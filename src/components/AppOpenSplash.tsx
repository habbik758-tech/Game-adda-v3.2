import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BRAND_LOGO_SRC } from './BrandMark';

const AUTO_EXIT_MS = 2600;
const REOPEN_BACKGROUND_THRESHOLD_MS = 30_000;

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export function AppOpenSplash() {
  const [visible, setVisible] = useState<boolean>(() => !prefersReducedMotion());
  const [runId, setRunId] = useState(1);
  const [logoFailed, setLogoFailed] = useState(false);
  const hiddenAtRef = useRef<number | null>(null);

  const dismiss = useCallback(() => {
    setVisible(false);
  }, []);

  // Auto-exit timer and keyboard skip on every launch/reopen
  useEffect(() => {
    if (!visible) return;
    const timer = window.setTimeout(() => {
      setVisible(false);
    }, AUTO_EXIT_MS);

    const onKeyDown = () => dismiss();
    window.addEventListener('keydown', onKeyDown, { once: true });

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [visible, runId, dismiss]);

  // Replay animation when an installed app is reopened after sitting in the background (>30s)
  // Short switches (e.g. GPay/PhonePe/WhatsApp) return directly without interrupting the user.
  useEffect(() => {
    const onVisibilityChange = () => {
      if (prefersReducedMotion()) return;
      if (document.visibilityState === 'hidden') {
        hiddenAtRef.current = Date.now();
      } else if (document.visibilityState === 'visible' && hiddenAtRef.current !== null) {
        const awayMs = Date.now() - hiddenAtRef.current;
        hiddenAtRef.current = null;
        if (awayMs >= REOPEN_BACKGROUND_THRESHOLD_MS) {
          setLogoFailed(false);
          setRunId((n) => n + 1);
          setVisible(true);
        }
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key={`gamer-adda-splash-${runId}`}
          onPointerDown={dismiss}
          role="presentation"
          aria-label="Gamer Adda opening animation — tap to skip"
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-hidden cursor-pointer select-none pointer-events-auto"
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={{
            opacity: 1,
            pointerEvents: 'none',
            transition: { duration: 0.56 },
          }}
        >
          {/* Seamless Split Curtain Panels (pure GPU transform, +2px overlap prevents seam flash) */}
          <motion.div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-[calc(50%+2px)] bg-[#050507] will-change-transform"
            initial={{ y: '0%' }}
            animate={{ y: '0%' }}
            exit={{
              y: '-102%',
              transition: { duration: 0.48, delay: 0.08, ease: [0.76, 0, 0.24, 1] },
            }}
          />
          <motion.div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-[calc(50%+2px)] bg-[#050507] will-change-transform"
            initial={{ y: '0%' }}
            animate={{ y: '0%' }}
            exit={{
              y: '102%',
              transition: { duration: 0.48, delay: 0.08, ease: [0.76, 0, 0.24, 1] },
            }}
          />

          {/* Zero-Filter Radial Purple Glow (eliminates heavy CSS blur glitch on exit) */}
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(147,51,234,0.28)_0%,rgba(147,51,234,0.08)_34%,transparent_66%)] will-change-[transform,opacity]"
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{
              opacity: 0,
              scale: 1.08,
              transition: { duration: 0.2, ease: [0.4, 0, 1, 1] },
            }}
            transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
          />

          {/* Diagonal Light Sweep */}
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 w-36 bg-gradient-to-r from-transparent via-[#C084FC]/15 to-transparent skew-x-[-22deg] will-change-transform"
            initial={{ x: '-65vw', opacity: 0 }}
            animate={{ x: '65vw', opacity: [0, 1, 0] }}
            exit={{ opacity: 0, transition: { duration: 0.1 } }}
            transition={{ duration: 1.15, delay: 0.35, ease: [0.22, 1, 0.36, 1] }}
          />

          {/* Center Emblem + Wordmark (pure transform + opacity exit, no blur filter) */}
          <motion.div
            className="relative z-10 flex flex-col items-center gap-5 px-6 will-change-[transform,opacity]"
            initial={{ opacity: 1, scale: 1 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{
              scale: 0.96,
              opacity: 0,
              transition: { duration: 0.18, ease: [0.4, 0, 1, 1] },
            }}
          >
            <div className="relative flex items-center justify-center w-32 h-32 sm:w-36 sm:h-36">
              {/* Expanding Shockwave Ring */}
              <motion.div
                aria-hidden="true"
                className="absolute inset-2 rounded-full border border-[#C084FC]/65 will-change-[transform,opacity]"
                initial={{ scale: 0.74, opacity: 0 }}
                animate={{ scale: [0.74, 1.44, 1.68], opacity: [0, 0.6, 0] }}
                transition={{ duration: 1.1, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
              />

              {/* Outer Tactical Rotating Arc */}
              <motion.svg
                aria-hidden="true"
                viewBox="0 0 140 140"
                className="absolute inset-0 w-full h-full will-change-transform"
                initial={{ opacity: 0, rotate: -60, scale: 0.84 }}
                animate={{ opacity: 1, rotate: 165, scale: 1 }}
                transition={{ duration: 2.35, ease: [0.16, 1, 0.3, 1] }}
              >
                <circle
                  cx="70"
                  cy="70"
                  r="64"
                  fill="none"
                  stroke="#A855F7"
                  strokeWidth="1.5"
                  strokeOpacity="0.55"
                  strokeDasharray="110 75"
                  strokeLinecap="round"
                />
              </motion.svg>

              {/* Counter-Rotating Inner Arc */}
              <motion.svg
                aria-hidden="true"
                viewBox="0 0 140 140"
                className="absolute inset-2 w-[calc(100%-16px)] h-[calc(100%-16px)] will-change-transform"
                initial={{ opacity: 0, rotate: 45, scale: 0.88 }}
                animate={{ opacity: 0.9, rotate: -140, scale: 1 }}
                transition={{ duration: 2.25, ease: [0.16, 1, 0.3, 1] }}
              >
                <circle
                  cx="70"
                  cy="70"
                  r="60"
                  fill="none"
                  stroke="#E9D5FF"
                  strokeWidth="1"
                  strokeOpacity="0.45"
                  strokeDasharray="48 90"
                  strokeLinecap="round"
                />
              </motion.svg>

              {/* Emblem */}
              <motion.div
                aria-hidden="true"
                className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden bg-black border border-[#A855F7]/70 shadow-[0_0_32px_rgba(168,85,247,0.4)] flex items-center justify-center will-change-transform"
                initial={{ scale: 0.62, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{
                  type: 'spring',
                  stiffness: 280,
                  damping: 22,
                  mass: 0.8,
                }}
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
                    decoding="sync"
                    fetchPriority="high"
                    referrerPolicy="no-referrer"
                    onError={() => setLogoFailed(true)}
                    className="w-full h-full object-cover bg-black"
                  />
                )}
              </motion.div>
            </div>

            {/* Wordmark Reveal */}
            <div className="flex flex-col items-center gap-2.5">
              <div className="overflow-hidden px-2">
                <div className="flex items-baseline gap-2.5 font-[family-name:var(--font-display)] text-4xl sm:text-5xl font-extrabold italic tracking-wider uppercase leading-none">
                  <motion.span
                    className="text-white inline-block will-change-transform"
                    initial={{ y: '115%', opacity: 0 }}
                    animate={{ y: '0%', opacity: 1 }}
                    transition={{
                      duration: 0.5,
                      delay: 0.25,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                  >
                    GAMER
                  </motion.span>
                  <motion.span
                    className="text-[#C084FC] inline-block will-change-transform"
                    initial={{ y: '115%', opacity: 0 }}
                    animate={{ y: '0%', opacity: 1 }}
                    transition={{
                      duration: 0.5,
                      delay: 0.38,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                  >
                    ADDA
                  </motion.span>
                </div>
              </div>

              {/* Expanding Energy Line */}
              <div className="w-44 sm:w-52 h-[2px] rounded-full bg-[#261C3B] overflow-hidden">
                <motion.div
                  aria-hidden="true"
                  className="h-full w-full origin-left bg-gradient-to-r from-[#9333EA] via-[#C084FC] to-white will-change-transform"
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{
                    duration: 1.9,
                    delay: 0.2,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                />
              </div>

              <motion.p
                className="text-xs font-medium tracking-[0.22em] uppercase text-[#A49EBD]"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.42, delay: 0.55, ease: [0.16, 1, 0.3, 1] }}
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
