import { useCallback, useEffect, useState } from 'react';
import {
  Crosshair,
  Gamepad2,
  Trophy,
  User,
  Wallet as WalletIcon,
} from 'lucide-react';
import { ActionSheetModal } from './components/ActionSheetModal';
import { AuthScreen } from './components/AuthScreen';
import { BannersGalleryModal } from './components/BannersGalleryModal';
import { BrandMark } from './components/BrandMark';
import { CoinIcon } from './components/CoinIcon';
import { CustomerSupportView } from './components/CustomerSupportView';
import { FloatingSupportButton } from './components/FloatingSupportButton';
import { LegalPage, type LegalPageType } from './components/LegalPage';
import { preloadMapArtwork } from './components/MapArtwork';
import { MatchesView } from './components/MatchesView';
import { MyMatchesView } from './components/MyMatchesView';
import { ProfileView } from './components/ProfileView';
import { RanksView } from './components/RanksView';
import { WalletView } from './components/WalletView';
import { DEFAULT_SUPPORT_CONFIG } from './data/tournaments';
import { useBattleZoneState, type ServerStatePayload } from './hooks/useBattleZoneState';
import { getStoredAvatar, removeStoredAvatar } from './utils/avatar';
import type {
  ActiveModal,
  MatchMode,
  MatchStatus,
  NavTab,
  SupportConfig,
  TransactionKind,
} from './types';

const NAV_ITEMS: { id: NavTab; label: string; Icon: typeof Gamepad2 }[] = [
  { id: 'Matches', label: 'Matches', Icon: Gamepad2 },
  { id: 'My Matches', label: 'My Matches', Icon: Crosshair },
  { id: 'Wallet', label: 'Wallet', Icon: WalletIcon },
  { id: 'Ranks', label: 'Ranks', Icon: Trophy },
  { id: 'Profile', label: 'Profile', Icon: User },
];

export default function App() {
  const {
    user,
    sessionToken,
    coins,
    depositCoins,
    winningCoins,
    joinedIds,
    joinedPositions,
    bookedSeats,
    transactions,
    matches,
    toast,
    getFilledSlots,
    login,
    logout,
    deleteAccount,
    updateProfile,
    joinMatch,
    submitDepositRequest,
    redeemCoins,
    submitBugReport,
  } = useBattleZoneState();

  const [activeTab, setActiveTab] = useState<NavTab>('Matches');
  const [statusFilter, setStatusFilter] = useState<MatchStatus>('Upcoming');
  const [modeFilter, setModeFilter] = useState<'All' | MatchMode>('All');
  const [txFilter, setTxFilter] = useState<'All' | TransactionKind>('All');
  const [modal, setModal] = useState<ActiveModal>(null);
  const [supportOpen, setSupportOpen] = useState(false);
  const [supportConfig, setSupportConfig] = useState<SupportConfig>(DEFAULT_SUPPORT_CONFIG);
  const [legalRoute, setLegalRoute] = useState<LegalPageType | null>(() => {
    if (window.location.pathname === '/terms') return 'terms';
    if (window.location.pathname === '/privacy') return 'privacy';
    return null;
  });
  const [bannersRoute, setBannersRoute] = useState<boolean>(
    () => window.location.pathname === '/banners'
  );
  const [avatarUrl, setAvatarUrl] = useState<string | null>(() =>
    user?.phone ? getStoredAvatar(user.phone) : null
  );

  useEffect(() => {
    setAvatarUrl(user?.phone ? getStoredAvatar(user.phone) : null);
  }, [user?.phone]);

  const refreshSupportConfig = useCallback(async () => {
    try {
      const res = await fetch('/api/support-config', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as { supportConfig?: SupportConfig };
      if (data.supportConfig) setSupportConfig(data.supportConfig);
    } catch {
      // Keep current config on transient error
    }
  }, []);

  useEffect(() => {
    void refreshSupportConfig();
    const onFocus = () => void refreshSupportConfig();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void refreshSupportConfig();
      }
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [refreshSupportConfig]);

  useEffect(() => {
    const syncLegalRoute = () => {
      if (window.location.pathname === '/terms') setLegalRoute('terms');
      else if (window.location.pathname === '/privacy') setLegalRoute('privacy');
      else setLegalRoute(null);
      setBannersRoute(window.location.pathname === '/banners');
    };
    window.addEventListener('popstate', syncLegalRoute);
    return () => window.removeEventListener('popstate', syncLegalRoute);
  }, []);

  useEffect(() => {
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(() => preloadMapArtwork(), { timeout: 1200 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = globalThis.setTimeout(preloadMapArtwork, 250);
    return () => globalThis.clearTimeout(timer);
  }, []);

  const openSupport = useCallback(() => setSupportOpen(true), []);
  const closeSupport = useCallback(() => setSupportOpen(false), []);
  const closeModal = useCallback(() => setModal(null), []);
  const openAddCoins = useCallback(() => setModal({ type: 'addCoins' }), []);
  const openRedeem = useCallback(() => setModal({ type: 'redeem' }), []);
  const openAbout = useCallback(() => setModal({ type: 'about' }), []);
  const openReportBug = useCallback(() => setModal({ type: 'reportBug' }), []);
  const openJoinModal = useCallback(
    (match: (typeof matches)[number]) => setModal({ type: 'join', match }),
    []
  );
  const openMyMatchesTab = useCallback(() => setActiveTab('My Matches'), []);
  const openMatchesTab = useCallback(() => setActiveTab('Matches'), []);
  const resetUiView = useCallback(() => {
    setActiveTab('Matches');
    setStatusFilter('Upcoming');
    setModeFilter('All');
    setTxFilter('All');
    setModal(null);
    setSupportOpen(false);
  }, []);
  const handleAuthDone = useCallback(
    (
      profile: NonNullable<typeof user>,
      token: string,
      meta?: { isNewAccount?: boolean; state?: ServerStatePayload }
    ) => {
      resetUiView();
      if (meta?.isNewAccount) {
        removeStoredAvatar(profile.phone);
        setAvatarUrl(null);
      } else {
        setAvatarUrl(getStoredAvatar(profile.phone));
      }
      login(profile, token, meta?.state);
    },
    [login, resetUiView]
  );
  const handleLogout = useCallback(() => {
    logout();
    resetUiView();
    setAvatarUrl(null);
  }, [logout, resetUiView]);
  const handleDeleteAccount = useCallback(async (): Promise<string | null> => {
    const deletingPhone = user?.phone;
    const err = await deleteAccount();
    if (!err) {
      if (deletingPhone) removeStoredAvatar(deletingPhone);
      resetUiView();
      setAvatarUrl(null);
    }
    return err;
  }, [deleteAccount, resetUiView, user?.phone]);

  if (bannersRoute) {
    return (
      <BannersGalleryModal
        onBack={() => {
          setBannersRoute(false);
          window.history.pushState({}, '', '/');
        }}
      />
    );
  }

  if (!user) {
    return (
      <>
        <AuthScreen onDone={handleAuthDone} />
        <FloatingSupportButton
          onClick={() => setSupportOpen(true)}
          hasBottomNav={false}
        />
        <CustomerSupportView
          open={supportOpen}
          user={null}
          supportConfig={supportConfig}
          onClose={() => setSupportOpen(false)}
        />
        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="fixed left-4 right-4 sm:left-auto sm:right-6 bottom-6 sm:max-w-sm z-50 bg-[#0D0B14] border border-[#A855F7]/70 text-white text-sm font-semibold px-4 py-3 rounded-xl shadow-[0_0_24px_rgba(168,85,247,0.28)]"
          >
            {toast}
          </div>
        )}
      </>
    );
  }

  if (legalRoute) {
    return (
      <>
        <LegalPage
          mode="page"
          page={legalRoute}
          onBack={() => {
            setLegalRoute(null);
            window.history.pushState({}, '', '/');
          }}
          onSwitchPage={(page) => {
            setLegalRoute(page);
            window.history.pushState({}, '', page === 'terms' ? '/terms' : '/privacy');
          }}
        />
        <FloatingSupportButton
          onClick={() => setSupportOpen(true)}
          hasBottomNav={false}
        />
        <CustomerSupportView
          open={supportOpen}
          user={user}
          supportConfig={supportConfig}
          onClose={() => setSupportOpen(false)}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#050507] text-white flex flex-col">
      {/* Top Bar: 3-Zone Contract */}
      <header className="sticky top-0 z-30 h-14 bg-[#050507]/98 md:bg-[#050507]/90 md:backdrop-blur-md border-b border-[#261C3B]">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('Matches')}
            className="cursor-pointer whitespace-nowrap shrink-0"
            aria-label="Gamer Adda Home"
          >
            <BrandMark size="sm" />
          </button>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6"
          >
            {NAV_ITEMS.map(({ id, label }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`min-h-[40px] px-1 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 border-b-2 ${
                    active
                      ? 'text-white border-[#A855F7]'
                      : 'text-[#A49EBD] border-transparent hover:text-white'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => setActiveTab('Wallet')}
            aria-label="Open Gamer Adda Coins Wallet"
            className="min-h-[40px] px-3.5 rounded-xl bg-[#0D0B14] border border-[#261C3B] hover:border-[#A855F7]/70 transition-colors cursor-pointer whitespace-nowrap shrink-0 font-[family-name:var(--font-mono)] text-xs sm:text-sm font-bold tabular-nums inline-flex items-center gap-2"
          >
            <CoinIcon className="w-5 h-5" />
            <span className="text-[#C084FC]">{coins.toLocaleString('en-IN')}</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-24 md:pb-12">
        {activeTab === 'Matches' && (
          <MatchesView
            matches={matches}
            statusFilter={statusFilter}
            onStatusChange={setStatusFilter}
            modeFilter={modeFilter}
            onModeChange={setModeFilter}
            joinedIds={joinedIds}
            joinedPositions={joinedPositions}
            getFilledSlots={getFilledSlots}
            onJoinPress={openJoinModal}
            onOpenMyMatches={openMyMatchesTab}
          />
        )}

        {activeTab === 'My Matches' && (
          <MyMatchesView
            matches={matches}
            joinedIds={joinedIds}
            joinedPositions={joinedPositions}
            onBrowseMatches={openMatchesTab}
          />
        )}

        {activeTab === 'Wallet' && (
          <WalletView
            coins={coins}
            depositCoins={depositCoins}
            winningCoins={winningCoins}
            transactions={transactions}
            playerName={user.gameName || user.ign}
            playerUid={user.uid}
            txFilter={txFilter}
            onTxFilterChange={setTxFilter}
            onOpenAddCoins={openAddCoins}
            onOpenRedeem={openRedeem}
          />
        )}

        {activeTab === 'Ranks' && (
          <RanksView
            user={user}
            sessionToken={sessionToken}
            avatarUrl={avatarUrl}
            matches={matches}
            joinedIds={joinedIds}
            transactions={transactions}
            coins={coins}
            winningCoins={winningCoins}
          />
        )}

        {activeTab === 'Profile' && (
          <ProfileView
            user={user}
            avatarUrl={avatarUrl}
            onAvatarChange={setAvatarUrl}
            matches={matches}
            joinedIds={joinedIds}
            coins={coins}
            supportWhatsapp={supportConfig.whatsapp}
            onSaveProfile={updateProfile}
            onOpenAbout={openAbout}
            onOpenReportBug={openReportBug}
            onOpenSupport={openSupport}
            onLogout={handleLogout}
            onDeleteAccount={handleDeleteAccount}
          />
        )}
      </main>

      {/* Toast Banner */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed left-4 right-4 sm:left-auto sm:right-6 bottom-36 md:bottom-20 sm:max-w-sm z-40 bg-[#0D0B14] border border-[#A855F7]/70 text-white text-sm font-semibold px-4 py-3 rounded-xl shadow-[0_0_24px_rgba(168,85,247,0.28)]"
        >
          {toast}
        </div>
      )}

      {/* Floating Green Support Button */}
      <FloatingSupportButton onClick={openSupport} />

      {/* Mobile Fixed Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-[#0D0B14]/98 border-t border-[#261C3B]"
      >
        <div className="grid grid-cols-5 h-full">
          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`flex flex-col items-center justify-center gap-1 min-h-[44px] transition-colors duration-100 cursor-pointer ${
                  active ? 'text-[#C084FC]' : 'text-[#A49EBD] hover:text-white'
                }`}
              >
                <Icon className="w-5 h-5" aria-hidden="true" />
                <span className="text-[10px] font-bold tracking-tight whitespace-nowrap">
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Action Sheets / Modals */}
      <ActionSheetModal
        modal={modal}
        user={user}
        coins={coins}
        depositCoins={depositCoins}
        winningCoins={winningCoins}
        supportWhatsapp={supportConfig.whatsapp}
        bookedSeats={bookedSeats}
        getFilledSlots={getFilledSlots}
        onClose={closeModal}
        onOpenAddCoins={openAddCoins}
        onJoinMatch={joinMatch}
        onSubmitDeposit={submitDepositRequest}
        onRedeemCoins={redeemCoins}
        onSubmitBugReport={submitBugReport}
        onSaveProfile={updateProfile}
      />

      {/* Full-Screen Customer Support */}
      <CustomerSupportView
        open={supportOpen}
        user={user}
        supportConfig={supportConfig}
        onClose={closeSupport}
      />
    </div>
  );
}
