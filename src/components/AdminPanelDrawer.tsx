import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Hash,
  Lock,
  LogOut,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { DEFAULT_SUPPORT_CONFIG, formatMatchTime } from '../data/tournaments';
import type {
  DepositRequest,
  DepositRequestStatus,
  SupportConfig,
  WalletTransaction,
} from '../types';
import { CoinIcon } from './CoinIcon';

export type AdminSection = 'deposits' | 'withdrawals' | 'support';

interface AdminPanelDrawerProps {
  open: boolean;
  initialSection?: AdminSection;
  onClose: () => void;
  onStateMutated: () => void;
}

type DepositFilter = 'All' | DepositRequestStatus;

const DEPOSIT_FILTERS: DepositFilter[] = ['Pending', 'Approved', 'Rejected', 'All'];

export function AdminPanelDrawer({
  open,
  initialSection = 'deposits',
  onClose,
  onStateMutated,
}: AdminPanelDrawerProps) {
  // Admin session token held strictly in memory (never localStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminConfigured, setAdminConfigured] = useState<boolean | null>(null);
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  const [depositRequests, setDepositRequests] = useState<DepositRequest[]>([]);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');

  const [supportDraft, setSupportDraft] = useState<SupportConfig>(DEFAULT_SUPPORT_CONFIG);
  const [supportSaving, setSupportSaving] = useState(false);
  const [supportMessage, setSupportMessage] = useState('');

  const [section, setSection] = useState<AdminSection>(initialSection);
  const [depositFilter, setDepositFilter] = useState<DepositFilter>('Pending');

  const fetchAdminStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/status', { cache: 'no-store' });
      const data = (await res.json()) as { configured?: boolean };
      setAdminConfigured(Boolean(data.configured));
    } catch {
      setAdminConfigured(true);
    }
  }, []);

  const fetchAdminOverview = useCallback(async (token: string) => {
    try {
      const res = await fetch('/api/admin/overview', {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401 || res.status === 403) {
        setAdminToken(null);
        setAuthError('Admin session expired. Please sign in again.');
        return;
      }
      if (!res.ok) return;
      const data = (await res.json()) as {
        depositRequests?: DepositRequest[];
        transactions?: WalletTransaction[];
        supportConfig?: SupportConfig;
      };
      setDepositRequests(Array.isArray(data.depositRequests) ? data.depositRequests : []);
      setTransactions(Array.isArray(data.transactions) ? data.transactions : []);
      if (data.supportConfig) {
        setSupportDraft(data.supportConfig);
      }
    } catch {
      setActionError('Unable to load admin requests.');
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    setSection(initialSection);
    setAuthError('');
    setActionError('');
    setSupportMessage('');
    if (!adminToken) {
      void fetchAdminStatus();
    } else {
      void fetchAdminOverview(adminToken);
    }
  }, [open, initialSection, adminToken, fetchAdminStatus, fetchAdminOverview]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  const handleAdminAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');

    if (!adminConfigured) {
      if (passcode.trim().length < 10 || !/[A-Za-z]/.test(passcode) || !/\d/.test(passcode)) {
        setAuthError('Password must be 10+ characters and include letters and numbers.');
        return;
      }
      if (passcode !== confirmPasscode) {
        setAuthError('Passwords do not match.');
        return;
      }
    } else if (!passcode) {
      setAuthError('Please enter the admin password.');
      return;
    }

    setAuthBusy(true);
    try {
      const endpoint = adminConfigured ? '/api/admin/login' : '/api/admin/setup';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        adminToken?: string;
      };
      if (!res.ok || !data.adminToken) {
        setAuthError(data.error || 'Admin authentication failed.');
        if (res.status === 409) void fetchAdminStatus();
        return;
      }
      setPasscode('');
      setConfirmPasscode('');
      setAdminConfigured(true);
      setAdminToken(data.adminToken);
    } catch {
      setAuthError('Unable to reach server.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleAdminLogout = () => {
    const token = adminToken;
    setAdminToken(null);
    setDepositRequests([]);
    setTransactions([]);
    setPasscode('');
    setConfirmPasscode('');
    if (token) {
      void fetch('/api/admin/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
  };

  const runAdminAction = async (path: string, id: string) => {
    if (!adminToken) return;
    setActionBusyId(id);
    setActionError('');
    try {
      const res = await fetch(path, {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (res.status === 401 || res.status === 403) {
        setAdminToken(null);
        setAuthError('Admin session expired. Please sign in again.');
        return;
      }
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setActionError(data.error || 'Action failed.');
        return;
      }
      await fetchAdminOverview(adminToken);
      onStateMutated();
    } catch {
      setActionError('Unable to reach server.');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleSaveSupport = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setSupportSaving(true);
    setActionError('');
    setSupportMessage('');
    try {
      const res = await fetch('/api/admin/support-config', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(supportDraft),
      });
      if (res.status === 401 || res.status === 403) {
        setAdminToken(null);
        setAuthError('Admin session expired. Please sign in again.');
        return;
      }
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        supportConfig?: SupportConfig;
      };
      if (!res.ok || !data.supportConfig) {
        setActionError(data.error || 'Support details save nahi ho sake.');
        return;
      }
      setSupportDraft(data.supportConfig);
      setSupportMessage('Support details save ho gaye!');
      onStateMutated();
    } catch {
      setActionError('Unable to reach server.');
    } finally {
      setSupportSaving(false);
    }
  };

  const pendingDepositCount = depositRequests.filter((r) => r.status === 'Pending').length;
  const pendingWithdrawalCount = transactions.filter((tx) => tx.status === 'Pending').length;

  const filteredDeposits = depositRequests.filter(
    (r) => depositFilter === 'All' || r.status === depositFilter
  );

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="admin-panel-drawer"
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '100%' }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          role="dialog"
          aria-modal="true"
          aria-label="Admin Verification Panel"
          className="fixed inset-0 z-50 bg-[#050507] text-white flex flex-col"
        >
          {/* Sticky Header */}
          <header className="sticky top-0 z-10 h-14 bg-[#050507]/95 backdrop-blur-md border-b border-[#261C3B]">
            <div className="max-w-4xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] px-2 -ml-2 inline-flex items-center gap-2 text-sm font-bold text-white hover:text-[#C084FC] transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" aria-hidden="true" />
                <span>Back</span>
              </button>

              <div className="inline-flex items-center gap-2 min-w-0">
                <ShieldCheck className="w-5 h-5 text-[#C084FC] shrink-0" aria-hidden="true" />
                <h2 className="font-[family-name:var(--font-display)] text-lg sm:text-xl font-extrabold tracking-tight truncate">
                  Admin Panel
                </h2>
              </div>

              {adminToken ? (
                <button
                  type="button"
                  onClick={handleAdminLogout}
                  className="min-h-[36px] px-2.5 rounded-lg border border-[#261C3B] hover:border-[#A855F7]/70 text-xs font-bold text-[#A49EBD] hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Lock</span>
                </button>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-[#A49EBD] shrink-0">
                  <Lock className="w-3.5 h-3.5 text-[#C084FC]" aria-hidden="true" />
                  <span>Locked</span>
                </span>
              )}
            </div>
          </header>

          {/* Unauthenticated Admin Gate */}
          {!adminToken ? (
            <div className="flex-1 overflow-y-auto flex items-center justify-center px-4 py-10">
              <form
                onSubmit={handleAdminAuthSubmit}
                className="w-full max-w-sm bg-[#0D0B14] border border-[#261C3B] border-t-2 border-t-[#A855F7] rounded-2xl p-6 space-y-4 shadow-[0_24px_60px_rgba(0,0,0,0.75)]"
              >
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#9333EA]/15 border border-[#A855F7]/40 flex items-center justify-center shrink-0">
                    <Lock className="w-5 h-5 text-[#C084FC]" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="font-[family-name:var(--font-display)] text-xl font-extrabold text-white">
                      {adminConfigured === false ? 'Set Admin Password' : 'Admin Sign In'}
                    </h3>
                    <p className="text-xs text-[#A49EBD] mt-0.5 leading-relaxed">
                      {adminConfigured === false
                        ? 'First-time setup: create a strong admin password (10+ chars, letters & numbers) to lock this panel.'
                        : 'Enter your server-verified admin password to manage deposits and withdrawals.'}
                    </p>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <label htmlFor="admin-passcode" className="block text-xs font-semibold text-[#A49EBD]">
                      {adminConfigured === false ? 'New Admin Password' : 'Admin Password'}
                    </label>
                    <input
                      id="admin-passcode"
                      type="password"
                      autoComplete={adminConfigured === false ? 'new-password' : 'current-password'}
                      value={passcode}
                      onChange={(e) => {
                        setPasscode(e.target.value);
                        if (authError) setAuthError('');
                      }}
                      placeholder="••••••••"
                      className="w-full min-h-[44px] bg-[#07060B] border border-[#261C3B] focus:border-[#A855F7] rounded-xl px-3.5 text-sm text-white placeholder-[#A49EBD]/45 transition-colors"
                    />
                  </div>

                  {adminConfigured === false && (
                    <div className="space-y-1.5">
                      <label htmlFor="admin-passcode-confirm" className="block text-xs font-semibold text-[#A49EBD]">
                        Confirm Password
                      </label>
                      <input
                        id="admin-passcode-confirm"
                        type="password"
                        autoComplete="new-password"
                        value={confirmPasscode}
                        onChange={(e) => {
                          setConfirmPasscode(e.target.value);
                          if (authError) setAuthError('');
                        }}
                        placeholder="••••••••"
                        className="w-full min-h-[44px] bg-[#07060B] border border-[#261C3B] focus:border-[#A855F7] rounded-xl px-3.5 text-sm text-white placeholder-[#A49EBD]/45 transition-colors"
                      />
                    </div>
                  )}
                </div>

                {authError && (
                  <p
                    role="alert"
                    className="text-xs font-semibold text-[#F0ABFC] bg-[#9333EA]/15 border border-[#A855F7]/40 rounded-lg px-3 py-2"
                  >
                    {authError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={authBusy || adminConfigured === null}
                  className="w-full min-h-[46px] rounded-xl bg-[#9333EA] hover:bg-[#A855F7] disabled:opacity-60 text-white font-bold text-sm transition-colors cursor-pointer"
                >
                  {authBusy
                    ? 'Verifying...'
                    : adminConfigured === false
                    ? 'Set Password & Unlock'
                    : 'Unlock Admin Panel'}
                </button>
              </form>
            </div>
          ) : (
            /* Authenticated Admin Body */
            <div className="flex-1 overflow-y-auto">
              <div className="max-w-4xl mx-auto px-4 sm:px-6 py-5 space-y-5">
                {actionError && (
                  <p
                    role="alert"
                    className="text-xs font-semibold text-[#F0ABFC] bg-[#9333EA]/15 border border-[#A855F7]/40 rounded-lg px-3 py-2"
                  >
                    {actionError}
                  </p>
                )}

                {/* Section Switcher */}
                <div className="grid grid-cols-3 gap-2 p-1 bg-[#0D0B14] border border-[#261C3B] rounded-xl">
                  <button
                    type="button"
                    onClick={() => setSection('deposits')}
                    className={`min-h-[42px] px-2 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap truncate ${
                      section === 'deposits'
                        ? 'bg-[#9333EA] text-white'
                        : 'text-[#A49EBD] hover:text-white'
                    }`}
                  >
                    Deposits ({pendingDepositCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSection('withdrawals')}
                    className={`min-h-[42px] px-2 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap truncate ${
                      section === 'withdrawals'
                        ? 'bg-[#9333EA] text-white'
                        : 'text-[#A49EBD] hover:text-white'
                    }`}
                  >
                    Withdrawals ({pendingWithdrawalCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSection('support')}
                    className={`min-h-[42px] px-2 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap truncate ${
                      section === 'support'
                        ? 'bg-[#9333EA] text-white'
                        : 'text-[#A49EBD] hover:text-white'
                    }`}
                  >
                    Support
                  </button>
                </div>

                {section === 'deposits' && (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 overflow-x-auto pb-1">
                      {DEPOSIT_FILTERS.map((filter) => {
                        const active = depositFilter === filter;
                        return (
                          <button
                            key={filter}
                            type="button"
                            onClick={() => setDepositFilter(filter)}
                            className={`min-h-[34px] px-3.5 rounded-lg border text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                              active
                                ? 'bg-[#9333EA]/25 border-[#A855F7] text-white'
                                : 'bg-[#0D0B14] border-[#261C3B] text-[#A49EBD] hover:text-white'
                            }`}
                          >
                            {filter}
                          </button>
                        );
                      })}
                    </div>

                    {filteredDeposits.length === 0 ? (
                      <div className="rounded-2xl bg-[#0D0B14] border border-[#261C3B] p-8 text-center space-y-2">
                        <Clock className="w-6 h-6 text-[#C084FC] mx-auto" aria-hidden="true" />
                        <p className="text-sm font-bold text-white">Koi deposit request nahi hai</p>
                        <p className="text-xs text-[#A49EBD]">
                          Jab player QR scan karke 12-digit UTR submit karega, wo verification ke liye yahan dikhega.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {filteredDeposits.map((req) => (
                          <article
                            key={req.id}
                            className="rounded-2xl bg-[#0D0B14] border border-[#261C3B] p-4 space-y-3"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0 space-y-0.5">
                                <p className="text-sm font-bold text-white truncate">
                                  {req.userIgn}
                                  {req.userUid && (
                                    <span className="font-[family-name:var(--font-mono)] text-xs text-[#A49EBD] font-normal ml-2">
                                      UID {req.userUid}
                                    </span>
                                  )}
                                </p>
                                <p className="text-xs text-[#A49EBD]">
                                  {req.payMethod} · {formatMatchTime(req.createdAt)}
                                </p>
                              </div>

                              <div className="text-right shrink-0">
                                <p className="font-[family-name:var(--font-mono)] text-base font-extrabold text-[#C084FC] tabular-nums inline-flex items-center gap-1">
                                  <CoinIcon className="w-4 h-4" />
                                  <span>+{req.amount.toLocaleString('en-IN')}</span>
                                </p>
                                <p className="text-[11px] font-semibold text-[#A49EBD] tabular-nums">
                                  ₹{req.amount.toLocaleString('en-IN')}
                                </p>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#07060B] border border-[#261C3B] px-3 py-2 text-xs">
                              <span className="inline-flex items-center gap-1.5 text-[#A49EBD]">
                                <Hash className="w-3.5 h-3.5 text-[#C084FC]" aria-hidden="true" />
                                <span>UTR:</span>
                                <span className="font-[family-name:var(--font-mono)] font-bold text-white select-all tabular-nums">
                                  {req.utr}
                                </span>
                              </span>
                              <span
                                className={`font-bold ${
                                  req.status === 'Approved'
                                    ? 'text-[#C084FC]'
                                    : req.status === 'Rejected'
                                    ? 'text-[#A49EBD]'
                                    : 'text-[#F0ABFC]'
                                }`}
                              >
                                {req.status}
                              </span>
                            </div>

                            {req.status === 'Pending' && (
                              <div className="grid grid-cols-2 gap-2.5">
                                <button
                                  type="button"
                                  disabled={actionBusyId === req.id}
                                  onClick={() => void runAdminAction(`/api/admin/deposits/${req.id}/approve`, req.id)}
                                  className="min-h-[42px] rounded-xl bg-[#9333EA] hover:bg-[#A855F7] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                                >
                                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                                  <span>Verify &amp; Add Coins</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={actionBusyId === req.id}
                                  onClick={() => void runAdminAction(`/api/admin/deposits/${req.id}/reject`, req.id)}
                                  className="min-h-[42px] rounded-xl bg-[#07060B] border border-[#261C3B] hover:border-[#A855F7]/70 disabled:opacity-60 text-[#A49EBD] hover:text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                                >
                                  <XCircle className="w-4 h-4" aria-hidden="true" />
                                  <span>Reject</span>
                                </button>
                              </div>
                            )}
                          </article>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {section === 'withdrawals' && (
                  <div className="space-y-3">
                    {transactions.length === 0 ? (
                      <div className="rounded-2xl bg-[#0D0B14] border border-[#261C3B] p-8 text-center space-y-2">
                        <ShieldAlert className="w-6 h-6 text-[#C084FC] mx-auto" aria-hidden="true" />
                        <p className="text-sm font-bold text-white">Koi withdrawal request nahi hai</p>
                        <p className="text-xs text-[#A49EBD]">
                          Player Winning Coins withdrawal request bhejega to yahan approve ya reject kar sakte hain.
                        </p>
                      </div>
                    ) : (
                      transactions.map((tx) => (
                        <article
                          key={tx.id}
                          className="rounded-2xl bg-[#0D0B14] border border-[#261C3B] p-4 space-y-3"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 space-y-0.5">
                              <p className="text-sm font-bold text-white truncate">{tx.text}</p>
                              <p className="text-xs text-[#A49EBD]">{formatMatchTime(tx.createdAt)}</p>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="font-[family-name:var(--font-mono)] text-sm font-extrabold text-white tabular-nums">
                                {tx.amt}
                              </p>
                              <p
                                className={`text-[11px] font-bold ${
                                  tx.status === 'Success'
                                    ? 'text-[#C084FC]'
                                    : tx.status === 'Rejected'
                                    ? 'text-[#A49EBD]'
                                    : 'text-[#F0ABFC]'
                                }`}
                              >
                                {tx.status}
                              </p>
                            </div>
                          </div>

                          {tx.status === 'Pending' && (
                            <div className="grid grid-cols-2 gap-2.5">
                              <button
                                type="button"
                                disabled={actionBusyId === tx.id}
                                onClick={() => void runAdminAction(`/api/admin/withdrawals/${tx.id}/approve`, tx.id)}
                                className="min-h-[42px] rounded-xl bg-[#9333EA] hover:bg-[#A855F7] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                              >
                                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                                <span>Mark Paid</span>
                              </button>
                              <button
                                type="button"
                                disabled={actionBusyId === tx.id}
                                onClick={() => void runAdminAction(`/api/admin/withdrawals/${tx.id}/reject`, tx.id)}
                                className="min-h-[42px] rounded-xl bg-[#07060B] border border-[#261C3B] hover:border-[#A855F7]/70 disabled:opacity-60 text-[#A49EBD] hover:text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                              >
                                <XCircle className="w-4 h-4" aria-hidden="true" />
                                <span>Reject &amp; Refund</span>
                              </button>
                            </div>
                          )}
                        </article>
                      ))
                    )}
                  </div>
                )}

                {section === 'support' && (
                  <form
                    onSubmit={(e) => void handleSaveSupport(e)}
                    className="rounded-2xl bg-[#0D0B14] border border-[#261C3B] p-5 sm:p-6 space-y-4"
                  >
                    <div className="space-y-1">
                      <h3 className="font-[family-name:var(--font-display)] text-xl font-extrabold text-white">
                        Support Page Control
                      </h3>
                      <p className="text-xs text-[#A49EBD]">
                        Yahan se apna real Email, Telegram, WhatsApp number aur timing update karein.
                        Save hote hi poore app ke Support page par update ho jayega.
                      </p>
                    </div>

                    <div className="space-y-3.5">
                      <div className="space-y-1.5">
                        <label htmlFor="sup-address" className="block text-xs font-semibold text-[#A49EBD]">
                          Address / Top Notice
                        </label>
                        <input
                          id="sup-address"
                          type="text"
                          maxLength={120}
                          value={supportDraft.addressNotice}
                          onChange={(e) => {
                            setSupportDraft((prev) => ({ ...prev, addressNotice: e.target.value }));
                            if (supportMessage) setSupportMessage('');
                          }}
                          placeholder="REPLY TIME ONLY 10AM – 10PM FIX !!"
                          className="w-full min-h-[44px] bg-[#07060B] border border-[#261C3B] focus:border-[#A855F7] rounded-xl px-3.5 text-sm text-white placeholder-[#A49EBD]/45"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div className="space-y-1.5">
                          <label htmlFor="sup-email" className="block text-xs font-semibold text-[#A49EBD]">
                            Email Address
                          </label>
                          <input
                            id="sup-email"
                            type="email"
                            maxLength={100}
                            value={supportDraft.email}
                            onChange={(e) => {
                              setSupportDraft((prev) => ({ ...prev, email: e.target.value }));
                              if (supportMessage) setSupportMessage('');
                            }}
                            placeholder="support@yourdomain.com"
                            className="w-full min-h-[44px] bg-[#07060B] border border-[#261C3B] focus:border-[#A855F7] rounded-xl px-3.5 text-sm text-white placeholder-[#A49EBD]/45"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label htmlFor="sup-telegram" className="block text-xs font-semibold text-[#A49EBD]">
                            Telegram Username (bina @)
                          </label>
                          <input
                            id="sup-telegram"
                            type="text"
                            maxLength={32}
                            value={supportDraft.telegram}
                            onChange={(e) => {
                              setSupportDraft((prev) => ({
                                ...prev,
                                telegram: e.target.value.replace(/^@+/, ''),
                              }));
                              if (supportMessage) setSupportMessage('');
                            }}
                            placeholder="gameraddacare"
                            className="w-full min-h-[44px] bg-[#07060B] border border-[#261C3B] focus:border-[#A855F7] rounded-xl px-3.5 text-sm text-white font-[family-name:var(--font-mono)] placeholder-[#A49EBD]/45"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div className="space-y-1.5">
                          <label htmlFor="sup-whatsapp" className="block text-xs font-semibold text-[#A49EBD]">
                            WhatsApp Number (country code ke saath)
                          </label>
                          <input
                            id="sup-whatsapp"
                            type="tel"
                            inputMode="numeric"
                            maxLength={15}
                            value={supportDraft.whatsapp}
                            onChange={(e) => {
                              setSupportDraft((prev) => ({
                                ...prev,
                                whatsapp: e.target.value.replace(/\D/g, '').slice(0, 15),
                              }));
                              if (supportMessage) setSupportMessage('');
                            }}
                            placeholder="919876543210"
                            className="w-full min-h-[44px] bg-[#07060B] border border-[#261C3B] focus:border-[#A855F7] rounded-xl px-3.5 text-sm text-white font-[family-name:var(--font-mono)] tabular-nums placeholder-[#A49EBD]/45"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label htmlFor="sup-street" className="block text-xs font-semibold text-[#A49EBD]">
                            Street / Community
                          </label>
                          <input
                            id="sup-street"
                            type="text"
                            maxLength={100}
                            value={supportDraft.street}
                            onChange={(e) => {
                              setSupportDraft((prev) => ({ ...prev, street: e.target.value }));
                              if (supportMessage) setSupportMessage('');
                            }}
                            placeholder="INDIAN ESPORTS COMMUNITY"
                            className="w-full min-h-[44px] bg-[#07060B] border border-[#261C3B] focus:border-[#A855F7] rounded-xl px-3.5 text-sm text-white placeholder-[#A49EBD]/45"
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label htmlFor="sup-time" className="block text-xs font-semibold text-[#A49EBD]">
                          Time Notice
                        </label>
                        <textarea
                          id="sup-time"
                          rows={2}
                          maxLength={160}
                          value={supportDraft.timeNotice}
                          onChange={(e) => {
                            setSupportDraft((prev) => ({ ...prev, timeNotice: e.target.value }));
                            if (supportMessage) setSupportMessage('');
                          }}
                          placeholder="10AM – 10PM • SO DON'T SPAM MESSAGE JUST WAIT FOR OUR REPLY"
                          className="w-full bg-[#07060B] border border-[#261C3B] focus:border-[#A855F7] rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-[#A49EBD]/45 resize-none"
                        />
                      </div>
                    </div>

                    {supportMessage && (
                      <p
                        role="status"
                        className="text-xs font-semibold text-[#4ADE80] bg-[#22C55E]/15 border border-[#4ADE80]/40 rounded-lg px-3 py-2"
                      >
                        {supportMessage}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={supportSaving}
                      className="w-full min-h-[46px] rounded-xl bg-[#9333EA] hover:bg-[#A855F7] disabled:opacity-60 text-white font-bold text-sm transition-colors cursor-pointer"
                    >
                      {supportSaving ? 'Saving...' : 'Save Support Details'}
                    </button>
                  </form>
                )}
              </div>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
