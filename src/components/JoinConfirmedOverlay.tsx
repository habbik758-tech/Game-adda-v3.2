import { useEffect } from 'react';
import { motion } from 'motion/react';
import { CoinIcon } from './CoinIcon';
import { formatMatchTime } from '../data/tournaments';
import type { TournamentMatch } from '../types';

interface JoinConfirmedOverlayProps {
  match: TournamentMatch;
  position: number;
  onDone: () => void;
}

const AUTO_CLOSE_MS = 2100;

export function JoinConfirmedOverlay({
  match,
  position,
  onDone,
}: JoinConfirmedOverlayProps) {
  useEffect(() => {
    const timer = window.setTimeout(onDone, AUTO_CLOSE_MS);
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onDone();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', handleKey);
    };
  }, [onDone]);

  return (
    <motion.div
      role="status"
      aria-live="assertive"
      aria-label={`Match joined at Position ${position} for ${match.title}`}
      onPointerDown={onDone}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-0 z-[70] bg-[#050507] text-white flex flex-col items-center justify-center px-6 overflow-hidden select-none cursor-pointer"
    >
      {/* Zero-blur Radial Neon Purple Ambient Spotlight */}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0, scale: 0.72 }}
        animate={{ opacity: 1, scale: 1.08 }}
        transition={{ duration: 0.68, ease: [0.16, 1, 0.3, 1] }}
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(168,85,247,0.32)_0%,rgba(147,51,234,0.11)_36%,transparent_68%)] will-change-[transform,opacity]"
      />

      {/* Center Confirmation Stack */}
      <div className="relative z-10 flex flex-col items-center text-center max-w-sm w-full">
        {/* Expanding Shockwave Rings + Animated Checkmark Medallion */}
        <div className="relative w-32 h-32 sm:w-36 sm:h-36 flex items-center justify-center mb-5">
          <motion.span
            aria-hidden="true"
            initial={{ scale: 0.65, opacity: 0.9 }}
            animate={{ scale: 2.2, opacity: 0 }}
            transition={{ duration: 0.92, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none absolute inset-3 rounded-full border-2 border-[#A855F7]/80 will-change-[transform,opacity]"
          />
          <motion.span
            aria-hidden="true"
            initial={{ scale: 0.72, opacity: 0.65 }}
            animate={{ scale: 2.65, opacity: 0 }}
            transition={{ duration: 1.15, delay: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none absolute inset-3 rounded-full border border-[#D8B4FE]/50 will-change-[transform,opacity]"
          />

          <motion.div
            initial={{ scale: 0.42, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{
              type: 'spring',
              stiffness: 340,
              damping: 22,
              mass: 0.82,
            }}
            className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-gradient-to-br from-[#C084FC] via-[#9333EA] to-[#6B21A8] shadow-[0_0_52px_rgba(168,85,247,0.62)] border-2 border-[#E9D5FF]/75 flex items-center justify-center will-change-transform"
          >
            <svg
              viewBox="0 0 52 52"
              className="w-12 h-12 sm:w-14 sm:h-14"
              fill="none"
              aria-hidden="true"
            >
              <motion.path
                d="M14 27.5L22.5 36L38.5 18"
                stroke="#FFFFFF"
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{
                  duration: 0.4,
                  delay: 0.14,
                  ease: [0.16, 1, 0.3, 1],
                }}
              />
            </svg>
          </motion.div>
        </div>

        {/* Slot Locked Kicker */}
        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, delay: 0.16, ease: [0.16, 1, 0.3, 1] }}
          className="font-[family-name:var(--font-mono)] text-xs font-extrabold uppercase tracking-[0.22em] text-[#D8B4FE] tabular-nums"
        >
          SLOT #{position} LOCKED
        </motion.p>

        {/* Title */}
        <motion.h2
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className="mt-1.5 font-[family-name:var(--font-display)] text-3xl sm:text-4xl font-extrabold tracking-tight text-white"
        >
          Match Joined!
        </motion.h2>

        {/* Position & Entry Fee Summary */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="mt-3 flex items-center justify-center gap-2.5 font-[family-name:var(--font-mono)] tabular-nums"
        >
          <span className="text-xl sm:text-2xl font-extrabold text-white">
            Position #{position}
          </span>
          <span className="text-[#A49EBD]" aria-hidden="true">
            ·
          </span>
          <span className="inline-flex items-center gap-1.5 text-lg sm:text-xl font-extrabold text-[#C084FC]">
            <CoinIcon className="w-5 h-5" />
            <span>{match.coins.toLocaleString('en-IN')}</span>
          </span>
        </motion.div>

        {/* Match Details */}
        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.37, ease: [0.16, 1, 0.3, 1] }}
          className="mt-3 text-xs sm:text-sm text-[#A49EBD] font-[family-name:var(--font-mono)] tabular-nums"
        >
          {match.mode} · {match.title} · {match.map}
        </motion.p>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.28, delay: 0.44 }}
          className="mt-1.5 text-xs font-medium text-[#D8B4FE]/90"
        >
          {formatMatchTime(match.at)} · Room ID My Matches me milega
        </motion.p>

        {/* Slim Auto-Continue Progress Indicator */}
        <div className="mt-8 w-44 h-1 rounded-full bg-white/10 overflow-hidden">
          <motion.div
            aria-hidden="true"
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: AUTO_CLOSE_MS / 1000, ease: 'linear' }}
            className="h-full w-full origin-left bg-gradient-to-r from-[#9333EA] via-[#C084FC] to-white will-change-transform"
          />
        </div>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3, delay: 0.56 }}
          className="mt-3 text-[11px] font-medium text-[#A49EBD]/75"
        >
          Tap anywhere to continue
        </motion.p>
      </div>
    </motion.div>
  );
}
