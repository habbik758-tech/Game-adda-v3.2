export type NavTab = 'Matches' | 'My Matches' | 'Wallet' | 'Ranks' | 'Profile';

export type MatchStatus = 'Live' | 'Upcoming' | 'Results';

export type MatchMode = 'Solo' | 'Duo' | 'Squad' | 'Clash Squad';

export interface RankPrize {
  rank: string;
  coins: number;
}

export interface TournamentMatch {
  id: string;
  code: string;
  title: string;
  mode: MatchMode;
  map: string;
  prizeCoins: number;
  coins: number;
  perKillCoins?: number;
  rankPrizes?: RankPrize[];
  at: number;
  slots: number;
  filled: number;
  room?: string;
  pass?: string;
  winner?: string;
  kills?: number;
  userRank?: number;
  userKills?: number;
  userWonCoins?: number;
}

export interface UserProfile {
  phone: string;
  ign: string;
  uid: string;
  gameName: string;
  wa: string;
  username?: string;
  createdAt?: number;
  agreedToTerms?: boolean;
  agreedToTermsAt?: string;
}

export type TransactionKind = 'Credit' | 'Debit';
export type TransactionStatus = 'Success' | 'Pending' | 'Rejected';
export type CoinBucket = 'Deposit' | 'Winning' | 'Deposit + Winning';

export interface WalletTransaction {
  id: string;
  kind: TransactionKind;
  text: string;
  amt: string;
  status: TransactionStatus;
  createdAt: number;
  coinBucket?: CoinBucket;
}

export type DepositRequestStatus = 'Pending' | 'Approved' | 'Rejected';

export interface DepositRequest {
  id: string;
  txId: string;
  userIgn: string;
  userUid: string;
  userPhone: string;
  amount: number;
  payMethod: 'GPay' | 'PhonePe' | 'FamPay';
  utr: string;
  status: DepositRequestStatus;
  createdAt: number;
}

export interface LeaderboardEntry {
  name: string;
  kills: number;
  wonCoins: number;
}

export interface CoinPack {
  coins: number;
  label: string;
  bonus?: string;
}

export interface SupportConfig {
  addressNotice: string;
  email: string;
  telegram: string;
  whatsapp: string;
  street: string;
  timeNotice: string;
  updatedAt?: number;
}

export type ActiveModal =
  | { type: 'join'; match: TournamentMatch }
  | { type: 'addCoins' }
  | { type: 'redeem' }
  | { type: 'edit' }
  | { type: 'about' }
  | { type: 'reportBug' }
  | null;
