import crypto from 'crypto';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type AuthPurpose = 'login' | 'signup';
type CoinBucket = 'Deposit' | 'Winning' | 'Deposit + Winning';
type TransactionKind = 'Credit' | 'Debit';
type TransactionStatus = 'Success' | 'Pending' | 'Rejected';
type DepositRequestStatus = 'Pending' | 'Approved' | 'Rejected';

interface RankPrize {
  rank: string;
  coins: number;
}

interface ServerMatch {
  id: string;
  code: string;
  title: string;
  mode: 'Solo' | 'Duo' | 'Squad' | 'Clash Squad';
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

interface UserProfile {
  phone: string;
  ign: string;
  uid: string;
  gameName: string;
  wa: string;
  agreedToTerms?: boolean;
  agreedToTermsAt?: string;
}

interface RegistrationRecord extends UserProfile {
  createdAt: number;
}

interface WalletTransaction {
  id: string;
  kind: TransactionKind;
  text: string;
  amt: string;
  status: TransactionStatus;
  createdAt: number;
  coinBucket?: CoinBucket;
  amountCoins?: number;
  ownerPhone: string;
}

interface DepositRequest {
  id: string;
  txId: string;
  ownerPhone: string;
  userIgn: string;
  userUid: string;
  userPhone: string;
  amount: number;
  payMethod: 'GPay' | 'PhonePe' | 'FamPay';
  utr: string;
  status: DepositRequestStatus;
  createdAt: number;
}

interface UserWalletState {
  depositCoins: number;
  winningCoins: number;
  joinedIds: Record<string, boolean>;
  joinedPositions: Record<string, number>;
  transactions: WalletTransaction[];
  depositRequests: DepositRequest[];
}

interface OtpRecord {
  otpHash: string;
  purpose: AuthPurpose;
  expiresAt: number;
  resendAvailableAt: number;
  attemptsLeft: number;
  ign?: string;
  uid?: string;
  agreedToTerms?: boolean;
}

interface SessionRecord {
  phone: string;
  role: 'user' | 'admin';
  expiresAt: number;
  uaHash?: string;
}

interface SecurityAlert {
  id: string;
  createdAt: string;
  severity: 'warning' | 'critical';
  event: string;
  reason: string;
  ipMasked: string;
  deviceId: string;
  phoneMasked?: string;
  action: string;
}

interface SupportConfig {
  addressNotice: string;
  email: string;
  telegram: string;
  whatsapp: string;
  street: string;
  timeNotice: string;
  updatedAt: number;
}

interface BugReportRecord {
  id: string;
  category: 'Match / Room' | 'Wallet / Coins' | 'UI / Glitch' | 'Other';
  details: string;
  userIgn: string;
  userUid: string;
  phoneMasked: string;
  ownerPhone: string;
  createdAt: number;
  status: 'Open' | 'Resolved';
}

interface UserMatchResult {
  rank: number;
  kills: number;
  wonCoins: number;
}

const MINUTE_MS = 60_000;
const QUARTER_HOUR_MS = 15 * MINUTE_MS;
const HALF_HOUR_MS = 30 * MINUTE_MS;
const WINDOW_10_MIN = 10 * MINUTE_MS;
const WINDOW_30_MIN = 30 * MINUTE_MS;
const BLOCK_10_MIN = 10 * MINUTE_MS;
const BLOCK_15_MIN = 15 * MINUTE_MS;

const USER_SESSION_TTL_MS = 7 * 24 * 60 * MINUTE_MS;
const ADMIN_SESSION_TTL_MS = 2 * 60 * MINUTE_MS;

const MAX_TOKEN_PER_IP = 30;
const MAX_CHALLENGE_PER_IP = 20;
const MAX_OTP_SEND_PER_IP = 5;
const MAX_OTP_SEND_PER_PHONE = 3;
const MAX_OTP_VERIFY_PER_IP = 10;
const MAX_ADMIN_LOGIN_PER_IP = 5;

const OTP_EXPIRY_MS = 3 * MINUTE_MS;
const OTP_RESEND_COOLDOWN_MS = 45 * 1000;
const OTP_MAX_ATTEMPTS = 4;

const MIN_FORM_FILL_MS = 1000;
const MAX_FORM_TOKEN_AGE_MS = 30 * MINUTE_MS;
const MAX_CHALLENGE_AGE_MS = 10 * MINUTE_MS;

const SUSPICIOUS_STRIKE_LIMIT = 5;
const MAX_ACCOUNTS_PER_SOURCE_30M = 3;
const MAX_ALERTS_STORED = 200;
const MAX_GLOBAL_API_PER_MIN = 120;
const MAX_PENDING_DEPOSITS_PER_USER = 5;
const MAX_PENDING_WITHDRAWALS_PER_USER = 3;
const MAX_WITHDRAWAL_COINS = 100_000;
const DEPOSIT_ID_RE = /^dep-\d+-[a-f0-9]{6}$/;
const TX_ID_RE = /^tx-\d+-[a-f0-9]{6}$/;
const MATCH_ID_RE = /^[a-zA-Z0-9_-]{1,32}$/;
const CONTROL_OR_HTML_RE = /[\u0000-\u001F\u007F<>]/;

const isProd = process.env.NODE_ENV === 'production';

// Server-side authoritative data stores
const registrations = new Map<string, RegistrationRecord>();
const registeredUids = new Map<string, string>();
const userWallets = new Map<string, UserWalletState>();
const globalDepositRequests = new Map<string, DepositRequest>();
const extraSlots: Record<string, number> = {};
const bookedSeatPositions = new Map<string, Set<number>>();
const userMatchResults = new Map<string, Map<string, UserMatchResult>>();
const bugReports: BugReportRecord[] = [];
const otpStore = new Map<string, OtpRecord>();
const userSessions = new Map<string, SessionRecord>();
const adminSessions = new Map<string, SessionRecord>();

// Admin credentials: env passcode always overrides any first-run claimed fallback hash
let claimedAdminHash: { salt: string; hash: string } | null = null;

// Admin-editable Customer Support configuration
let supportConfig: SupportConfig = {
  addressNotice: 'REPLY TIME ONLY 10AM – 10PM FIX !!',
  email: 'support@gameradda.in',
  telegram: 'gameraddacare',
  whatsapp: '910000000000',
  street: 'INDIAN ESPORTS COMMUNITY',
  timeNotice: "10AM – 10PM • SO DON'T SPAM MESSAGE JUST WAIT FOR OUR REPLY",
  updatedAt: Date.now(),
};

// Rate limit stores
const ipTokenHits = new Map<string, number[]>();
const ipChallengeHits = new Map<string, number[]>();
const ipOtpSendHits = new Map<string, number[]>();
const phoneOtpSendHits = new Map<string, number[]>();
const ipOtpVerifyHits = new Map<string, number[]>();
const ipAdminLoginHits = new Map<string, number[]>();
const ipAdminKeyHits = new Map<string, number[]>();
const phoneProfileHits = new Map<string, number[]>();
const phoneJoinHits = new Map<string, number[]>();
const phoneDepositHits = new Map<string, number[]>();
const phoneWithdrawalHits = new Map<string, number[]>();
const phoneBugHits = new Map<string, number[]>();
const ipGlobalApiHits = new Map<string, number[]>();
const phoneVerifyBlockUntil = new Map<string, number>();

// Suspicious activity & monitoring
const ipSuspiciousStrikes = new Map<string, number[]>();
const deviceSuspiciousStrikes = new Map<string, number[]>();
const ipSignupCreated = new Map<string, number[]>();
const deviceSignupCreated = new Map<string, number[]>();
const blockedIps = new Map<string, number>();
const blockedDevices = new Map<string, number>();
const securityAlerts: SecurityAlert[] = [];

const SERVER_SECRET = process.env.FORM_TOKEN_SECRET || crypto.randomBytes(32).toString('hex');
const usedFormTokens = new Map<string, number>();
const usedChallengeTokens = new Map<string, number>();

// Server-side matches store (room & pass live strictly on the server!)
function createServerMatches(now: number = Date.now()): ServerMatch[] {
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
      room: '84521973',
      pass: 'GA77',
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
      room: '61940281',
      pass: 'QS15',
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
      room: '55210846',
      pass: 'SR19',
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
      room: '33019284',
      pass: 'DD42',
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
      room: '90871234',
      pass: 'CS88',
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

let serverMatches: ServerMatch[] = createServerMatches();

const UPCOMING_TEMPLATES: Array<
  Pick<
    ServerMatch,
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

function ensureServerUpcomingMatches(now: number) {
  const upcomingCount = serverMatches.filter((m) => !m.winner && m.at > now).length;
  if (upcomingCount >= 3) return;
  const latestAt = Math.max(now, ...serverMatches.map((m) => m.at));
  let nextSlot =
    Math.ceil(Math.max(now + 11 * MINUTE_MS, latestAt + HALF_HOUR_MS) / HALF_HOUR_MS) *
    HALF_HOUR_MS;
  let seq = serverMatches.length;
  let added = 0;
  while (upcomingCount + added < 4) {
    const tpl = UPCOMING_TEMPLATES[seq % UPCOMING_TEMPLATES.length];
    const code = EXTRA_CODES[seq % EXTRA_CODES.length];
    const id = `m-auto-${nextSlot}`;
    if (!serverMatches.some((m) => m.id === id)) {
      serverMatches.push({
        id,
        code,
        ...tpl,
        at: nextSlot,
        room: String(crypto.randomInt(10000000, 99999999)),
        pass: `GA${crypto.randomInt(10, 99)}`,
      });
      added += 1;
    }
    nextSlot += HALF_HOUR_MS;
    seq += 1;
  }
}

function createFreshWallet(): UserWalletState {
  return {
    depositCoins: 0,
    winningCoins: 0,
    joinedIds: {},
    joinedPositions: {},
    transactions: [],
    depositRequests: [],
  };
}

function seedDemoWallet(phone: string): UserWalletState {
  const nowMs = Date.now();
  const wallet: UserWalletState = {
    depositCoins: 0,
    winningCoins: 500,
    joinedIds: { m6: true },
    joinedPositions: { m6: 24 },
    transactions: [
      {
        id: `tx-prize-${nowMs}`,
        kind: 'Credit',
        text: 'Prize: Squad Showdown',
        amt: '+500 Coins',
        status: 'Success',
        createdAt: nowMs - 15 * MINUTE_MS,
        coinBucket: 'Winning',
        amountCoins: 500,
        ownerPhone: phone,
      },
    ],
    depositRequests: [],
  };
  userWallets.set(phone, wallet);
  return wallet;
}

function getOrCreateWallet(phone: string): UserWalletState {
  let wallet = userWallets.get(phone);
  if (!wallet) {
    wallet = createFreshWallet();
    userWallets.set(phone, wallet);
  }
  return wallet;
}

const ROOM_UNLOCK_WINDOW_MS = 10 * MINUTE_MS;
const MATCH_DURATION_MS = 15 * MINUTE_MS;

const DEMO_PHONE = '9999900000';

function sanitizeMatchesForUser(wallet: UserWalletState, phone: string): ServerMatch[] {
  const now = Date.now();
  ensureServerUpcomingMatches(now);
  const perUserResults = userMatchResults.get(phone);
  return serverMatches.map((m) => {
    const isJoined = Boolean(wallet.joinedIds[m.id]);
    const isRoomUnlocked =
      isJoined &&
      !m.winner &&
      now >= m.at - ROOM_UNLOCK_WINDOW_MS &&
      now < m.at + MATCH_DURATION_MS;
    const savedResult = perUserResults?.get(m.id);
    if (isRoomUnlocked) {
      return {
        ...m,
        ...(savedResult
          ? { userRank: savedResult.rank, userKills: savedResult.kills, userWonCoins: savedResult.wonCoins }
          : {}),
      };
    }
    const {
      room: _room,
      pass: _pass,
      userRank,
      userKills,
      userWonCoins,
      ...publicMatch
    } = m;
    if (isJoined && savedResult) {
      return {
        ...publicMatch,
        userRank: savedResult.rank,
        userKills: savedResult.kills,
        userWonCoins: savedResult.wonCoins,
      };
    }
    if (isJoined && phone === DEMO_PHONE && m.id === 'm6') {
      return {
        ...publicMatch,
        userRank: userRank ?? 4,
        userKills: userKills ?? 2,
        userWonCoins: userWonCoins ?? 500,
      };
    }
    if (isJoined && (userRank !== undefined || userKills !== undefined || userWonCoins !== undefined)) {
      return { ...publicMatch, userRank, userKills, userWonCoins };
    }
    return publicMatch;
  });
}

function buildUserStatePayload(phone: string) {
  const user = registrations.get(phone) ?? {
    phone,
    ign: 'Player',
    uid: '',
    gameName: 'Player',
    wa: phone,
    createdAt: Date.now(),
  };
  const wallet = getOrCreateWallet(phone);
  const bookedSeats: Record<string, number[]> = {};
  for (const [mId, seatSet] of bookedSeatPositions.entries()) {
    if (seatSet.size > 0) bookedSeats[mId] = Array.from(seatSet);
  }
  return {
    user,
    depositCoins: wallet.depositCoins,
    winningCoins: wallet.winningCoins,
    joinedIds: wallet.joinedIds,
    joinedPositions: wallet.joinedPositions,
    extraSlots: { ...extraSlots },
    bookedSeats,
    transactions: wallet.transactions.map(({ ownerPhone: _o, amountCoins: _a, ...tx }) => tx),
    depositRequests: wallet.depositRequests.map(({ ownerPhone: _o, ...r }) => r),
    matches: sanitizeMatchesForUser(wallet, phone),
  };
}

function hmacSha256(payload: string): string {
  return crypto.createHmac('sha256', SERVER_SECRET).update(payload).digest('base64url');
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function safeEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function getClientIp(req: Request): string {
  const raw = (req.ip || 'unknown').trim();
  return raw.startsWith('::ffff:') ? raw.slice(7) : raw;
}

function getUaHash(req: Request): string {
  const ua = typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : '';
  return sha256Hex(ua.slice(0, 256));
}

function isStrongAdminPassword(passcode: string): boolean {
  const trimmed = passcode.trim();
  return (
    trimmed.length >= 10 &&
    passcode.length <= 128 &&
    /[A-Za-z]/.test(trimmed) &&
    /\d/.test(trimmed)
  );
}

function hasUnsafeChars(value: string): boolean {
  return CONTROL_OR_HTML_RE.test(value);
}

function hashPassword(password: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPassword(password: string, stored: { salt: string; hash: string }): boolean {
  const derived = crypto.scryptSync(password, stored.salt, 64).toString('hex');
  return safeEqual(derived, stored.hash);
}

function getAdminConfigStatus(): { configured: boolean } {
  if ((process.env.ADMIN_PANEL_PASSCODE || '').trim().length > 0 || claimedAdminHash) {
    return { configured: true };
  }
  return { configured: false };
}

function verifyAdminPasscode(passcode: string): boolean {
  const envPasscode = (process.env.ADMIN_PANEL_PASSCODE || '').trim();
  if (envPasscode.length > 0) {
    return safeEqual(passcode, envPasscode);
  }
  if (claimedAdminHash) {
    return verifyPassword(passcode, claimedAdminHash);
  }
  return false;
}

function issueSession(
  store: Map<string, SessionRecord>,
  phone: string,
  role: 'user' | 'admin',
  ttlMs: number,
  uaHash?: string
): string {
  const rawToken = crypto.randomBytes(32).toString('base64url');
  store.set(sha256Hex(rawToken), {
    phone,
    role,
    expiresAt: Date.now() + ttlMs,
    ...(uaHash ? { uaHash } : {}),
  });
  return rawToken;
}

const USER_SESSION_COOKIE = 'ga_session';

function parseCookies(req: Request): Record<string, string> {
  const header = typeof req.headers.cookie === 'string' ? req.headers.cookie : '';
  const cookies: Record<string, string> = Object.create(null) as Record<string, string>;
  if (!header) return cookies;
  for (const part of header.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    if (key !== USER_SESSION_COOKIE) continue;
    const val = part.slice(eqIdx + 1).trim();
    if (!val || val.length > 256) continue;
    try {
      cookies[key] = decodeURIComponent(val);
    } catch {
      // Ignore malformed percent-encoding in cookie header
    }
  }
  return cookies;
}

function isHttpsRequest(req: Request): boolean {
  const proto = typeof req.headers['x-forwarded-proto'] === 'string' ? req.headers['x-forwarded-proto'] : '';
  return Boolean(req.secure || proto.split(',')[0].trim() === 'https');
}

function setUserSessionCookie(req: Request, res: Response, token: string): void {
  const maxAgeSec = Math.floor(USER_SESSION_TTL_MS / 1000);
  const https = isHttpsRequest(req);
  const parts = [
    `${USER_SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAgeSec}`,
    https ? 'SameSite=None' : 'SameSite=Lax',
    ...(https ? ['Secure', 'Partitioned'] : []),
  ];
  res.append('Set-Cookie', parts.join('; '));
}

function clearUserSessionCookie(req: Request, res: Response): void {
  const https = isHttpsRequest(req);
  const parts = [
    `${USER_SESSION_COOKIE}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
    https ? 'SameSite=None' : 'SameSite=Lax',
    ...(https ? ['Secure', 'Partitioned'] : []),
  ];
  res.append('Set-Cookie', parts.join('; '));
}

function extractBearerToken(req: Request): string {
  const authHeader = typeof req.headers.authorization === 'string' ? req.headers.authorization : '';
  return authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
}

function extractUserToken(req: Request): string {
  const bearer = extractBearerToken(req);
  if (bearer) return bearer;
  const cookies = parseCookies(req);
  return cookies[USER_SESSION_COOKIE] || '';
}

function requireUserSession(req: Request, res: Response): SessionRecord | null {
  const token = extractUserToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please log in again.' });
    return null;
  }
  const key = sha256Hex(token);
  const session = userSessions.get(key);
  if (!session || session.role !== 'user' || session.expiresAt <= Date.now()) {
    userSessions.delete(key);
    clearUserSessionCookie(req, res);
    res.status(401).json({ error: 'Session expired. Please log in again.' });
    return null;
  }
  return session;
}

function requireAdminSession(req: Request, res: Response): SessionRecord | null {
  const ip = getClientIp(req);
  const deviceId = sanitizeDeviceId(req.headers['x-device-id']);
  const block = isSourceBlocked(ip, deviceId);
  if (block.blocked) {
    res.setHeader('Retry-After', String(block.retryAfterSec));
    res.setHeader('Cache-Control', 'no-store');
    res.status(429).json({ error: 'Temporarily blocked due to suspicious activity.' });
    return null;
  }
  const token = extractBearerToken(req);
  if (!token) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(401).json({ error: 'Admin authentication required.' });
    return null;
  }
  const key = sha256Hex(token);

  // Detect and immediately flag any normal user token attempting to access admin endpoints
  const userProbe = userSessions.get(key);
  if (userProbe && userProbe.expiresAt > Date.now()) {
    recordSuspiciousActivity(
      ip,
      deviceId,
      'user_token_admin_probe',
      `User session attempted admin route ${req.method} ${req.path}`,
      userProbe.phone
    );
    res.setHeader('Cache-Control', 'no-store');
    res.status(403).json({ error: 'Forbidden. Admin access required.' });
    return null;
  }

  const session = adminSessions.get(key);
  if (!session || session.role !== 'admin' || session.expiresAt <= Date.now()) {
    adminSessions.delete(key);
    res.setHeader('Cache-Control', 'no-store');
    res.status(401).json({ error: 'Admin session expired. Please sign in again.' });
    return null;
  }
  if (session.uaHash && !safeEqual(session.uaHash, getUaHash(req))) {
    adminSessions.delete(key);
    recordSuspiciousActivity(ip, deviceId, 'admin_session_ua_mismatch', 'Admin token reused with different client fingerprint');
    res.setHeader('Cache-Control', 'no-store');
    res.status(401).json({ error: 'Admin session invalidated. Please sign in again.' });
    return null;
  }
  return session;
}

function maskIp(ip: string): string {
  if (ip.includes('.')) {
    const parts = ip.split('.');
    return parts.length === 4 ? `${parts[0]}.${parts[1]}.*.*` : 'masked';
  }
  return ip.slice(0, 6) + '***';
}

function maskPhone(phone: string): string {
  return phone.length >= 4 ? `******${phone.slice(-4)}` : '******';
}

function sanitizeDeviceId(raw: unknown): string {
  if (typeof raw !== 'string') return 'unknown';
  const cleaned = raw.trim();
  return /^[a-zA-Z0-9_-]{8,64}$/.test(cleaned) ? cleaned : 'unknown';
}

function pushSecurityAlert(
  severity: 'warning' | 'critical',
  event: string,
  reason: string,
  ip: string,
  deviceId: string,
  action: string,
  phone?: string
) {
  const alert: SecurityAlert = {
    id: `sec-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    createdAt: new Date().toISOString(),
    severity,
    event,
    reason,
    ipMasked: maskIp(ip),
    deviceId: deviceId === 'unknown' ? 'unknown' : `${deviceId.slice(0, 8)}...`,
    phoneMasked: phone ? maskPhone(phone) : undefined,
    action,
  };
  securityAlerts.unshift(alert);
  if (securityAlerts.length > MAX_ALERTS_STORED) {
    securityAlerts.length = MAX_ALERTS_STORED;
  }
  console.warn(
    `[SECURITY ALERT][${severity.toUpperCase()}] ${event}: ${reason} | IP=${alert.ipMasked} Device=${alert.deviceId}${alert.phoneMasked ? ` Phone=${alert.phoneMasked}` : ''} | Action=${action}`
  );
}

function isSourceBlocked(ip: string, deviceId: string): { blocked: boolean; retryAfterSec: number } {
  const now = Date.now();
  const ipUntil = blockedIps.get(ip) ?? 0;
  const devUntil = deviceId !== 'unknown' ? (blockedDevices.get(deviceId) ?? 0) : 0;
  const maxUntil = Math.max(ipUntil, devUntil);
  if (maxUntil > now) {
    return { blocked: true, retryAfterSec: Math.max(1, Math.ceil((maxUntil - now) / 1000)) };
  }
  return { blocked: false, retryAfterSec: 0 };
}

function recordSuspiciousActivity(
  ip: string,
  deviceId: string,
  event: string,
  reason: string,
  phone?: string
) {
  const now = Date.now();
  const cutoff = now - WINDOW_10_MIN;
  const ipHits = (ipSuspiciousStrikes.get(ip) ?? []).filter((ts) => ts > cutoff);
  ipHits.push(now);
  ipSuspiciousStrikes.set(ip, ipHits);

  let devCount = 0;
  if (deviceId !== 'unknown') {
    const devHits = (deviceSuspiciousStrikes.get(deviceId) ?? []).filter((ts) => ts > cutoff);
    devHits.push(now);
    deviceSuspiciousStrikes.set(deviceId, devHits);
    devCount = devHits.length;
  }

  if (ipHits.length >= SUSPICIOUS_STRIKE_LIMIT || devCount >= SUSPICIOUS_STRIKE_LIMIT) {
    const until = now + BLOCK_15_MIN;
    blockedIps.set(ip, until);
    if (deviceId !== 'unknown') blockedDevices.set(deviceId, until);
    pushSecurityAlert(
      'critical',
      event,
      `${reason} (threshold reached: IP=${ipHits.length}, Device=${devCount})`,
      ip,
      deviceId,
      'auto-blocked-15m',
      phone
    );
  } else {
    pushSecurityAlert('warning', event, reason, ip, deviceId, 'logged', phone);
  }
}

function checkRateLimit(
  store: Map<string, number[]>,
  key: string,
  maxHits: number,
  windowMs: number
): { limited: boolean; retryAfterSec: number } {
  const now = Date.now();
  const cutoff = now - windowMs;
  const recent = (store.get(key) ?? []).filter((ts) => ts > cutoff);
  if (recent.length >= maxHits) {
    const oldest = recent[0];
    store.set(key, recent);
    return {
      limited: true,
      retryAfterSec: Math.max(1, Math.ceil((oldest + windowMs - now) / 1000)),
    };
  }
  recent.push(now);
  store.set(key, recent);
  return { limited: false, retryAfterSec: 0 };
}

function createFormToken(): string {
  const payload = `${Date.now()}.${crypto.randomBytes(12).toString('base64url')}`;
  return `${payload}.${hmacSha256(payload)}`;
}

function verifyFormToken(token: string): { ok: boolean; error?: string } {
  const parts = token.split('.');
  if (parts.length !== 3) {
    return { ok: false, error: 'Invalid verification session. Please refresh and try again.' };
  }
  const [issuedAtStr, nonce, sig] = parts;
  if (!/^\d+$/.test(issuedAtStr) || !nonce || !sig) {
    return { ok: false, error: 'Invalid verification session. Please refresh and try again.' };
  }
  if (!safeEqual(sig, hmacSha256(`${issuedAtStr}.${nonce}`))) {
    return { ok: false, error: 'Verification failed. Please refresh and try again.' };
  }
  if (usedFormTokens.has(token)) {
    return { ok: false, error: 'Form session already used. Please try again.' };
  }
  const age = Date.now() - Number(issuedAtStr);
  if (age < MIN_FORM_FILL_MS) {
    return { ok: false, error: 'Submission was too fast. Please wait a moment and try again.' };
  }
  if (age > MAX_FORM_TOKEN_AGE_MS) {
    return { ok: false, error: 'Form session expired. Please refresh and try again.' };
  }
  return { ok: true };
}

function createMathChallenge(): { token: string; question: string } {
  const a = crypto.randomInt(2, 10);
  const b = crypto.randomInt(1, 10);
  const sum = a + b;
  const nonce = crypto.randomBytes(8).toString('base64url');
  const issuedAt = Date.now().toString();
  const payload = `${issuedAt}.${nonce}.${sum}`;
  return {
    token: `${issuedAt}.${nonce}.${hmacSha256(payload)}`,
    question: `${a} + ${b} = ?`,
  };
}

function verifyMathChallenge(token: string, answer: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const [issuedAtStr, nonce, sig] = parts;
  if (!/^\d+$/.test(issuedAtStr) || !nonce || !sig || !/^\d{1,3}$/.test(answer)) return false;
  if (usedChallengeTokens.has(token)) return false;
  const age = Date.now() - Number(issuedAtStr);
  if (age < 0 || age > MAX_CHALLENGE_AGE_MS) return false;
  const expectedSig = hmacSha256(`${issuedAtStr}.${nonce}.${Number(answer)}`);
  if (!safeEqual(sig, expectedSig)) return false;
  usedChallengeTokens.set(token, Date.now() + MAX_CHALLENGE_AGE_MS);
  return true;
}

async function verifyBotCheck(body: {
  captchaToken?: unknown;
  challengeToken?: unknown;
  challengeAnswer?: unknown;
}): Promise<{ ok: boolean; error?: string }> {
  const turnstileSecret = (process.env.TURNSTILE_SECRET_KEY || '').trim();
  if (turnstileSecret) {
    const token = typeof body.captchaToken === 'string' ? body.captchaToken.trim() : '';
    if (!token) return { ok: false, error: 'Please complete the CAPTCHA verification.' };
    try {
      const params = new URLSearchParams({ secret: turnstileSecret, response: token });
      const resp = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: params,
      });
      const result = (await resp.json()) as { success?: boolean };
      if (!result.success) return { ok: false, error: 'CAPTCHA verification failed. Please try again.' };
      return { ok: true };
    } catch {
      return { ok: false, error: 'Unable to verify CAPTCHA right now. Please try again.' };
    }
  }

  const challengeToken = typeof body.challengeToken === 'string' ? body.challengeToken : '';
  const challengeAnswer = typeof body.challengeAnswer === 'string' ? body.challengeAnswer.trim() : '';
  if (!challengeToken || !challengeAnswer) {
    return { ok: false, error: 'Please complete the human verification check.' };
  }
  if (!verifyMathChallenge(challengeToken, challengeAnswer)) {
    return { ok: false, error: 'Human verification answer is incorrect. Please try again.' };
  }
  return { ok: true };
}

async function sendSmsOtp(phone: string, otp: string): Promise<{ sent: boolean; smsConfigured: boolean }> {
  const fast2SmsKey = (process.env.FAST2SMS_API_KEY || '').trim();
  if (!fast2SmsKey) return { sent: false, smsConfigured: false };

  try {
    const resp = await fetch('https://www.fast2sms.com/dev/bulkV2', {
      method: 'POST',
      headers: {
        authorization: fast2SmsKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        route: 'otp',
        variables_values: otp,
        numbers: phone,
      }),
    });
    return { sent: resp.ok, smsConfigured: true };
  } catch {
    return { sent: false, smsConfigured: true };
  }
}

function getAllAdminWithdrawals(): Array<Omit<WalletTransaction, 'ownerPhone'>> {
  const list: Array<Omit<WalletTransaction, 'ownerPhone'>> = [];
  for (const wallet of userWallets.values()) {
    for (const tx of wallet.transactions) {
      if (
        tx.kind === 'Debit' &&
        tx.coinBucket === 'Winning' &&
        (tx.text.startsWith('Withdrawal') || tx.text.startsWith('Redeem'))
      ) {
        const { ownerPhone: _o, amountCoins: _a, ...pubTx } = tx;
        list.push(pubTx);
      }
    }
  }
  return list.sort((a, b) => b.createdAt - a.createdAt);
}

// Cleanup expired entries
const cleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [store, win] of [
    [ipTokenHits, WINDOW_10_MIN],
    [ipChallengeHits, WINDOW_10_MIN],
    [ipOtpSendHits, WINDOW_10_MIN],
    [phoneOtpSendHits, WINDOW_10_MIN],
    [ipOtpVerifyHits, WINDOW_10_MIN],
    [ipAdminLoginHits, WINDOW_10_MIN],
    [ipAdminKeyHits, WINDOW_10_MIN],
    [phoneProfileHits, WINDOW_10_MIN],
    [phoneJoinHits, WINDOW_10_MIN],
    [phoneDepositHits, WINDOW_10_MIN],
    [phoneWithdrawalHits, WINDOW_10_MIN],
    [phoneBugHits, WINDOW_10_MIN],
    [ipGlobalApiHits, MINUTE_MS],
    [ipSuspiciousStrikes, WINDOW_10_MIN],
    [deviceSuspiciousStrikes, WINDOW_10_MIN],
    [ipSignupCreated, WINDOW_30_MIN],
    [deviceSignupCreated, WINDOW_30_MIN],
  ] as const) {
    const cutoff = now - win;
    for (const [key, hits] of store.entries()) {
      const kept = hits.filter((ts) => ts > cutoff);
      if (kept.length === 0) store.delete(key);
      else store.set(key, kept);
    }
  }
  for (const [k, rec] of otpStore.entries()) {
    if (rec.expiresAt <= now) otpStore.delete(k);
  }
  for (const [k, s] of userSessions.entries()) {
    if (s.expiresAt <= now) userSessions.delete(k);
  }
  for (const [k, s] of adminSessions.entries()) {
    if (s.expiresAt <= now) adminSessions.delete(k);
  }
  for (const map of [usedFormTokens, usedChallengeTokens, blockedIps, blockedDevices, phoneVerifyBlockUntil]) {
    for (const [k, exp] of map.entries()) {
      if (exp <= now) map.delete(k);
    }
  }
}, 5 * MINUTE_MS);
cleanupTimer.unref();

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader('X-DNS-Prefetch-Control', 'off');
    res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
    if (isProd) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
      res.setHeader(
        'Content-Security-Policy',
        [
          "default-src 'self'",
          "script-src 'self' https://challenges.cloudflare.com",
          "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
          "font-src 'self' https://fonts.gstatic.com",
          "img-src 'self' data: blob:",
          "connect-src 'self' https://challenges.cloudflare.com",
          "frame-src https://challenges.cloudflare.com",
          "object-src 'none'",
          "base-uri 'self'",
          "form-action 'self'",
        ].join('; ')
      );
    }
    next();
  });

  // Global per-IP API rate limit, no-store caching, & cross-origin state-change protection
  app.use('/api', (req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    const ip = getClientIp(req);
    const limit = checkRateLimit(ipGlobalApiHits, ip, MAX_GLOBAL_API_PER_MIN, MINUTE_MS);
    if (limit.limited) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      return res.status(429).json({ error: 'Too many requests. Please slow down.' });
    }

    if (req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH' || req.method === 'DELETE') {
      const fetchSite = typeof req.headers['sec-fetch-site'] === 'string' ? req.headers['sec-fetch-site'].trim().toLowerCase() : '';
      if (fetchSite === 'cross-site') {
        const deviceId = sanitizeDeviceId(req.headers['x-device-id']);
        recordSuspiciousActivity(ip, deviceId, 'cross_site_fetch_blocked', `Blocked cross-site ${req.method} via Sec-Fetch-Site`);
        return res.status(403).json({ error: 'Cross-site request blocked.' });
      }
      const origin = req.headers.origin;
      if (typeof origin === 'string' && origin.length > 0) {
        try {
          const originHost = new URL(origin).host.toLowerCase();
          const forwardedHost = typeof req.headers['x-forwarded-host'] === 'string' ? req.headers['x-forwarded-host'].split(',')[0].trim().toLowerCase() : '';
          const host = typeof req.headers.host === 'string' ? req.headers.host.trim().toLowerCase() : '';
          const allowedHosts = new Set([forwardedHost, host].filter(Boolean));
          if (allowedHosts.size > 0 && !allowedHosts.has(originHost)) {
            const deviceId = sanitizeDeviceId(req.headers['x-device-id']);
            recordSuspiciousActivity(ip, deviceId, 'cross_origin_mutation', `Blocked cross-origin ${req.method} from ${originHost}`);
            return res.status(403).json({ error: 'Cross-origin request blocked.' });
          }
        } catch {
          return res.status(403).json({ error: 'Invalid Origin header.' });
        }
      }
    }
    next();
  });

  app.use(express.json({ limit: '16kb' }));
  app.use((err: { type?: string; status?: number }, _req: Request, res: Response, next: express.NextFunction) => {
    if (err && (err.type === 'entity.parse.failed' || err.type === 'entity.too.large' || err.status === 400 || err.status === 413)) {
      res.setHeader('Cache-Control', 'no-store');
      return res.status(err.type === 'entity.too.large' || err.status === 413 ? 413 : 400).json({
        error: err.type === 'entity.too.large' || err.status === 413 ? 'Request payload is too large.' : 'Invalid JSON payload.',
      });
    }
    next(err);
  });

  // ---------- AUTH ROUTES ----------
  app.get('/api/auth/form-token', (req, res) => {
    const ip = getClientIp(req);
    const deviceId = sanitizeDeviceId(req.headers['x-device-id']);
    const block = isSourceBlocked(ip, deviceId);
    if (block.blocked) {
      res.setHeader('Retry-After', String(block.retryAfterSec));
      return res.status(429).json({ error: 'Too many suspicious attempts. Access temporarily blocked.' });
    }
    const limit = checkRateLimit(ipTokenHits, ip, MAX_TOKEN_PER_IP, WINDOW_10_MIN);
    if (limit.limited) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      return res.status(429).json({ error: 'Too many requests. Please wait a few minutes.' });
    }
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({ token: createFormToken() });
  });

  app.get('/api/auth/challenge', (req, res) => {
    const ip = getClientIp(req);
    const deviceId = sanitizeDeviceId(req.headers['x-device-id']);
    const block = isSourceBlocked(ip, deviceId);
    if (block.blocked) {
      res.setHeader('Retry-After', String(block.retryAfterSec));
      return res.status(429).json({ error: 'Too many suspicious attempts. Access temporarily blocked.' });
    }
    const limit = checkRateLimit(ipChallengeHits, ip, MAX_CHALLENGE_PER_IP, WINDOW_10_MIN);
    if (limit.limited) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      return res.status(429).json({ error: 'Too many verification requests. Please wait.' });
    }
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json(createMathChallenge());
  });

  app.post('/api/auth/send-otp', async (req, res) => {
    const ip = getClientIp(req);
    const deviceId = sanitizeDeviceId(req.headers['x-device-id']);
    const block = isSourceBlocked(ip, deviceId);
    if (block.blocked) {
      res.setHeader('Retry-After', String(block.retryAfterSec));
      return res.status(429).json({ error: 'Temporarily blocked due to suspicious activity. Please try again later.' });
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const honeypot = typeof body.website === 'string' ? body.website.trim() : '';
    if (honeypot.length > 0) {
      recordSuspiciousActivity(ip, deviceId, 'honeypot_triggered', 'Hidden bot field was filled');
      return res.status(400).json({ error: 'Verification failed. Please try again.' });
    }

    const ipLimit = checkRateLimit(ipOtpSendHits, ip, MAX_OTP_SEND_PER_IP, WINDOW_10_MIN);
    if (ipLimit.limited) {
      recordSuspiciousActivity(ip, deviceId, 'otp_rate_limit_ip', 'IP exceeded OTP send limit');
      res.setHeader('Retry-After', String(ipLimit.retryAfterSec));
      return res.status(429).json({ error: 'Too many OTP requests. Please wait 10 minutes before trying again.' });
    }

    const purpose: AuthPurpose = body.purpose === 'signup' ? 'signup' : 'login';
    const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
    const ign = typeof body.ign === 'string' ? body.ign.trim() : '';
    const uid = typeof body.uid === 'string' ? body.uid.trim() : '';
    const agreedToTerms = body.agreedToTerms;

    const formToken = typeof body.formToken === 'string' ? body.formToken : '';
    const tokenCheck = verifyFormToken(formToken);
    if (!tokenCheck.ok) {
      recordSuspiciousActivity(ip, deviceId, 'invalid_form_token', tokenCheck.error || 'Bad token', phone);
      return res.status(403).json({ error: tokenCheck.error });
    }

    if (!/^[6-9]\d{9}$/.test(phone)) {
      return res.status(400).json({ error: 'Please enter a valid 10-digit mobile number.' });
    }

    if (purpose === 'signup') {
      if (!ign || ign.length > 40 || hasUnsafeChars(ign) || !/^\d{8,12}$/.test(uid)) {
        return res.status(400).json({ error: 'Valid In-Game Name aur 8 se 12 digit ka UID likhein.' });
      }
      if (agreedToTerms !== true) {
        return res.status(400).json({
          error: 'Please agree to the Terms & Conditions and Privacy Policy before creating an account.',
        });
      }
      if (registrations.has(phone)) {
        return res.status(409).json({ error: 'This mobile number is already registered. Please log in instead.' });
      }
      if (registeredUids.has(uid)) {
        return res.status(409).json({ error: 'This Free Fire UID is already registered to another account.' });
      }
    } else if (!registrations.has(phone)) {
      return res.status(404).json({ error: 'Yeh mobile number registered nahi hai. Pehle Sign Up karein.' });
    }

    const botCheck = await verifyBotCheck(body);
    if (!botCheck.ok) {
      recordSuspiciousActivity(ip, deviceId, 'bot_check_failed', botCheck.error || 'CAPTCHA failed', phone);
      return res.status(400).json({ error: botCheck.error });
    }

    const now = Date.now();
    const phoneBlockedUntil = phoneVerifyBlockUntil.get(phone) ?? 0;
    if (phoneBlockedUntil > now) {
      const waitSec = Math.max(1, Math.ceil((phoneBlockedUntil - now) / 1000));
      res.setHeader('Retry-After', String(waitSec));
      return res.status(429).json({ error: 'This number is temporarily locked due to too many failed OTP attempts.' });
    }

    const existingOtp = otpStore.get(phone);
    if (existingOtp && existingOtp.resendAvailableAt > now) {
      const waitSec = Math.max(1, Math.ceil((existingOtp.resendAvailableAt - now) / 1000));
      res.setHeader('Retry-After', String(waitSec));
      return res.status(429).json({
        error: `Please wait ${waitSec}s before requesting a new OTP.`,
        resendInSec: waitSec,
      });
    }

    const phoneLimit = checkRateLimit(phoneOtpSendHits, phone, MAX_OTP_SEND_PER_PHONE, WINDOW_10_MIN);
    if (phoneLimit.limited) {
      recordSuspiciousActivity(ip, deviceId, 'otp_rate_limit_phone', 'Phone exceeded OTP limit', phone);
      res.setHeader('Retry-After', String(phoneLimit.retryAfterSec));
      return res.status(429).json({ error: 'Too many OTP requests for this mobile number. Please wait 10 minutes.' });
    }

    const otp = crypto.randomInt(1000, 10000).toString();
    const otpHash = hmacSha256(`${phone}:${purpose}:${otp}`);
    const expiresAt = now + OTP_EXPIRY_MS;
    const resendAvailableAt = now + OTP_RESEND_COOLDOWN_MS;

    usedFormTokens.set(formToken, now + MAX_FORM_TOKEN_AGE_MS);
    otpStore.set(phone, {
      otpHash,
      purpose,
      expiresAt,
      resendAvailableAt,
      attemptsLeft: OTP_MAX_ATTEMPTS,
      ign: purpose === 'signup' ? ign : undefined,
      uid: purpose === 'signup' ? uid : undefined,
      agreedToTerms: purpose === 'signup' ? true : undefined,
    });

    const smsResult = await sendSmsOtp(phone, otp);
    if (smsResult.smsConfigured && !smsResult.sent) {
      otpStore.delete(phone);
      return res.status(502).json({ error: 'Could not send SMS OTP right now. Please try again shortly.' });
    }

    if (!smsResult.smsConfigured) {
      if (isProd) {
        otpStore.delete(phone);
        return res.status(503).json({ error: 'SMS OTP service is temporarily unavailable. Please try again later.' });
      }
      console.info(`[OTP] SMS provider not configured — demo preview OTP generated for ${maskPhone(phone)}.`);
    }

    const exposeDemoOtp = !isProd && !smsResult.smsConfigured;
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({
      ok: true,
      expiresInSec: Math.round(OTP_EXPIRY_MS / 1000),
      resendInSec: Math.round(OTP_RESEND_COOLDOWN_MS / 1000),
      maxAttempts: OTP_MAX_ATTEMPTS,
      smsConfigured: smsResult.smsConfigured,
      ...(exposeDemoOtp ? { demoOtp: otp } : {}),
    });
  });

  app.post('/api/auth/verify-otp', (req, res) => {
    const ip = getClientIp(req);
    const deviceId = sanitizeDeviceId(req.headers['x-device-id']);
    const block = isSourceBlocked(ip, deviceId);
    if (block.blocked) {
      res.setHeader('Retry-After', String(block.retryAfterSec));
      return res.status(429).json({ error: 'Temporarily blocked due to suspicious activity. Please try again later.' });
    }

    const ipLimit = checkRateLimit(ipOtpVerifyHits, ip, MAX_OTP_VERIFY_PER_IP, WINDOW_10_MIN);
    if (ipLimit.limited) {
      recordSuspiciousActivity(ip, deviceId, 'otp_verify_flood', 'IP exceeded OTP verify limit');
      res.setHeader('Retry-After', String(ipLimit.retryAfterSec));
      return res.status(429).json({ error: 'Too many OTP verification attempts. Please wait.' });
    }

    const body = (req.body ?? {}) as { phone?: unknown; otp?: unknown; purpose?: unknown };
    const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
    const otp = typeof body.otp === 'string' ? body.otp.trim() : '';
    const purpose: AuthPurpose = body.purpose === 'signup' ? 'signup' : 'login';

    if (!/^[6-9]\d{9}$/.test(phone) || !/^\d{4}$/.test(otp)) {
      return res.status(400).json({ error: 'Please enter a valid 4-digit OTP.' });
    }

    const now = Date.now();
    const phoneBlockedUntil = phoneVerifyBlockUntil.get(phone) ?? 0;
    if (phoneBlockedUntil > now) {
      const waitSec = Math.max(1, Math.ceil((phoneBlockedUntil - now) / 1000));
      res.setHeader('Retry-After', String(waitSec));
      return res.status(429).json({ error: 'This number is temporarily locked due to too many failed OTP attempts.' });
    }
    const record = otpStore.get(phone);
    if (!record || record.purpose !== purpose) {
      return res.status(400).json({ error: 'OTP expired or not found. Please request a new OTP.' });
    }
    if (record.expiresAt <= now) {
      otpStore.delete(phone);
      return res.status(400).json({ error: 'OTP has expired. Please request a new OTP.' });
    }

    const candidateHash = hmacSha256(`${phone}:${purpose}:${otp}`);
    if (!safeEqual(candidateHash, record.otpHash)) {
      record.attemptsLeft -= 1;
      recordSuspiciousActivity(ip, deviceId, 'otp_wrong_attempt', 'Incorrect OTP entered', phone);
      if (record.attemptsLeft <= 0) {
        otpStore.delete(phone);
        phoneVerifyBlockUntil.set(phone, now + BLOCK_10_MIN);
        return res.status(429).json({ error: 'Too many wrong OTP attempts. Locked for 10 minutes.', locked: true });
      }
      return res.status(400).json({
        error: `Incorrect OTP. ${record.attemptsLeft} attempt${record.attemptsLeft === 1 ? '' : 's'} remaining.`,
        attemptsLeft: record.attemptsLeft,
      });
    }

    otpStore.delete(phone);

    if (purpose === 'signup') {
      if (record.agreedToTerms !== true || !record.ign || !record.uid) {
        return res.status(400).json({
          error: 'Please agree to the Terms & Conditions and Privacy Policy before creating an account.',
        });
      }
      if (registrations.has(phone)) {
        return res.status(409).json({ error: 'This mobile number is already registered. Please log in instead.' });
      }
      if (registeredUids.has(record.uid)) {
        return res.status(409).json({ error: 'This Free Fire UID is already registered to another account.' });
      }

      const ipCreated = checkRateLimit(ipSignupCreated, ip, MAX_ACCOUNTS_PER_SOURCE_30M, WINDOW_30_MIN);
      const devCreated =
        deviceId !== 'unknown'
          ? checkRateLimit(deviceSignupCreated, deviceId, MAX_ACCOUNTS_PER_SOURCE_30M, WINDOW_30_MIN)
          : { limited: false, retryAfterSec: 0 };

      if (ipCreated.limited || devCreated.limited) {
        const until = now + BLOCK_15_MIN;
        blockedIps.set(ip, until);
        if (deviceId !== 'unknown') blockedDevices.set(deviceId, until);
        pushSecurityAlert(
          'critical',
          'multi_account_signup',
          'Too many accounts created from same IP/device within 30 minutes',
          ip,
          deviceId,
          'auto-blocked-15m',
          phone
        );
        res.setHeader('Retry-After', String(Math.ceil(BLOCK_15_MIN / 1000)));
        return res.status(429).json({ error: 'Too many accounts created from this device or network. Blocked temporarily.' });
      }

      const newUser: RegistrationRecord = {
        phone,
        ign: record.ign,
        uid: record.uid,
        gameName: record.ign,
        wa: phone,
        agreedToTerms: true,
        agreedToTermsAt: new Date().toISOString(),
        createdAt: now,
      };
      registrations.set(phone, newUser);
      registeredUids.set(record.uid, phone);
      userWallets.set(phone, createFreshWallet());
      const sessionToken = issueSession(userSessions, phone, 'user', USER_SESSION_TTL_MS);
      setUserSessionCookie(req, res, sessionToken);
      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).json({
        ok: true,
        isNewAccount: true,
        user: newUser,
        sessionToken,
        state: buildUserStatePayload(phone),
      });
    }

    const existingUser = registrations.get(phone);
    if (!existingUser) {
      return res.status(404).json({ error: 'Yeh account abhi registered nahi hai. Pehle Sign Up karein.' });
    }
    getOrCreateWallet(phone);
    const sessionToken = issueSession(userSessions, phone, 'user', USER_SESSION_TTL_MS);
    setUserSessionCookie(req, res, sessionToken);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({
      ok: true,
      isNewAccount: false,
      user: existingUser,
      sessionToken,
      state: buildUserStatePayload(phone),
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    const token = extractUserToken(req);
    if (token) userSessions.delete(sha256Hex(token));
    clearUserSessionCookie(req, res);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({ ok: true });
  });

  app.post('/api/auth/delete-account', (req, res) => {
    const ip = getClientIp(req);
    const deviceId = sanitizeDeviceId(req.headers['x-device-id']);
    const block = isSourceBlocked(ip, deviceId);
    if (block.blocked) {
      res.setHeader('Retry-After', String(block.retryAfterSec));
      res.setHeader('Cache-Control', 'no-store');
      return res.status(429).json({ error: 'Temporarily blocked due to suspicious activity.' });
    }
    const session = requireUserSession(req, res);
    if (!session) return;

    const limit = checkRateLimit(phoneProfileHits, `del:${session.phone}`, 5, WINDOW_10_MIN);
    if (limit.limited) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      return res.status(429).json({ error: 'Too many requests. Please wait a few minutes.' });
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const confirmText = typeof body.confirm === 'string' ? body.confirm.trim().toUpperCase() : '';
    if (confirmText !== 'DELETE') {
      return res.status(400).json({ error: 'Please type DELETE to permanently remove your account.' });
    }

    const phone = session.phone;
    const nowMs = Date.now();

    // Release UID reservation owned by this phone
    const existingProfile = registrations.get(phone);
    if (existingProfile?.uid && registeredUids.get(existingProfile.uid) === phone) {
      registeredUids.delete(existingProfile.uid);
    }
    for (const [uid, ownerPhone] of registeredUids.entries()) {
      if (ownerPhone === phone) registeredUids.delete(uid);
    }

    // Release booked upcoming match seats & decrement slot counters safely
    const wallet = userWallets.get(phone);
    if (wallet) {
      for (const [matchId, seat] of Object.entries(wallet.joinedPositions)) {
        const match = serverMatches.find((m) => m.id === matchId);
        if (match && !match.winner && match.at > nowMs) {
          bookedSeatPositions.get(matchId)?.delete(seat);
          if ((extraSlots[matchId] || 0) > 0) {
            extraSlots[matchId] = Math.max(0, extraSlots[matchId] - 1);
          }
        }
      }
      for (const matchId of Object.keys(wallet.joinedIds)) {
        if (wallet.joinedPositions[matchId] !== undefined) continue;
        const match = serverMatches.find((m) => m.id === matchId);
        if (match && !match.winner && match.at > nowMs && (extraSlots[matchId] || 0) > 0) {
          extraSlots[matchId] = Math.max(0, extraSlots[matchId] - 1);
        }
      }
    }

    // Remove deposit requests owned by this phone
    for (const [reqId, dep] of globalDepositRequests.entries()) {
      if (dep.ownerPhone === phone || dep.userPhone === phone) {
        globalDepositRequests.delete(reqId);
      }
    }

    // Erase registration, wallet, results, OTP, and phone-scoped rate limits
    registrations.delete(phone);
    userWallets.delete(phone);
    userMatchResults.delete(phone);
    otpStore.delete(phone);
    phoneOtpSendHits.delete(phone);
    phoneProfileHits.delete(phone);
    phoneProfileHits.delete(`del:${phone}`);
    phoneJoinHits.delete(phone);
    phoneDepositHits.delete(phone);
    phoneWithdrawalHits.delete(phone);
    phoneBugHits.delete(phone);
    phoneVerifyBlockUntil.delete(phone);

    // Revoke every active session for this account across all devices
    for (const [sessionKey, s] of userSessions.entries()) {
      if (s.phone === phone) userSessions.delete(sessionKey);
    }
    clearUserSessionCookie(req, res);

    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({ ok: true });
  });

  // Preview-only isolated demo entry (disabled in production, never accepts arbitrary phone/UID)
  app.post('/api/auth/demo-login', (req, res) => {
    if (isProd) {
      return res.status(403).json({ error: 'Demo entry is disabled in production.' });
    }
    const ip = getClientIp(req);
    const limit = checkRateLimit(ipTokenHits, `demo:${ip}`, 10, WINDOW_10_MIN);
    if (limit.limited) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      return res.status(429).json({ error: 'Too many demo login attempts. Please wait a few minutes.' });
    }

    const demoPhone = DEMO_PHONE;
    if (!registrations.has(demoPhone)) {
      registrations.set(demoPhone, {
        phone: demoPhone,
        ign: 'ViperDemo',
        uid: '2847561930',
        gameName: 'ViperDemo',
        wa: demoPhone,
        createdAt: Date.now(),
      });
      registeredUids.set('2847561930', demoPhone);
    }
    if (!userWallets.has(demoPhone)) {
      seedDemoWallet(demoPhone);
    }
    const sessionToken = issueSession(userSessions, demoPhone, 'user', USER_SESSION_TTL_MS);
    setUserSessionCookie(req, res, sessionToken);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({
      ok: true,
      isNewAccount: false,
      user: registrations.get(demoPhone)!,
      sessionToken,
      state: buildUserStatePayload(demoPhone),
    });
  });

  app.post('/api/auth/register', (_req, res) => {
    return res.status(400).json({
      error: 'Please complete OTP and bot verification through /api/auth/send-otp and /api/auth/verify-otp.',
    });
  });

  // ---------- PROTECTED USER ROUTES (SESSION REQUIRED) ----------
  app.get('/api/state', (req, res) => {
    const session = requireUserSession(req, res);
    if (!session) return;
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json(buildUserStatePayload(session.phone));
  });

  app.post('/api/profile', (req, res) => {
    const session = requireUserSession(req, res);
    if (!session) return;
    const limit = checkRateLimit(phoneProfileHits, session.phone, 15, WINDOW_10_MIN);
    if (limit.limited) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      return res.status(429).json({ error: 'Too many profile updates. Please wait a few minutes.' });
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const ign = typeof body.ign === 'string' ? body.ign.trim() : '';
    const uid = typeof body.uid === 'string' ? body.uid.trim() : '';
    const gameName = typeof body.gameName === 'string' ? body.gameName.trim() : '';
    const wa = typeof body.wa === 'string' ? body.wa.trim() : '';

    if (
      !ign ||
      ign.length > 40 ||
      hasUnsafeChars(ign) ||
      !/^\d{8,12}$/.test(uid) ||
      !gameName ||
      gameName.length > 40 ||
      hasUnsafeChars(gameName) ||
      !/^\d{10}$/.test(wa)
    ) {
      return res.status(400).json({ error: 'Valid IGN, 8 se 12 digit UID, Game Name aur 10 digit WhatsApp number likhein.' });
    }

    const current = registrations.get(session.phone);
    const uidOwner = registeredUids.get(uid);
    if (uidOwner && uidOwner !== session.phone) {
      return res.status(409).json({ error: 'This Free Fire UID is already linked to another account.' });
    }
    if (current) {
      if (current.uid && registeredUids.get(current.uid) === session.phone) {
        registeredUids.delete(current.uid);
      }
      registeredUids.set(uid, session.phone);
      current.ign = ign;
      current.uid = uid;
      current.gameName = gameName;
      current.wa = wa;
      current.phone = session.phone;
    }

    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({ ok: true, state: buildUserStatePayload(session.phone) });
  });

  app.post('/api/matches/join', (req, res) => {
    const session = requireUserSession(req, res);
    if (!session) return;
    const limit = checkRateLimit(phoneJoinHits, session.phone, 20, WINDOW_10_MIN);
    if (limit.limited) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      return res.status(429).json({ error: 'Too many match join requests. Please wait a few minutes.' });
    }
    const body = (req.body ?? {}) as { matchId?: unknown; position?: unknown };
    const matchId = typeof body.matchId === 'string' ? body.matchId.trim() : '';
    const position =
      typeof body.position === 'number' && Number.isSafeInteger(body.position)
        ? body.position
        : undefined;

    if (!MATCH_ID_RE.test(matchId)) {
      return res.status(400).json({ error: 'Invalid match ID.' });
    }

    ensureServerUpcomingMatches(Date.now());
    const match = serverMatches.find((m) => m.id === matchId);
    if (!match) {
      return res.status(404).json({ error: 'Match not found.' });
    }

    const wallet = getOrCreateWallet(session.phone);
    const filled = match.filled + (extraSlots[match.id] || 0);
    if (wallet.joinedIds[match.id] || match.winner || Date.now() >= match.at || filled >= match.slots) {
      return res.status(400).json({ error: 'Is match me ab join nahi ho sakta.' });
    }
    if (position !== undefined && (position < 1 || position > match.slots)) {
      return res.status(400).json({ error: 'Invalid match position selected.' });
    }
    const takenSeats = bookedSeatPositions.get(match.id) ?? new Set<number>();
    if (position !== undefined && takenSeats.has(position)) {
      return res.status(409).json({ error: 'Ye seat abhi book ho chuki hai. Dusri position chunein.' });
    }

    const total = wallet.depositCoins + wallet.winningCoins;
    if (total < match.coins) {
      return res.status(400).json({ error: 'Coins kam hain. Wallet se coins deposit karein.' });
    }

    const fromDeposit = Math.min(wallet.depositCoins, match.coins);
    const fromWinning = match.coins - fromDeposit;
    const coinBucket: CoinBucket =
      fromDeposit > 0 && fromWinning > 0
        ? 'Deposit + Winning'
        : fromDeposit > 0
        ? 'Deposit'
        : 'Winning';

    wallet.depositCoins -= fromDeposit;
    wallet.winningCoins -= fromWinning;
    wallet.joinedIds[match.id] = true;
    if (position !== undefined) {
      wallet.joinedPositions[match.id] = position;
      takenSeats.add(position);
      bookedSeatPositions.set(match.id, takenSeats);
    }
    extraSlots[match.id] = (extraSlots[match.id] || 0) + 1;

    wallet.transactions.unshift({
      id: `tx-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      kind: 'Debit',
      text: `Entry: ${match.title}${position !== undefined ? ` (#${position})` : ''}`,
      amt: `-${match.coins.toLocaleString('en-IN')} Coins`,
      status: 'Success',
      createdAt: Date.now(),
      coinBucket,
      ownerPhone: session.phone,
    });

    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({ ok: true, state: buildUserStatePayload(session.phone) });
  });

  app.post('/api/deposits', (req, res) => {
    const session = requireUserSession(req, res);
    if (!session) return;
    const limit = checkRateLimit(phoneDepositHits, session.phone, 10, WINDOW_10_MIN);
    if (limit.limited) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      return res.status(429).json({ error: 'Too many deposit requests. Please wait a few minutes.' });
    }
    const body = (req.body ?? {}) as { amount?: unknown; payMethod?: unknown; utr?: unknown };
    const rawAmount = body.amount;
    const amount =
      typeof rawAmount === 'number'
        ? rawAmount
        : typeof rawAmount === 'string' && /^\d+$/.test(rawAmount.trim())
        ? Number(rawAmount.trim())
        : NaN;
    const payMethod = body.payMethod;
    const utr = typeof body.utr === 'string' ? body.utr.trim() : '';

    if (!Number.isSafeInteger(amount) || amount < 1 || amount > 50000) {
      return res.status(400).json({ error: '1 se 50,000 Coins tak deposit karein.' });
    }
    if (payMethod !== 'GPay' && payMethod !== 'PhonePe' && payMethod !== 'FamPay') {
      return res.status(400).json({ error: 'Invalid payment method.' });
    }
    if (!/^\d{12}$/.test(utr)) {
      return res.status(400).json({ error: '12 digit ka sahi UTR number likhein.' });
    }

    for (const existing of globalDepositRequests.values()) {
      if (existing.utr === utr && existing.status !== 'Rejected') {
        return res.status(409).json({ error: 'Ye UTR number pehle hi submit ho chuka hai.' });
      }
    }

    const user = registrations.get(session.phone);
    const wallet = getOrCreateWallet(session.phone);
    let pendingCount = 0;
    for (const existing of globalDepositRequests.values()) {
      if (existing.ownerPhone === session.phone && existing.status === 'Pending') pendingCount += 1;
    }
    if (pendingCount >= MAX_PENDING_DEPOSITS_PER_USER) {
      return res.status(429).json({ error: 'Aapki pehle se kai deposit requests pending hain. Unke approve hone ka intezaar karein.' });
    }
    const nowMs = Date.now();
    const txId = `tx-${nowMs}-${crypto.randomBytes(3).toString('hex')}`;
    const reqId = `dep-${nowMs}-${crypto.randomBytes(3).toString('hex')}`;

    const newRequest: DepositRequest = {
      id: reqId,
      txId,
      ownerPhone: session.phone,
      userIgn: user?.gameName || user?.ign || 'Player',
      userUid: user?.uid || '',
      userPhone: session.phone,
      amount,
      payMethod,
      utr,
      status: 'Pending',
      createdAt: nowMs,
    };

    const pendingTx: WalletTransaction = {
      id: txId,
      kind: 'Credit',
      text: `Deposit Request (${payMethod} · UTR ${utr})`,
      amt: `+${amount.toLocaleString('en-IN')} Coins`,
      status: 'Pending',
      createdAt: nowMs,
      coinBucket: 'Deposit',
      ownerPhone: session.phone,
    };

    globalDepositRequests.set(reqId, newRequest);
    wallet.depositRequests.unshift(newRequest);
    wallet.transactions.unshift(pendingTx);

    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({ ok: true, state: buildUserStatePayload(session.phone) });
  });

  app.post('/api/withdrawals', (req, res) => {
    const session = requireUserSession(req, res);
    if (!session) return;
    const limit = checkRateLimit(phoneWithdrawalHits, session.phone, 10, WINDOW_10_MIN);
    if (limit.limited) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      return res.status(429).json({ error: 'Too many withdrawal requests. Please wait a few minutes.' });
    }
    const body = (req.body ?? {}) as { amount?: unknown; via?: unknown; upi?: unknown };
    const rawAmount = body.amount;
    const amount =
      typeof rawAmount === 'number'
        ? rawAmount
        : typeof rawAmount === 'string' && /^\d+$/.test(rawAmount.trim())
        ? Number(rawAmount.trim())
        : NaN;
    const via = typeof body.via === 'string' && body.via.trim() ? body.via.trim() : 'UPI';
    const upi = typeof body.upi === 'string' ? body.upi.trim() : '';

    if (via !== 'UPI' && via !== 'Redeem Code') {
      return res.status(400).json({ error: 'Invalid payout method.' });
    }
    if (!Number.isSafeInteger(amount) || amount < 100 || amount > MAX_WITHDRAWAL_COINS) {
      return res.status(400).json({ error: `100 se ${MAX_WITHDRAWAL_COINS.toLocaleString('en-IN')} Winning Coins tak withdrawal kar sakte hain.` });
    }

    const wallet = getOrCreateWallet(session.phone);
    const pendingWithdrawals = wallet.transactions.filter(
      (t) => t.kind === 'Debit' && t.coinBucket === 'Winning' && t.status === 'Pending'
    ).length;
    if (pendingWithdrawals >= MAX_PENDING_WITHDRAWALS_PER_USER) {
      return res.status(429).json({ error: 'Aapki pehle se 3 withdrawal requests pending hain. Unke process hone ka intezaar karein.' });
    }
    if (amount > wallet.winningCoins) {
      return res.status(400).json({
        error: `Sirf Winning Coins withdrawal ho sakte hain. Winning balance: ${wallet.winningCoins.toLocaleString('en-IN')} Coins.`,
      });
    }
    if (via === 'UPI' && (upi.length > 80 || !/^[a-zA-Z0-9._-]{2,60}@[a-zA-Z]{2,20}$/.test(upi))) {
      return res.status(400).json({ error: 'Sahi UPI ID likhein, jaise naam@bank.' });
    }

    wallet.winningCoins -= amount;
    wallet.transactions.unshift({
      id: `tx-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      kind: 'Debit',
      text: `Withdrawal (${via})`,
      amt: `-${amount.toLocaleString('en-IN')} Coins`,
      amountCoins: amount,
      status: 'Pending',
      createdAt: Date.now(),
      coinBucket: 'Winning',
      ownerPhone: session.phone,
    });

    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({ ok: true, state: buildUserStatePayload(session.phone) });
  });

  app.post('/api/bug-reports', (req, res) => {
    const session = requireUserSession(req, res);
    if (!session) return;
    const limit = checkRateLimit(phoneBugHits, session.phone, 5, WINDOW_10_MIN);
    if (limit.limited) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      return res.status(429).json({ error: 'Too many bug reports. Please wait a few minutes.' });
    }
    const body = (req.body ?? {}) as { category?: unknown; details?: unknown };
    const allowedCategories = new Set(['Match / Room', 'Wallet / Coins', 'UI / Glitch', 'Other']);
    const category =
      typeof body.category === 'string' && allowedCategories.has(body.category)
        ? (body.category as BugReportRecord['category'])
        : null;
    const details = typeof body.details === 'string' ? body.details.trim() : '';

    if (!category) {
      return res.status(400).json({ error: 'Valid bug category chunein.' });
    }
    if (details.length < 10 || details.length > 500 || hasUnsafeChars(details)) {
      return res.status(400).json({ error: '10 se 500 valid characters me bug detail likhein.' });
    }

    const user = registrations.get(session.phone);
    const reportId = `bug-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
    const record: BugReportRecord = {
      id: reportId,
      category,
      details,
      userIgn: user?.gameName || user?.ign || 'Player',
      userUid: user?.uid || '',
      phoneMasked: maskPhone(session.phone),
      ownerPhone: session.phone,
      createdAt: Date.now(),
      status: 'Open',
    };
    bugReports.unshift(record);
    if (bugReports.length > 200) bugReports.length = 200;

    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({ ok: true, reportId });
  });

  // ---------- PUBLIC SUPPORT CONFIG ROUTE ----------
  app.get('/api/support-config', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({ supportConfig });
  });

  // ---------- PROTECTED ADMIN ROUTES ----------
  app.get('/api/admin/status', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json(getAdminConfigStatus());
  });

  app.post('/api/admin/setup', (req, res) => {
    const ip = getClientIp(req);
    const deviceId = sanitizeDeviceId(req.headers['x-device-id']);
    const block = isSourceBlocked(ip, deviceId);
    if (block.blocked) {
      res.setHeader('Retry-After', String(block.retryAfterSec));
      res.setHeader('Cache-Control', 'no-store');
      return res.status(429).json({ error: 'Temporarily blocked due to suspicious activity.' });
    }
    if (isProd) {
      recordSuspiciousActivity(ip, deviceId, 'admin_setup_prod_blocked', 'Attempted admin first-run setup in production');
      res.setHeader('Cache-Control', 'no-store');
      return res.status(403).json({ error: 'Admin setup is disabled in production. Configure ADMIN_PANEL_PASSCODE in server secrets.' });
    }
    const limit = checkRateLimit(ipAdminLoginHits, `setup:${ip}`, MAX_ADMIN_LOGIN_PER_IP, WINDOW_10_MIN);
    if (limit.limited) {
      recordSuspiciousActivity(ip, deviceId, 'admin_setup_flood', 'Too many admin setup attempts');
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      res.setHeader('Cache-Control', 'no-store');
      return res.status(429).json({ error: 'Too many attempts. Please wait 10 minutes.' });
    }
    if ((process.env.ADMIN_PANEL_PASSCODE || '').trim().length > 0 || claimedAdminHash) {
      res.setHeader('Cache-Control', 'no-store');
      return res.status(409).json({ error: 'Admin password is already configured.' });
    }
    const body = (req.body ?? {}) as { passcode?: unknown };
    const passcode = typeof body.passcode === 'string' ? body.passcode : '';
    if (!isStrongAdminPassword(passcode)) {
      res.setHeader('Cache-Control', 'no-store');
      return res.status(400).json({ error: 'Admin password must be at least 10 characters with letters and numbers.' });
    }
    claimedAdminHash = hashPassword(passcode);
    adminSessions.clear();
    pushSecurityAlert('warning', 'admin_setup_claimed', 'First-run admin password was claimed', ip, deviceId, 'claimed');
    const adminToken = issueSession(adminSessions, 'admin', 'admin', ADMIN_SESSION_TTL_MS, getUaHash(req));
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({ ok: true, adminToken });
  });

  app.post('/api/admin/login', (req, res) => {
    const ip = getClientIp(req);
    const deviceId = sanitizeDeviceId(req.headers['x-device-id']);
    const block = isSourceBlocked(ip, deviceId);
    if (block.blocked) {
      res.setHeader('Retry-After', String(block.retryAfterSec));
      res.setHeader('Cache-Control', 'no-store');
      return res.status(429).json({ error: 'Temporarily blocked due to suspicious activity.' });
    }
    const limit = checkRateLimit(ipAdminLoginHits, ip, MAX_ADMIN_LOGIN_PER_IP, WINDOW_10_MIN);
    if (limit.limited) {
      recordSuspiciousActivity(ip, deviceId, 'admin_login_bruteforce', 'Too many admin login attempts');
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      res.setHeader('Cache-Control', 'no-store');
      return res.status(429).json({ error: 'Too many admin login attempts. Please wait 10 minutes.' });
    }
    const status = getAdminConfigStatus();
    if (!status.configured) {
      res.setHeader('Cache-Control', 'no-store');
      return res.status(409).json({ error: 'Admin password has not been set up yet.' });
    }
    const body = (req.body ?? {}) as { passcode?: unknown };
    const passcode = typeof body.passcode === 'string' ? body.passcode : '';
    if (!passcode || !verifyAdminPasscode(passcode)) {
      recordSuspiciousActivity(ip, deviceId, 'admin_login_failed', 'Invalid admin password');
      res.setHeader('Cache-Control', 'no-store');
      return res.status(401).json({ error: 'Incorrect admin password.' });
    }
    // Single active admin session: revoke older tokens on fresh sign-in
    adminSessions.clear();
    const adminToken = issueSession(adminSessions, 'admin', 'admin', ADMIN_SESSION_TTL_MS, getUaHash(req));
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({ ok: true, adminToken });
  });

  app.post('/api/admin/logout', (req, res) => {
    const token = extractBearerToken(req);
    if (token) adminSessions.delete(sha256Hex(token));
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({ ok: true });
  });

  app.get('/api/admin/overview', (req, res) => {
    if (!requireAdminSession(req, res)) return;
    const deposits = Array.from(globalDepositRequests.values())
      .sort((a, b) => b.createdAt - a.createdAt)
      .map(({ ownerPhone: _o, ...d }) => d);
    const withdrawals = getAllAdminWithdrawals();
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({
      depositRequests: deposits,
      transactions: withdrawals,
      bugReports: bugReports.map(({ ownerPhone: _o, ...r }) => r),
      supportConfig,
      alertCount: securityAlerts.length,
    });
  });

  app.get('/api/admin/matches', (req, res) => {
    if (!requireAdminSession(req, res)) return;
    ensureServerUpcomingMatches(Date.now());
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({
      matches: serverMatches.map((m) => ({
        ...m,
        extraFilled: extraSlots[m.id] || 0,
        bookedSeats: Array.from(bookedSeatPositions.get(m.id) ?? []),
      })),
    });
  });

  app.post('/api/admin/matches', (req, res) => {
    if (!requireAdminSession(req, res)) return;
    res.setHeader('Cache-Control', 'no-store');
    const body = (req.body ?? {}) as Record<string, unknown>;
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const code = typeof body.code === 'string' ? body.code.trim() : `#${crypto.randomInt(100, 999)}`;
    const mode = body.mode;
    const map = typeof body.map === 'string' ? body.map.trim() : '';
    const prizeCoins = typeof body.prizeCoins === 'number' ? body.prizeCoins : Number(body.prizeCoins);
    const coins = typeof body.coins === 'number' ? body.coins : Number(body.coins);
    const perKillCoins = body.perKillCoins === undefined ? 0 : Number(body.perKillCoins);
    const slots = typeof body.slots === 'number' ? body.slots : Number(body.slots);
    const at = typeof body.at === 'number' ? body.at : Number(body.at);
    const room = typeof body.room === 'string' ? body.room.trim() : '';
    const pass = typeof body.pass === 'string' ? body.pass.trim() : '';

    const allowedModes = new Set(['Solo', 'Duo', 'Squad', 'Clash Squad']);
    if (!title || title.length > 60 || hasUnsafeChars(title)) {
      return res.status(400).json({ error: 'Valid match title (1–60 chars) required.' });
    }
    if (!allowedModes.has(String(mode))) {
      return res.status(400).json({ error: 'Invalid match mode.' });
    }
    if (!map || map.length > 30 || hasUnsafeChars(map)) {
      return res.status(400).json({ error: 'Valid map name required.' });
    }
    if (!Number.isSafeInteger(prizeCoins) || prizeCoins < 0 || prizeCoins > 10_000_000) {
      return res.status(400).json({ error: 'Invalid prizeCoins value.' });
    }
    if (!Number.isSafeInteger(coins) || coins < 0 || coins > 100_000) {
      return res.status(400).json({ error: 'Invalid entry coins value.' });
    }
    if (!Number.isSafeInteger(perKillCoins) || perKillCoins < 0 || perKillCoins > 100_000) {
      return res.status(400).json({ error: 'Invalid perKillCoins value.' });
    }
    if (!Number.isSafeInteger(slots) || slots < 2 || slots > 100) {
      return res.status(400).json({ error: 'Slots must be between 2 and 100.' });
    }
    if (!Number.isSafeInteger(at) || at <= Date.now() - MINUTE_MS) {
      return res.status(400).json({ error: 'Match start time must be in the future.' });
    }
    if ((room && (room.length > 24 || hasUnsafeChars(room))) || (pass && (pass.length > 24 || hasUnsafeChars(pass)))) {
      return res.status(400).json({ error: 'Invalid room ID or password.' });
    }

    const newMatch: ServerMatch = {
      id: `m-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      code: code.slice(0, 8),
      title,
      mode: mode as ServerMatch['mode'],
      map,
      prizeCoins,
      coins,
      perKillCoins,
      at,
      slots,
      filled: 0,
      ...(room ? { room } : {}),
      ...(pass ? { pass } : {}),
    };
    serverMatches.unshift(newMatch);
    return res.status(201).json({ ok: true, match: newMatch });
  });

  app.patch('/api/admin/matches/:id', (req, res) => {
    if (!requireAdminSession(req, res)) return;
    res.setHeader('Cache-Control', 'no-store');
    if (!MATCH_ID_RE.test(req.params.id)) {
      return res.status(400).json({ error: 'Invalid match ID.' });
    }
    const match = serverMatches.find((m) => m.id === req.params.id);
    if (!match) {
      return res.status(404).json({ error: 'Match not found.' });
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    if (typeof body.room === 'string') {
      const room = body.room.trim();
      if (room.length > 24 || hasUnsafeChars(room)) return res.status(400).json({ error: 'Invalid room ID.' });
      match.room = room || undefined;
    }
    if (typeof body.pass === 'string') {
      const pass = body.pass.trim();
      if (pass.length > 24 || hasUnsafeChars(pass)) return res.status(400).json({ error: 'Invalid room password.' });
      match.pass = pass || undefined;
    }
    if (typeof body.at === 'number' && Number.isSafeInteger(body.at) && body.at > 0) {
      match.at = body.at;
    }
    if (typeof body.prizeCoins === 'number' && Number.isSafeInteger(body.prizeCoins) && body.prizeCoins >= 0 && body.prizeCoins <= 10_000_000) {
      match.prizeCoins = body.prizeCoins;
    }
    if (typeof body.coins === 'number' && Number.isSafeInteger(body.coins) && body.coins >= 0 && body.coins <= 100_000) {
      match.coins = body.coins;
    }
    return res.status(200).json({ ok: true, match });
  });

  app.post('/api/admin/matches/:id/result', (req, res) => {
    if (!requireAdminSession(req, res)) return;
    res.setHeader('Cache-Control', 'no-store');
    if (!MATCH_ID_RE.test(req.params.id)) {
      return res.status(400).json({ error: 'Invalid match ID.' });
    }
    const match = serverMatches.find((m) => m.id === req.params.id);
    if (!match) {
      return res.status(404).json({ error: 'Match not found.' });
    }
    const body = (req.body ?? {}) as {
      winner?: unknown;
      kills?: unknown;
      results?: unknown;
    };
    const winner = typeof body.winner === 'string' ? body.winner.trim() : '';
    const kills = typeof body.kills === 'number' ? body.kills : Number(body.kills ?? 0);
    if (!winner || winner.length > 50 || hasUnsafeChars(winner)) {
      return res.status(400).json({ error: 'Valid winner name required.' });
    }
    if (!Number.isSafeInteger(kills) || kills < 0 || kills > 200) {
      return res.status(400).json({ error: 'Invalid winner kills count.' });
    }
    match.winner = winner;
    match.kills = kills;

    let creditedCount = 0;
    if (Array.isArray(body.results)) {
      if (body.results.length > 100) {
        return res.status(400).json({ error: 'Maximum 100 player results allowed per match.' });
      }
      for (const entry of body.results) {
        if (!entry || typeof entry !== 'object') continue;
        const r = entry as Record<string, unknown>;
        const phone = typeof r.phone === 'string' ? r.phone.trim() : '';
        const rank = typeof r.rank === 'number' && Number.isSafeInteger(r.rank) && r.rank >= 1 && r.rank <= 100 ? r.rank : 0;
        const uKills = typeof r.kills === 'number' && Number.isSafeInteger(r.kills) && r.kills >= 0 && r.kills <= 100 ? r.kills : 0;
        const wonCoins = typeof r.wonCoins === 'number' && Number.isSafeInteger(r.wonCoins) && r.wonCoins >= 0 && r.wonCoins <= 1_000_000 ? r.wonCoins : 0;
        if (!/^[6-9]\d{9}$/.test(phone) || !rank) continue;

        let mapForUser = userMatchResults.get(phone);
        if (!mapForUser) {
          mapForUser = new Map<string, UserMatchResult>();
          userMatchResults.set(phone, mapForUser);
        }
        const prev = mapForUser.get(match.id);
        mapForUser.set(match.id, { rank, kills: uKills, wonCoins });

        // Credit winning coins only on first result credit (idempotent against re-submit)
        if (!prev && wonCoins > 0) {
          const wallet = getOrCreateWallet(phone);
          wallet.winningCoins += wonCoins;
          wallet.transactions.unshift({
            id: `tx-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
            kind: 'Credit',
            text: `Prize: ${match.title} (#${rank})`,
            amt: `+${wonCoins.toLocaleString('en-IN')} Coins`,
            amountCoins: wonCoins,
            status: 'Success',
            createdAt: Date.now(),
            coinBucket: 'Winning',
            ownerPhone: phone,
          });
          creditedCount += 1;
        }
      }
    }

    return res.status(200).json({ ok: true, match, creditedCount });
  });

  app.post('/api/admin/support-config', (req, res) => {
    if (!requireAdminSession(req, res)) return;
    const body = (req.body ?? {}) as Record<string, unknown>;
    const addressNotice = typeof body.addressNotice === 'string' ? body.addressNotice.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim() : '';
    const telegramRaw = typeof body.telegram === 'string' ? body.telegram.trim().replace(/^@+/, '') : '';
    const whatsappDigits = typeof body.whatsapp === 'string' ? body.whatsapp.replace(/\D/g, '') : '';
    const street = typeof body.street === 'string' ? body.street.trim() : '';
    const timeNotice = typeof body.timeNotice === 'string' ? body.timeNotice.trim() : '';

    if (!addressNotice || addressNotice.length > 120 || hasUnsafeChars(addressNotice)) {
      return res.status(400).json({ error: 'Address / Reply notice 1–120 valid characters me likhein.' });
    }
    if (!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(email) || email.length > 100) {
      return res.status(400).json({ error: 'Sahi Email address likhein.' });
    }
    if (!/^[a-zA-Z0-9_]{3,32}$/.test(telegramRaw)) {
      return res.status(400).json({ error: 'Telegram username 3–32 chars (letters, numbers, _) hona chahiye.' });
    }
    if (!/^\d{10,15}$/.test(whatsappDigits)) {
      return res.status(400).json({ error: 'WhatsApp number country code ke saath 10–15 digits me likhein (e.g. 919876543210).' });
    }
    if (!street || street.length > 100 || hasUnsafeChars(street)) {
      return res.status(400).json({ error: 'Street / Community 1–100 valid characters me likhein.' });
    }
    if (!timeNotice || timeNotice.length > 160 || hasUnsafeChars(timeNotice)) {
      return res.status(400).json({ error: 'Time notice 1–160 valid characters me likhein.' });
    }

    supportConfig = {
      addressNotice,
      email,
      telegram: telegramRaw,
      whatsapp: whatsappDigits,
      street,
      timeNotice,
      updatedAt: Date.now(),
    };

    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({ ok: true, supportConfig });
  });

  app.post('/api/admin/deposits/:id/approve', (req, res) => {
    if (!requireAdminSession(req, res)) return;
    res.setHeader('Cache-Control', 'no-store');
    if (!DEPOSIT_ID_RE.test(req.params.id)) {
      return res.status(400).json({ error: 'Invalid deposit request ID.' });
    }
    const target = globalDepositRequests.get(req.params.id);
    if (!target || target.status !== 'Pending') {
      return res.status(404).json({ error: 'Pending deposit request not found.' });
    }
    target.status = 'Approved';
    const wallet = getOrCreateWallet(target.ownerPhone);
    wallet.depositCoins += target.amount;
    const tx = wallet.transactions.find((t) => t.id === target.txId);
    if (tx) {
      tx.status = 'Success';
      tx.text = `Deposit Coins (${target.payMethod} · UTR ${target.utr})`;
    }
    return res.status(200).json({ ok: true });
  });

  app.post('/api/admin/deposits/:id/reject', (req, res) => {
    if (!requireAdminSession(req, res)) return;
    res.setHeader('Cache-Control', 'no-store');
    if (!DEPOSIT_ID_RE.test(req.params.id)) {
      return res.status(400).json({ error: 'Invalid deposit request ID.' });
    }
    const target = globalDepositRequests.get(req.params.id);
    if (!target || target.status !== 'Pending') {
      return res.status(404).json({ error: 'Pending deposit request not found.' });
    }
    target.status = 'Rejected';
    const wallet = getOrCreateWallet(target.ownerPhone);
    const tx = wallet.transactions.find((t) => t.id === target.txId);
    if (tx) {
      tx.status = 'Rejected';
      tx.text = `Deposit Rejected (${target.payMethod} · UTR ${target.utr})`;
    }
    return res.status(200).json({ ok: true });
  });

  app.post('/api/admin/withdrawals/:id/approve', (req, res) => {
    if (!requireAdminSession(req, res)) return;
    res.setHeader('Cache-Control', 'no-store');
    if (!TX_ID_RE.test(req.params.id)) {
      return res.status(400).json({ error: 'Invalid withdrawal ID.' });
    }
    for (const wallet of userWallets.values()) {
      const tx = wallet.transactions.find(
        (t) => t.id === req.params.id && t.kind === 'Debit' && t.status === 'Pending'
      );
      if (tx) {
        tx.status = 'Success';
        return res.status(200).json({ ok: true });
      }
    }
    return res.status(404).json({ error: 'Pending withdrawal not found.' });
  });

  app.post('/api/admin/withdrawals/:id/reject', (req, res) => {
    if (!requireAdminSession(req, res)) return;
    res.setHeader('Cache-Control', 'no-store');
    if (!TX_ID_RE.test(req.params.id)) {
      return res.status(400).json({ error: 'Invalid withdrawal ID.' });
    }
    for (const wallet of userWallets.values()) {
      const tx = wallet.transactions.find(
        (t) => t.id === req.params.id && t.kind === 'Debit' && t.status === 'Pending'
      );
      if (tx) {
        const refundAmt =
          typeof tx.amountCoins === 'number' && Number.isInteger(tx.amountCoins) && tx.amountCoins > 0
            ? tx.amountCoins
            : Number(tx.amt.replace(/[^\d]/g, '')) || 0;
        wallet.winningCoins += refundAmt;
        tx.status = 'Rejected';
        return res.status(200).json({ ok: true });
      }
    }
    return res.status(404).json({ error: 'Pending withdrawal not found.' });
  });

  app.get('/api/admin/security-alerts', (req, res) => {
    const ip = getClientIp(req);
    const deviceId = sanitizeDeviceId(req.headers['x-device-id']);
    const block = isSourceBlocked(ip, deviceId);
    if (block.blocked) {
      res.setHeader('Retry-After', String(block.retryAfterSec));
      res.setHeader('Cache-Control', 'no-store');
      return res.status(429).json({ error: 'Temporarily blocked due to suspicious activity.' });
    }
    const limit = checkRateLimit(ipAdminKeyHits, ip, MAX_ADMIN_LOGIN_PER_IP * 2, WINDOW_10_MIN);
    if (limit.limited) {
      recordSuspiciousActivity(ip, deviceId, 'admin_alerts_bruteforce', 'Too many security alerts auth attempts');
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      res.setHeader('Cache-Control', 'no-store');
      return res.status(429).json({ error: 'Too many requests. Please wait 10 minutes.' });
    }

    const adminKey = (process.env.ADMIN_SECURITY_KEY || '').trim();
    const token = extractBearerToken(req);
    const tokenHash = token.length > 0 ? sha256Hex(token) : '';
    if (tokenHash && userSessions.has(tokenHash)) {
      const userProbe = userSessions.get(tokenHash)!;
      if (userProbe.expiresAt > Date.now()) {
        recordSuspiciousActivity(ip, deviceId, 'user_token_admin_probe', 'User session attempted /api/admin/security-alerts', userProbe.phone);
        res.setHeader('Cache-Control', 'no-store');
        return res.status(403).json({ error: 'Forbidden. Admin access required.' });
      }
    }
    const hasValidAdminSession =
      tokenHash.length > 0 &&
      (() => {
        const s = adminSessions.get(tokenHash);
        if (!s || s.role !== 'admin' || s.expiresAt <= Date.now()) return false;
        if (s.uaHash && !safeEqual(s.uaHash, getUaHash(req))) {
          adminSessions.delete(tokenHash);
          return false;
        }
        return true;
      })();
    const hasValidApiKey = adminKey.length > 0 && token.length > 0 && safeEqual(token, adminKey);

    if (!hasValidAdminSession && !hasValidApiKey) {
      recordSuspiciousActivity(ip, deviceId, 'admin_alerts_unauth', 'Unauthorized security alerts access attempt');
      res.setHeader('Cache-Control', 'no-store');
      if (!adminKey) {
        return res.status(401).json({ error: 'Admin authentication required.' });
      }
      return res.status(401).json({ error: 'Unauthorized.' });
    }

    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({
      alerts: securityAlerts,
      blockedIpCount: blockedIps.size,
      blockedDeviceCount: blockedDevices.size,
    });
  });

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(
        express.static(distDir, {
          etag: true,
          setHeaders: (res, filePath) => {
            const relPath = path.relative(distDir, filePath).split(path.sep).join('/');
            if (relPath === 'index.html' || relPath.endsWith('.html')) {
              res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
            } else if (relPath.endsWith('.webmanifest')) {
              res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
              res.setHeader('Cache-Control', 'no-cache, must-revalidate');
            } else if (relPath.startsWith('assets/')) {
              // Content-hashed Vite bundles (JS/CSS/images): instant load & auto cache-bust on every update
              res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
            } else {
              res.setHeader('Cache-Control', 'no-cache, must-revalidate');
            }
          },
        })
      );
      app.get('*', (_req, res) => {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`GAMER ADDA server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
