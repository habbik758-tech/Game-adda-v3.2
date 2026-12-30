import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  BadgeCheck,
  Check,
  CheckCircle2,
  Clock,
  Gamepad2,
  RefreshCw,
  Smartphone,
  UserPlus,
  Zap,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { ServerStatePayload } from '../hooks/useBattleZoneState';
import type { UserProfile } from '../types';
import { BotCheckWidget, type BotCheckPayload } from './BotCheckWidget';
import { BRAND_LOGO_SRC } from './BrandMark';
import { CoinIcon } from './CoinIcon';
import { LegalPage, type LegalPageType } from './LegalPage';

interface AuthScreenProps {
  onDone: (
    user: UserProfile,
    sessionToken: string,
    meta?: { isNewAccount?: boolean; state?: ServerStatePayload }
  ) => void;
}

const ARENA_STEPS = [
  {
    num: '01',
    title: 'Create Your Player Identity',
    desc: 'Register with your mobile number, in-game name (IGN), and verified Free Fire UID to build your player profile.',
  },
  {
    num: '02',
    title: 'Choose Your Battle',
    desc: 'Explore Solo, Duo, Squad, and Clash Squad tournaments. Select your preferred match and reserve your slot.',
  },
  {
    num: '03',
    title: 'Play, Earn & Redeem Rewards',
    desc: 'Compete with skill, track your match results, climb the leaderboard, withdraw eligible amounts, and redeem your Gamer Adda Coins for exciting gift vouchers.',
  },
];

function getLegalPageFromPath(): LegalPageType | null {
  const pathname = window.location.pathname;
  if (pathname === '/terms') return 'terms';
  if (pathname === '/privacy') return 'privacy';
  return null;
}

function getOrCreateDeviceId(): string {
  const key = 'ga_device_id';
  try {
    const existing = localStorage.getItem(key);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) return existing;
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `dev_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
    localStorage.setItem(key, generated);
    return generated;
  } catch {
    return `dev_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
  }
}

function formatSeconds(sec: number): string {
  const clamped = Math.max(0, sec);
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function AuthScreen({ onDone }: AuthScreenProps) {
  const [mode, setMode] = useState<'Login' | 'Sign Up'>('Login');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [ign, setIgn] = useState('');
  const [uid, setUid] = useState('');
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const [formToken, setFormToken] = useState('');
  const [botCheck, setBotCheck] = useState<BotCheckPayload | null>(null);
  const [botResetKey, setBotResetKey] = useState(0);
  const [deviceId] = useState<string>(getOrCreateDeviceId);
  const [expiresInSec, setExpiresInSec] = useState(0);
  const [resendInSec, setResendInSec] = useState(0);
  const [smsConfigured, setSmsConfigured] = useState(true);
  const [demoOtp, setDemoOtp] = useState<string | null>(null);
  const [legalPage, setLegalPage] = useState<LegalPageType | null>(getLegalPageFromPath);
  const [legalModal, setLegalModal] = useState<LegalPageType | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [logoFailed, setLogoFailed] = useState(false);
  const [currentYear, setCurrentYear] = useState(() => new Date().getFullYear());
  const otpInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let timerId: number | undefined;

    const scheduleYearCheck = () => {
      const now = new Date();
      const year = now.getFullYear();
      setCurrentYear((prev) => (prev === year ? prev : year));

      const nextJanFirst = new Date(year + 1, 0, 1, 0, 0, 0, 50).getTime();
      const msUntilNextYear = Math.max(1000, nextJanFirst - now.getTime());
      const delay = Math.min(msUntilNextYear, 86_400_000);
      timerId = window.setTimeout(scheduleYearCheck, delay);
    };

    const syncYear = () => {
      if (timerId !== undefined) window.clearTimeout(timerId);
      scheduleYearCheck();
    };

    scheduleYearCheck();
    document.addEventListener('visibilitychange', syncYear);
    window.addEventListener('focus', syncYear);

    return () => {
      if (timerId !== undefined) window.clearTimeout(timerId);
      document.removeEventListener('visibilitychange', syncYear);
      window.removeEventListener('focus', syncYear);
    };
  }, []);

  const handleBotCheckChange = useCallback((payload: BotCheckPayload | null) => {
    setBotCheck(payload);
    if (payload) setError((prev) => (prev.toLowerCase().includes('verification') || prev.toLowerCase().includes('captcha') ? '' : prev));
  }, []);

  const fetchFormToken = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/form-token', {
        cache: 'no-store',
        headers: { 'X-Device-Id': deviceId },
      });
      if (!res.ok) return;
      const data = (await res.json()) as { token?: string };
      if (data.token) setFormToken(data.token);
    } catch {
      // Token will be retried when submitting
    }
  }, [deviceId]);

  useEffect(() => {
    if (!otpSent && !formToken) {
      void fetchFormToken();
    }
  }, [otpSent, formToken, mode, fetchFormToken]);

  useEffect(() => {
    if (!otpSent) return;
    const timer = window.setInterval(() => {
      setExpiresInSec((prev) => Math.max(0, prev - 1));
      setResendInSec((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [otpSent]);

  useEffect(() => {
    const handlePopState = () => {
      setLegalPage(getLegalPageFromPath());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const openLegalModal = (page: LegalPageType) => {
    setLegalModal(page);
  };

  const openLegalPage = (page: LegalPageType) => {
    setLegalPage(page);
    const targetPath = page === 'terms' ? '/terms' : '/privacy';
    if (window.location.pathname !== targetPath) {
      window.history.pushState({ legalPage: page }, '', targetPath);
    }
    window.scrollTo({ top: 0 });
  };

  const closeLegalPage = () => {
    setLegalPage(null);
    if (window.location.pathname === '/terms' || window.location.pathname === '/privacy') {
      window.history.pushState({}, '', '/');
    }
  };

  const resetChallenges = () => {
    setFormToken('');
    setBotCheck(null);
    setBotResetKey((k) => k + 1);
    void fetchFormToken();
  };

  const handleSwitchMode = (nextMode: 'Login' | 'Sign Up') => {
    setMode(nextMode);
    setOtpSent(false);
    setOtp('');
    setExpiresInSec(0);
    setResendInSec(0);
    setSmsConfigured(true);
    setDemoOtp(null);
    setError('');
    resetChallenges();
  };

  const handleSendOtp = async () => {
    if (!/^[6-9]\d{9}$/.test(phone)) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (mode === 'Sign Up' && (!ign.trim() || !/^\d{8,12}$/.test(uid))) {
      setError('In-Game Name aur 8 se 12 digit ka UID likhein.');
      return;
    }
    if (mode === 'Sign Up' && !agreedToTerms) {
      setError(
        'Please agree to the Terms & Conditions and Privacy Policy before creating an account.'
      );
      return;
    }
    if (!botCheck) {
      setError('Please complete the human verification check first.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/auth/send-otp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Device-Id': deviceId,
        },
        body: JSON.stringify({
          purpose: mode === 'Sign Up' ? 'signup' : 'login',
          phone,
          ign: ign.trim(),
          uid,
          agreedToTerms: mode === 'Sign Up' ? agreedToTerms : undefined,
          website: honeypot,
          formToken,
          ...botCheck,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        expiresInSec?: number;
        resendInSec?: number;
        smsConfigured?: boolean;
        demoOtp?: string;
      };
      if (!res.ok) {
        if (typeof data.resendInSec === 'number') {
          setResendInSec(data.resendInSec);
        }
        resetChallenges();
        setError(data.error || 'Could not send OTP. Please try again.');
        return;
      }
      setExpiresInSec(data.expiresInSec ?? 180);
      setResendInSec(data.resendInSec ?? 45);
      setSmsConfigured(Boolean(data.smsConfigured));
      setDemoOtp(
        !data.smsConfigured && typeof data.demoOtp === 'string' && /^\d{4}$/.test(data.demoOtp)
          ? data.demoOtp
          : null
      );
      setOtp('');
      setOtpSent(true);
      window.setTimeout(() => otpInputRef.current?.focus(), 60);
    } catch {
      setError('Unable to reach server. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerify = async () => {
    if (!/^\d{4}$/.test(otp)) {
      setError('Please enter the 4-digit OTP.');
      return;
    }
    if (expiresInSec <= 0) {
      setError('OTP has expired. Please request a new OTP.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Device-Id': deviceId,
        },
        body: JSON.stringify({
          purpose: mode === 'Sign Up' ? 'signup' : 'login',
          phone,
          otp,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        locked?: boolean;
        isNewAccount?: boolean;
        user?: UserProfile;
        sessionToken?: string;
        state?: ServerStatePayload;
      };
      if (!res.ok || !data.user || !data.sessionToken) {
        setError(data.error || 'Incorrect OTP. Please try again.');
        if (data.locked) {
          setOtp('');
          setDemoOtp(null);
          setExpiresInSec(0);
        }
        return;
      }
      setDemoOtp(null);
      onDone(data.user, data.sessionToken, {
        isNewAccount: Boolean(data.isNewAccount),
        state: data.state,
      });
    } catch {
      setError('Unable to reach server. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendRequest = () => {
    if (resendInSec > 0) return;
    setOtpSent(false);
    setOtp('');
    setSmsConfigured(true);
    setDemoOtp(null);
    setError('');
    resetChallenges();
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (otpSent) {
      void handleVerify();
    } else {
      void handleSendOtp();
    }
  };

  const handleInstantDemo = async () => {
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/auth/demo-login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'X-Device-Id': deviceId },
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        isNewAccount?: boolean;
        user?: UserProfile;
        sessionToken?: string;
        state?: ServerStatePayload;
      };
      if (!res.ok || !data.user || !data.sessionToken) {
        setError(data.error || 'Demo entry is currently unavailable.');
        return;
      }
      onDone(data.user, data.sessionToken, {
        isNewAccount: false,
        state: data.state,
      });
    } catch {
      setError('Unable to reach server. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (legalPage) {
    return (
      <LegalPage
        mode="page"
        page={legalPage}
        onBack={closeLegalPage}
        onSwitchPage={openLegalPage}
      />
    );
  }

  return (
    <div className="relative min-h-[100dvh] bg-[#050507] text-white flex flex-col px-4 pt-8 pb-0 lg:px-8 overflow-x-hidden">
      {/* Subtle Ambient Neon Purple Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_18%_22%,rgba(168,85,247,0.18),transparent_48%),radial-gradient(circle_at_85%_78%,rgba(147,51,234,0.14),transparent_45%)]"
      />

      <div className="relative flex-1 flex items-center w-full">
        <div className="w-full max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
        {/* Left Arena Showcase Column */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-6 space-y-7"
        >
          {/* Hero Brand Emblem + Wordmark */}
          <div className="flex items-center gap-4">
            {logoFailed ? (
              <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-[#0D0B14] border border-[#A855F7]/60 flex items-center justify-center font-[family-name:var(--font-display)] text-3xl font-extrabold text-[#C084FC] shrink-0">
                GA
              </div>
            ) : (
              <div className="relative shrink-0">
                <div
                  aria-hidden="true"
                  className="absolute -inset-2 rounded-3xl bg-[#9333EA]/25 blur-xl"
                />
                <img
                  src={BRAND_LOGO_SRC}
                  alt="Gamer Adda Emblem"
                  loading="eager"
                  decoding="async"
                  fetchPriority="high"
                  referrerPolicy="no-referrer"
                  onError={() => setLogoFailed(true)}
                  className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-2xl object-contain bg-black border border-[#A855F7]/45 shadow-[0_0_28px_rgba(168,85,247,0.28)]"
                />
              </div>
            )}
            <div>
              <p className="text-xs font-semibold tracking-widest uppercase text-[#C084FC]">
                Esports Tournament Arena
              </p>
              <div className="font-[family-name:var(--font-display)] font-extrabold italic tracking-wider uppercase text-4xl sm:text-5xl leading-none mt-1">
                <span className="text-white">GAMER</span>{' '}
                <span className="text-[#C084FC]">ADDA</span>
              </div>
            </div>
          </div>

          {/* Headline & Subtitle */}
          <div className="space-y-3">
            <h1 className="font-[family-name:var(--font-display)] text-4xl sm:text-5xl font-extrabold tracking-tight text-balance leading-[1.04] text-white">
              Free Fire Lobbies.
              <span className="block text-[#C084FC]">
                Join karo, khelo, rank badhao.
              </span>
            </h1>
            <p className="text-[#A49EBD] text-sm sm:text-base max-w-lg leading-relaxed">
              Daily Solo, Duo, Squad aur Clash Squad tournaments me slot book karein, live Room ID &amp; Password paayein aur Gamer Adda Coins jeetein.
            </p>
          </div>

          {/* Unboxed 3-Step Arena Flow */}
          <div className="space-y-3.5 pt-4 border-t border-[#261C3B] max-w-lg">
            {ARENA_STEPS.map((step, index) => (
              <div key={step.num} className="flex items-start gap-3.5">
                <span className="font-[family-name:var(--font-mono)] text-xs font-bold text-[#C084FC] pt-0.5 tabular-nums shrink-0">
                  {step.num}.
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-white flex items-center gap-2">
                    <span>{step.title}</span>
                    {index === 2 && <CoinIcon className="w-4 h-4" />}
                  </p>
                  <p className="text-xs text-[#A49EBD] mt-0.5">{step.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </motion.div>

        {/* Right Interactive Auth Panel */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-6 w-full max-w-md mx-auto lg:ml-auto"
        >
          <div className="relative bg-[#0D0B14] border border-[#261C3B] border-t-2 border-t-[#A855F7] rounded-2xl p-6 sm:p-7 space-y-5 shadow-[0_24px_60px_rgba(0,0,0,0.75),0_0_40px_rgba(147,51,234,0.14)]">
            {/* Header Copy */}
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                  {otpSent
                    ? 'Verify Your OTP'
                    : mode === 'Login'
                    ? 'Welcome Back'
                    : 'Create Player ID'}
                </h2>
                <p className="text-xs text-[#A49EBD] mt-0.5">
                  {otpSent
                    ? `+91 ${phone} par 4-digit OTP bheja gaya hai`
                    : mode === 'Login'
                    ? 'Apne registered mobile number se enter karein'
                    : 'Free Fire UID aur IGN link karke shuru karein'}
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-[#9333EA]/15 border border-[#A855F7]/35 flex items-center justify-center shrink-0">
                {mode === 'Login' ? (
                  <Gamepad2 className="w-5 h-5 text-[#C084FC]" aria-hidden="true" />
                ) : (
                  <UserPlus className="w-5 h-5 text-[#C084FC]" aria-hidden="true" />
                )}
              </div>
            </div>

            {/* Animated Mode Switcher */}
            <div className="grid grid-cols-2 gap-1 p-1 bg-[#07060B] border border-[#261C3B] rounded-xl">
              {(['Login', 'Sign Up'] as const).map((tab) => {
                const active = mode === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => handleSwitchMode(tab)}
                    className={`relative min-h-[44px] rounded-lg text-sm font-bold transition-colors whitespace-nowrap cursor-pointer ${
                      active ? 'text-white' : 'text-[#A49EBD] hover:text-white'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="auth-mode-indicator"
                        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                        className="absolute inset-0 rounded-lg bg-[#9333EA] shadow-[0_0_16px_rgba(168,85,247,0.45)]"
                      />
                    )}
                    <span className="relative z-10">{tab}</span>
                  </button>
                );
              })}
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Invisible honeypot trap for automated bots */}
              <input
                type="text"
                name="website"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                className="sr-only absolute -left-[9999px] h-0 w-0 opacity-0 pointer-events-none"
              />
              {!otpSent ? (
                <>
                  {/* Phone Input with +91 Prefix */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="auth-phone"
                      className="block text-xs font-semibold text-[#A49EBD]"
                    >
                      Mobile Number
                    </label>
                    <div className="flex items-center bg-[#07060B] border border-[#261C3B] focus-within:border-[#A855F7] focus-within:shadow-[0_0_0_3px_rgba(168,85,247,0.15)] rounded-xl transition-all overflow-hidden">
                      <span className="pl-3.5 pr-2.5 py-3 text-xs font-[family-name:var(--font-mono)] font-bold text-[#C084FC] border-r border-[#261C3B] select-none inline-flex items-center gap-1.5">
                        <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
                        +91
                      </span>
                      <input
                        id="auth-phone"
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        value={phone}
                        onChange={(e) => {
                          setPhone(e.target.value.replace(/\D/g, '').slice(0, 10));
                          if (error) setError('');
                        }}
                        placeholder="9876543210"
                        className="w-full min-h-[46px] bg-transparent px-3.5 text-sm text-white placeholder-[#A49EBD]/45 font-[family-name:var(--font-mono)] tabular-nums focus:outline-none"
                      />
                      {phone.length === 10 && /^[6-9]\d{9}$/.test(phone) && (
                        <CheckCircle2
                          className="w-4 h-4 text-[#C084FC] mr-3 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                  </div>

                  {/* Animated Sign Up Fields */}
                  <AnimatePresence initial={false}>
                    {mode === 'Sign Up' && (
                      <motion.div
                        key="signup-fields"
                        initial={{ opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                        className="space-y-3.5"
                      >
                        <div className="space-y-1.5">
                          <label
                            htmlFor="auth-ign"
                            className="block text-xs font-semibold text-[#A49EBD]"
                          >
                            Free Fire In-Game Name (IGN)
                          </label>
                          <input
                            id="auth-ign"
                            type="text"
                            value={ign}
                            onChange={(e) => {
                              setIgn(e.target.value);
                              if (error) setError('');
                            }}
                            placeholder="Jaise: ViperOP"
                            className="w-full min-h-[46px] bg-[#07060B] border border-[#261C3B] focus:border-[#A855F7] rounded-xl px-3.5 text-sm text-white placeholder-[#A49EBD]/45 transition-colors"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label
                            htmlFor="auth-uid"
                            className="block text-xs font-semibold text-[#A49EBD]"
                          >
                            Free Fire UID (8–12 digits)
                          </label>
                          <input
                            id="auth-uid"
                            type="text"
                            inputMode="numeric"
                            maxLength={12}
                            value={uid}
                            onChange={(e) => {
                              setUid(e.target.value.replace(/\D/g, '').slice(0, 12));
                              if (error) setError('');
                            }}
                            placeholder="2847561930"
                            className="w-full min-h-[46px] bg-[#07060B] border border-[#261C3B] focus:border-[#A855F7] rounded-xl px-3.5 text-sm text-white placeholder-[#A49EBD]/45 font-[family-name:var(--font-mono)] tabular-nums transition-colors"
                          />
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </>
              ) : (
                /* Interactive 4-Digit OTP Pin Step */
                <motion.div
                  key="otp-step"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  className="space-y-3"
                >
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="auth-otp" className="font-semibold text-[#A49EBD]">
                      Enter 4-Digit OTP
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setOtpSent(false);
                        setOtp('');
                        setSmsConfigured(true);
                        setDemoOtp(null);
                        setExpiresInSec(0);
                        setError('');
                        resetChallenges();
                      }}
                      className="font-semibold text-[#C084FC] hover:text-white transition-colors cursor-pointer"
                    >
                      Change number
                    </button>
                  </div>

                  {/* Visual 4-Box OTP Input */}
                  <div
                    onClick={() => otpInputRef.current?.focus()}
                    className="relative cursor-text"
                  >
                    <input
                      ref={otpInputRef}
                      id="auth-otp"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={4}
                      value={otp}
                      onChange={(e) => {
                        setOtp(e.target.value.replace(/\D/g, '').slice(0, 4));
                        if (error) setError('');
                      }}
                      className="sr-only"
                      aria-label="Enter 4-digit OTP"
                    />
                    <div className="grid grid-cols-4 gap-2.5">
                      {[0, 1, 2, 3].map((slot) => {
                        const char = otp[slot] || '';
                        const isActive = otp.length === slot || (slot === 3 && otp.length === 4);
                        return (
                          <div
                            key={slot}
                            className={`h-14 rounded-xl bg-[#07060B] border flex items-center justify-center font-[family-name:var(--font-mono)] text-2xl font-bold tabular-nums transition-all ${
                              char
                                ? 'border-[#A855F7] text-white shadow-[0_0_16px_rgba(168,85,247,0.22)]'
                                : isActive
                                ? 'border-[#A855F7]/70 text-[#A49EBD]'
                                : 'border-[#261C3B] text-[#A49EBD]/40'
                            }`}
                          >
                            {char || '•'}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-xs pt-0.5">
                    <span className="inline-flex items-center gap-1.5 text-[#A49EBD] font-[family-name:var(--font-mono)] tabular-nums">
                      <Clock className="w-3.5 h-3.5 text-[#C084FC]" aria-hidden="true" />
                      <span>
                        {expiresInSec > 0
                          ? `Expires in ${formatSeconds(expiresInSec)}`
                          : 'OTP expired'}
                      </span>
                    </span>
                    <button
                      type="button"
                      disabled={resendInSec > 0}
                      onClick={handleResendRequest}
                      className={`font-semibold transition-colors inline-flex items-center gap-1 tabular-nums ${
                        resendInSec > 0
                          ? 'text-[#A49EBD]/60 cursor-not-allowed'
                          : 'text-[#C084FC] hover:text-white cursor-pointer'
                      }`}
                    >
                      <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {resendInSec > 0 ? `Resend in ${resendInSec}s` : 'Resend OTP'}
                      </span>
                    </button>
                  </div>

                  {!smsConfigured && (
                    <div className="space-y-2">
                      <p className="text-[11px] text-[#A49EBD] bg-[#07060B] border border-[#261C3B] rounded-lg px-3 py-1.5">
                        {demoOtp
                          ? 'SMS gateway abhi connect nahi hai — preview testing ke liye Demo OTP neeche dikhaya gaya hai.'
                          : 'SMS delivery is not connected on the server yet.'}
                      </p>
                      {demoOtp && expiresInSec > 0 && (
                        <div className="flex items-center justify-between gap-2 bg-[#9333EA]/15 border border-[#A855F7]/45 rounded-lg px-3 py-2">
                          <span className="text-[11px] font-semibold text-[#D8B4FE]">
                            Demo OTP:
                          </span>
                          <span className="font-[family-name:var(--font-mono)] text-sm font-bold tracking-[0.22em] text-white tabular-nums select-all">
                            {demoOtp}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </motion.div>
              )}

              {!otpSent && (
                <BotCheckWidget
                  resetKey={botResetKey}
                  deviceId={deviceId}
                  onChange={handleBotCheckChange}
                />
              )}

              {error && (
                <p
                  role="alert"
                  className="text-xs font-semibold text-[#F0ABFC] bg-[#9333EA]/15 border border-[#A855F7]/40 rounded-lg px-3 py-2"
                >
                  {error}
                </p>
              )}

              {!otpSent && mode === 'Sign Up' && (
                <div className="space-y-1.5 pt-0.5">
                  <div className="flex items-start gap-2.5">
                    <div className="relative flex items-center justify-center shrink-0 mt-0.5">
                      <input
                        id="auth-agree-terms"
                        type="checkbox"
                        checked={agreedToTerms}
                        onChange={(e) => {
                          setAgreedToTerms(e.target.checked);
                          if (error) setError('');
                        }}
                        aria-required="true"
                        className="peer appearance-none w-[18px] h-[18px] rounded-[5px] bg-[#07060B] border border-[#261C3B] hover:border-[#A855F7]/80 checked:bg-[#9333EA] checked:border-[#A855F7] transition-colors cursor-pointer"
                      />
                      <Check
                        className="w-3 h-3 text-white pointer-events-none absolute opacity-0 peer-checked:opacity-100 transition-opacity"
                        strokeWidth={3}
                        aria-hidden="true"
                      />
                    </div>
                    <label
                      htmlFor="auth-agree-terms"
                      className="text-xs sm:text-[13px] text-[#A49EBD] leading-snug cursor-pointer select-none"
                    >
                      I agree to the{' '}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          openLegalModal('terms');
                        }}
                        className="font-semibold text-[#C084FC] underline underline-offset-2 hover:text-white transition-colors cursor-pointer"
                      >
                        Terms &amp; Conditions
                      </button>{' '}
                      and{' '}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          openLegalModal('privacy');
                        }}
                        className="font-semibold text-[#C084FC] underline underline-offset-2 hover:text-white transition-colors cursor-pointer"
                      >
                        Privacy Policy
                      </button>
                      .
                    </label>
                  </div>

                  <p className="pl-[28px] text-[11px] sm:text-xs text-[#A49EBD]/90 leading-snug">
                    18+ required for paid tournaments.
                  </p>
                </div>
              )}

              <div className="space-y-2.5 pt-1">
                <button
                  type="submit"
                  disabled={submitting}
                  className={`w-full min-h-[48px] rounded-xl font-bold text-sm transition-all whitespace-nowrap inline-flex items-center justify-center gap-2 disabled:opacity-70 ${
                    !otpSent && mode === 'Sign Up' && !agreedToTerms
                      ? 'bg-[#261C3B] border border-[#32254D] text-[#A49EBD] shadow-none cursor-not-allowed'
                      : 'bg-[#9333EA] hover:bg-[#A855F7] active:scale-[0.99] text-white cursor-pointer shadow-[0_0_24px_rgba(147,51,234,0.4)]'
                  }`}
                >
                  <span>
                    {submitting
                      ? otpSent
                        ? 'Verifying OTP...'
                        : 'Sending OTP...'
                      : otpSent
                      ? 'Verify & Enter Arena'
                      : mode === 'Login'
                      ? 'Get OTP'
                      : 'Register & Get OTP'}
                  </span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>

                {!otpSent && mode === 'Login' && (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleInstantDemo()}
                    className="w-full min-h-[44px] rounded-xl bg-[#07060B] border border-[#261C3B] hover:border-[#A855F7]/70 disabled:opacity-60 text-xs font-bold text-[#C084FC] hover:text-white transition-colors cursor-pointer whitespace-nowrap inline-flex items-center justify-center gap-2"
                  >
                    <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>1-Tap Instant Demo Entry</span>
                  </button>
                )}
              </div>
            </form>

            <div className="flex items-start gap-2 pt-3 border-t border-[#261C3B] text-xs text-[#A49EBD]">
              <BadgeCheck
                className="w-4 h-4 shrink-0 text-[#C084FC] mt-0.5"
                aria-hidden="true"
              />
              <p>
                Fair-play verified tournaments. Secure login &amp; transparent payouts.
              </p>
            </div>
          </div>
        </motion.div>
        </div>
      </div>

      <footer className="relative w-full max-w-6xl mx-auto pt-8 sm:pt-10 pb-[max(4.5rem,calc(env(safe-area-inset-bottom)+4rem))] sm:pb-[max(1.25rem,env(safe-area-inset-bottom))] text-center">
        <p className="text-[11px] sm:text-xs font-medium tracking-wide text-[#A49EBD]/75 leading-relaxed">
          © {currentYear} GAMER ADDA. All rights reserved.
        </p>
      </footer>

      {legalModal && (
        <LegalPage
          mode="modal"
          page={legalModal}
          onBack={() => setLegalModal(null)}
          onSwitchPage={setLegalModal}
        />
      )}
    </div>
  );
}
