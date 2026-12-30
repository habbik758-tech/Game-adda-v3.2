import { memo, useState } from 'react';
import { Check, Clock, Copy, Lock, Trophy, Unlock } from 'lucide-react';
import {
  formatCountdown,
  formatMatchTime,
  formatModeTag,
  formatShortClock,
  getMatchPrizeDetails,
  MATCH_DURATION_MS,
  ROOM_UNLOCK_WINDOW_MS,
} from '../data/tournaments';
import { useLiveClock } from '../hooks/useLiveClock';
import type { TournamentMatch } from '../types';
import { CoinIcon } from './CoinIcon';
import { MapArtwork } from './MapArtwork';

type MyMatchFilter = 'All' | 'Active' | 'Completed';

interface MyMatchesViewProps {
  matches: TournamentMatch[];
  joinedIds: Record<string, boolean>;
  joinedPositions?: Record<string, number>;
  onBrowseMatches: () => void;
}

const FILTER_TABS: MyMatchFilter[] = ['All', 'Active', 'Completed'];

export const MyMatchesView = memo(function MyMatchesView({
  matches,
  joinedIds,
  joinedPositions = {},
  onBrowseMatches,
}: MyMatchesViewProps) {
  const now = useLiveClock(1000);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [copyError, setCopyError] = useState('');
  const [filter, setFilter] = useState<MyMatchFilter>('All');

  const myMatches = matches
    .filter((m) => joinedIds[m.id])
    .sort((a, b) => {
      const aDone = a.winner || a.at - now <= -MATCH_DURATION_MS ? 1 : 0;
      const bDone = b.winner || b.at - now <= -MATCH_DURATION_MS ? 1 : 0;
      if (aDone !== bDone) return aDone - bDone;
      return b.at - a.at;
    });

  const visibleMatches = myMatches.filter((m) => {
    const isCompleted = Boolean(m.winner) || m.at - now <= -MATCH_DURATION_MS;
    if (filter === 'Active') return !isCompleted;
    if (filter === 'Completed') return isCompleted;
    return true;
  });

  const handleCopy = async (label: string, value: string) => {
    setCopyError('');
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(label);
      window.setTimeout(() => setCopiedKey((prev) => (prev === label ? null : prev)), 2000);
    } catch {
      setCopyError('Copy blocked — Room ID/Password ko select karke manually copy karein.');
      window.setTimeout(() => setCopyError(''), 3000);
    }
  };

  return (
    <section className="space-y-5">
      {/* Header & Filter Switch */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            My Matches
          </h1>
          <p className="text-xs sm:text-sm text-[#A49EBD]">
            Room ID aur Password match se 10 min pehle khulta hai; match ke baad yahin result dikhta hai.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Filter my matches"
          className="inline-flex p-1 bg-[#0D0B14] border border-[#261C3B] rounded-xl self-start"
        >
          {FILTER_TABS.map((tab) => {
            const active = filter === tab;
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(tab)}
                className={`min-h-[40px] px-4 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#9333EA] text-white shadow-[0_0_16px_rgba(147,51,234,0.35)]'
                    : 'text-[#A49EBD] hover:text-white'
                }`}
              >
                {tab}
              </button>
            );
          })}
        </div>
      </div>

      {copyError && (
        <p
          role="alert"
          className="text-xs font-semibold text-[#F0ABFC] bg-[#9333EA]/15 border border-[#A855F7]/40 rounded-xl px-3.5 py-2.5"
        >
          {copyError}
        </p>
      )}

      {myMatches.length === 0 ? (
        <div className="bg-[#0D0B14] border border-[#261C3B] rounded-2xl p-8 text-center space-y-4">
          <p className="text-sm text-[#A49EBD]">
            Aapne abhi koi match join nahi kiya.
          </p>
          <button
            type="button"
            onClick={onBrowseMatches}
            className="min-h-[44px] px-5 rounded-xl bg-[#9333EA] hover:bg-[#A855F7] text-white text-sm font-bold transition-colors cursor-pointer whitespace-nowrap shadow-[0_0_20px_rgba(147,51,234,0.3)]"
          >
            Matches dekhein
          </button>
        </div>
      ) : visibleMatches.length === 0 ? (
        <div className="bg-[#0D0B14] border border-[#261C3B] rounded-2xl p-8 text-center">
          <p className="text-sm text-[#A49EBD]">
            Is filter me abhi koi contested match nahi hai.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleMatches.map((match) => {
            const timeLeft = match.at - now;
            const isResultDeclared = Boolean(match.winner);
            const isResultPending = !isResultDeclared && timeLeft <= -MATCH_DURATION_MS;
            const unlocked = !isResultDeclared && !isResultPending && timeLeft <= ROOM_UNLOCK_WINDOW_MS;
            const seatPos = joinedPositions[match.id];
            const { perKillCoins } = getMatchPrizeDetails(match);

            const statusLabel = isResultDeclared
              ? 'Match completed'
              : isResultPending
              ? 'Match khatam · Result pending'
              : timeLeft > 0
              ? `Match shuru hoga: ${formatCountdown(timeLeft)}`
              : 'Match LIVE hai';

            const currentStage = isResultDeclared || isResultPending ? 3 : unlocked ? 2 : 1;

            const boxTone =
              isResultDeclared || unlocked
                ? 'border-[#A855F7]/75 bg-[#07060B]'
                : isResultPending
                ? 'border-[#A49EBD]/40 bg-[#07060B]'
                : 'border-[#9333EA]/45 bg-[#07060B]';

            return (
              <article
                key={match.id}
                className="group bg-[#0D0B14] border border-[#261C3B] hover:border-[#A855F7]/45 transition-colors rounded-2xl overflow-hidden flex flex-col justify-between"
              >
                {/* Ticket Header with Tactical Map Backdrop */}
                <div className="relative h-28">
                  <MapArtwork
                    mapName={match.map}
                    alt={`${match.map} contested match backdrop`}
                    className="w-full h-full"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#0D0B14] via-[#0D0B14]/60 to-black/45"
                  />

                  <div className="absolute inset-x-4 top-3 flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#D8B4FE] truncate">
                      {formatModeTag(match.mode)} <span aria-hidden="true">·</span> {match.map}
                      <span aria-hidden="true"> · </span>
                      <span className="text-[#A49EBD] font-normal tabular-nums">
                        {formatMatchTime(match.at)}
                      </span>
                    </span>

                    <button
                      type="button"
                      aria-label={`Copy match code ${match.code}`}
                      onClick={() => handleCopy(`${match.id}-code`, match.code)}
                      className="min-h-[30px] px-2.5 inline-flex items-center gap-1.5 rounded-lg bg-[#050507]/75 border border-[#261C3B] hover:border-[#A855F7]/70 text-xs font-[family-name:var(--font-mono)] font-bold text-[#C084FC] tabular-nums shrink-0 cursor-pointer"
                    >
                      <span>{match.code}</span>
                      {copiedKey === `${match.id}-code` ? (
                        <Check className="w-3.5 h-3.5 text-[#D8B4FE]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-[#A49EBD]" />
                      )}
                    </button>
                  </div>

                  <div className="absolute inset-x-4 bottom-2.5 flex items-end justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="font-[family-name:var(--font-display)] text-2xl font-extrabold text-white leading-tight truncate">
                        {match.title}
                      </h2>
                      <p
                        className={`text-xs font-[family-name:var(--font-mono)] tabular-nums mt-0.5 ${
                          isResultDeclared
                            ? 'text-[#D8B4FE] font-semibold'
                            : timeLeft <= 0 && !isResultPending
                            ? 'text-[#C084FC] font-bold'
                            : 'text-[#A49EBD]'
                        }`}
                      >
                        {statusLabel}
                      </p>
                    </div>

                    {seatPos ? (
                      <div className="text-right shrink-0">
                        <span className="block text-[10px] text-[#A49EBD]">Seat</span>
                        <span className="font-[family-name:var(--font-mono)] text-base font-bold text-[#C084FC] tabular-nums">
                          #{seatPos}
                        </span>
                      </div>
                    ) : null}
                  </div>
                </div>

                {/* Ticket Body */}
                <div className="p-4 sm:p-5 space-y-4">
                  {/* Match Phase Timeline + Quick Stakes */}
                  <div className="space-y-3">
                    <div className="grid grid-cols-3 gap-2 text-[11px]">
                      <div className="space-y-1">
                        <div className="h-1 rounded-full bg-[#A855F7]" />
                        <span className="block font-semibold text-white">1. Slot Booked</span>
                      </div>
                      <div className="space-y-1">
                        <div
                          className={`h-1 rounded-full ${
                            currentStage >= 2 ? 'bg-[#A855F7]' : 'bg-[#261C3B]'
                          }`}
                        />
                        <span
                          className={`block font-semibold ${
                            currentStage >= 2 ? 'text-white' : 'text-[#A49EBD]'
                          }`}
                        >
                          2. Room Open
                        </span>
                      </div>
                      <div className="space-y-1">
                        <div
                          className={`h-1 rounded-full ${
                            currentStage >= 3 ? 'bg-[#A855F7]' : 'bg-[#261C3B]'
                          }`}
                        />
                        <span
                          className={`block font-semibold ${
                            currentStage >= 3 ? 'text-white' : 'text-[#A49EBD]'
                          }`}
                        >
                          3. Result
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-[#261C3B] text-xs">
                      <div>
                        <span className="block text-[11px] text-[#A49EBD]">Prize Pool</span>
                        <span className="font-[family-name:var(--font-mono)] font-bold text-[#C084FC] tabular-nums inline-flex items-center gap-1 mt-0.5">
                          <CoinIcon className="w-3.5 h-3.5" />
                          <span>{match.prizeCoins.toLocaleString('en-IN')}</span>
                        </span>
                      </div>
                      <div>
                        <span className="block text-[11px] text-[#A49EBD]">Per Kill</span>
                        <span className="font-[family-name:var(--font-mono)] font-bold text-[#D8B4FE] tabular-nums block mt-0.5">
                          {perKillCoins > 0 ? `${perKillCoins.toLocaleString('en-IN')} Coins` : 'Win Only'}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[11px] text-[#A49EBD]">Entry Paid</span>
                        <span className="font-[family-name:var(--font-mono)] font-bold text-white tabular-nums block mt-0.5">
                          {match.coins.toLocaleString('en-IN')} Coins
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Preserved Room Credentials / Result Pending / Match Result Vault */}
                  <div className={`rounded-xl border border-dashed p-4 ${boxTone}`}>
                    {isResultDeclared ? (
                      <div className="space-y-3">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-[#D8B4FE]">
                          <Trophy className="w-3.5 h-3.5 text-[#C084FC]" aria-hidden="true" />
                          <span>Match Result</span>
                        </div>

                        <div className="grid grid-cols-2 gap-3 text-xs">
                          <div className="space-y-0.5">
                            <span className="block text-[#A49EBD]">Winner</span>
                            <p className="font-bold text-sm text-white truncate">
                              {match.winner}
                            </p>
                            <p className="text-[#A49EBD] font-[family-name:var(--font-mono)] tabular-nums">
                              {match.kills ?? 0} kills
                            </p>
                          </div>

                          <div className="space-y-0.5">
                            <span className="block text-[#A49EBD]">Your Result</span>
                            <p className="font-bold text-sm text-white font-[family-name:var(--font-mono)] tabular-nums">
                              {match.userRank ? `#${match.userRank}` : 'Played'}
                              {typeof match.userKills === 'number' ? ` · ${match.userKills} kills` : ''}
                            </p>
                            <p
                              className={`font-[family-name:var(--font-mono)] font-bold tabular-nums ${
                                (match.userWonCoins ?? 0) > 0 ? 'text-[#C084FC]' : 'text-[#A49EBD]'
                              }`}
                            >
                              +{(match.userWonCoins ?? 0).toLocaleString('en-IN')} Winning Coins
                            </p>
                          </div>
                        </div>
                      </div>
                    ) : isResultPending ? (
                      <div className="flex flex-col items-center text-center py-2 space-y-1.5">
                        <div className="inline-flex items-center gap-1.5 text-sm font-bold text-white">
                          <Clock className="w-4 h-4 text-[#C084FC]" aria-hidden="true" />
                          <span>Result Pending</span>
                        </div>
                        <p className="text-xs text-[#A49EBD]">
                          Match khatam ho chuka hai. Verify hone par result yahin dikhega.
                        </p>
                      </div>
                    ) : unlocked ? (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-[#D8B4FE]">
                            <Unlock className="w-3.5 h-3.5 text-[#C084FC]" aria-hidden="true" />
                            <span>Room credentials unlocked</span>
                          </div>
                          {match.room && match.pass && (
                            <button
                              type="button"
                              onClick={() =>
                                handleCopy(
                                  `${match.id}-both`,
                                  `Room ID: ${match.room} | Pass: ${match.pass}`
                                )
                              }
                              className="text-[11px] font-bold text-[#C084FC] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                            >
                              {copiedKey === `${match.id}-both` ? 'Copied' : 'Copy Both'}
                            </button>
                          )}
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <span className="block text-xs text-[#A49EBD]">Room ID</span>
                            <div className="flex items-center gap-2">
                              <span className="font-[family-name:var(--font-mono)] text-xl font-bold text-[#C084FC] tracking-widest tabular-nums select-all">
                                {match.room || 'N/A'}
                              </span>
                              {match.room && (
                                <button
                                  type="button"
                                  aria-label="Copy Room ID"
                                  onClick={() => handleCopy(`${match.id}-room`, match.room!)}
                                  className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-[#261C3B] text-[#A49EBD] hover:text-white hover:border-[#A855F7]/60 cursor-pointer"
                                >
                                  {copiedKey === `${match.id}-room` ? (
                                    <Check className="w-4 h-4 text-[#C084FC]" />
                                  ) : (
                                    <Copy className="w-4 h-4" />
                                  )}
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="space-y-1">
                            <span className="block text-xs text-[#A49EBD]">Password</span>
                            <div className="flex items-center gap-2">
                              <span className="font-[family-name:var(--font-mono)] text-xl font-bold text-[#C084FC] tracking-widest tabular-nums select-all">
                                {match.pass || 'N/A'}
                              </span>
                              {match.pass && (
                                <button
                                  type="button"
                                  aria-label="Copy Room Password"
                                  onClick={() => handleCopy(`${match.id}-pass`, match.pass!)}
                                  className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-[#261C3B] text-[#A49EBD] hover:text-white hover:border-[#A855F7]/60 cursor-pointer"
                                >
                                  {copiedKey === `${match.id}-pass` ? (
                                    <Check className="w-4 h-4 text-[#C084FC]" />
                                  ) : (
                                    <Copy className="w-4 h-4" />
                                  )}
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center text-center py-2 space-y-1.5">
                        <div className="inline-flex items-center gap-1.5 text-sm font-bold text-white">
                          <Lock className="w-4 h-4 text-[#C084FC]" aria-hidden="true" />
                          <span>Room locked</span>
                        </div>
                        <p className="text-xs text-[#A49EBD] font-[family-name:var(--font-mono)] tabular-nums">
                          {formatShortClock(match.at - ROOM_UNLOCK_WINDOW_MS)} par khulega{' '}
                          <span aria-hidden="true">·</span>{' '}
                          {formatCountdown(timeLeft - ROOM_UNLOCK_WINDOW_MS)} baad
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
});
