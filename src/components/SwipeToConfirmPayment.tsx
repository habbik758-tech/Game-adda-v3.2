import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Check, ChevronRight, Loader2, Lock } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

interface SwipeToConfirmPaymentProps {
  ready: boolean;
  onSwipeSubmit: () => Promise<boolean>;
  onInvalidSwipe: () => void;
  onConfirmedFinish: () => void;
  idleLabel?: string;
  releaseLabel?: string;
  notReadyDragLabel?: string;
  verifyingLabel?: string;
  confirmedLabel?: string;
  readyHint?: string;
  notReadyHint?: string;
  confirmedHint?: string;
}

const TRACK_PADDING = 4;
const THUMB_SIZE = 48;
const COMPLETE_THRESHOLD = 0.74;
const FLICK_THRESHOLD = 0.54;
const FLICK_VELOCITY_PX_MS = 0.5;
const CONFIRM_HOLD_MS = 120;

export function SwipeToConfirmPayment({
  ready,
  onSwipeSubmit,
  onInvalidSwipe,
  onConfirmedFinish,
  idleLabel = 'Swipe to Confirm Payment',
  releaseLabel = 'Release to Confirm',
  notReadyDragLabel = 'Enter 12-Digit UTR First',
  verifyingLabel = 'Confirming Payment...',
  confirmedLabel = 'Payment Confirmed',
  readyHint = 'Right side swipe karein payment confirm karne ke liye',
  notReadyHint = 'Pehle upar 12-digit UTR number enter karein',
  confirmedHint = 'UTR verify request confirm ho gayi!',
}: SwipeToConfirmPaymentProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [maxDrag, setMaxDrag] = useState(240);
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [phase, setPhase] = useState<'idle' | 'verifying' | 'confirmed'>('idle');
  const [nudgeKey, setNudgeKey] = useState(0);

  const pointerIdRef = useRef<number | null>(null);
  const startClientXRef = useRef(0);
  const startDragXRef = useRef(0);
  const lastClientXRef = useRef(0);
  const lastTimeRef = useRef(0);
  const velocityRef = useRef(0);
  const crossedThresholdRef = useRef(false);
  const movedEnoughRef = useRef(false);
  const finishTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;

    const measure = () => {
      const width = el.getBoundingClientRect().width;
      setMaxDrag(Math.max(1, width - THUMB_SIZE - TRACK_PADDING * 2));
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    return () => {
      if (finishTimerRef.current !== null) {
        window.clearTimeout(finishTimerRef.current);
      }
    };
  }, []);

  const progress = maxDrag > 0 ? Math.min(1, Math.max(0, dragX / maxDrag)) : 0;
  const isReadyToRelease = progress >= COMPLETE_THRESHOLD;

  const runConfirmation = async () => {
    if (phase !== 'idle') return;
    if (!ready) {
      setDragX(0);
      setIsDragging(false);
      setNudgeKey((k) => k + 1);
      onInvalidSwipe();
      return;
    }

    setIsDragging(false);
    setDragX(maxDrag);
    setPhase('verifying');

    const ok = await onSwipeSubmit();
    if (!ok) {
      setPhase('idle');
      setDragX(0);
      return;
    }

    setPhase('confirmed');
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate([14, 30, 22]);
    }

    finishTimerRef.current = window.setTimeout(() => {
      finishTimerRef.current = null;
      onConfirmedFinish();
    }, CONFIRM_HOLD_MS);
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (phase !== 'idle') return;
    if (!ready) {
      onInvalidSwipe();
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    pointerIdRef.current = e.pointerId;
    startClientXRef.current = e.clientX;
    startDragXRef.current = dragX;
    lastClientXRef.current = e.clientX;
    lastTimeRef.current = performance.now();
    velocityRef.current = 0;
    crossedThresholdRef.current = false;
    movedEnoughRef.current = false;
    setIsDragging(true);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId || phase !== 'idle') return;
    const now = performance.now();
    const dt = Math.max(1, now - lastTimeRef.current);
    velocityRef.current = (e.clientX - lastClientXRef.current) / dt;
    lastClientXRef.current = e.clientX;
    lastTimeRef.current = now;

    const totalDelta = e.clientX - startClientXRef.current;
    if (Math.abs(totalDelta) > 6) {
      movedEnoughRef.current = true;
    }

    const nextX = Math.min(maxDrag, Math.max(0, startDragXRef.current + totalDelta));
    setDragX(nextX);

    const nextProgress = maxDrag > 0 ? nextX / maxDrag : 0;
    if (ready && nextProgress >= COMPLETE_THRESHOLD && !crossedThresholdRef.current) {
      crossedThresholdRef.current = true;
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(10);
      }
    } else if (nextProgress < COMPLETE_THRESHOLD - 0.08) {
      crossedThresholdRef.current = false;
    }
  };

  const finishDrag = (e: PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    pointerIdRef.current = null;
    setIsDragging(false);

    if (phase !== 'idle') return;

    const finalProgress = maxDrag > 0 ? dragX / maxDrag : 0;
    const fastFlick =
      finalProgress >= FLICK_THRESHOLD && velocityRef.current >= FLICK_VELOCITY_PX_MS;

    if (finalProgress >= COMPLETE_THRESHOLD || fastFlick) {
      void runConfirmation();
      return;
    }

    setDragX(0);
    if (!movedEnoughRef.current) {
      if (!ready) {
        onInvalidSwipe();
      } else {
        setNudgeKey((k) => k + 1);
      }
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (phase !== 'idle') return;
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') {
      e.preventDefault();
      void runConfirmation();
    }
  };

  const fillScale =
    phase !== 'idle'
      ? 1
      : maxDrag > 0
      ? Math.min(1, (dragX + THUMB_SIZE + TRACK_PADDING) / (maxDrag + THUMB_SIZE + TRACK_PADDING * 2))
      : 0;

  const baseLabelOpacity = phase !== 'idle' ? 0 : Math.max(0, 1 - progress * 2.1);
  const midLabelOpacity = phase !== 'idle' ? 0 : Math.min(1, Math.max(0, (progress - 0.3) * 2.2));

  return (
    <div className="space-y-1.5">
      <div
        ref={trackRef}
        role="button"
        tabIndex={0}
        aria-label={idleLabel}
        aria-disabled={!ready}
        aria-busy={phase === 'verifying'}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onKeyDown={handleKeyDown}
        className={`relative h-14 w-full rounded-2xl border overflow-hidden select-none touch-none transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-[#A855F7] focus-visible:outline-offset-2 ${
          phase === 'confirmed'
            ? 'bg-emerald-600/25 border-emerald-400/80 shadow-[0_0_32px_rgba(16,185,129,0.5)] cursor-default'
            : phase === 'verifying'
            ? 'bg-[#7E22CE]/30 border-[#C084FC]/70 shadow-[0_0_24px_rgba(147,51,234,0.4)] cursor-wait'
            : ready
            ? 'bg-[#07060B] border-[#A855F7]/65 shadow-[0_0_24px_rgba(147,51,234,0.32)] cursor-grab active:cursor-grabbing'
            : 'bg-[#07060B] border-[#261C3B] opacity-75 cursor-not-allowed'
        }`}
      >
        {/* Ambient Idle Specular Sheen when ready */}
        {ready && phase === 'idle' && !isDragging && (
          <span
            aria-hidden="true"
            className="swipe-rail-sheen pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-[#C084FC]/22 to-transparent"
          />
        )}

        {/* Compositor-Only Expanding Progress Fill */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 origin-left ${
            phase === 'confirmed'
              ? 'bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-500'
              : 'bg-gradient-to-r from-[#7E22CE] via-[#9333EA] to-[#A855F7]'
          }`}
          style={{
            transform: `scaleX(${fillScale})`,
            opacity: phase !== 'idle' ? 0.96 : ready ? Math.max(0.12, progress * 0.92) : 0,
            transition: isDragging
              ? 'none'
              : 'transform 280ms cubic-bezier(0.16, 1, 0.3, 1), opacity 200ms ease',
          }}
        />

        {/* Default Label + Animated Directional Chevrons */}
        <div
          className="pointer-events-none absolute inset-0 pl-[60px] pr-4 flex items-center justify-between gap-2"
          style={{
            opacity: baseLabelOpacity,
            transform: `translate3d(${dragX * 0.14}px, 0, 0)`,
            transition: isDragging
              ? 'none'
              : 'opacity 180ms ease, transform 280ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        >
          <span
            className={`text-sm font-extrabold tracking-tight truncate ${
              ready ? 'text-white' : 'text-[#A49EBD]'
            }`}
          >
            {idleLabel}
          </span>
          {ready && (
            <span
              className="inline-flex items-center shrink-0 text-[#C084FC]"
              aria-hidden="true"
            >
              <ChevronRight className="w-4 h-4 -mr-2 swipe-chevron-1" strokeWidth={2.75} />
              <ChevronRight className="w-4 h-4 -mr-2 swipe-chevron-2" strokeWidth={2.75} />
              <ChevronRight className="w-4 h-4 swipe-chevron-3" strokeWidth={2.75} />
            </span>
          )}
        </div>

        {/* Mid-Drag Release Prompt */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 pl-4 pr-[60px] flex items-center justify-center"
          style={{
            opacity: midLabelOpacity,
            transition: isDragging ? 'none' : 'opacity 180ms ease',
          }}
        >
          <span
            className={`text-xs sm:text-sm font-extrabold uppercase tracking-wider whitespace-nowrap ${
              isReadyToRelease ? 'text-white' : 'text-[#E9D5FF]'
            }`}
          >
            {ready
              ? isReadyToRelease
                ? releaseLabel
                : 'Keep sliding →'
              : notReadyDragLabel}
          </span>
        </div>

        {/* Post-Swipe Verifying & Confirmation Animation Overlay */}
        <AnimatePresence mode="wait">
          {phase === 'verifying' && (
            <motion.div
              key="verifying-label"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="pointer-events-none absolute inset-0 pr-14 flex items-center justify-center gap-2"
            >
              <Loader2 className="w-4 h-4 text-white animate-spin shrink-0" aria-hidden="true" />
              <span className="text-sm font-extrabold tracking-wide text-white whitespace-nowrap">
                {verifyingLabel}
              </span>
            </motion.div>
          )}

          {phase === 'confirmed' && (
            <motion.div
              key="confirmed-label"
              initial={{ opacity: 0, scale: 0.9, y: 4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="pointer-events-none absolute inset-0 pr-12 flex items-center justify-center gap-2"
            >
              <span className="text-sm font-extrabold uppercase tracking-wider text-white whitespace-nowrap">
                {confirmedLabel}
              </span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Draggable Thumb + Confirmation Shockwave Burst */}
        <div
          className="pointer-events-none absolute top-1 left-1 z-10 w-12 h-12"
          style={{
            transform: `translate3d(${phase !== 'idle' ? maxDrag : dragX}px, 0, 0)`,
            transition: isDragging ? 'none' : 'transform 280ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        >
          {/* Expanding Confirmation Pulse Ring */}
          {phase === 'confirmed' && (
            <span
              aria-hidden="true"
              className="confirm-ring-burst pointer-events-none absolute inset-0 rounded-xl border-2 border-emerald-200"
            />
          )}

          <div
            key={nudgeKey}
            className={`w-full h-full rounded-xl border flex items-center justify-center transition-colors duration-200 ${
              nudgeKey > 0 && !isDragging && phase === 'idle' ? 'swipe-thumb-nudge' : ''
            } ${
              phase === 'confirmed'
                ? 'bg-emerald-500 border-emerald-200/80 text-white shadow-[0_0_24px_rgba(16,185,129,0.85)]'
                : phase === 'verifying'
                ? 'bg-[#9333EA] border-[#E9D5FF]/60 text-white shadow-[0_0_20px_rgba(168,85,247,0.7)]'
                : ready
                ? isReadyToRelease
                  ? 'bg-gradient-to-br from-[#C084FC] via-[#A855F7] to-[#9333EA] border-white/65 text-white shadow-[0_0_26px_rgba(192,132,252,0.85)]'
                  : 'bg-gradient-to-br from-[#A855F7] to-[#7E22CE] border-white/35 text-white shadow-[0_0_18px_rgba(168,85,247,0.65)]'
                : 'bg-[#1D152C] border-[#32254D] text-[#A49EBD]'
            }`}
          >
            {phase === 'confirmed' ? (
              <Check
                className="w-6 h-6 confirm-check-pop"
                strokeWidth={3}
                aria-hidden="true"
              />
            ) : phase === 'verifying' ? (
              <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
            ) : ready ? (
              <ChevronRight className="w-6 h-6" strokeWidth={2.75} aria-hidden="true" />
            ) : (
              <Lock className="w-4 h-4" strokeWidth={2.5} aria-hidden="true" />
            )}
          </div>
        </div>
      </div>

      <p className="text-center text-[11px] font-medium text-[#A49EBD]">
        {phase === 'confirmed'
          ? confirmedHint
          : ready
          ? readyHint
          : notReadyHint}
      </p>
    </div>
  );
}
