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

export function createInitialMatches(now: number = Date.now()): TournamentMatch[] {
  const firstUpcomingSlot =
    Math.ceil((now + 11 * MINUTE_MS) / QUARTER_HOUR_MS) * QUARTER_HOUR_MS;
  const liveSlot = Math.floor(now / QUARTER_HOUR_MS) * QUARTER_HOUR_MS;

  return [
    {
      id: 'm1',
      code: '#583',
      title: 'Friday Night Squad',
      mode: 'Squad',
      map: 'Bermuda',
      prizeCoins: 20000,
      coins: 500,
      perKillCoins: 200,
      rankPrizes: [
        { rank: '#1 Booyah', coins: 6000 },
        { rank: '#2 Runner-up', coins: 3000 },
        { rank: '#3 Position', coins: 1500 },
      ],
      at: firstUpcomingSlot,
      slots: 48,
      filled: 36,
    },
    {
      id: 'm8',
      code: '#247',
      title: 'Quick Solo 15',
      mode: 'Solo',
      map: 'Bermuda',
      prizeCoins: 50,
      coins: 15,
      perKillCoins: 5,
      rankPrizes: [
        { rank: '#1 Booyah', coins: 25 },
        { rank: '#2 Runner-up', coins: 15 },
        { rank: '#3 Position', coins: 10 },
      ],
      at: firstUpcomingSlot + 15 * MINUTE_MS,
      slots: 48,
      filled: 14,
    },
    {
      id: 'm2',
      code: '#914',
      title: 'Solo Rush',
      mode: 'Solo',
      map: 'Purgatory',
      prizeCoins: 8000,
      coins: 200,
      perKillCoins: 100,
      rankPrizes: [
        { rank: '#1 Booyah', coins: 2500 },
        { rank: '#2 Runner-up', coins: 1200 },
        { rank: '#3 Position', coins: 600 },
      ],
      at: firstUpcomingSlot + 30 * MINUTE_MS,
      slots: 48,
      filled: 21,
    },
    {
      id: 'm3',
      code: '#368',
      title: 'Duo Domination',
      mode: 'Duo',
      map: 'Kalahari',
      prizeCoins: 12000,
      coins: 400,
      perKillCoins: 150,
      rankPrizes: [
        { rank: '#1 Booyah', coins: 4000 },
        { rank: '#2 Runner-up', coins: 2000 },
        { rank: '#3 Position', coins: 1000 },
      ],
      at: firstUpcomingSlot + 60 * MINUTE_MS,
      slots: 48,
      filled: 48,
    },
    {
      id: 'm4',
      code: '#729',
      title: 'Clash Squad 4v4',
      mode: 'Clash Squad',
      map: 'Alpine',
      prizeCoins: 5000,
      coins: 300,
      perKillCoins: 0,
      rankPrizes: [{ rank: '#1 Winner Team', coins: 5000 }],
      at: firstUpcomingSlot + 90 * MINUTE_MS,
      slots: 8,
      filled: 3,
    },
    {
      id: 'm5',
      code: '#492',
      title: 'Sunday Solo Cup',
      mode: 'Solo',
      map: 'Bermuda',
      prizeCoins: 15000,
      coins: 250,
      perKillCoins: 150,
      rankPrizes: [
        { rank: '#1 Booyah', coins: 5000 },
        { rank: '#2 Runner-up', coins: 2500 },
        { rank: '#3 Position', coins: 1200 },
      ],
      at: liveSlot,
      slots: 48,
      filled: 48,
    },
    {
      id: 'm6',
      code: '#835',
      title: 'Squad Showdown',
      mode: 'Squad',
      map: 'Nexterra',
      prizeCoins: 30000,
      coins: 600,
      perKillCoins: 250,
      rankPrizes: [
        { rank: '#1 Booyah', coins: 10000 },
        { rank: '#2 Runner-up', coins: 5000 },
        { rank: '#3 Position', coins: 2500 },
      ],
      at: liveSlot - 30 * MINUTE_MS,
      slots: 48,
      filled: 48,
      winner: 'Team VIPER',
      kills: 17,
      userRank: 4,
      userKills: 0,
      userWonCoins: 0,
    },
    {
      id: 'm7',
      code: '#617',
      title: 'Clash Night',
      mode: 'Clash Squad',
      map: 'Kalahari',
      prizeCoins: 4000,
      coins: 250,
      perKillCoins: 0,
      rankPrizes: [{ rank: '#1 Winner Team', coins: 4000 }],
      at: liveSlot - 60 * MINUTE_MS,
      slots: 8,
      filled: 8,
      winner: 'RAGE x4',
      kills: 12,
    },
  ];
}

const UPCOMING_TEMPLATES: Array<
  Pick<
    TournamentMatch,
    'title' | 'mode' | 'map' | 'prizeCoins' | 'coins' | 'perKillCoins' | 'rankPrizes' | 'slots' | 'filled'
  >
> = [
  {
    title: 'Quick Solo 15',
    mode: 'Solo',
    map: 'Bermuda',
    prizeCoins: 50,
    coins: 15,
    perKillCoins: 5,
    rankPrizes: [
      { rank: '#1 Booyah', coins: 25 },
      { rank: '#2 Runner-up', coins: 15 },
      { rank: '#3 Position', coins: 10 },
    ],
    slots: 48,
    filled: 12,
  },
  {
    title: 'Evening Squad Battle',
    mode: 'Squad',
    map: 'Purgatory',
    prizeCoins: 20000,
    coins: 500,
    perKillCoins: 200,
    rankPrizes: [
      { rank: '#1 Booyah', coins: 6000 },
      { rank: '#2 Runner-up', coins: 3000 },
      { rank: '#3 Position', coins: 1500 },
    ],
    slots: 48,
    filled: 28,
  },
  {
    title: 'Duo Strike',
    mode: 'Duo',
    map: 'Kalahari',
    prizeCoins: 10000,
    coins: 300,
    perKillCoins: 120,
    rankPrizes: [
      { rank: '#1 Booyah', coins: 3500 },
      { rank: '#2 Runner-up', coins: 1800 },
      { rank: '#3 Position', coins: 900 },
    ],
    slots: 48,
    filled: 19,
  },
  {
    title: 'Clash Squad Arena',
    mode: 'Clash Squad',
    map: 'Alpine',
    prizeCoins: 5000,
    coins: 250,
    perKillCoins: 0,
    rankPrizes: [{ rank: '#1 Winner Team', coins: 5000 }],
    slots: 8,
    filled: 4,
  },
];

const EXTRA_CODES = ['#318', '#642', '#785', '#429', '#853', '#294', '#571', '#936'];

export function ensureUpcomingMatches(
  existing: TournamentMatch[],
  now: number
): TournamentMatch[] {
  const upcomingCount = existing.filter(
    (m) => !m.winner && m.at > now
  ).length;
  if (upcomingCount >= 3) {
    return existing;
  }

  const nextList = [...existing];
  const latestAt = Math.max(now, ...nextList.map((m) => m.at));
  let nextSlot =
    Math.ceil((Math.max(now + 11 * MINUTE_MS, latestAt + HALF_HOUR_MS)) / HALF_HOUR_MS) *
    HALF_HOUR_MS;

  let added = 0;
  let seq = nextList.length;
  while (upcomingCount + added < 4) {
    const tpl = UPCOMING_TEMPLATES[seq % UPCOMING_TEMPLATES.length];
    const code = EXTRA_CODES[seq % EXTRA_CODES.length];
    const id = `m-auto-${nextSlot}`;
    if (!nextList.some((m) => m.id === id)) {
      nextList.push({
        id,
        code,
        ...tpl,
        at: nextSlot,
      });
      added += 1;
    }
    nextSlot += HALF_HOUR_MS;
    seq += 1;
  }

  return nextList;
}

export const LEADERBOARD: LeaderboardEntry[] = [
  { name: 'VIPER•OP', kills: 412, wonCoins: 184000 },
  { name: 'ShadowYT', kills: 377, wonCoins: 152500 },
  { name: 'RAGE_King', kills: 341, wonCoins: 129000 },
  { name: 'NoScope07', kills: 298, wonCoins: 98000 },
  { name: 'Ankit FF', kills: 256, wonCoins: 74000 },
  { name: 'TOXIC_Bhai', kills: 238, wonCoins: 64500 },
  { name: 'SK_Sniper', kills: 224, wonCoins: 56200 },
  { name: 'RaiStar_99', kills: 211, wonCoins: 49800 },
  { name: 'Ajju_Pro', kills: 198, wonCoins: 44100 },
  { name: 'GyanSniper', kills: 186, wonCoins: 39500 },
  { name: 'DESI_Killer', kills: 174, wonCoins: 35200 },
  { name: 'Alpha_FF', kills: 165, wonCoins: 31400 },
  { name: 'Mafia_444', kills: 156, wonCoins: 28000 },
  { name: 'Kobra_YT', kills: 147, wonCoins: 24900 },
  { name: 'Rohit_OP', kills: 139, wonCoins: 22100 },
  { name: 'Zack_Rush', kills: 131, wonCoins: 19600 },
  { name: 'Nikhil_99', kills: 124, wonCoins: 17400 },
  { name: 'EagleEye', kills: 118, wonCoins: 15500 },
  { name: 'Blaze_IND', kills: 112, wonCoins: 13800 },
  { name: 'Vansh_OP', kills: 106, wonCoins: 12300 },
  { name: 'Aman_FF', kills: 101, wonCoins: 10900 },
  { name: 'Ghost_Rider', kills: 95, wonCoins: 9700 },
  { name: 'Sahil_Head', kills: 89, wonCoins: 8600 },
  { name: 'Tufan_77', kills: 84, wonCoins: 7650 },
  { name: 'Pankaj_YT', kills: 79, wonCoins: 6800 },
  { name: 'Badshah_FF', kills: 74, wonCoins: 6050 },
  { name: 'Arjun_Ace', kills: 69, wonCoins: 5380 },
  { name: 'Lucky_Sniper', kills: 65, wonCoins: 4790 },
  { name: 'Hunter_09', kills: 61, wonCoins: 4250 },
  { name: 'Dev_Gaming', kills: 57, wonCoins: 3780 },
  { name: 'Karan_Clutch', kills: 53, wonCoins: 3350 },
  { name: 'Daksh_OP', kills: 49, wonCoins: 2960 },
  { name: 'Yash_Rusher', kills: 45, wonCoins: 2610 },
  { name: 'Bittu_FF', kills: 42, wonCoins: 2290 },
  { name: 'Sam_Booyah', kills: 39, wonCoins: 2010 },
  { name: 'Harsh_444', kills: 36, wonCoins: 1760 },
  { name: 'Nitin_Zone', kills: 33, wonCoins: 1540 },
  { name: 'Sagar_King', kills: 30, wonCoins: 1340 },
  { name: 'Rocky_FF', kills: 28, wonCoins: 1160 },
  { name: 'Golu_Sniper', kills: 25, wonCoins: 1000 },
  { name: 'Aryan_Pro', kills: 23, wonCoins: 860 },
  { name: 'Deepak_YT', kills: 21, wonCoins: 730 },
  { name: 'Mohit_OP', kills: 19, wonCoins: 620 },
  { name: 'Vikram_99', kills: 17, wonCoins: 520 },
  { name: 'Sunny_Rush', kills: 15, wonCoins: 430 },
  { name: 'Prakash_FF', kills: 13, wonCoins: 360 },
  { name: 'Rohan_Ace', kills: 11, wonCoins: 280 },
  { name: 'Chotu_YT', kills: 9, wonCoins: 210 },
  { name: 'Rahul_07', kills: 7, wonCoins: 150 },
  { name: 'Sameer_FF', kills: 6, wonCoins: 100 },
];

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

export const INITIAL_TRANSACTIONS: WalletTransaction[] = [
  {
    id: 'tx-1',
    kind: 'Credit',
    text: 'Prize: Squad Showdown',
    amt: '+320 Coins',
    status: 'Success',
    createdAt: Date.now() - 86_400_000,
    coinBucket: 'Winning',
  },
  {
    id: 'tx-2',
    kind: 'Credit',
    text: 'Deposit Coins',
    amt: '+780 Coins',
    status: 'Success',
    createdAt: Date.now() - 172_800_000,
    coinBucket: 'Deposit',
  },
  {
    id: 'tx-3',
    kind: 'Debit',
    text: 'Entry: Friday Night Squad',
    amt: '-500 Coins',
    status: 'Success',
    createdAt: Date.now() - 345_600_000,
    coinBucket: 'Deposit',
  },
];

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
