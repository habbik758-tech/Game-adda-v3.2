import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Bug,
  Check,
  Clock,
  ExternalLink,
  Gift,
  Loader2,
  ShieldCheck,
  Smartphone,
  Trophy,
  Wallet,
  X,
} from 'lucide-react';
import {
  formatMatchTime,
  getMatchPrizeDetails,
  TOURNAMENT_RULES,
} from '../data/tournaments';
import type { ActiveModal, TournamentMatch, UserProfile } from '../types';
import { BrandMark } from './BrandMark';
import { CoinIcon } from './CoinIcon';
import { JoinConfirmedOverlay } from './JoinConfirmedOverlay';
import { PaymentConfirmedOverlay } from './PaymentConfirmedOverlay';
import { QrPaymentStep } from './QrPaymentStep';
import { SwipeToConfirmPayment } from './SwipeToConfirmPayment';

interface ActionSheetModalProps {
  modal: ActiveModal;
  user: UserProfile;
  coins: number;
  depositCoins: number;
  winningCoins: number;
  supportWhatsapp: string;
  bookedSeats?: Record<string, number[]>;
  getFilledSlots: (match: TournamentMatch) => number;
  onClose: () => void;
  onOpenAddCoins: () => void;
  onJoinMatch: (match: TournamentMatch, position?: number) => Promise<{ ok: boolean; err?: string }>;
  onSubmitDeposit: (
    coinsAmount: number,
    payMethod: 'GPay' | 'PhonePe' | 'FamPay',
    utr: string
  ) => Promise<{ ok: boolean; err?: string }>;
  onRedeemCoins: (amt: string, via: string, upi: string) => Promise<string | null>;
  onSubmitBugReport: (
    category: string,
    details: string
  ) => Promise<{ ok: boolean; reportId?: string; err?: string }>;
  onSaveProfile: (
    ign: string,
    uid: string,
    gameName: string,
    wa: string,
    phone: string
  ) => Promise<string | null>;
}

function getTakenPositions(
  match: TournamentMatch,
  serverBooked: number[] = []
): Set<number> {
  const total = Math.max(1, match.slots);
  const taken = new Set<number>();

  // Always lock every seat actually booked by real players on the server
  for (const pos of serverBooked) {
    if (Number.isInteger(pos) && pos >= 1 && pos <= total) {
      taken.add(pos);
    }
  }

  // Deterministic baseline seats seeded strictly by match id & baseline match.filled
  // so seats never jump around when other real players join
  const baselineCount = Math.min(total, Math.max(0, match.filled));
  const indices = Array.from({ length: total }, (_, i) => i + 1);
  let seed = 0;
  for (let i = 0; i < match.id.length; i += 1) {
    seed = (seed * 31 + match.id.charCodeAt(i)) % 1000003;
  }
  for (let i = indices.length - 1; i > 0; i -= 1) {
    seed = (seed * 16807 + 7) % 2147483647;
    const j = seed % (i + 1);
    const tmp = indices[i];
    indices[i] = indices[j];
    indices[j] = tmp;
  }
  for (const pos of indices) {
    if (taken.size >= Math.min(total, baselineCount + serverBooked.length)) break;
    taken.add(pos);
  }

  return taken;
}

export function ActionSheetModal({
  modal,
  user,
  coins,
  depositCoins,
  winningCoins,
  supportWhatsapp,
  bookedSeats = {},
  getFilledSlots,
  onClose,
  onOpenAddCoins,
  onJoinMatch,
  onSubmitDeposit,
  onRedeemCoins,
  onSubmitBugReport,
  onSaveProfile,
}: ActionSheetModalProps) {
  const [via, setVia] = useState('');
  const [amt, setAmt] = useState('');
  const [upi, setUpi] = useState('');
  const [ign, setIgn] = useState(user.ign);
  const [uid, setUid] = useState(user.uid);
  const [gameName, setGameName] = useState(user.gameName || user.ign);
  const [wa, setWa] = useState(user.wa);
  const [phone, setPhone] = useState(user.phone);
  const [selectedPosition, setSelectedPosition] = useState<number | null>(null);
  const [isJoining, setIsJoining] = useState(false);
  const [joinedConfirmation, setJoinedConfirmation] = useState<{
    match: TournamentMatch;
    position: number;
  } | null>(null);
  const [payMethod, setPayMethod] = useState<'GPay' | 'PhonePe' | 'FamPay'>('GPay');
  const [showQr, setShowQr] = useState(false);
  const [confirmingReceipt, setConfirmingReceipt] = useState<
    | {
        kind: 'deposit';
        amount: number;
        payMethod: 'GPay' | 'PhonePe' | 'FamPay';
        utr: string;
      }
    | {
        kind: 'withdraw';
        amount: number;
        via: string;
        destination: string;
      }
    | null
  >(null);
  const [submittedUtr, setSubmittedUtr] = useState<string | null>(null);
  const [bugCategory, setBugCategory] = useState('Match / Room');
  const [bugDetails, setBugDetails] = useState('');
  const [bugSubmitting, setBugSubmitting] = useState(false);
  const [bugReportId, setBugReportId] = useState<string | null>(null);
  const [bugSubmitted, setBugSubmitted] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    setErr('');
    setAmt('');
    setVia('');
    setUpi('');
    setSelectedPosition(null);
    setIsJoining(false);
    setJoinedConfirmation(null);
    setPayMethod('GPay');
    setShowQr(false);
    setConfirmingReceipt(null);
    setSubmittedUtr(null);
    setBugCategory('Match / Room');
    setBugDetails('');
    setBugSubmitting(false);
    setBugReportId(null);
    setBugSubmitted(false);
    setIgn(user.ign);
    setUid(user.uid);
    setGameName(user.gameName || user.ign);
    setWa(user.wa);
    setPhone(user.phone);
  }, [modal, user.ign, user.uid, user.gameName, user.wa, user.phone]);

  useEffect(() => {
    if (!modal || confirmingReceipt || joinedConfirmation) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [modal, confirmingReceipt, joinedConfirmation, onClose]);

  const joinMatchObj = modal?.type === 'join' ? modal.match : null;
  const filledCount = joinMatchObj ? getFilledSlots(joinMatchObj) : 0;
  const serverBookedForMatch = joinMatchObj ? bookedSeats[joinMatchObj.id] : undefined;

  const takenPositions = useMemo(() => {
    if (!joinMatchObj) return new Set<number>();
    return getTakenPositions(joinMatchObj, serverBookedForMatch ?? []);
  }, [joinMatchObj, serverBookedForMatch]);

  if (!modal) return null;

  // Full-Screen Position Selector for Join Match (Black + Neon Purple + White)
  if (modal.type === 'join') {
    const match = modal.match;
    const entry = match.coins;
    const canAfford = coins >= entry;
    const { perKillCoins } = getMatchPrizeDetails(match);
    const allSlots = Array.from({ length: match.slots }, (_, idx) => idx + 1);

    const handleConfirmJoin = async () => {
      if (isJoining) return;
      if (selectedPosition === null) {
        setErr('Pehle apni Match Position select karein.');
        return;
      }
      setErr('');
      setIsJoining(true);
      const res = await onJoinMatch(match, selectedPosition);
      setIsJoining(false);
      if (res.ok) {
        setJoinedConfirmation({ match, position: selectedPosition });
      } else if (res.err) {
        setErr(res.err);
      }
    };

    return (
      <>
      <div
        key="sheet-join"
        className="fixed inset-0 z-50 bg-[#050507] text-white flex flex-col"
        role="dialog"
        aria-modal="true"
        aria-label={`Select Match Position for ${match.title}`}
      >
        {/* Top App Bar */}
        <header className="sticky top-0 z-20 h-14 bg-[#050507]/98 md:bg-[#050507]/95 md:backdrop-blur-md border-b border-[#261C3B]">
          <div className="max-w-3xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={onClose}
                aria-label="Back to matches"
                className="min-h-[40px] min-w-[40px] -ml-2 inline-flex items-center justify-center rounded-lg text-white hover:text-[#C084FC] transition-colors cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-5 h-5" aria-hidden="true" />
              </button>
              <h2 className="font-[family-name:var(--font-display)] text-lg sm:text-xl font-extrabold tracking-wide uppercase truncate text-white">
                {match.mode} – {match.title} | {match.map}
              </h2>
            </div>

            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0D0B14] border border-[#261C3B] font-[family-name:var(--font-mono)] text-xs font-bold text-[#C084FC] tabular-nums shrink-0">
              <CoinIcon className="w-4 h-4" />
              <span>{entry.toLocaleString('en-IN')}</span>
            </div>
          </div>
        </header>

        {/* Neon Purple Strip Banner */}
        <div className="bg-[#9333EA] text-white border-b border-[#A855F7]/60 shadow-[0_4px_24px_rgba(147,51,234,0.35)]">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-4">
            <span className="text-sm sm:text-base font-bold tracking-wide">
              Select Match Position
            </span>
            <span className="font-[family-name:var(--font-mono)] text-xs font-bold tabular-nums text-white/90">
              {filledCount}/{match.slots} Booked
            </span>
          </div>
        </div>

        {/* Scrollable Slot Grid & Summary */}
        <div className="flex-1 overflow-y-auto">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 py-5 space-y-6">
            {/* Compact Legend */}
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#A49EBD] pb-3 border-b border-[#261C3B]">
              <div className="flex items-center gap-4">
                <span className="inline-flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="w-4 h-4 rounded border-2 border-[#A49EBD]/70 inline-block"
                  />
                  <span>Available</span>
                </span>
                <span className="inline-flex items-center gap-2 text-white font-semibold">
                  <span
                    aria-hidden="true"
                    className="w-4 h-4 rounded bg-[#9333EA] border border-[#C084FC] inline-flex items-center justify-center text-white"
                  >
                    <Check className="w-3 h-3" strokeWidth={3} />
                  </span>
                  <span>Selected</span>
                </span>
                <span className="inline-flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="w-4 h-4 rounded bg-[#1E1630] border border-[#2F234A] inline-flex items-center justify-center text-[#A49EBD]/60"
                  >
                    <Check className="w-3 h-3" strokeWidth={2.5} />
                  </span>
                  <span>Booked</span>
                </span>
              </div>

              <span className="font-[family-name:var(--font-mono)] tabular-nums text-[#C084FC] font-semibold">
                {selectedPosition ? `Position #${selectedPosition}` : 'No slot selected'}
              </span>
            </div>

            {/* 4-Column Position Grid (1..48) */}
            <div className="grid grid-cols-4 gap-2.5 sm:gap-3.5">
              {allSlots.map((slotNum) => {
                const isTaken = takenPositions.has(slotNum);
                const isSelected = selectedPosition === slotNum;

                return (
                  <button
                    key={slotNum}
                    type="button"
                    disabled={isTaken}
                    aria-label={`Position ${slotNum}${
                      isTaken ? ', already booked' : isSelected ? ', selected' : ', available'
                    }`}
                    aria-pressed={isSelected}
                    onClick={() => {
                      setSelectedPosition((prev) => (prev === slotNum ? null : slotNum));
                      if (err) setErr('');
                    }}
                    className={`min-h-[48px] px-3 rounded-xl border flex items-center justify-between gap-2 transition-colors duration-75 tabular-nums ${
                      isTaken
                        ? 'bg-[#09070F] border-[#1A1328] text-[#A49EBD]/40 cursor-not-allowed'
                        : isSelected
                        ? 'bg-[#9333EA]/20 border-[#A855F7] text-white shadow-[0_0_16px_rgba(168,85,247,0.3)] cursor-pointer'
                        : 'bg-[#0D0B14] border-[#261C3B] hover:border-[#A855F7]/70 text-white cursor-pointer'
                    }`}
                  >
                    <span className="font-[family-name:var(--font-mono)] text-sm sm:text-base font-bold">
                      {slotNum}
                    </span>
                    <span
                      aria-hidden="true"
                      className={`w-5 h-5 rounded-md flex items-center justify-center transition-colors shrink-0 ${
                        isTaken
                          ? 'bg-[#1F1730] border border-[#2D2246] text-[#A49EBD]/50'
                          : isSelected
                          ? 'bg-[#9333EA] border border-[#D8B4FE] text-white'
                          : 'border-2 border-[#A49EBD]/65 bg-transparent'
                      }`}
                    >
                      {(isTaken || isSelected) && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Sticky Bottom Summary + JOIN NOW Bar */}
        <footer className="sticky bottom-0 z-20 bg-[#050507]/98 md:bg-[#050507]/95 md:backdrop-blur-md border-t border-[#261C3B] px-4 py-3.5">
          <div className="max-w-3xl mx-auto space-y-2.5">
            <div className="flex items-center justify-between gap-3 text-xs tabular-nums">
              <span className="text-[#A49EBD] truncate">
                {formatMatchTime(match.at)} · Prize {match.prizeCoins.toLocaleString('en-IN')} Coins
                {perKillCoins > 0 ? ` · ${perKillCoins}/kill` : ''}
              </span>
              <span className="font-[family-name:var(--font-mono)] font-bold text-[#C084FC] shrink-0">
                Balance: {coins.toLocaleString('en-IN')}
              </span>
            </div>

            {(!canAfford || err) && (
              <div
                role={err ? 'alert' : undefined}
                className="flex items-center justify-between gap-3 text-xs font-semibold text-[#F0ABFC] bg-[#9333EA]/15 border border-[#A855F7]/45 rounded-xl px-3.5 py-2.5"
              >
                <span>
                  {err || `Entry ke liye ${entry.toLocaleString('en-IN')} Coins chahiye.`}
                </span>
                {!canAfford && (
                  <button
                    type="button"
                    onClick={onOpenAddCoins}
                    className="font-bold text-white bg-[#9333EA] hover:bg-[#A855F7] px-3 py-1.5 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Deposit Coins
                  </button>
                )}
              </div>
            )}

            <button
              type="button"
              disabled={isJoining}
              onClick={handleConfirmJoin}
              className="w-full min-h-[48px] rounded-xl bg-[#9333EA] hover:bg-[#A855F7] active:scale-[0.99] disabled:opacity-80 disabled:cursor-wait text-white font-extrabold tracking-wider uppercase text-sm transition-all cursor-pointer shadow-[0_0_24px_rgba(147,51,234,0.45)] inline-flex items-center justify-center gap-2"
            >
              {isJoining ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>CONFIRMING SLOT...</span>
                </>
              ) : selectedPosition ? (
                `JOIN NOW · POSITION #${selectedPosition} · ${entry.toLocaleString('en-IN')} COINS`
              ) : (
                'JOIN NOW'
              )}
            </button>
          </div>
        </footer>
      </div>

      <AnimatePresence>
        {joinedConfirmation && (
          <JoinConfirmedOverlay
            key={`join-confirmed-${joinedConfirmation.match.id}-${joinedConfirmation.position}`}
            match={joinedConfirmation.match}
            position={joinedConfirmation.position}
            onDone={() => {
              setJoinedConfirmation(null);
              onClose();
            }}
          />
        )}
      </AnimatePresence>
      </>
    );
  }

  // Full-Screen QR Payment & Submitted UTR Receipt for Deposit Coins
  if (modal.type === 'addCoins' && (showQr || submittedUtr)) {
    const parsedAmt = Number(amt) || 0;

    const handleConfirmQrPayment = async (utr: string) => {
      return onSubmitDeposit(parsedAmt, payMethod, utr);
    };

    const receiptOverlay = (
      <AnimatePresence>
        {confirmingReceipt && (
          <PaymentConfirmedOverlay
            key={
              confirmingReceipt.kind === 'deposit'
                ? `deposit-confirmed-${confirmingReceipt.utr}`
                : `withdraw-confirmed-${confirmingReceipt.amount}-${confirmingReceipt.destination}`
            }
            amount={confirmingReceipt.amount}
            title={
              confirmingReceipt.kind === 'deposit'
                ? 'Payment Confirmed'
                : 'Withdrawal Confirmed'
            }
            metaText={
              confirmingReceipt.kind === 'deposit'
                ? `${confirmingReceipt.payMethod} · UTR ${confirmingReceipt.utr}`
                : `${confirmingReceipt.via} · ${confirmingReceipt.destination}`
            }
            subtitle={
              confirmingReceipt.kind === 'deposit'
                ? 'Verification ke liye submit ho gaya hai'
                : 'Payout request processing ke liye submit ho gayi hai'
            }
            onDone={() => {
              if (confirmingReceipt.kind === 'deposit') {
                const confirmedUtr = confirmingReceipt.utr;
                setConfirmingReceipt(null);
                setSubmittedUtr(confirmedUtr);
              } else {
                setConfirmingReceipt(null);
                onClose();
              }
            }}
          />
        )}
      </AnimatePresence>
    );

    if (submittedUtr) {
      return (
        <>
          <div
            key="sheet-addcoins-receipt"
            role="dialog"
            aria-modal="true"
            aria-label="UTR Request Submitted"
            className="fixed inset-0 z-50 bg-[#050507] text-white flex flex-col"
          >
            <header className="sticky top-0 z-20 h-14 bg-[#050507]/98 md:bg-[#050507]/95 md:backdrop-blur-md border-b border-[#261C3B] shrink-0">
              <div className="max-w-lg mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-3">
                <h2 className="font-[family-name:var(--font-display)] text-lg sm:text-xl font-extrabold tracking-wide uppercase truncate text-white">
                  Request Submitted
                </h2>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Band karein"
                  className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg text-[#A49EBD] hover:text-white hover:bg-[#261C3B]/60 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </header>

            <div className="bg-[#9333EA] text-white border-b border-[#A855F7]/60 shadow-[0_4px_24px_rgba(147,51,234,0.35)] shrink-0">
              <div className="max-w-lg mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-4">
                <span className="text-sm font-bold tracking-wide">
                  Pending Verification
                </span>
                <span className="inline-flex items-center gap-1.5 font-[family-name:var(--font-mono)] text-xs font-bold tabular-nums text-white">
                  <CoinIcon className="w-4 h-4" />
                  <span>{parsedAmt.toLocaleString('en-IN')} Coins</span>
                </span>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto">
              <div className="max-w-lg mx-auto w-full px-4 sm:px-6 py-6">
                <div className="rounded-3xl bg-[#07060B] border border-[#A855F7]/50 p-5 sm:p-6 text-center space-y-4">
                  <div className="w-14 h-14 rounded-2xl bg-[#9333EA]/20 border border-[#A855F7]/60 flex items-center justify-center mx-auto">
                    <Clock className="w-7 h-7 text-[#C084FC]" aria-hidden="true" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#C084FC]">
                      Pending Admin Verification
                    </p>
                    <h3 className="font-[family-name:var(--font-display)] text-2xl font-extrabold text-white">
                      UTR Request Submit Ho Gayi
                    </h3>
                  </div>

                  <div className="rounded-xl bg-[#0D0B14] border border-[#261C3B] p-4 text-left space-y-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#C084FC]">
                      Deposit Rules
                    </p>
                    <ul className="space-y-1.5 text-xs text-[#A49EBD] leading-relaxed">
                      <li>
                        <span className="text-white font-semibold">1.</span> UTR verify hone par 5–15 min me Coins add ho jayenge.
                      </li>
                      <li>
                        <span className="text-white font-semibold">2.</span> Agar <span className="text-white font-semibold">1 hour</span> me coin add nahi hua, toh <span className="text-[#C084FC] font-bold">20 Bonus Coins</span> extra milenge.
                      </li>
                      <li>
                        <span className="text-white font-semibold">3.</span> Galat ya duplicate UTR dene par request reject hogi; issue hone par WhatsApp Support me screenshot bhejein.
                      </li>
                    </ul>
                  </div>

                  <div className="rounded-xl bg-[#0D0B14] border border-[#261C3B] p-4 space-y-2.5 text-xs text-left">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#A49EBD]">Deposit Amount</span>
                      <span className="font-[family-name:var(--font-mono)] font-bold text-[#C084FC] tabular-nums inline-flex items-center gap-1">
                        <CoinIcon className="w-3.5 h-3.5" />
                        <span>{parsedAmt.toLocaleString('en-IN')} Coins (₹{parsedAmt.toLocaleString('en-IN')})</span>
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#A49EBD]">Payment App</span>
                      <span className="font-bold text-white">{payMethod}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#A49EBD]">UTR Number</span>
                      <span className="font-[family-name:var(--font-mono)] font-bold text-white tabular-nums">
                        {submittedUtr}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#A49EBD]">Status</span>
                      <span className="font-bold text-[#C084FC]">Pending Verification</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <footer className="sticky bottom-0 z-20 bg-[#050507]/98 md:bg-[#050507]/95 md:backdrop-blur-md border-t border-[#261C3B] px-4 py-3.5 shrink-0">
              <div className="max-w-lg mx-auto">
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full min-h-[48px] rounded-xl bg-[#9333EA] hover:bg-[#A855F7] text-white font-extrabold text-sm transition-colors cursor-pointer shadow-[0_0_24px_rgba(147,51,234,0.45)]"
                >
                  Done
                </button>
              </div>
            </footer>
          </div>
          {receiptOverlay}
        </>
      );
    }

    return (
      <>
        <QrPaymentStep
          key="sheet-addcoins-qr"
          amount={parsedAmt}
          payMethod={payMethod}
          onBack={() => setShowQr(false)}
          onConfirmPaid={handleConfirmQrPayment}
          onConfirmedDone={(utr) =>
            setConfirmingReceipt({
              kind: 'deposit',
              amount: parsedAmt,
              payMethod,
              utr,
            })
          }
        />
        {receiptOverlay}
      </>
    );
  }

  const titles: Record<Exclude<NonNullable<ActiveModal>['type'], 'join'>, string> = {
    addCoins: 'Deposit Gamer Adda Coins',
    redeem: 'Withdrawal',
    edit: 'Edit Profile',
    about: 'About Gamer Adda',
    reportBug: 'Report Bugs',
  };

  return (
    <>
      <div
        key={`sheet-modal-${modal.type}`}
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/82 md:backdrop-blur-xs p-0 sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-label={titles[modal.type]}
        onClick={onClose}
      >
      <div
        className="isolate w-full sm:max-w-md bg-[#0D0B14] border-t-2 border-[#A855F7] sm:border sm:border-[#261C3B] sm:border-t-2 sm:border-t-[#A855F7] rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 space-y-4 max-h-[88vh] overflow-y-auto shadow-[0_24px_60px_rgba(0,0,0,0.85)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile grab handle */}
        <div className="w-10 h-1 bg-[#261C3B] rounded-full mx-auto sm:hidden" aria-hidden="true" />

        <div className="flex items-center justify-between gap-4">
          <h2 className="font-[family-name:var(--font-display)] text-2xl font-extrabold text-white">
            {titles[modal.type]}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Band karein"
            className="min-h-[40px] px-3 inline-flex items-center gap-1.5 rounded-lg text-xs font-semibold text-[#A49EBD] hover:text-white hover:bg-[#261C3B]/60 transition-colors cursor-pointer"
          >
            <span>Band karein</span>
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Add / Deposit Coins — Interactive Coin Vault */}
        {modal.type === 'addCoins' && (() => {
          const parsedAmt = Number(amt) || 0;
          const projectedBalance = coins + Math.max(0, parsedAmt);

          const handleSelectPreset = (amount: number) => {
            setAmt(String(amount));
            if (err) setErr('');
          };

          const handleGenerateQr = () => {
            if (!Number.isInteger(parsedAmt) || parsedAmt < 1 || parsedAmt > 50000) {
              setErr('1 se 50,000 Coins tak deposit karein.');
              return;
            }
            setErr('');
            setShowQr(true);
          };

          return (
            <div className="space-y-4">
              {/* Live Balance Projection Banner */}
              <div className="relative overflow-hidden rounded-2xl bg-[#07060B] border border-[#A855F7]/40 p-4 flex items-center justify-between gap-3">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-6 -top-6 w-28 h-28 rounded-full bg-[#9333EA]/20 blur-2xl"
                />
                <div className="space-y-0.5 min-w-0">
                  <p className="text-[11px] font-semibold text-[#A49EBD]">
                    New Balance Preview
                  </p>
                  <div className="flex items-center gap-2 font-[family-name:var(--font-mono)] tabular-nums">
                    <span className="text-sm font-bold text-[#A49EBD]">
                      {coins.toLocaleString('en-IN')}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#C084FC] shrink-0" aria-hidden="true" />
                    <span className="text-xl font-extrabold text-white">
                      {projectedBalance.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#C084FC] font-medium font-[family-name:var(--font-mono)] tabular-nums">
                    1 Coin = ₹1 · Pay ₹{Math.max(0, parsedAmt).toLocaleString('en-IN')}
                  </p>
                </div>

                <div className="relative w-12 h-12 rounded-2xl bg-black border border-[#A855F7]/50 flex items-center justify-center shrink-0 shadow-[0_0_20px_rgba(168,85,247,0.3)]">
                  <CoinIcon className="w-9 h-9" />
                </div>
              </div>

              {/* Custom Amount + Visual Coin Presets */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="custom-coins" className="font-semibold text-[#A49EBD]">
                    Enter Coins (1 – 50,000)
                  </label>
                  {amt && (
                    <button
                      type="button"
                      onClick={() => setAmt('')}
                      className="text-[11px] font-semibold text-[#C084FC] hover:text-white cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>

                <div className="relative flex items-center bg-[#07060B] border border-[#261C3B] focus-within:border-[#A855F7] rounded-xl px-3.5 transition-colors">
                  <CoinIcon className="w-5 h-5 mr-2.5" />
                  <input
                    id="custom-coins"
                    type="text"
                    inputMode="numeric"
                    value={amt}
                    onChange={(e) => {
                      setAmt(e.target.value.replace(/\D/g, '').slice(0, 5));
                      if (err) setErr('');
                    }}
                    placeholder="Enter coins"
                    className="w-full min-h-[46px] bg-transparent text-base font-bold text-white placeholder:text-[#A49EBD]/75 placeholder:font-[family-name:var(--font-sans)] placeholder:font-medium placeholder:text-sm font-[family-name:var(--font-mono)] tabular-nums focus:outline-none"
                  />
                  <span className="font-[family-name:var(--font-mono)] text-xs font-bold text-[#C084FC] shrink-0 tabular-nums">
                    ₹{(parsedAmt || 0).toLocaleString('en-IN')}
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-2">
                  {[100, 250, 500, 1000].map((chip) => {
                    const isChipActive = parsedAmt === chip;
                    return (
                      <button
                        key={chip}
                        type="button"
                        aria-pressed={isChipActive}
                        onClick={() => handleSelectPreset(chip)}
                        className={`rounded-xl border py-2.5 px-2 flex flex-col items-center gap-1 transition-colors cursor-pointer tabular-nums ${
                          isChipActive
                            ? 'bg-[#24123A] border-[#A855F7] text-white'
                            : 'bg-[#07060B] border-[#261C3B] hover:border-[#A855F7]/70 text-white'
                        }`}
                      >
                        <CoinIcon className="w-5 h-5" />
                        <span className="font-[family-name:var(--font-mono)] text-xs font-extrabold">
                          {chip}
                        </span>
                        <span className="font-[family-name:var(--font-mono)] text-[10px] font-bold text-[#C084FC]">
                          ₹{chip}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {err && (
                <p
                  role="alert"
                  className="text-xs font-semibold text-[#F0ABFC] bg-[#9333EA]/15 border border-[#A855F7]/45 rounded-xl px-3.5 py-2.5"
                >
                  {err}
                </p>
              )}

              <button
                type="button"
                onClick={handleGenerateQr}
                className="w-full min-h-[48px] px-4 rounded-xl bg-[#9333EA] hover:bg-[#A855F7] active:scale-[0.99] text-white font-extrabold text-sm transition-all cursor-pointer shadow-[0_0_24px_rgba(147,51,234,0.45)] inline-flex items-center justify-center gap-2 whitespace-nowrap tabular-nums"
              >
                <span>
                  {parsedAmt > 0
                    ? `Proceed to Pay ₹${parsedAmt.toLocaleString('en-IN')}`
                    : 'Enter Coins to Proceed'}
                </span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          );
        })()}

        {/* Withdrawal Vault */}
        {modal.type === 'redeem' && (() => {
          const parsedWithdraw = Number(amt) || 0;
          const remainingWinning = Math.max(0, winningCoins - parsedWithdraw);

          return (
            <div className="space-y-4">
              {/* Live Payout Projection Banner */}
              <div className="relative overflow-hidden rounded-2xl bg-[#07060B] border border-[#A855F7]/40 p-4 flex items-center justify-between gap-3">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-6 -top-6 w-28 h-28 rounded-full bg-[#9333EA]/20 blur-2xl"
                />
                <div className="space-y-0.5 min-w-0">
                  <p className="text-[11px] font-semibold text-[#A49EBD]">
                    Withdrawable Winning Balance
                  </p>
                  <div className="flex items-center gap-2 font-[family-name:var(--font-mono)] tabular-nums">
                    <span className="text-xl font-extrabold text-white">
                      {winningCoins.toLocaleString('en-IN')}
                    </span>
                    {parsedWithdraw > 0 && (
                      <>
                        <ArrowRight className="w-3.5 h-3.5 text-[#C084FC] shrink-0" aria-hidden="true" />
                        <span className="text-sm font-bold text-[#A49EBD]">
                          {remainingWinning.toLocaleString('en-IN')}
                        </span>
                      </>
                    )}
                  </div>
                  <p className="text-[11px] text-[#C084FC] font-medium font-[family-name:var(--font-mono)] tabular-nums">
                    1 Coin = ₹1 · Max ₹{winningCoins.toLocaleString('en-IN')}
                  </p>
                </div>

                <div className="relative w-12 h-12 rounded-2xl bg-black border border-[#A855F7]/50 flex items-center justify-center shrink-0 shadow-[0_0_20px_rgba(168,85,247,0.3)]">
                  <CoinIcon className="w-9 h-9" />
                </div>
              </div>

              {/* 2-Card Payout Method Selector */}
              <div className="space-y-2">
                <span className="block text-xs font-semibold text-[#A49EBD]">
                  Select Payout Method
                </span>
                <div className="grid grid-cols-2 gap-2.5">
                  {(
                    [
                      {
                        id: 'UPI',
                        title: 'Instant UPI',
                        sub: 'Bank / GPay / PhonePe',
                        Icon: Smartphone,
                      },
                      {
                        id: 'Redeem Code',
                        title: 'Gift Voucher',
                        sub: 'Google Play Code',
                        Icon: Gift,
                      },
                    ] as const
                  ).map(({ id, title, sub, Icon }) => {
                    const active = via === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          setVia(id);
                          if (err) setErr('');
                        }}
                        className={`rounded-2xl border p-3.5 text-left transition-all cursor-pointer space-y-1.5 ${
                          active
                            ? 'bg-[#9333EA]/20 border-[#A855F7] shadow-[0_0_20px_rgba(168,85,247,0.3)]'
                            : 'bg-[#07060B] border-[#261C3B] hover:border-[#A855F7]/60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <Icon className="w-4 h-4 text-[#C084FC]" aria-hidden="true" />
                          {active && (
                            <span className="w-4 h-4 rounded-full bg-[#9333EA] flex items-center justify-center text-white">
                              <Check className="w-2.5 h-2.5" strokeWidth={3} />
                            </span>
                          )}
                        </div>
                        <p className="text-sm font-bold text-white leading-tight">{title}</p>
                        <p className="text-[11px] text-[#A49EBD] leading-tight">{sub}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Amount Input + Quick Presets + MAX */}
              <div className="space-y-2.5 pt-2 border-t border-[#261C3B]">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="rd-amt" className="font-semibold text-[#A49EBD]">
                    Withdrawal Amount (min 100)
                  </label>
                  {amt && (
                    <button
                      type="button"
                      onClick={() => setAmt('')}
                      className="text-[11px] font-semibold text-[#C084FC] hover:text-white cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>

                <div className="relative flex items-center bg-[#07060B] border border-[#261C3B] focus-within:border-[#A855F7] rounded-xl px-3.5 transition-colors">
                  <CoinIcon className="w-5 h-5 mr-2.5" />
                  <input
                    id="rd-amt"
                    type="text"
                    inputMode="numeric"
                    value={amt}
                    onChange={(e) => {
                      setAmt(e.target.value.replace(/\D/g, '').slice(0, 6));
                      if (err) setErr('');
                    }}
                    placeholder="Enter amount"
                    className="w-full min-h-[46px] bg-transparent text-base font-bold text-white placeholder:text-[#A49EBD]/75 placeholder:font-[family-name:var(--font-sans)] placeholder:font-medium placeholder:text-sm font-[family-name:var(--font-mono)] tabular-nums focus:outline-none"
                  />
                  <span className="font-[family-name:var(--font-mono)] text-xs font-bold text-[#C084FC] shrink-0 tabular-nums">
                    ₹{parsedWithdraw.toLocaleString('en-IN')}
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-2">
                  {[100, 250, 500].map((preset) => {
                    const active = parsedWithdraw === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setAmt(String(preset));
                          if (err) setErr('');
                        }}
                        className={`min-h-[36px] rounded-lg border text-xs font-[family-name:var(--font-mono)] font-bold transition-colors cursor-pointer tabular-nums ${
                          active
                            ? 'bg-[#9333EA]/25 border-[#A855F7] text-white'
                            : 'bg-[#07060B] border-[#261C3B] hover:border-[#A855F7] text-[#D8B4FE] hover:text-white'
                        }`}
                      >
                        {preset}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => {
                      setAmt(winningCoins > 0 ? String(winningCoins) : '');
                      if (err) setErr('');
                    }}
                    className={`min-h-[36px] rounded-lg border text-xs font-[family-name:var(--font-mono)] font-bold transition-colors cursor-pointer ${
                      parsedWithdraw > 0 && parsedWithdraw === winningCoins
                        ? 'bg-[#9333EA]/25 border-[#A855F7] text-white'
                        : 'bg-[#07060B] border-[#261C3B] hover:border-[#A855F7] text-[#C084FC] hover:text-white'
                    }`}
                  >
                    MAX
                  </button>
                </div>
              </div>

              {via === 'UPI' && (
                <div className="space-y-1.5">
                  <label htmlFor="rd-upi" className="block text-xs font-semibold text-[#A49EBD]">
                    Your UPI ID
                  </label>
                  <input
                    id="rd-upi"
                    type="text"
                    autoCapitalize="none"
                    value={upi}
                    onChange={(e) => {
                      setUpi(e.target.value);
                      if (err) setErr('');
                    }}
                    placeholder="player@upi"
                    className="w-full min-h-[46px] bg-[#07060B] border border-[#261C3B] focus:border-[#A855F7] rounded-xl px-3.5 text-sm text-white transition-colors"
                  />
                </div>
              )}

              {err && (
                <p
                  role="alert"
                  className="text-xs font-semibold text-[#F0ABFC] bg-[#9333EA]/15 border border-[#A855F7]/45 rounded-xl px-3.5 py-2.5"
                >
                  {err}
                </p>
              )}

              {(() => {
                const isMethodSelected = via === 'UPI' || via === 'Redeem Code';
                const trimmedUpi = upi.trim();
                const isUpiValid =
                  via !== 'UPI' ||
                  (trimmedUpi.length <= 80 &&
                    /^[a-zA-Z0-9._-]{2,60}@[a-zA-Z]{2,20}$/.test(trimmedUpi));
                const isAmountValid =
                  Number.isInteger(parsedWithdraw) &&
                  parsedWithdraw >= 100 &&
                  parsedWithdraw <= winningCoins;
                const isWithdrawReady = isMethodSelected && isUpiValid && isAmountValid;

                const handleInvalidWithdrawSwipe = () => {
                  if (!isMethodSelected) {
                    setErr('Pehle payout method select karein.');
                  } else if (via === 'UPI' && !isUpiValid) {
                    setErr('Enter a valid UPI ID (e.g. name@upi).');
                  } else if (!Number.isInteger(parsedWithdraw) || parsedWithdraw < 100) {
                    setErr('Minimum withdrawal is 100 Winning Coins.');
                  } else if (parsedWithdraw > winningCoins) {
                    setErr(
                      `Only Winning Coins can be withdrawn. Available: ${winningCoins.toLocaleString('en-IN')} Coins.`
                    );
                  }
                };

                const handleWithdrawSwipeSubmit = async (): Promise<boolean> => {
                  const errorMsg = await onRedeemCoins(amt, via, trimmedUpi);
                  if (errorMsg) {
                    setErr(errorMsg);
                    return false;
                  }
                  setErr('');
                  return true;
                };

                return (
                  <SwipeToConfirmPayment
                    ready={isWithdrawReady}
                    idleLabel={
                      !isMethodSelected
                        ? 'Select Payout Method'
                        : !isUpiValid
                        ? 'Add UPI ID to Withdraw'
                        : parsedWithdraw > 0
                        ? `Swipe to Withdraw ₹${parsedWithdraw.toLocaleString('en-IN')}`
                        : 'Swipe to Withdraw'
                    }
                    releaseLabel={
                      parsedWithdraw > 0
                        ? `Release to Withdraw ₹${parsedWithdraw.toLocaleString('en-IN')}`
                        : 'Release to Withdraw'
                    }
                    notReadyDragLabel={
                      !isMethodSelected
                        ? 'Select Payout Method'
                        : !isUpiValid
                        ? 'Enter Valid UPI ID'
                        : 'Min 100 Winning Coins'
                    }
                    verifyingLabel="Confirming Withdrawal..."
                    confirmedLabel="Withdrawal Confirmed"
                    readyHint="Swipe right to confirm withdrawal"
                    notReadyHint={
                      !isMethodSelected
                        ? 'Select Instant UPI or Gift Voucher above'
                        : !isUpiValid
                        ? 'Enter your UPI ID above to continue'
                        : winningCoins < 100
                        ? 'Minimum 100 Winning Coins required'
                        : 'Enter at least 100 Winning Coins'
                    }
                    confirmedHint="Withdrawal request confirmed!"
                    onSwipeSubmit={handleWithdrawSwipeSubmit}
                    onInvalidSwipe={handleInvalidWithdrawSwipe}
                    onConfirmedFinish={() =>
                      setConfirmingReceipt({
                        kind: 'withdraw',
                        amount: parsedWithdraw,
                        via,
                        destination: via === 'UPI' ? trimmedUpi : 'Google Play Code',
                      })
                    }
                  />
                );
              })()}
            </div>
          );
        })()}

        {/* Edit Profile */}
        {modal.type === 'edit' && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="edit-ign" className="block text-xs text-[#A49EBD]">
                In-Game Name
              </label>
              <input
                id="edit-ign"
                type="text"
                value={ign}
                onChange={(e) => setIgn(e.target.value)}
                className="w-full min-h-[46px] bg-[#07060B] border border-[#261C3B] rounded-xl px-3.5 text-sm text-white"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="edit-uid" className="block text-xs text-[#A49EBD]">
                Free Fire UID
              </label>
              <input
                id="edit-uid"
                type="text"
                inputMode="numeric"
                maxLength={12}
                value={uid}
                onChange={(e) => setUid(e.target.value.replace(/\D/g, '').slice(0, 12))}
                className="w-full min-h-[46px] bg-[#07060B] border border-[#261C3B] rounded-xl px-3.5 text-sm text-white font-[family-name:var(--font-mono)] tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="edit-game-name" className="block text-xs text-[#A49EBD]">
                Free Fire Game Name
              </label>
              <input
                id="edit-game-name"
                type="text"
                value={gameName}
                onChange={(e) => setGameName(e.target.value)}
                placeholder="Aapka Free Fire Game Name"
                className="w-full min-h-[46px] bg-[#07060B] border border-[#261C3B] rounded-xl px-3.5 text-sm text-white"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="edit-wa" className="block text-xs text-[#A49EBD]">
                WhatsApp number
              </label>
              <input
                id="edit-wa"
                type="text"
                inputMode="numeric"
                maxLength={10}
                value={wa}
                onChange={(e) => setWa(e.target.value.replace(/\D/g, '').slice(0, 10))}
                className="w-full min-h-[46px] bg-[#07060B] border border-[#261C3B] rounded-xl px-3.5 text-sm text-white font-[family-name:var(--font-mono)] tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="edit-phone" className="block text-xs text-[#A49EBD]">
                Registered Mobile number
              </label>
              <input
                id="edit-phone"
                type="text"
                readOnly
                value={phone}
                className="w-full min-h-[46px] bg-[#07060B]/60 border border-[#261C3B] rounded-xl px-3.5 text-sm text-[#A49EBD] font-[family-name:var(--font-mono)] tabular-nums cursor-not-allowed"
              />
            </div>

            {err && <p className="text-xs font-medium text-[#F0ABFC]">{err}</p>}

            <button
              type="button"
              onClick={async () => {
                const errorMsg = await onSaveProfile(ign, uid, gameName, wa, phone);
                if (errorMsg) setErr(errorMsg);
                else onClose();
              }}
              className="w-full min-h-[46px] rounded-xl bg-[#9333EA] hover:bg-[#A855F7] text-white font-bold text-sm transition-colors cursor-pointer"
            >
              Save karein
            </button>
          </div>
        )}

        {/* About Gamer Adda */}
        {modal.type === 'about' && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-[#07060B] border border-[#A855F7]/40 p-4 space-y-2.5">
              <BrandMark size="sm" />
              <p className="text-sm text-[#D8D3EB] leading-relaxed">
                Gamer Adda ek competitive Free Fire custom tournament arena hai jahan players daily
                Solo, Duo, Squad aur Clash Squad matches khel kar apni skills showcase kar sakte
                hain aur rewards jeet sakte hain.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-xl bg-[#07060B] border border-[#261C3B] p-3 space-y-1">
                <Trophy className="w-4 h-4 text-[#C084FC]" aria-hidden="true" />
                <p className="font-bold text-white">Daily Tournaments</p>
                <p className="text-[#A49EBD] leading-snug">Solo, Duo, Squad &amp; Clash Squad rooms.</p>
              </div>
              <div className="rounded-xl bg-[#07060B] border border-[#261C3B] p-3 space-y-1">
                <ShieldCheck className="w-4 h-4 text-[#C084FC]" aria-hidden="true" />
                <p className="font-bold text-white">Fair Play First</p>
                <p className="text-[#A49EBD] leading-snug">Zero tolerance for hacks, scripts or teaming.</p>
              </div>
            </div>

            <div className="rounded-xl bg-[#07060B] border border-[#261C3B] p-4 space-y-2.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#C084FC]">
                Match Rules &amp; Guidelines
              </p>
              <ol className="space-y-2 text-xs sm:text-sm text-[#D8D3EB]">
                {TOURNAMENT_RULES.map((rule, index) => (
                  <li key={rule} className="flex gap-2.5 leading-relaxed">
                    <span className="font-[family-name:var(--font-mono)] text-xs font-bold text-[#C084FC] pt-0.5 tabular-nums shrink-0">
                      {index + 1}.
                    </span>
                    <span>{rule}</span>
                  </li>
                ))}
              </ol>
            </div>

            <div className="flex items-center justify-between text-[11px] text-[#A49EBD] pt-1">
              <span>Gamer Adda Tournament Arena</span>
              <span className="font-[family-name:var(--font-mono)]">v3.0</span>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[44px] rounded-xl bg-[#9333EA] hover:bg-[#A855F7] text-white font-bold text-sm transition-colors cursor-pointer"
            >
              Samajh Gaya
            </button>
          </div>
        )}

        {/* Report Bugs */}
        {modal.type === 'reportBug' && (() => {
          const bugCategories = ['Match / Room', 'Wallet / Coins', 'UI / Glitch', 'Other'];
          const trimmedDetails = bugDetails.trim();
          const whatsappBugUrl = `https://wa.me/${supportWhatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(
            `Bug Report [${bugCategory}]\nIGN: ${user.gameName || user.ign} | UID: ${user.uid}\nDetails: ${trimmedDetails}`
          )}`;

          if (bugSubmitted) {
            return (
              <div className="space-y-4">
                <div className="rounded-2xl bg-[#07060B] border border-[#A855F7]/50 p-5 text-center space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-[#9333EA]/20 border border-[#A855F7]/60 flex items-center justify-center mx-auto">
                    <Check className="w-6 h-6 text-[#C084FC]" aria-hidden="true" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-[family-name:var(--font-display)] text-xl font-extrabold text-white">
                      Bug Report Saved
                    </h3>
                    <p className="text-xs text-[#A49EBD] leading-relaxed">
                      Shukriya! Aapka report server par save ho gaya hai. Jaldi fix ke liye WhatsApp
                      par bhi bhej sakte hain.
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#0D0B14] border border-[#261C3B] p-3 text-left space-y-1.5 text-xs">
                    {bugReportId && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#A49EBD]">Ticket ID</span>
                        <span className="font-[family-name:var(--font-mono)] font-bold text-white tabular-nums select-all">
                          {bugReportId}
                        </span>
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#A49EBD]">Category</span>
                      <span className="font-bold text-[#C084FC]">{bugCategory}</span>
                    </div>
                    <p className="text-[#D8D3EB] leading-relaxed break-words">{trimmedDetails}</p>
                  </div>
                </div>

                <a
                  href={whatsappBugUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[46px] rounded-xl bg-[#9333EA] hover:bg-[#A855F7] text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors"
                >
                  <span>Send on WhatsApp</span>
                  <ExternalLink className="w-4 h-4" aria-hidden="true" />
                </a>

                <button
                  type="button"
                  onClick={onClose}
                  className="w-full min-h-[42px] rounded-xl border border-[#261C3B] hover:border-[#A855F7]/70 text-[#A49EBD] hover:text-white font-bold text-sm transition-colors cursor-pointer"
                >
                  Done
                </button>
              </div>
            );
          }

          return (
            <div className="space-y-4">
              <div className="rounded-xl bg-[#07060B] border border-[#261C3B] p-3.5 flex items-start gap-3">
                <span className="w-9 h-9 rounded-xl bg-[#9333EA]/15 border border-[#A855F7]/40 flex items-center justify-center shrink-0">
                  <Bug className="w-4 h-4 text-[#C084FC]" aria-hidden="true" />
                </span>
                <p className="text-xs text-[#A49EBD] leading-relaxed">
                  Agar app me koi problem, glitch ya error dikha ho toh neeche detail likh kar
                  submit karein. Aapka IGN &amp; UID automatically attach ho jayega.
                </p>
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-semibold text-[#A49EBD]">Category</span>
                <div className="grid grid-cols-2 gap-2">
                  {bugCategories.map((cat) => {
                    const active = bugCategory === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setBugCategory(cat)}
                        className={`min-h-[38px] px-3 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#9333EA]/20 border-[#A855F7] text-white'
                            : 'bg-[#07060B] border-[#261C3B] text-[#A49EBD] hover:text-white'
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="bug-details" className="block text-xs font-semibold text-[#A49EBD]">
                  Bug details
                </label>
                <textarea
                  id="bug-details"
                  rows={4}
                  maxLength={500}
                  value={bugDetails}
                  onChange={(e) => {
                    setBugDetails(e.target.value);
                    if (err) setErr('');
                  }}
                  placeholder="Batayein kya problem aa rahi hai..."
                  className="w-full bg-[#07060B] border border-[#261C3B] focus:border-[#A855F7] rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-[#A49EBD]/50 focus:outline-none resize-none"
                />
                <div className="flex items-center justify-between text-[11px] text-[#A49EBD]/75">
                  <span>
                    {user.gameName || user.ign} · UID {user.uid}
                  </span>
                  <span className="font-[family-name:var(--font-mono)] tabular-nums">
                    {bugDetails.length}/500
                  </span>
                </div>
              </div>

              {err && (
                <p
                  role="alert"
                  className="text-xs font-semibold text-[#F0ABFC] bg-[#9333EA]/15 border border-[#A855F7]/45 rounded-xl px-3.5 py-2.5"
                >
                  {err}
                </p>
              )}

              <button
                type="button"
                disabled={bugSubmitting}
                onClick={async () => {
                  if (trimmedDetails.length < 10) {
                    setErr('Kam se kam 10 characters me bug ki detail likhein.');
                    return;
                  }
                  setErr('');
                  setBugSubmitting(true);
                  const res = await onSubmitBugReport(bugCategory, trimmedDetails);
                  setBugSubmitting(false);
                  if (!res.ok) {
                    setErr(res.err || 'Bug report save nahi ho paya.');
                    return;
                  }
                  setBugReportId(res.reportId ?? null);
                  setBugSubmitted(true);
                }}
                className="w-full min-h-[46px] rounded-xl bg-[#9333EA] hover:bg-[#A855F7] disabled:opacity-60 text-white font-bold text-sm transition-colors cursor-pointer"
              >
                {bugSubmitting ? 'Saving Report...' : 'Submit Bug Report'}
              </button>
            </div>
          );
        })()}
      </div>
    </div>

      <AnimatePresence>
        {confirmingReceipt && (
          <PaymentConfirmedOverlay
            key={
              confirmingReceipt.kind === 'deposit'
                ? `deposit-confirmed-${confirmingReceipt.utr}`
                : `withdraw-confirmed-${confirmingReceipt.amount}-${confirmingReceipt.destination}`
            }
            amount={confirmingReceipt.amount}
            title={
              confirmingReceipt.kind === 'deposit'
                ? 'Payment Confirmed'
                : 'Withdrawal Confirmed'
            }
            metaText={
              confirmingReceipt.kind === 'deposit'
                ? `${confirmingReceipt.payMethod} · UTR ${confirmingReceipt.utr}`
                : `${confirmingReceipt.via} · ${confirmingReceipt.destination}`
            }
            subtitle={
              confirmingReceipt.kind === 'deposit'
                ? 'Verification ke liye submit ho gaya hai'
                : 'Payout request processing ke liye submit ho gayi hai'
            }
            onDone={() => {
              if (confirmingReceipt.kind === 'deposit') {
                const confirmedUtr = confirmingReceipt.utr;
                setConfirmingReceipt(null);
                setSubmittedUtr(confirmedUtr);
              } else {
                setConfirmingReceipt(null);
                onClose();
              }
            }}
          />
        )}
      </AnimatePresence>
    </>
  );
}
