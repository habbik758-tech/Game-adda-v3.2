import { useCallback, useEffect, useRef, useState } from 'react';
import { Crown, User } from 'lucide-react';
import {
  computePlayerStatsAndLeaderboard,
  type LiveLeaderboardRow,
} from '../data/tournaments';
import type { TournamentMatch, UserProfile, WalletTransaction } from '../types';
import { CoinIcon } from './CoinIcon';

interface RanksViewProps {
  user: UserProfile;
  sessionToken: string | null;
  avatarUrl: string | null;
  matches: TournamentMatch[];
  joinedIds: Record<string, boolean>;
  transactions: WalletTransaction[];
  coins: number;
  winningCoins: number;
}

export function RanksView({
  user,
  sessionToken,
  avatarUrl,
  matches,
  joinedIds,
  transactions,
  coins,
  winningCoins,
}: RanksViewProps) {
  const currentUserRowRef = useRef<HTMLLIElement | null>(null);
  const [remoteLeaderboard, setRemoteLeaderboard] = useState<LiveLeaderboardRow[] | null>(null);
  const [remoteRank, setRemoteRank] = useState<number | null>(null);
  const [loadingBoard, setLoadingBoard] = useState(false);

  const fetchSharedLeaderboard = useCallback(async (silent = false) => {
    if (!silent) setLoadingBoard(true);
    try {
      const res = await fetch('/api/leaderboard', {
        cache: 'no-store',
        credentials: 'include',
        headers: sessionToken ? { Authorization: `Bearer ${sessionToken}` } : undefined,
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        playerRank?: number;
        leaderboard?: LiveLeaderboardRow[];
      };
      if (Array.isArray(data.leaderboard)) {
        setRemoteLeaderboard(data.leaderboard);
        setRemoteRank(typeof data.playerRank === 'number' ? data.playerRank : 0);
      }
    } catch {
      // Keep local fallback stats on transient network error
    } finally {
      if (!silent) setLoadingBoard(false);
    }
  }, [sessionToken]);

  useEffect(() => {
    void fetchSharedLeaderboard(false);
  }, [fetchSharedLeaderboard, winningCoins, transactions.length]);

  // Auto-sync every 10s while Ranks tab is visible, plus on focus / tab return
  useEffect(() => {
    const syncIfVisible = () => {
      if (document.visibilityState === 'visible') {
        void fetchSharedLeaderboard(true);
      }
    };
    const intervalId = window.setInterval(syncIfVisible, 10_000);
    window.addEventListener('focus', syncIfVisible);
    document.addEventListener('visibilitychange', syncIfVisible);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', syncIfVisible);
      document.removeEventListener('visibilitychange', syncIfVisible);
    };
  }, [fetchSharedLeaderboard]);

  const localStats = computePlayerStatsAndLeaderboard({
    user,
    matches,
    joinedIds,
    transactions,
    winningCoins,
  });

  const { totalMatches, totalKills, totalCoinsWon } = localStats;
  const leaderboard = remoteLeaderboard ?? localStats.leaderboard;
  const playerRank = remoteRank ?? localStats.playerRank;

  const displayName = user.gameName || user.ign;
  const isUnranked = playerRank === 0;

  const scrollToMyRow = () => {
    currentUserRowRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  return (
    <section className="space-y-5">
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
          Ranks &amp; Player Stats
        </h1>
        <p className="text-xs sm:text-sm text-[#A49EBD]">
          Aapka live tournament record aur Global Leaderboard standings.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Player Arena Card */}
        <div className="lg:col-span-5 bg-[#0D0B14] border border-[#261C3B] rounded-2xl p-5 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={displayName}
                  decoding="async"
                  className="w-11 h-11 rounded-full object-cover border border-[#A855F7]/70 shrink-0"
                />
              ) : (
                <span className="w-11 h-11 rounded-full bg-[#9333EA]/20 border border-[#261C3B] flex items-center justify-center text-[#C084FC] shrink-0">
                  <User className="w-5 h-5" aria-hidden="true" />
                </span>
              )}
              <div className="min-w-0">
                <p className="text-xs text-[#A49EBD]">Player Profile</p>
                <h2 className="font-[family-name:var(--font-display)] text-xl font-extrabold text-white truncate mt-0.5">
                  {displayName}
                </h2>
                <p className="text-xs text-[#A49EBD] font-[family-name:var(--font-mono)] tabular-nums truncate">
                  UID: {user.uid}
                </p>
              </div>
            </div>

            <div className="text-right shrink-0">
              <span className="block text-[11px] text-[#A49EBD]">Global Rank</span>
              <span className="font-[family-name:var(--font-mono)] text-2xl font-bold text-[#C084FC] tabular-nums">
                {isUnranked ? '—' : `#${playerRank}`}
              </span>
            </div>
          </div>

          {/* 2x2 Career Metrics */}
          <div className="grid grid-cols-2 gap-3 pt-3 border-t border-[#261C3B]">
            <div className="rounded-xl bg-[#07060B] border border-[#261C3B] p-3">
              <p className="text-xs text-[#A49EBD]">Matches</p>
              <p className="font-[family-name:var(--font-mono)] text-xl font-bold text-white tabular-nums mt-0.5">
                {totalMatches}
              </p>
              <p className="text-[11px] text-[#A49EBD] mt-0.5">Joined</p>
            </div>
            <div className="rounded-xl bg-[#07060B] border border-[#261C3B] p-3">
              <p className="text-xs text-[#A49EBD]">Total Kills</p>
              <p className="font-[family-name:var(--font-mono)] text-xl font-bold text-white tabular-nums mt-0.5">
                {totalKills}
              </p>
            </div>
            <div className="rounded-xl bg-[#07060B] border border-[#261C3B] p-3">
              <p className="text-xs text-[#A49EBD]">Coins Won</p>
              <p className="font-[family-name:var(--font-mono)] text-lg font-bold text-[#D8B4FE] tabular-nums mt-0.5 inline-flex items-center gap-1.5">
                <CoinIcon className="w-4 h-4" />
                <span>{totalCoinsWon.toLocaleString('en-IN')}</span>
              </p>
            </div>
            <div className="rounded-xl bg-[#07060B] border border-[#261C3B] p-3">
              <p className="text-xs text-[#A49EBD]">Wallet Balance</p>
              <p className="font-[family-name:var(--font-mono)] text-lg font-bold text-[#C084FC] tabular-nums mt-0.5 inline-flex items-center gap-1.5">
                <CoinIcon className="w-4 h-4" />
                <span>{coins.toLocaleString('en-IN')}</span>
              </p>
            </div>
          </div>
        </div>

        {/* Global Leaderboard */}
        <div className="lg:col-span-7 bg-[#0D0B14] border border-[#261C3B] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-[family-name:var(--font-display)] text-xl font-extrabold text-white">
              Global Leaderboard
            </h2>
            <span className="text-xs font-[family-name:var(--font-mono)] text-[#A49EBD] tabular-nums shrink-0">
              Top {leaderboard.length}
            </span>
          </div>

          {leaderboard.length === 0 ? (
            <div className="rounded-xl bg-[#07060B] border border-[#261C3B] p-6 text-center space-y-1">
              <p className="text-sm font-bold text-white">
                {loadingBoard ? 'Loading leaderboard...' : 'Leaderboard abhi fresh hai'}
              </p>
              <p className="text-xs text-[#A49EBD]">
                Matches khel kar coins jeetein aur #1 rank par aayein.
              </p>
            </div>
          ) : (
            <ol className="divide-y divide-[#261C3B] max-h-[480px] overflow-y-auto pr-1">
              {leaderboard.map((player, index) => (
                <li
                  key={player.isCurrentUser ? 'current-user' : (player.id ?? `${player.name}-${index}`)}
                  ref={player.isCurrentUser ? currentUserRowRef : undefined}
                  className={`py-3 px-2.5 flex items-center gap-3.5 ${
                    player.isCurrentUser
                      ? 'bg-[#9333EA]/15 rounded-xl border border-[#A855F7]/40'
                      : ''
                  }`}
                >
                  <span
                    className={`font-[family-name:var(--font-mono)] text-sm font-bold w-10 tabular-nums shrink-0 inline-flex items-center gap-1 ${
                      index === 0
                        ? 'text-[#C084FC]'
                        : index < 3
                        ? 'text-white'
                        : 'text-[#A49EBD]'
                    }`}
                  >
                    {index === 0 && <Crown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                    <span>#{index + 1}</span>
                  </span>

                  {player.isCurrentUser && avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={player.name}
                      decoding="async"
                      className="w-8 h-8 rounded-full object-cover border border-[#A855F7]/70 shrink-0"
                    />
                  ) : (
                    <span
                      className={`w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 border ${
                        player.isCurrentUser
                          ? 'bg-[#9333EA]/25 border-[#A855F7]/60 text-[#D8B4FE]'
                          : 'bg-[#07060B] border-[#261C3B] text-[#A49EBD]'
                      }`}
                      aria-hidden="true"
                    >
                      {player.name.slice(0, 2).toUpperCase()}
                    </span>
                  )}

                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-white truncate">
                      {player.name}
                      {player.isCurrentUser && (
                        <span className="ml-2 text-xs font-semibold text-[#C084FC]">(You)</span>
                      )}
                    </p>
                  </div>

                  <span className="font-[family-name:var(--font-mono)] text-sm font-bold text-[#C084FC] tabular-nums shrink-0 inline-flex items-center gap-1.5">
                    <CoinIcon className="w-4 h-4" />
                    <span>{player.wonCoins.toLocaleString('en-IN')}</span>
                  </span>
                </li>
              ))}
            </ol>
          )}

          {/* Pinned Your Rank Bar (bottom of Global Leaderboard) */}
          {playerRank === 0 ? (
            <div className="w-full rounded-xl bg-[#160F24] border border-[#A855F7]/50 px-3.5 py-3 flex items-center gap-3 shadow-[0_0_20px_rgba(147,51,234,0.18)]">
              <span className="w-9 h-9 rounded-full bg-[#9333EA]/25 border border-[#A855F7]/60 flex items-center justify-center font-[family-name:var(--font-mono)] text-xs font-bold text-[#D8B4FE] tabular-nums shrink-0">
                —
              </span>

              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={displayName}
                  decoding="async"
                  className="w-9 h-9 rounded-full object-cover border border-[#A855F7]/70 shrink-0"
                />
              ) : (
                <span className="w-9 h-9 rounded-full bg-[#07060B] border border-[#261C3B] flex items-center justify-center text-[#C084FC] shrink-0">
                  <User className="w-4 h-4" aria-hidden="true" />
                </span>
              )}

              <div className="flex-1 min-w-0">
                <p className="text-[11px] font-bold text-[#C084FC] leading-tight">
                  Your Rank
                </p>
                <p className="text-sm font-semibold text-white truncate mt-0.5">
                  You ({displayName}) <span aria-hidden="true">·</span>{' '}
                  <span className="text-[#A49EBD] font-normal">
                    not ranked
                  </span>
                </p>
              </div>

              <span className="font-[family-name:var(--font-mono)] text-sm font-bold text-[#C084FC] tabular-nums shrink-0 inline-flex items-center gap-1.5">
                <CoinIcon className="w-4 h-4" />
                <span>0</span>
              </span>
            </div>
          ) : (
            <button
              type="button"
              onClick={scrollToMyRow}
              aria-label="Scroll to your position in Global Leaderboard"
              className="w-full text-left rounded-xl bg-[#160F24] border border-[#A855F7]/50 hover:border-[#C084FC] px-3.5 py-3 flex items-center gap-3 transition-colors cursor-pointer shadow-[0_0_20px_rgba(147,51,234,0.18)]"
            >
              <span className="w-9 h-9 rounded-full bg-[#9333EA]/25 border border-[#A855F7]/60 flex items-center justify-center font-[family-name:var(--font-mono)] text-xs font-bold text-[#D8B4FE] tabular-nums shrink-0">
                #{playerRank}
              </span>

              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={displayName}
                  decoding="async"
                  className="w-9 h-9 rounded-full object-cover border border-[#A855F7]/70 shrink-0"
                />
              ) : (
                <span className="w-9 h-9 rounded-full bg-[#07060B] border border-[#261C3B] flex items-center justify-center text-[#C084FC] shrink-0">
                  <User className="w-4 h-4" aria-hidden="true" />
                </span>
              )}

              <div className="flex-1 min-w-0">
                <p className="text-[11px] font-bold text-[#C084FC] leading-tight">
                  Your Rank
                </p>
                <p className="text-sm font-semibold text-white truncate mt-0.5">
                  You ({displayName})
                </p>
              </div>

              <span className="font-[family-name:var(--font-mono)] text-sm font-bold text-[#C084FC] tabular-nums shrink-0 inline-flex items-center gap-1.5">
                <CoinIcon className="w-4 h-4" />
                <span>{totalCoinsWon.toLocaleString('en-IN')}</span>
              </span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
