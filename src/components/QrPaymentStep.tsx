import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { motion } from 'motion/react';
import QRCode from 'qrcode';
import { CoinIcon } from './CoinIcon';
import { SwipeToConfirmPayment } from './SwipeToConfirmPayment';

interface QrPaymentStepProps {
  amount: number;
  payMethod: 'GPay' | 'PhonePe' | 'FamPay';
  onBack: () => void;
  onConfirmPaid: (utr: string) => Promise<{ ok: boolean; err?: string }>;
  onConfirmedDone: (utr: string) => void;
}

const MERCHANT_UPI = 'gameradda@upi';

function isFinderCell(row: number, col: number, size: number): boolean {
  const inTopLeft = row < 7 && col < 7;
  const inTopRight = row < 7 && col >= size - 7;
  const inBottomLeft = row >= size - 7 && col < 7;
  return inTopLeft || inTopRight || inBottomLeft;
}

export function QrPaymentStep({
  amount,
  payMethod,
  onBack,
  onConfirmPaid,
  onConfirmedDone,
}: QrPaymentStepProps) {
  const [secondsLeft, setSecondsLeft] = useState(300);
  const [qrNonce, setQrNonce] = useState(0);
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [copyErr, setCopyErr] = useState('');
  const [utr, setUtr] = useState('');
  const [utrErr, setUtrErr] = useState('');
  const [qrState, setQrState] = useState<'hidden' | 'loading' | 'revealed'>('hidden');
  const revealTimerRef = useRef<number | null>(null);
  const isExpired = secondsLeft <= 0;

  const txRef = useMemo(
    () => `GA${Date.now().toString().slice(-6)}${amount}${qrNonce > 0 ? `R${qrNonce}` : ''}`,
    [amount, qrNonce]
  );

  const upiUri = useMemo(
    () =>
      `upi://pay?pa=${MERCHANT_UPI}&pn=Gamer%20Adda&am=${amount}&cu=INR&tn=${encodeURIComponent(
        `Add ${amount} Coins via ${payMethod} (${txRef})`
      )}`,
    [amount, payMethod, txRef]
  );

  const qrMatrix = useMemo(() => {
    const qr = QRCode.create(upiUri, { errorCorrectionLevel: 'H' });
    const size = qr.modules.size;
    const cells: { row: number; col: number }[] = [];
    const center = (size - 1) / 2;
    const cutoutRadius = size * 0.145;

    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) {
        if (!qr.modules.get(r, c)) continue;
        if (isFinderCell(r, c, size)) continue;

        const dist = Math.hypot(r - center, c - center);
        if (dist < cutoutRadius) continue;

        cells.push({ row: r, col: c });
      }
    }

    return { size, cells };
  }, [upiUri]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => {
      window.clearInterval(timer);
      if (revealTimerRef.current !== null) {
        window.clearTimeout(revealTimerRef.current);
      }
    };
  }, []);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  const handleCopyUpi = async () => {
    setCopyErr('');
    try {
      await navigator.clipboard.writeText(MERCHANT_UPI);
      setCopiedUpi(true);
      window.setTimeout(() => setCopiedUpi(false), 2000);
    } catch {
      setCopyErr('Copy blocked — UPI ID ko long-press karke copy karein.');
    }
  };

  const handleRevealQr = () => {
    if (qrState !== 'hidden' || isExpired) return;
    setQrState('loading');
    revealTimerRef.current = window.setTimeout(() => {
      revealTimerRef.current = null;
      setQrState('revealed');
    }, 3000);
  };

  const handleRefreshQr = () => {
    if (revealTimerRef.current !== null) {
      window.clearTimeout(revealTimerRef.current);
      revealTimerRef.current = null;
    }
    setSecondsLeft(300);
    setQrNonce((n) => n + 1);
    setQrState('hidden');
    setUtrErr('');
  };

  const isUtrReady = !isExpired && /^\d{12}$/.test(utr);

  const handleInvalidSwipe = () => {
    if (isExpired) {
      setUtrErr('QR session expire ho gaya hai. Pehle Refresh QR dabayein.');
      return;
    }
    setUtrErr('12 digit ka sahi UTR / Reference number likhein.');
  };

  const handleSwipeSubmit = async (): Promise<boolean> => {
    if (isExpired) {
      setUtrErr('QR session expire ho gaya hai. Pehle Refresh QR dabayein.');
      return false;
    }
    if (!/^\d{12}$/.test(utr)) {
      setUtrErr('12 digit ka sahi UTR / Reference number likhein.');
      return false;
    }
    const res = await onConfirmPaid(utr);
    if (!res.ok) {
      setUtrErr(res.err || 'UTR submit nahi ho paya.');
      return false;
    }
    setUtrErr('');
    return true;
  };

  const finderCoords = [
    { x: 0, y: 0 },
    { x: qrMatrix.size - 7, y: 0 },
    { x: 0, y: qrMatrix.size - 7 },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      role="dialog"
      aria-modal="true"
      aria-label={`Scan and pay ₹${amount} via ${payMethod}`}
      className="fixed inset-0 z-50 isolate bg-[#050507] text-white flex flex-col"
    >
      {/* Sticky Top App Bar */}
      <header className="sticky top-0 z-20 h-14 bg-[#050507]/98 md:bg-[#050507]/95 md:backdrop-blur-md border-b border-[#261C3B] shrink-0">
        <div className="max-w-lg mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onBack}
              aria-label="Edit coin amount"
              className="min-h-[40px] min-w-[40px] -ml-2 inline-flex items-center justify-center rounded-lg text-white hover:text-[#C084FC] transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
            <h2 className="font-[family-name:var(--font-display)] text-lg sm:text-xl font-extrabold tracking-wide uppercase truncate text-white">
              Scan &amp; Pay
            </h2>
          </div>

          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0D0B14] border border-[#261C3B] text-xs font-[family-name:var(--font-mono)] font-bold tabular-nums text-[#D8B4FE] shrink-0">
            <Clock className="w-3.5 h-3.5 text-[#A855F7]" aria-hidden="true" />
            <span>
              {mins}:{secs}
            </span>
          </div>
        </div>
      </header>

      {/* Neon Purple Strip Banner */}
      <div className="bg-[#9333EA] text-white border-b border-[#A855F7]/60 shadow-[0_4px_24px_rgba(147,51,234,0.35)] shrink-0">
        <div className="max-w-lg mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-4">
          <span className="text-sm font-bold tracking-wide">
            Scan QR to Pay
          </span>
          <span className="inline-flex items-center gap-1.5 font-[family-name:var(--font-mono)] text-xs font-bold tabular-nums text-white">
            <CoinIcon className="w-4 h-4" />
            <span>{amount.toLocaleString('en-IN')} Coins (₹{amount.toLocaleString('en-IN')})</span>
          </span>
        </div>
      </div>

      {/* Scrollable QR & UTR Content */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-lg mx-auto w-full px-4 sm:px-6 py-5 sm:py-7 space-y-5">
          {/* Cyber-Vault QR Showcase */}
          <div className="relative rounded-3xl bg-[#07060B] border border-[#A855F7]/50 p-5 sm:p-6 flex flex-col items-center text-center gap-4 overflow-hidden shadow-[0_0_36px_rgba(147,51,234,0.22)]">
            {/* Ambient Purple Glow */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-12 left-1/2 -translate-x-1/2 w-56 h-28 rounded-full bg-[#9333EA]/25 blur-2xl"
            />

            {/* Amount Header */}
            <div className="relative space-y-1">
              <p className="text-xs font-semibold text-[#C084FC] tracking-wide uppercase">
                Amount Payable
              </p>
              <div className="flex items-center justify-center gap-2.5 font-[family-name:var(--font-mono)] tabular-nums">
                <span className="text-3xl font-extrabold text-white">
                  ₹{amount.toLocaleString('en-IN')}
                </span>
                <span className="text-sm text-[#A49EBD]" aria-hidden="true">
                  →
                </span>
                <span className="inline-flex items-center gap-1.5 text-xl font-extrabold text-[#C084FC]">
                  <CoinIcon className="w-5 h-5" />
                  <span>{amount.toLocaleString('en-IN')}</span>
                </span>
              </div>
            </div>

            {/* Target Brackets + Stylized QR Frame */}
            <div className="relative p-3.5">
              {/* 4 Neon Purple Corner Brackets */}
              <span
                aria-hidden="true"
                className="absolute top-0 left-0 w-5 h-5 border-t-2 border-l-2 border-[#A855F7] rounded-tl-xl"
              />
              <span
                aria-hidden="true"
                className="absolute top-0 right-0 w-5 h-5 border-t-2 border-r-2 border-[#A855F7] rounded-tr-xl"
              />
              <span
                aria-hidden="true"
                className="absolute bottom-0 left-0 w-5 h-5 border-b-2 border-l-2 border-[#A855F7] rounded-bl-xl"
              />
              <span
                aria-hidden="true"
                className="absolute bottom-0 right-0 w-5 h-5 border-b-2 border-r-2 border-[#A855F7] rounded-br-xl"
              />

              {/* White High-Contrast QR Surface */}
              <div className="relative isolate w-52 h-52 sm:w-56 sm:h-56 bg-white rounded-2xl p-3 overflow-hidden shadow-[0_0_28px_rgba(168,85,247,0.38)]">
                <div
                  className={`relative w-full h-full transition-[filter,transform,opacity] duration-300 ${
                    qrState === 'revealed'
                      ? 'blur-none scale-100 opacity-100'
                      : 'blur-md scale-[1.03] opacity-80 select-none pointer-events-none'
                  }`}
                >
                  <svg
                    viewBox={`0 0 ${qrMatrix.size} ${qrMatrix.size}`}
                    className="w-full h-full"
                    role="img"
                    aria-label={
                      qrState === 'revealed'
                        ? `UPI QR code to pay ₹${amount}`
                        : 'Blurred UPI QR code'
                    }
                    aria-hidden={qrState !== 'revealed'}
                  >
                    {/* Stylized Finder Eyes */}
                    {finderCoords.map((pos, idx) => (
                      <g key={idx}>
                        <rect
                          x={pos.x + 0.5}
                          y={pos.y + 0.5}
                          width={6}
                          height={6}
                          rx={1.5}
                          fill="none"
                          stroke="#050507"
                          strokeWidth={1}
                        />
                        <rect
                          x={pos.x + 2}
                          y={pos.y + 2}
                          width={3}
                          height={3}
                          rx={0.85}
                          fill="#9333EA"
                        />
                      </g>
                    ))}

                    {/* Rounded QR Data Modules */}
                    {qrMatrix.cells.map(({ row, col }) => (
                      <rect
                        key={`${row}-${col}`}
                        x={col + 0.08}
                        y={row + 0.08}
                        width={0.84}
                        height={0.84}
                        rx={0.28}
                        fill="#050507"
                      />
                    ))}
                  </svg>

                  {/* Center Gamer Adda Coin Emblem */}
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="w-12 h-12 rounded-full bg-black border-2 border-[#A855F7] p-1 shadow-[0_0_16px_rgba(147,51,234,0.6)] flex items-center justify-center">
                      <CoinIcon className="w-8 h-8" />
                    </div>
                  </div>
                </div>

                {/* Animated Neon Purple Scanner Laser (active once revealed) */}
                {qrState === 'revealed' && (
                  <motion.div
                    aria-hidden="true"
                    initial={{ y: 0 }}
                    animate={{ y: [0, 184, 0] }}
                    transition={{
                      duration: 2.6,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    }}
                    className="pointer-events-none absolute left-2 right-2 top-3 h-0.5 will-change-transform bg-gradient-to-r from-transparent via-[#A855F7] to-transparent shadow-[0_0_12px_#A855F7]"
                  />
                )}

                {/* Blur + Tap-to-Show QR Overlay */}
                {qrState === 'hidden' && (
                  <button
                    type="button"
                    disabled={isExpired}
                    onClick={handleRevealQr}
                    aria-label="Show QR code"
                    className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-1.5 bg-[#050507]/60 backdrop-blur-sm text-white transition-colors hover:bg-[#050507]/50 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <span className="text-sm font-extrabold tracking-wide text-white">
                      {isExpired ? 'QR Expired' : 'Show QR'}
                    </span>
                    {!isExpired && (
                      <span className="text-[11px] font-medium text-[#D8B4FE]">
                        Tap to reveal
                      </span>
                    )}
                  </button>
                )}

                {/* 3-Second Loading Overlay */}
                {qrState === 'loading' && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-[#050507]/72 backdrop-blur-sm text-white px-6"
                  >
                    <Loader2 className="w-9 h-9 text-[#C084FC] animate-spin" aria-hidden="true" />
                    <span className="text-xs font-extrabold tracking-wide uppercase text-white">
                      Loading QR...
                    </span>
                    <div className="w-full h-1.5 rounded-full bg-white/15 overflow-hidden">
                      <motion.div
                        initial={{ width: '0%' }}
                        animate={{ width: '100%' }}
                        transition={{ duration: 3, ease: 'linear' }}
                        className="h-full rounded-full bg-[#A855F7]"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Copyable Merchant UPI ID */}
            <div className="w-full flex items-center justify-between gap-3 rounded-xl bg-[#0D0B14] border border-[#261C3B] px-3.5 py-2.5 text-xs">
              <div className="text-left min-w-0">
                <span className="block text-[10px] text-[#A49EBD]">Gamer Adda UPI ID</span>
                <span className="font-[family-name:var(--font-mono)] font-bold text-white select-all">
                  {MERCHANT_UPI}
                </span>
              </div>
              <button
                type="button"
                onClick={handleCopyUpi}
                className="min-h-[34px] px-2.5 rounded-lg border border-[#261C3B] hover:border-[#A855F7]/70 text-xs font-semibold text-[#C084FC] hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
              >
                {copiedUpi ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
            {copyErr && (
              <p role="alert" className="text-[11px] font-semibold text-[#F0ABFC]">
                {copyErr}
              </p>
            )}
            {isExpired && (
              <div className="w-full rounded-xl bg-rose-500/10 border border-rose-500/40 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs text-rose-200">
                <span>QR expired. Naya QR banayein.</span>
                <button
                  type="button"
                  onClick={handleRefreshQr}
                  className="px-3 py-1 rounded-lg bg-[#9333EA] hover:bg-[#A855F7] text-white font-bold cursor-pointer whitespace-nowrap"
                >
                  Refresh QR
                </button>
              </div>
            )}
          </div>

          {/* 12-Digit UTR / Reference Number Input */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="deposit-utr" className="font-semibold text-[#A49EBD]">
                12-Digit UTR / Ref No.
              </label>
              <span
                className={`font-[family-name:var(--font-mono)] text-[11px] tabular-nums transition-colors ${
                  isUtrReady ? 'text-emerald-400 font-bold' : 'text-[#A49EBD]'
                }`}
              >
                {utr.length}/12
              </span>
            </div>

            <div
              className={`flex items-center gap-2 bg-[#07060B] border rounded-xl px-3.5 transition-colors ${
                isUtrReady
                  ? 'border-emerald-500/55 focus-within:border-emerald-400'
                  : 'border-[#261C3B] focus-within:border-[#A855F7]'
              }`}
            >
              <input
                id="deposit-utr"
                name="utr-reference-number"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                maxLength={12}
                value={utr}
                onChange={(e) => {
                  setUtr(e.target.value.replace(/\D/g, '').slice(0, 12));
                  if (utrErr) setUtrErr('');
                }}
                placeholder="Paste or enter 12-digit UTR"
                className="w-full min-h-[48px] appearance-none bg-[#07060B] focus:bg-[#07060B] text-sm font-bold text-white caret-[#C084FC] selection:bg-[#9333EA]/40 selection:text-white placeholder:text-[#A49EBD]/75 placeholder:font-[family-name:var(--font-sans)] placeholder:font-medium placeholder:tracking-normal font-[family-name:var(--font-mono)] tracking-wider tabular-nums focus:outline-none focus-visible:outline-none"
              />
              {isUtrReady && (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
              )}
            </div>
          </div>

          {/* Payment Rules */}
          <section
            aria-labelledby="payment-rules-heading"
            className="rounded-2xl bg-[#07060B] border border-[#261C3B] p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#1A1328]">
              <h3
                id="payment-rules-heading"
                className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#C084FC]"
              >
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Payment Rules</span>
              </h3>
              <span className="font-[family-name:var(--font-mono)] text-[10px] font-bold text-[#A49EBD] tabular-nums">
                5–15 MIN
              </span>
            </div>

            <ol className="space-y-2.5 text-xs text-[#A49EBD] leading-relaxed">
              <li className="flex items-start gap-2.5">
                <span className="font-[family-name:var(--font-mono)] text-[10px] font-bold text-[#C084FC] tabular-nums pt-0.5 shrink-0">
                  01
                </span>
                <span>
                  Sirf exact{' '}
                  <span className="font-[family-name:var(--font-mono)] font-bold text-white tabular-nums">
                    ₹{amount.toLocaleString('en-IN')}
                  </span>{' '}
                  hi pay karein. Kam ya zyada amount bhejne par verification delay hoga.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="font-[family-name:var(--font-mono)] text-[10px] font-bold text-[#C084FC] tabular-nums pt-0.5 shrink-0">
                  02
                </span>
                <span>
                  Payment app se sahi{' '}
                  <span className="font-semibold text-white">12-digit UTR / Ref No.</span>{' '}
                  daalein aur receipt screenshot safe rakhein.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="font-[family-name:var(--font-mono)] text-[10px] font-bold text-[#C084FC] tabular-nums pt-0.5 shrink-0">
                  03
                </span>
                <span>
                  UTR verify hone par <span className="font-semibold text-white">5–15 min</span> me Coins add honge. Agar{' '}
                  <span className="font-semibold text-white">1 hour</span> me na aayein to{' '}
                  <span className="font-bold text-[#C084FC]">+20 Bonus Coins</span> milenge.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="font-[family-name:var(--font-mono)] text-[10px] font-bold text-[#C084FC] tabular-nums pt-0.5 shrink-0">
                  04
                </span>
                <span>
                  Galat ya duplicate UTR dene par request reject hogi. Koi issue ho to{' '}
                  <span className="font-semibold text-white">Support</span> me screenshot bhejein.
                </span>
              </li>
            </ol>
          </section>
        </div>
      </div>

      {/* Sticky Bottom Swipe-to-Confirm Bar */}
      <footer className="sticky bottom-0 z-20 bg-[#050507]/98 md:bg-[#050507]/95 md:backdrop-blur-md border-t border-[#261C3B] px-4 py-3.5 shrink-0">
        <div className="max-w-lg mx-auto space-y-2.5">
          {utrErr && (
            <p
              role="alert"
              className="text-xs font-semibold text-[#F0ABFC] bg-[#9333EA]/15 border border-[#A855F7]/45 rounded-xl px-3.5 py-2.5"
            >
              {utrErr}
            </p>
          )}

          <SwipeToConfirmPayment
            ready={isUtrReady}
            onSwipeSubmit={handleSwipeSubmit}
            onInvalidSwipe={handleInvalidSwipe}
            onConfirmedFinish={() => onConfirmedDone(utr)}
          />

          <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#A49EBD] text-center">
            <ShieldCheck className="w-3.5 h-3.5 text-[#C084FC] shrink-0" aria-hidden="true" />
            <span>Request Admin Panel me jayegi — UTR verify hone ke baad Coins add honge</span>
          </div>
        </div>
      </footer>
    </motion.div>
  );
}
