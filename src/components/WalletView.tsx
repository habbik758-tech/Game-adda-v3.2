import { useEffect, useState } from 'react';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { formatMatchTime } from '../data/tournaments';
import type { TransactionKind, WalletTransaction } from '../types';
import { CoinIcon } from './CoinIcon';

interface WalletViewProps {
  coins: number;
  depositCoins: number;
  winningCoins: number;
  transactions: WalletTransaction[];
  txFilter: 'All' | TransactionKind;
  onTxFilterChange: (filter: 'All' | TransactionKind) => void;
  onOpenAddCoins: () => void;
  onOpenRedeem: () => void;
}

const TX_FILTERS: ('All' | TransactionKind)[] = ['All', 'Credit', 'Debit'];

export function WalletView({
  coins,
  depositCoins,
  winningCoins,
  transactions,
  txFilter,
  onTxFilterChange,
  onOpenAddCoins,
  onOpenRedeem,
}: WalletViewProps) {
  const [showAllOpen, setShowAllOpen] = useState(false);

  const recentTransactions = transactions.slice(0, 3);
  const filteredTransactions = transactions.filter(
    (tx) => txFilter === 'All' || tx.kind === txFilter
  );

  useEffect(() => {
    if (!showAllOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowAllOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showAllOpen]);

  return (
    <section className="space-y-5">
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
          Gamer Adda Coins Wallet
        </h1>
        <p className="text-xs sm:text-sm text-[#A49EBD]">
          Deposit aur Winning Coins dono se match join karein; Winning Coins withdrawal karein.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Coin Balance & Actions Card */}
        <div className="lg:col-span-5 bg-[#0D0B14] border border-[#261C3B] rounded-2xl p-5 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs text-[#A49EBD]">Total Gamer Adda Coins</p>
              <p className="font-[family-name:var(--font-mono)] text-3xl sm:text-4xl font-bold text-[#C084FC] tabular-nums mt-1 break-all">
                {coins.toLocaleString('en-IN')}
              </p>
              <p className="text-xs text-[#A49EBD] mt-1 font-[family-name:var(--font-mono)] tabular-nums">
                Deposit + Winning · 1 Coin = ₹1
              </p>
            </div>
            <div className="w-14 h-14 rounded-2xl bg-black border border-[#A855F7]/45 flex items-center justify-center shrink-0 shadow-[0_0_20px_rgba(168,85,247,0.25)] p-1">
              <CoinIcon className="w-11 h-11" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-3 border-t border-[#261C3B]">
            <div className="rounded-xl bg-[#07060B] border border-[#261C3B] p-3 min-w-0">
              <p className="text-xs text-[#A49EBD]">Deposit Coins</p>
              <p className="font-[family-name:var(--font-mono)] text-base sm:text-lg font-bold text-white tabular-nums mt-0.5 truncate inline-flex items-center gap-1.5">
                <CoinIcon className="w-4 h-4" />
                <span>{depositCoins.toLocaleString('en-IN')}</span>
              </p>
              <p className="text-[11px] text-[#A49EBD] mt-1">Match entry ke liye</p>
            </div>
            <div className="rounded-xl bg-[#07060B] border border-[#261C3B] p-3 min-w-0">
              <p className="text-xs text-[#A49EBD]">Winning Coins</p>
              <p className="font-[family-name:var(--font-mono)] text-base sm:text-lg font-bold text-[#D8B4FE] tabular-nums mt-0.5 truncate inline-flex items-center gap-1.5">
                <CoinIcon className="w-4 h-4" />
                <span>{winningCoins.toLocaleString('en-IN')}</span>
              </p>
              <p className="text-[11px] text-[#A49EBD] mt-1">Match &amp; Withdrawal</p>
            </div>
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={onOpenAddCoins}
              className="w-full min-h-[46px] rounded-xl bg-[#9333EA] hover:bg-[#A855F7] active:scale-[0.99] text-white font-bold text-sm transition-all cursor-pointer whitespace-nowrap shadow-[0_0_20px_rgba(147,51,234,0.35)]"
            >
              Deposit Coins
            </button>
            <button
              type="button"
              onClick={onOpenRedeem}
              className="w-full min-h-[46px] rounded-xl border border-[#261C3B] hover:border-[#A855F7]/70 text-white font-bold text-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              Withdrawal
            </button>
          </div>
        </div>

        {/* Compact Recent Coin History */}
        <div className="lg:col-span-7 bg-[#0D0B14] border border-[#261C3B] rounded-2xl p-5 space-y-3">
          <h2 className="font-[family-name:var(--font-display)] text-xl font-extrabold text-white">
            Coin History
          </h2>

          {recentTransactions.length === 0 ? (
            <p className="text-sm text-[#A49EBD] py-6 text-center">
              Abhi koi coin transaction nahi hai.
            </p>
          ) : (
            <ul className="divide-y divide-[#261C3B]">
              {recentTransactions.map((tx) => {
                const isCredit = tx.kind === 'Credit';
                const isPending = tx.status === 'Pending';
                const isRejected = tx.status === 'Rejected';

                return (
                  <li
                    key={tx.id}
                    className="py-3 flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">
                        {tx.text}
                      </p>
                      <p className="text-xs mt-0.5 text-[#A49EBD]">
                        <span
                          className={
                            isPending
                              ? 'text-[#C084FC] font-semibold'
                              : isRejected
                              ? 'text-[#F0ABFC] font-semibold'
                              : ''
                          }
                        >
                          {tx.status}
                        </span>
                        {tx.coinBucket && (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span>{tx.coinBucket}</span>
                          </>
                        )}
                      </p>
                    </div>
                    <span
                      className={`font-[family-name:var(--font-mono)] text-sm font-bold tabular-nums shrink-0 ${
                        isRejected
                          ? 'text-[#A49EBD] line-through'
                          : isCredit
                          ? 'text-[#C084FC]'
                          : 'text-white'
                      }`}
                    >
                      {tx.amt.replace(' Coins', '')}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}

          {transactions.length > 0 && (
            <button
              type="button"
              onClick={() => setShowAllOpen(true)}
              className="w-full min-h-[44px] px-4 rounded-xl border border-[#261C3B] hover:border-[#A855F7]/70 text-sm font-bold text-white flex items-center justify-between transition-colors cursor-pointer"
            >
              <span>Show all transactions</span>
              <ChevronRight className="w-4 h-4 text-[#C084FC]" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Full-Screen Right-Side Transactions Drawer */}
      <AnimatePresence>
        {showAllOpen && (
          <motion.div
            key="all-transactions-screen"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
            role="dialog"
            aria-modal="true"
            aria-label="All Transactions"
            className="fixed inset-0 z-50 bg-[#050507] text-white flex flex-col will-change-transform"
          >
            {/* Sticky Full-Screen Header */}
            <header className="sticky top-0 z-10 h-14 bg-[#050507]/98 md:bg-[#050507]/95 md:backdrop-blur-md border-b border-[#261C3B]">
              <div className="max-w-4xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={() => setShowAllOpen(false)}
                  className="min-h-[40px] px-2 -ml-2 inline-flex items-center gap-2 text-sm font-bold text-white hover:text-[#C084FC] transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-5 h-5" aria-hidden="true" />
                  <span>Back</span>
                </button>
                <h2 className="font-[family-name:var(--font-display)] text-xl font-extrabold tracking-tight truncate">
                  All Transactions
                </h2>
                <span className="text-xs text-[#A49EBD] font-[family-name:var(--font-mono)] tabular-nums shrink-0">
                  {filteredTransactions.length} total
                </span>
              </div>
            </header>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto">
              <div className="max-w-4xl mx-auto px-4 sm:px-6 py-5 space-y-5">
                {/* Filter Tabs */}
                <div
                  role="tablist"
                  aria-label="All transaction filter"
                  className="inline-flex p-1 bg-[#0D0B14] border border-[#261C3B] rounded-xl"
                >
                  {TX_FILTERS.map((filter) => {
                    const active = txFilter === filter;
                    return (
                      <button
                        key={filter}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => onTxFilterChange(filter)}
                        className={`min-h-[40px] px-4 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-[#9333EA] text-white'
                            : 'text-[#A49EBD] hover:text-white'
                        }`}
                      >
                        {filter}
                      </button>
                    );
                  })}
                </div>

                {/* Transactions List */}
                <div className="bg-[#0D0B14] border border-[#261C3B] rounded-2xl px-5">
                  {filteredTransactions.length === 0 ? (
                    <p className="text-sm text-[#A49EBD] py-8 text-center">
                      Is filter me koi transaction nahi hai.
                    </p>
                  ) : (
                    <ul className="divide-y divide-[#261C3B]">
                      {filteredTransactions.map((tx) => {
                        const isCredit = tx.kind === 'Credit';
                        const isPending = tx.status === 'Pending';
                        const isRejected = tx.status === 'Rejected';

                        return (
                          <li
                            key={tx.id}
                            className="py-4 flex items-center justify-between gap-4"
                          >
                            <div className="min-w-0 space-y-0.5">
                              <p className="text-sm font-semibold text-white truncate">
                                {tx.text}
                              </p>
                              <p className="text-xs text-[#A49EBD] tabular-nums">
                                <span
                                  className={
                                    isPending
                                      ? 'text-[#C084FC] font-semibold'
                                      : isRejected
                                      ? 'text-[#F0ABFC] font-semibold'
                                      : ''
                                  }
                                >
                                  {tx.status}
                                </span>
                                {tx.coinBucket && (
                                  <>
                                    <span aria-hidden="true"> · </span>
                                    <span>{tx.coinBucket}</span>
                                  </>
                                )}
                                <span aria-hidden="true"> · </span>
                                <span>{formatMatchTime(tx.createdAt)}</span>
                              </p>
                            </div>
                            <span
                              className={`font-[family-name:var(--font-mono)] text-sm font-bold tabular-nums shrink-0 ${
                                isRejected
                                  ? 'text-[#A49EBD] line-through'
                                  : isCredit
                                  ? 'text-[#C084FC]'
                                  : 'text-white'
                              }`}
                            >
                              {tx.amt}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
