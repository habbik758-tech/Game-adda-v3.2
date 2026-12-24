import { useEffect } from 'react';
import { motion } from 'motion/react';
import { CoinIcon } from './CoinIcon';

interface PaymentConfirmedOverlayProps {
  amount: number;
  title?: string;
  metaText?: string;
  subtitle?: string;
  payMethod?: 'GPay' | 'PhonePe' | 'FamPay';
  utr?: string;
  onDone: () => void;
}

const AUTO_CLOSE_MS = 1950;

export function PaymentConfirmedOverlay({
  amount,
  title = 'Payment Confirmed',
  metaText,
  subtitle = 'Verification ke liye submit ho gaya hai',
  payMethod,
  utr,
  onDone,
}: PaymentConfirmedOverlayProps) {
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
      aria-label={`${title} for ${amount} coins`}
      onPointerDown={onDone}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-0 z-[70] bg-[#050507] text-white flex flex-col items-center justify-center px-6 overflow-hidden select-none cursor-pointer"
    >
      {/* Zero-blur Radial Emerald Ambient Spotlight */}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0, scale: 0.72 }}
        animate={{ opacity: 1, scale: 1.08 }}
        transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(16,185,129,0.28)_0%,rgba(16,185,129,0.09)_36%,transparent_68%)] will-change-[transform,opacity]"
      />

      {/* Center Celebration Stack */}
      <div className="relative z-10 flex flex-col items-center text-center max-w-sm w-full">
        {/* Expanding Shockwave Rings + Animated Checkmark Medallion */}
        <div className="relative w-32 h-32 sm:w-36 sm:h-36 flex items-center justify-center mb-6">
          <motion.span
            aria-hidden="true"
            initial={{ scale: 0.68, opacity: 0.85 }}
            animate={{ scale: 2.15, opacity: 0 }}
            transition={{ duration: 0.95, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none absolute inset-3 rounded-full border-2 border-emerald-400/70 will-change-[transform,opacity]"
          />
          <motion.span
            aria-hidden="true"
            initial={{ scale: 0.72, opacity: 0.65 }}
            animate={{ scale: 2.6, opacity: 0 }}
            transition={{ duration: 1.15, delay: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none absolute inset-3 rounded-full border border-emerald-300/45 will-change-[transform,opacity]"
          />

          <motion.div
            initial={{ scale: 0.45, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{
              type: 'spring',
              stiffness: 320,
              damping: 22,
              mass: 0.85,
            }}
            className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-gradient-to-br from-emerald-400 via-emerald-500 to-teal-600 shadow-[0_0_48px_rgba(16,185,129,0.58)] border-2 border-emerald-200/70 flex items-center justify-center will-change-transform"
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
                  duration: 0.42,
                  delay: 0.16,
                  ease: [0.16, 1, 0.3, 1],
                }}
              />
            </svg>
          </motion.div>
        </div>

        {/* Title */}
        <motion.h2
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.32, delay: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className="font-[family-name:var(--font-display)] text-3xl sm:text-4xl font-extrabold tracking-tight text-white"
        >
          {title}
        </motion.h2>

        {/* Amount & Coins Summary */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.32, delay: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="mt-3 flex items-center justify-center gap-2.5 font-[family-name:var(--font-mono)] tabular-nums"
        >
          <span className="text-2xl sm:text-3xl font-extrabold text-white">
            ₹{amount.toLocaleString('en-IN')}
          </span>
          <span className="text-[#A49EBD]" aria-hidden="true">
            ·
          </span>
          <span className="inline-flex items-center gap-1.5 text-xl sm:text-2xl font-extrabold text-emerald-400">
            <CoinIcon className="w-6 h-6" />
            <span>{amount.toLocaleString('en-IN')}</span>
          </span>
        </motion.div>

        {/* Clean Unboxed Metadata */}
        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.32, delay: 0.38, ease: [0.16, 1, 0.3, 1] }}
          className="mt-3 text-xs sm:text-sm text-[#A49EBD] font-[family-name:var(--font-mono)] tabular-nums"
        >
          {metaText ?? (
            <>
              {payMethod} <span aria-hidden="true">·</span> UTR {utr}
            </>
          )}
        </motion.p>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3, delay: 0.46 }}
          className="mt-2 text-xs font-medium text-emerald-300/90"
        >
          {subtitle}
        </motion.p>

        {/* Slim Auto-Continue Progress Indicator */}
        <div className="mt-8 w-44 h-1 rounded-full bg-white/10 overflow-hidden">
          <motion.div
            aria-hidden="true"
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: AUTO_CLOSE_MS / 1000, ease: 'linear' }}
            className="h-full w-full origin-left bg-gradient-to-r from-emerald-500 via-emerald-300 to-white will-change-transform"
          />
        </div>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3, delay: 0.6 }}
          className="mt-3 text-[11px] font-medium text-[#A49EBD]/75"
        >
          Tap anywhere to continue
        </motion.p>
      </div>
    </motion.div>
  );
}
