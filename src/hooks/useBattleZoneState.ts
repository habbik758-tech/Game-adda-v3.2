import { useCallback, useEffect, useState } from 'react';
import { createInitialMatches } from '../data/tournaments';
import type {
  DepositRequest,
  TournamentMatch,
  UserProfile,
  WalletTransaction,
} from '../types';

export interface ServerStatePayload {
  user: UserProfile;
  depositCoins: number;
  winningCoins: number;
  joinedIds: Record<string, boolean>;
  joinedPositions: Record<string, number>;
  extraSlots: Record<string, number>;
  bookedSeats?: Record<string, number[]>;
  transactions: WalletTransaction[];
  depositRequests: DepositRequest[];
  matches: TournamentMatch[];
}

export function useBattleZoneState() {
  // Session token is held strictly in JS/React memory (never localStorage);
  // HttpOnly cookie from server restores the session cleanly across refreshes.
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [depositCoins, setDepositCoins] = useState(0);
  const [winningCoins, setWinningCoins] = useState(0);
  const [joinedIds, setJoinedIds] = useState<Record<string, boolean>>({});
  const [joinedPositions, setJoinedPositions] = useState<Record<string, number>>({});
  const [extraSlots, setExtraSlots] = useState<Record<string, number>>({});
  const [bookedSeats, setBookedSeats] = useState<Record<string, number[]>>({});
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [depositRequests, setDepositRequests] = useState<DepositRequest[]>([]);
  const [matches, setMatches] = useState<TournamentMatch[]>(() => createInitialMatches());
  const [toast, setToast] = useState('');

  const applyServerState = useCallback((payload: ServerStatePayload) => {
    setUser(payload.user);
    setDepositCoins(Math.max(0, payload.depositCoins || 0));
    setWinningCoins(Math.max(0, payload.winningCoins || 0));
    setJoinedIds(payload.joinedIds || {});
    setJoinedPositions(payload.joinedPositions || {});
    setExtraSlots(payload.extraSlots || {});
    setBookedSeats(payload.bookedSeats || {});
    setTransactions(Array.isArray(payload.transactions) ? payload.transactions : []);
    setDepositRequests(Array.isArray(payload.depositRequests) ? payload.depositRequests : []);
    if (Array.isArray(payload.matches)) {
      setMatches(payload.matches);
    }
  }, []);

  const clearSession = useCallback(() => {
    setSessionToken(null);
    setUser(null);
    setDepositCoins(0);
    setWinningCoins(0);
    setJoinedIds({});
    setJoinedPositions({});
    setExtraSlots({});
    setBookedSeats({});
    setTransactions([]);
    setDepositRequests([]);
    setMatches(createInitialMatches());
  }, []);

  const refreshState = useCallback(
    async (tokenOverride?: string) => {
      const token = tokenOverride ?? sessionToken;
      if (!token && !user) return;
      try {
        const res = await fetch('/api/state', {
          cache: 'no-store',
          credentials: 'include',
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        });
        if (res.status === 401) {
          clearSession();
          setToast('Session expired. Please log in again.');
          return;
        }
        if (!res.ok) return;
        const data = (await res.json()) as ServerStatePayload;
        applyServerState(data);
      } catch {
        // Keep current view if transient network error occurs
      }
    },
    [sessionToken, user, applyServerState, clearSession]
  );

  // Restore session silently from HttpOnly cookie after browser refresh
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const res = await fetch('/api/state', {
          cache: 'no-store',
          credentials: 'include',
        });
        if (!active || !res.ok) return;
        const data = (await res.json()) as ServerStatePayload;
        if (!active || !data?.user?.phone) return;
        applyServerState(data);
      } catch {
        // No active session or offline
      }
    })();
    return () => {
      active = false;
    };
  }, [applyServerState]);

  // Refresh authoritative server state periodically while active
  useEffect(() => {
    if (!sessionToken && !user) return;
    const syncTimer = window.setInterval(() => {
      void refreshState(sessionToken ?? undefined);
    }, 15_000);
    const onFocus = () => void refreshState(sessionToken ?? undefined);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void refreshState(sessionToken ?? undefined);
      }
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(syncTimer);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [sessionToken, user, refreshState]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(''), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const totalCoins = depositCoins + winningCoins;

  const getFilledSlots = useCallback(
    (match: TournamentMatch) => match.filled + (extraSlots[match.id] || 0),
    [extraSlots]
  );

  const login = useCallback(
    (profile: UserProfile, token: string, initialState?: ServerStatePayload) => {
      if (initialState) {
        applyServerState(initialState);
      } else {
        setDepositCoins(0);
        setWinningCoins(0);
        setJoinedIds({});
        setJoinedPositions({});
        setExtraSlots({});
        setTransactions([]);
        setDepositRequests([]);
        setMatches(createInitialMatches());
        setUser(profile);
      }
      setSessionToken(token);
    },
    [applyServerState]
  );

  const logout = useCallback(() => {
    const token = sessionToken;
    clearSession();
    void fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    }).catch(() => {});
  }, [sessionToken, clearSession]);

  const deleteAccount = useCallback(async (): Promise<string | null> => {
    if (!sessionToken && !user) return 'Please log in again.';
    try {
      const res = await fetch('/api/auth/delete-account', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {}),
        },
        body: JSON.stringify({ confirm: 'DELETE' }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (res.status === 401) {
        clearSession();
        return 'Session expired. Please log in again.';
      }
      if (!res.ok) {
        return data.error || 'Could not delete account. Please try again.';
      }
      clearSession();
      setToast('Account permanently delete ho gaya.');
      return null;
    } catch {
      return 'Unable to reach server. Please try again.';
    }
  }, [sessionToken, user, clearSession]);

  const updateProfile = useCallback(
    async (
      ign: string,
      uid: string,
      gameName: string,
      wa: string,
      phone: string
    ): Promise<string | null> => {
      if (!sessionToken && !user) return 'Please log in again.';
      try {
        const res = await fetch('/api/profile', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {}),
          },
          body: JSON.stringify({ ign, uid, gameName, wa, phone }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
          state?: ServerStatePayload;
        };
        if (res.status === 401) {
          clearSession();
          return 'Session expired. Please log in again.';
        }
        if (!res.ok || !data.state) {
          return data.error || 'Could not save profile.';
        }
        applyServerState(data.state);
        setToast('Profile save ho gayi.');
        return null;
      } catch {
        return 'Unable to reach server. Please try again.';
      }
    },
    [sessionToken, user, applyServerState, clearSession]
  );

  const joinMatch = useCallback(
    async (
      match: TournamentMatch,
      position?: number
    ): Promise<{ ok: boolean; err?: string }> => {
      if (!sessionToken && !user) return { ok: false, err: 'Please log in again.' };
      try {
        const res = await fetch('/api/matches/join', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {}),
          },
          body: JSON.stringify({ matchId: match.id, position }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
          state?: ServerStatePayload;
        };
        if (res.status === 401) {
          clearSession();
          return { ok: false, err: 'Session expired. Please log in again.' };
        }
        if (!res.ok || !data.state) {
          return { ok: false, err: data.error || 'Could not join match.' };
        }
        applyServerState(data.state);
        setToast(
          typeof position === 'number'
            ? `Position #${position} booked! "My Matches" me dekhein.`
            : 'Join ho gaya! "My Matches" me dekhein.'
        );
        return { ok: true };
      } catch {
        return { ok: false, err: 'Unable to reach server. Please try again.' };
      }
    },
    [sessionToken, user, applyServerState, clearSession]
  );

  const submitDepositRequest = useCallback(
    async (
      coinsAmount: number,
      payMethod: 'GPay' | 'PhonePe' | 'FamPay',
      utr: string
    ): Promise<{ ok: boolean; err?: string }> => {
      if (!sessionToken && !user) return { ok: false, err: 'Please log in again.' };
      try {
        const res = await fetch('/api/deposits', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {}),
          },
          body: JSON.stringify({ amount: coinsAmount, payMethod, utr }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
          state?: ServerStatePayload;
        };
        if (res.status === 401) {
          clearSession();
          return { ok: false, err: 'Session expired. Please log in again.' };
        }
        if (!res.ok || !data.state) {
          return { ok: false, err: data.error || 'Could not submit deposit request.' };
        }
        applyServerState(data.state);
        setToast('UTR request Admin Panel me bhej di gayi. Verify hone par Coins add honge.');
        return { ok: true };
      } catch {
        return { ok: false, err: 'Unable to reach server. Please try again.' };
      }
    },
    [sessionToken, user, applyServerState, clearSession]
  );

  const redeemCoins = useCallback(
    async (amountStr: string, via: string, upi: string): Promise<string | null> => {
      if (!sessionToken && !user) return 'Please log in again.';
      try {
        const res = await fetch('/api/withdrawals', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {}),
          },
          body: JSON.stringify({ amount: amountStr, via, upi }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
          state?: ServerStatePayload;
        };
        if (res.status === 401) {
          clearSession();
          return 'Session expired. Please log in again.';
        }
        if (!res.ok || !data.state) {
          return data.error || 'Could not submit withdrawal request.';
        }
        applyServerState(data.state);
        const amount = Number(amountStr) || 0;
        setToast(`₹${amount.toLocaleString('en-IN')} withdrawal request bhej di gayi.`);
        return null;
      } catch {
        return 'Unable to reach server. Please try again.';
      }
    },
    [sessionToken, user, applyServerState, clearSession]
  );

  const submitBugReport = useCallback(
    async (
      category: string,
      details: string
    ): Promise<{ ok: boolean; reportId?: string; err?: string }> => {
      if (!sessionToken && !user) return { ok: false, err: 'Please log in again.' };
      try {
        const res = await fetch('/api/bug-reports', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {}),
          },
          body: JSON.stringify({ category, details }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          reportId?: string;
          error?: string;
        };
        if (res.status === 401) {
          clearSession();
          return { ok: false, err: 'Session expired. Please log in again.' };
        }
        if (!res.ok || !data.ok) {
          return { ok: false, err: data.error || 'Could not save bug report.' };
        }
        return { ok: true, reportId: data.reportId };
      } catch {
        return { ok: false, err: 'Unable to reach server. Please try again.' };
      }
    },
    [sessionToken, user, clearSession]
  );

  return {
    user,
    sessionToken,
    coins: totalCoins,
    depositCoins,
    winningCoins,
    joinedIds,
    joinedPositions,
    bookedSeats,
    transactions,
    depositRequests,
    matches,
    toast,
    setToast,
    refreshState,
    getFilledSlots,
    login,
    logout,
    deleteAccount,
    updateProfile,
    joinMatch,
    submitDepositRequest,
    redeemCoins,
    submitBugReport,
  };
}
