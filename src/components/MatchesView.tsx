import { memo, useState } from 'react';
import { ChevronDown, Clock, Trophy } from 'lucide-react';
import {
  formatCountdown,
  formatMatchTime,
  formatModeTag,
  formatShortClock,
  getMatchPrizeDetails,
  getMatchStatus,
} from '../data/tournaments';
import { useLiveClock } from '../hooks/useLiveClock';
import type { MatchMode, MatchStatus, TournamentMatch } from '../types';
import { CoinIcon } from './CoinIcon';
import { MapArtwork } from './MapArtwork';

interface MatchesViewProps {
  matches: TournamentMatch[];
  statusFilter: MatchStatus;
  onStatusChange: (status: MatchStatus) => void;
  modeFilter: 'All' | MatchMode;
  onModeChange: (mode: 'All' | MatchMode) => void;
  joinedIds: Record<string, boolean>;
  joinedPositions?: Record<string, number>;
  getFilledSlots: (match: TournamentMatch) => number;
  onJoinPress: (match: TournamentMatch) => void;
  onOpenMyMatches?: () => void;
}

const STATUS_TABS: MatchStatus[] = ['Live', 'Upcoming', 'Results'];
const MODE_TABS: ('All' | MatchMode)[] = ['All', 'Solo', 'Duo', 'Squad', 'Clash Squad'];

export const MatchesView = memo(function MatchesView({
  matches,
  statusFilter,
  onStatusChange,
  modeFilter,
  onModeChange,
  joinedIds,
  joinedPositions = {},
  getFilledSlots,
  onJoinPress,
  onOpenMyMatches,
}: MatchesViewProps) {
  const now = useLiveClock(1000);
  const [expandedPrizes, setExpandedPrizes] = useState<Record<string, boolean>>({});

  const filtered = matches.filter(
    (m) =>
      getMatchStatus(m, now) === statusFilter &&
      (modeFilter === 'All' || m.mode === modeFilter)
  );

  const isUpcomingView = statusFilter === 'Upcoming';

  const sortedMatches = isUpcomingView
    ? [...filtered].sort((a, b) => a.at - b.at)
    : filtered;

  const togglePrizeSplit = (matchId: string) => {
    setExpandedPrizes((prev) => ({ ...prev, [matchId]: !prev[matchId] }));
  };

  return (
    <section className="space-y-6">
      {/* Header & Status Filter */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            Tournament Lobbies
          </h1>
          <p className="text-xs sm:text-sm text-[#A49EBD]">
            Match chuno aur Gamer Adda Coins se slot book karo.
          </p>
        </div>

        {/* Status Segmented Control */}
        <div
          role="tablist"
          aria-label="Match status filter"
          className="inline-flex p-1 bg-[#0D0B14] border border-[#261C3B] rounded-xl self-start"
        >
          {STATUS_TABS.map((status) => {
            const active = statusFilter === status;
            return (
              <button
                key={status}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onStatusChange(status)}
                className={`min-h-[40px] px-4 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#9333EA] text-white shadow-[0_0_16px_rgba(147,51,234,0.38)]'
                    : 'text-[#A49EBD] hover:text-white'
                }`}
              >
                {status}
              </button>
            );
          })}
        </div>
      </div>

      {/* Mode Filter Bar */}
      <div
        role="tablist"
        aria-label="Game mode filter"
        className="flex flex-wrap gap-2"
      >
        {MODE_TABS.map((mode) => {
          const active = modeFilter === mode;
          return (
            <button
              key={mode}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onModeChange(mode)}
              className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[#9333EA]/20 border-[#A855F7] text-white'
                  : 'bg-[#0D0B14] border-[#261C3B] text-[#A49EBD] hover:text-white hover:border-[#A855F7]/40'
              }`}
            >
              {mode}
            </button>
          );
        })}
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="bg-[#0D0B14] border border-[#261C3B] rounded-2xl p-8 text-center">
          <p className="text-sm text-[#A49EBD]">
            Is filter me abhi koi match nahi hai.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Match Grid */}
          {sortedMatches.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {sortedMatches.map((match) => {
                const filled = getFilledSlots(match);
                const isJoined = Boolean(joinedIds[match.id]);
                const bookedPos = joinedPositions[match.id];
                const isLive = statusFilter === 'Live';
                const isFull = filled >= match.slots;
                const remainingSlots = Math.max(0, match.slots - filled);
                const disabled = isJoined || isLive || isFull;
                const fillPct = Math.min(100, Math.round((filled / match.slots) * 100));
                const timeToStart = match.at - now;
                const isPrizeOpen = Boolean(expandedPrizes[match.id]);
                const { perKillCoins, rankPrizes } = getMatchPrizeDetails(match);

                return (
                  <article
                    key={match.id}
                    className="group bg-[#0D0B14] border border-[#261C3B] hover:border-[#A855F7]/50 transition-colors rounded-2xl overflow-hidden flex flex-col justify-between"
                  >
                    <div>
                      {/* Tactical Map Banner */}
                      <div className={`relative ${isJoined ? 'h-20' : 'h-28'}`}>
                        <MapArtwork
                          mapName={match.map}
                          alt={`${match.map} arena backdrop`}
                          className="w-full h-full"
                        />
                        <div
                          aria-hidden="true"
                          className="absolute inset-0 bg-gradient-to-t from-[#0D0B14] via-[#0D0B14]/45 to-black/35"
                        />

                        <div className="absolute inset-x-4 top-2.5 flex items-center justify-between gap-2 text-xs">
                          <span className="font-bold text-[#D8B4FE] tracking-wide truncate">
                            <span className="font-[family-name:var(--font-mono)] text-white tabular-nums">
                              {match.code}
                            </span>{' '}
                            <span aria-hidden="true">·</span> {formatModeTag(match.mode)}{' '}
                            <span aria-hidden="true">·</span> {match.map}
                          </span>

                          <span
                            className={`font-[family-name:var(--font-mono)] text-xs shrink-0 tabular-nums ${
                              isLive ? 'text-[#D8B4FE] font-bold' : 'text-white/90 font-semibold'
                            }`}
                          >
                            {isLive
                              ? 'LIVE NOW'
                              : isUpcomingView
                              ? formatShortClock(match.at)
                              : formatMatchTime(match.at)}
                          </span>
                        </div>

                        {isUpcomingView && (
                          <div className="absolute inset-x-4 bottom-2 flex items-baseline justify-between gap-2">
                            <span className="text-[11px] text-[#A49EBD]">
                              {isJoined ? 'Joined · Starts in' : 'Starts in'}
                            </span>
                            <span className="font-[family-name:var(--font-mono)] text-xs sm:text-sm font-bold text-[#C084FC] tabular-nums">
                              {formatCountdown(timeToStart)}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className={isJoined ? 'p-4 pt-2.5 space-y-2.5' : 'p-5 pt-3 space-y-3.5'}>
                        {/* Title */}
                        <h3 className={`font-[family-name:var(--font-display)] font-extrabold tracking-tight text-white leading-tight ${isJoined ? 'text-xl' : 'text-2xl'}`}>
                          {match.title}
                        </h3>

                        {/* Prize / Per Kill / Entry Stats */}
                        <div className={`grid grid-cols-3 gap-2 border-t border-[#261C3B] ${isJoined ? 'pt-2' : 'pt-3'}`}>
                          <div>
                            <p className="text-[11px] text-[#A49EBD]">Prize pool</p>
                            <p className="font-[family-name:var(--font-mono)] text-sm sm:text-base font-bold text-[#C084FC] tabular-nums inline-flex items-center gap-1">
                              <CoinIcon className="w-3.5 h-3.5" />
                              <span>{match.prizeCoins.toLocaleString('en-IN')}</span>
                            </p>
                          </div>
                          <div>
                            <p className="text-[11px] text-[#A49EBD]">Per kill</p>
                            <p className="font-[family-name:var(--font-mono)] text-sm sm:text-base font-bold text-[#D8B4FE] tabular-nums">
                              {perKillCoins > 0 ? perKillCoins.toLocaleString('en-IN') : 'Win'}
                            </p>
                          </div>
                          <div>
                            <p className="text-[11px] text-[#A49EBD]">Entry</p>
                            <p className="font-[family-name:var(--font-mono)] text-sm sm:text-base font-bold text-white tabular-nums">
                              {match.coins.toLocaleString('en-IN')}
                            </p>
                          </div>
                        </div>

                        {/* Interactive Rank Prize Split Toggle (Open Upcoming only) */}
                        {isUpcomingView && !isJoined && rankPrizes.length > 0 && (
                          <div className="border-t border-[#261C3B] pt-2.5">
                            <button
                              type="button"
                              aria-expanded={isPrizeOpen}
                              onClick={() => togglePrizeSplit(match.id)}
                              className="w-full min-h-[36px] flex items-center justify-between gap-2 text-xs font-semibold text-[#A49EBD] hover:text-white transition-colors cursor-pointer"
                            >
                              <span>Prize Split ({rankPrizes.length} ranks)</span>
                              <ChevronDown
                                className={`w-4 h-4 text-[#C084FC] transition-transform duration-200 ${
                                  isPrizeOpen ? 'rotate-180' : ''
                                }`}
                                aria-hidden="true"
                              />
                            </button>

                            {isPrizeOpen && (
                              <ul className="mt-1.5 divide-y divide-[#261C3B]">
                                {rankPrizes.map((rp) => (
                                  <li
                                    key={rp.rank}
                                    className="py-1.5 flex items-center justify-between gap-2 text-xs"
                                  >
                                    <span className="text-white/90">{rp.rank}</span>
                                    <span className="font-[family-name:var(--font-mono)] font-bold text-[#C084FC] tabular-nums">
                                      {rp.coins.toLocaleString('en-IN')} Coins
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Card Footer */}
                    <div className={isJoined ? 'px-4 pb-4' : 'px-5 pb-5'}>
                      {match.winner ? (
                        <div className="pt-3 border-t border-[#261C3B] flex items-center gap-2 text-sm font-bold text-[#D8B4FE]">
                          <Trophy className="w-4 h-4 shrink-0 text-[#C084FC]" aria-hidden="true" />
                          <span className="truncate">
                            Winner: {match.winner} ({match.kills} kills)
                          </span>
                        </div>
                      ) : statusFilter === 'Results' ? (
                        <div className="pt-3 border-t border-[#261C3B] flex items-center gap-2 text-sm font-semibold text-[#C084FC]">
                          <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span className="truncate">
                            Match completed · Result verifying
                          </span>
                        </div>
                      ) : isJoined && onOpenMyMatches ? (
                        <div className="space-y-2.5 pt-2 border-t border-[#261C3B]">
                          <div className="flex items-center justify-between text-xs text-[#A49EBD] tabular-nums">
                            <span>
                              {bookedPos ? `Seat #${bookedPos} booked` : 'Slot booked'}
                            </span>
                            <span>
                              {filled}/{match.slots} filled
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={onOpenMyMatches}
                            className="w-full min-h-[40px] rounded-xl bg-[#1D152C] hover:bg-[#261C3B] text-[#D8B4FE] border border-[#A855F7]/40 font-bold text-xs sm:text-sm transition-colors cursor-pointer whitespace-nowrap"
                          >
                            {bookedPos ? `Joined #${bookedPos} · Room Dekhein` : 'Joined · Room Dekhein'}
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-3 pt-1">
                          <div className="space-y-1.5">
                            <div className="h-1.5 w-full bg-[#261C3B] rounded-full overflow-hidden">
                              <div
                                className="h-full bg-[#A855F7] rounded-full transition-all duration-200"
                                style={{ width: `${fillPct}%` }}
                              />
                            </div>
                            <div className="flex items-center justify-between text-xs text-[#A49EBD] tabular-nums">
                              <span>
                                {isFull
                                  ? `${filled}/${match.slots} slots full`
                                  : remainingSlots <= 10
                                  ? `${filled}/${match.slots} · Only ${remainingSlots} left`
                                  : `${filled}/${match.slots} slots bhare`}
                              </span>
                              <span>{fillPct}%</span>
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={disabled}
                            onClick={() => onJoinPress(match)}
                            className={`w-full min-h-[44px] rounded-xl font-bold text-sm transition-all whitespace-nowrap ${
                              disabled
                                ? 'bg-[#1D152C] text-[#A49EBD] border border-[#261C3B] cursor-not-allowed'
                                : 'bg-[#9333EA] hover:bg-[#A855F7] active:scale-[0.99] text-white cursor-pointer shadow-[0_0_20px_rgba(147,51,234,0.3)]'
                            }`}
                          >
                            {isJoined
                              ? 'Joined'
                              : isLive
                              ? 'Match chal raha hai'
                              : isFull
                              ? 'Slots full'
                              : 'Join Match'}
                          </button>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
});
