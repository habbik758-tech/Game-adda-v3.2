import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Copy,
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
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [utr, setUtr] = useState('');
  const [utrErr, setUtrErr] = useState('');

  const txRef = useMemo(
    () => `GA${Date.now().toString().slice(-6)}${amount}`,
    [amount]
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
    return () => window.clearInterval(timer);
  }, []);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard.writeText(MERCHANT_UPI);
      setCopiedUpi(true);
      window.setTimeout(() => setCopiedUpi(false), 2000);
    } catch {
      // Clipboard may be restricted
    }
  };

  const isUtrReady = /^\d{12}$/.test(utr);

  const handleInvalidSwipe = () => {
    setUtrErr('12 digit ka sahi UTR / Reference number likhein.');
  };

  const handleSwipeSubmit = async (): Promise<boolean> => {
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
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      className="space-y-4"
    >
      {/* Top Row: Back & Live Timer */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[36px] px-2 -ml-2 inline-flex items-center gap-1.5 text-xs font-bold text-[#C084FC] hover:text-white transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Edit Amount</span>
        </button>

        <div className="inline-flex items-center gap-1.5 text-xs font-[family-name:var(--font-mono)] font-bold tabular-nums text-[#D8B4FE]">
          <Clock className="w-3.5 h-3.5 text-[#A855F7]" aria-hidden="true" />
          <span>
            {mins}:{secs}
          </span>
        </div>
      </div>

      {/* Cyber-Vault QR Showcase */}
      <div className="relative rounded-3xl bg-[#07060B] border border-[#A855F7]/50 p-5 flex flex-col items-center text-center gap-4 overflow-hidden shadow-[0_0_36px_rgba(147,51,234,0.22)]">
        {/* Ambient Purple Glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-12 left-1/2 -translate-x-1/2 w-52 h-28 rounded-full bg-[#9333EA]/25 blur-2xl"
        />

        {/* Payment App & Amount Header */}
        <div className="relative space-y-1">
          <p className="text-xs font-semibold text-[#C084FC] tracking-wide uppercase">
            Scan &amp; Pay with {payMethod}
          </p>
          <div className="flex items-center justify-center gap-2 font-[family-name:var(--font-mono)] tabular-nums">
            <span className="text-2xl font-extrabold text-white">
              ₹{amount.toLocaleString('en-IN')}
            </span>
            <span className="text-sm text-[#A49EBD]" aria-hidden="true">
              →
            </span>
            <span className="inline-flex items-center gap-1.5 text-lg font-extrabold text-[#C084FC]">
              <CoinIcon className="w-5 h-5" />
              <span>{amount.toLocaleString('en-IN')}</span>
            </span>
          </div>
        </div>

        {/* Target Brackets + Stylized QR Frame */}
        <div className="relative p-3">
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
          <div className="relative w-48 h-48 sm:w-52 sm:h-52 bg-white rounded-2xl p-3 overflow-hidden shadow-[0_0_28px_rgba(168,85,247,0.38)]">
            <svg
              viewBox={`0 0 ${qrMatrix.size} ${qrMatrix.size}`}
              className="w-full h-full"
              role="img"
              aria-label={`UPI QR code to pay ₹${amount} via ${payMethod}`}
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
              <div className="w-11 h-11 rounded-full bg-black border-2 border-[#A855F7] p-1 shadow-[0_0_16px_rgba(147,51,234,0.6)] flex items-center justify-center">
                <CoinIcon className="w-8 h-8" />
              </div>
            </div>

            {/* Animated Neon Purple Scanner Laser */}
            <motion.div
              aria-hidden="true"
              initial={{ y: 0 }}
              animate={{ y: [0, 172, 0] }}
              transition={{
                duration: 2.6,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
              className="pointer-events-none absolute left-2 right-2 top-3 h-0.5 bg-gradient-to-r from-transparent via-[#A855F7] to-transparent shadow-[0_0_12px_#A855F7]"
            />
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
            className="w-full min-h-[46px] appearance-none bg-[#07060B] focus:bg-[#07060B] text-sm font-bold text-white caret-[#C084FC] selection:bg-[#9333EA]/40 selection:text-white placeholder:text-[#A49EBD]/75 placeholder:font-[family-name:var(--font-sans)] placeholder:font-medium placeholder:tracking-normal font-[family-name:var(--font-mono)] tracking-wider tabular-nums focus:outline-none focus-visible:outline-none"
          />
          {isUtrReady && (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
          )}
        </div>
      </div>

      {utrErr && (
        <p
          role="alert"
          className="text-xs font-semibold text-[#F0ABFC] bg-[#9333EA]/15 border border-[#A855F7]/45 rounded-xl px-3.5 py-2.5"
        >
          {utrErr}
        </p>
      )}

      {/* Swipe-to-Confirm Payment CTA */}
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
    </motion.div>
  );
}
