import type {
  CoinPack,
  LeaderboardEntry,
  MatchMode,
  MatchStatus,
  SupportConfig,
  TournamentMatch,
  UserProfile,
  WalletTransaction,
} from '../types';

export const SUPPORT_NUMBER = '910000000000';
export const SUPPORT_EMAIL = 'support@gameradda.in';
export const SUPPORT_TELEGRAM = 'gameraddacare';

export const DEFAULT_SUPPORT_CONFIG: SupportConfig = {
  addressNotice: 'REPLY TIME ONLY 10AM – 10PM FIX !!',
  email: SUPPORT_EMAIL,
  telegram: SUPPORT_TELEGRAM,
  whatsapp: SUPPORT_NUMBER,
  street: 'INDIAN ESPORTS COMMUNITY',
  timeNotice: "10AM – 10PM • SO DON'T SPAM MESSAGE JUST WAIT FOR OUR REPLY",
};
export const MINUTE_MS = 60_000;
export const QUARTER_HOUR_MS = 15 * MINUTE_MS;
export const HALF_HOUR_MS = 30 * MINUTE_MS;
export const ROOM_UNLOCK_WINDOW_MS = 10 * MINUTE_MS;
export const MATCH_DURATION_MS = 15 * MINUTE_MS;

export function createInitialMatches(_now: number = Date.now()): TournamentMatch[] {
  return [];
}

export function ensureUpcomingMatches(
  existing: TournamentMatch[],
  _now: number
): TournamentMatch[] {
  return existing;
}

export const LEADERBOARD: LeaderboardEntry[] = [];

export const COIN_PACKS: CoinPack[] = [
  { coins: 500, label: 'Starter Pack' },
  { coins: 1100, label: 'Pro Pack', bonus: '100 bonus' },
  { coins: 3000, label: 'Squad Pack', bonus: '500 bonus' },
];

export const TOURNAMENT_RULES: string[] = [
  'Hack, mod APK, panel ya script use karne par permanent ban.',
  'Teaming (dusri team se mil kar khelna) mana hai.',
  'Sirf registered UID se hi room me aayein. Emulator allowed nahi.',
  'Room ID aur Password kisi ko share na karein.',
  'Match time se 5 minute pehle room me pahunchein.',
  'Result par shikayat 30 minute ke andar screenshot ke saath bhejein.',
];

export const INITIAL_TRANSACTIONS: WalletTransaction[] = [];

export function formatMatchTime(timestamp: number): string {
  return new Date(timestamp).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

export function formatModeTag(mode: MatchMode): string {
  return `#${mode.replace(/\s+/g, '')}`;
}

export function formatShortClock(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

export function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${hours ? `${hours}h ` : ''}${minutes}m ${seconds}s`;
}

export function getMatchStatus(match: TournamentMatch, now: number): MatchStatus {
  if (match.winner || now >= match.at + MATCH_DURATION_MS) return 'Results';
  if (now >= match.at) return 'Live';
  return 'Upcoming';
}

export function getMatchPrizeDetails(match: TournamentMatch): {
  perKillCoins: number;
  rankPrizes: { rank: string; coins: number }[];
} {
  if (
    typeof match.perKillCoins === 'number' &&
    Array.isArray(match.rankPrizes) &&
    match.rankPrizes.length > 0
  ) {
    return {
      perKillCoins: match.perKillCoins,
      rankPrizes: match.rankPrizes,
    };
  }

  if (match.mode === 'Clash Squad') {
    return {
      perKillCoins: 0,
      rankPrizes: [{ rank: '#1 Winner Team', coins: match.prizeCoins }],
    };
  }

  if (match.coins <= 20) {
    return {
      perKillCoins: 5,
      rankPrizes: [
        { rank: '#1 Booyah', coins: Math.round(match.prizeCoins * 0.5) },
        { rank: '#2 Runner-up', coins: Math.round(match.prizeCoins * 0.3) },
        { rank: '#3 Position', coins: Math.round(match.prizeCoins * 0.2) },
      ],
    };
  }

  const perKillCoins = Math.max(50, Math.round((match.coins * 0.4) / 10) * 10);
  return {
    perKillCoins,
    rankPrizes: [
      { rank: '#1 Booyah', coins: Math.round(match.prizeCoins * 0.3) },
      { rank: '#2 Runner-up', coins: Math.round(match.prizeCoins * 0.15) },
      { rank: '#3 Position', coins: Math.round(match.prizeCoins * 0.08) },
    ],
  };
}

export interface LiveLeaderboardRow extends LeaderboardEntry {
  isCurrentUser?: boolean;
}

export function computePlayerStatsAndLeaderboard(params: {
  user: UserProfile;
  matches: TournamentMatch[];
  joinedIds: Record<string, boolean>;
  transactions: WalletTransaction[];
  winningCoins: number;
}): {
  totalMatches: number;
  totalKills: number;
  totalCoinsWon: number;
  playerRank: number;
  leaderboard: LiveLeaderboardRow[];
} {
  const { user, matches, joinedIds, transactions, winningCoins } = params;
  const joinedMatches = matches.filter((m) => Boolean(joinedIds[m.id]));
  const totalMatches = joinedMatches.length;
  const totalKills = joinedMatches.reduce((sum, m) => sum + (m.userKills ?? 0), 0);
  const matchWonCoins = joinedMatches.reduce((sum, m) => sum + (m.userWonCoins ?? 0), 0);

  const redeemedWinning = transactions
    .filter(
      (tx) =>
        tx.kind === 'Debit' &&
        tx.status !== 'Rejected' &&
        tx.coinBucket === 'Winning' &&
        (tx.text.startsWith('Withdrawal') || tx.text.startsWith('Redeem'))
    )
    .reduce((sum, tx) => sum + (Number(tx.amt.replace(/[^\d]/g, '')) || 0), 0);

  const totalCoinsWon = Math.max(matchWonCoins, winningCoins + redeemedWinning);

  const playerEntry: LiveLeaderboardRow = {
    name: user.gameName || user.ign,
    kills: totalKills,
    wonCoins: totalCoinsWon,
    isCurrentUser: true,
  };

  const isUnranked = totalCoinsWon === 0;

  const sortedLeaderboard: LiveLeaderboardRow[] = (
    isUnranked
      ? LEADERBOARD.map((entry) => ({ ...entry, isCurrentUser: false }))
      : [
          ...LEADERBOARD.map((entry) => ({ ...entry, isCurrentUser: false })),
          playerEntry,
        ]
  ).sort((a, b) => {
    if (b.wonCoins !== a.wonCoins) return b.wonCoins - a.wonCoins;
    return a.isCurrentUser ? -1 : b.isCurrentUser ? 1 : 0;
  });

  const playerRank = isUnranked
    ? 0
    : sortedLeaderboard.findIndex((entry) => entry.isCurrentUser) + 1;

  const leaderboard = sortedLeaderboard.slice(0, 50);

  return {
    totalMatches,
    totalKills,
    totalCoinsWon,
    playerRank,
    leaderboard,
  };
}
