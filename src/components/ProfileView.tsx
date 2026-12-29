import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  Bug,
  Camera,
  ChevronRight,
  FileText,
  Gamepad2,
  Headphones,
  IdCard,
  Image as ImageIcon,
  Info,
  LogOut,
  Phone,
  ShieldCheck,
  Trash2,
  User,
  X,
} from 'lucide-react';
import type { TournamentMatch, UserProfile } from '../types';
import {
  compressImageToAvatar,
  isSupportedAvatarFile,
  saveStoredAvatar,
} from '../utils/avatar';
import { BannersGalleryModal } from './BannersGalleryModal';
import { LegalPage, type LegalPageType } from './LegalPage';

interface ProfileViewProps {
  user: UserProfile;
  avatarUrl: string | null;
  onAvatarChange: (dataUrl: string) => void;
  matches: TournamentMatch[];
  joinedIds: Record<string, boolean>;
  coins: number;
  supportWhatsapp: string;
  onSaveProfile: (
    ign: string,
    uid: string,
    gameName: string,
    wa: string,
    phone: string
  ) => Promise<string | null>;
  onOpenAbout: () => void;
  onOpenReportBug: () => void;
  onOpenSupport: () => void;
  onLogout: () => void;
  onDeleteAccount: () => Promise<string | null>;
}

function formatJoinedDate(timestamp?: number): string {
  if (!timestamp || Number.isNaN(timestamp)) return '—';
  return new Date(timestamp).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function ProfileView({
  user,
  avatarUrl,
  onAvatarChange,
  matches,
  joinedIds,
  coins,
  supportWhatsapp,
  onSaveProfile,
  onOpenAbout,
  onOpenReportBug,
  onOpenSupport,
  onLogout,
  onDeleteAccount,
}: ProfileViewProps) {
  const [name, setName] = useState(user.ign);
  const [wa, setWa] = useState(user.wa);
  const [gameName, setGameName] = useState(user.gameName);
  const [uid, setUid] = useState(user.uid);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarError, setAvatarError] = useState('');
  const [legalModal, setLegalModal] = useState<LegalPageType | null>(null);
  const [bannersOpen, setBannersOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setName(user.ign);
    setWa(user.wa);
    setGameName(user.gameName);
    setUid(user.uid);
    setFormError('');
  }, [user]);

  const closeDeleteModal = useCallback(() => {
    if (deleting) return;
    setDeleteModalOpen(false);
    setDeleteConfirmText('');
    setDeleteError('');
  }, [deleting]);

  useEffect(() => {
    if (!deleteModalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeDeleteModal();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [deleteModalOpen, closeDeleteModal]);

  const canConfirmDelete = deleteConfirmText.trim().toUpperCase() === 'DELETE' && !deleting;

  const handleConfirmDelete = async (e: FormEvent) => {
    e.preventDefault();
    if (!canConfirmDelete) return;
    setDeleting(true);
    setDeleteError('');
    try {
      const err = await onDeleteAccount();
      if (err) {
        setDeleteError(err);
      } else {
        setDeleteModalOpen(false);
      }
    } finally {
      setDeleting(false);
    }
  };

  const winsCount = useMemo(() => {
    const myNames = new Set(
      [user.ign, user.gameName]
        .map((n) => n.trim().toLowerCase())
        .filter(Boolean)
    );
    return matches.filter(
      (m) =>
        m.userRank === 1 ||
        (m.winner ? myNames.has(m.winner.trim().toLowerCase()) : false)
    ).length;
  }, [matches, user.ign, user.gameName]);

  const joinedMatchesCount = useMemo(
    () => Object.values(joinedIds).filter(Boolean).length,
    [joinedIds]
  );

  const joinedDateText = useMemo(() => {
    const ts =
      user.createdAt ??
      (user.agreedToTermsAt ? Date.parse(user.agreedToTermsAt) : undefined);
    return formatJoinedDate(ts);
  }, [user.createdAt, user.agreedToTermsAt]);

  const isDirty =
    name.trim() !== user.ign ||
    wa.trim() !== user.wa ||
    gameName.trim() !== user.gameName ||
    uid.trim() !== user.uid;

  const initials = (user.ign || user.gameName || 'GA').slice(0, 2).toUpperCase();
  const subtitle = `+91 ${user.phone}`;

  const handleAvatarChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!isSupportedAvatarFile(file)) {
      setAvatarError('Please choose a valid image file.');
      return;
    }

    setAvatarBusy(true);
    setAvatarError('');
    try {
      const finalDataUrl = await compressImageToAvatar(file);
      onAvatarChange(finalDataUrl);
      saveStoredAvatar(user.phone, finalDataUrl);
    } catch (err) {
      setAvatarError(err instanceof Error ? err.message : 'Invalid image file.');
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanGameName = (gameName.trim() || cleanName).slice(0, 40);
    const cleanWa = wa.replace(/\D/g, '').slice(0, 10);
    const cleanUid = uid.replace(/\D/g, '').slice(0, 12);

    if (!cleanName || cleanName.length > 40) {
      setFormError('Please enter a valid name (up to 40 characters).');
      return;
    }
    if (!/^\d{10}$/.test(cleanWa)) {
      setFormError('Please enter a valid 10-digit WhatsApp number.');
      return;
    }
    if (!/^\d{8,12}$/.test(cleanUid)) {
      setFormError('Please enter a valid 8–12 digit Free Fire UID.');
      return;
    }

    setSaving(true);
    setFormError('');
    try {
      const err = await onSaveProfile(
        cleanName,
        cleanUid,
        cleanGameName,
        cleanWa,
        user.phone
      );
      if (err) {
        setFormError(err);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="max-w-xl mx-auto space-y-5">
      {/* Hero Profile Card */}
      <div className="bg-[#0D0B14] border border-[#261C3B] rounded-2xl p-5 sm:p-6 text-center space-y-5 shadow-[0_18px_48px_rgba(0,0,0,0.45)]">
        <div className="flex flex-col items-center space-y-3">
          {/* Circular Avatar + Camera Button */}
          <div className="relative">
            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-[#07060B] border-2 border-[#A855F7]/70 p-0.5 shadow-[0_0_28px_rgba(168,85,247,0.28)] overflow-hidden flex items-center justify-center">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={user.ign}
                  decoding="async"
                  className="w-full h-full rounded-full object-cover"
                />
              ) : (
                <div className="w-full h-full rounded-full bg-[#9333EA]/20 flex items-center justify-center font-[family-name:var(--font-display)] text-3xl sm:text-4xl font-extrabold text-[#C084FC]">
                  {initials}
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={avatarBusy}
              onClick={() => fileInputRef.current?.click()}
              aria-label="Change profile photo"
              className="absolute bottom-0 right-0 w-9 h-9 rounded-full bg-[#0D0B14] border border-[#261C3B] hover:border-[#A855F7] disabled:opacity-60 text-[#C084FC] hover:text-white flex items-center justify-center shadow-lg transition-colors cursor-pointer"
            >
              <Camera className="w-4 h-4" aria-hidden="true" />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => void handleAvatarChange(e)}
              className="sr-only"
              aria-hidden="true"
            />
          </div>

          {avatarError && (
            <p className="text-xs font-semibold text-[#F0ABFC]">{avatarError}</p>
          )}

          <div className="space-y-0.5 min-w-0 max-w-full">
            <h1 className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-extrabold tracking-tight text-white truncate">
              {user.ign}
            </h1>
            <p className="text-xs sm:text-sm text-[#A49EBD] font-[family-name:var(--font-mono)] truncate">
              {subtitle}
            </p>
          </div>
        </div>

        {/* 3-Column Stat Boxes */}
        <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
          <div className="rounded-xl bg-[#07060B] border border-[#261C3B] py-3 px-2">
            <p className="font-[family-name:var(--font-mono)] text-base sm:text-lg font-extrabold text-white tabular-nums">
              {winsCount}
            </p>
            <p className="text-[11px] font-medium text-[#A49EBD] mt-0.5">Wins</p>
          </div>
          <div className="rounded-xl bg-[#07060B] border border-[#261C3B] py-3 px-2">
            <p className="font-[family-name:var(--font-mono)] text-base sm:text-lg font-extrabold text-white tabular-nums">
              {joinedMatchesCount}
            </p>
            <p className="text-[11px] font-medium text-[#A49EBD] mt-0.5">Matches</p>
          </div>
          <div className="rounded-xl bg-[#07060B] border border-[#261C3B] py-3 px-2 min-w-0">
            <p className="font-[family-name:var(--font-mono)] text-xs sm:text-sm font-extrabold text-white tabular-nums truncate leading-6 sm:leading-7">
              {joinedDateText}
            </p>
            <p className="text-[11px] font-medium text-[#A49EBD] mt-0.5">Joined</p>
          </div>
        </div>
      </div>

      {/* Personal Details Form Card */}
      <form
        onSubmit={(e) => void handleSave(e)}
        className="bg-[#0D0B14] border border-[#261C3B] rounded-2xl p-5 sm:p-6 space-y-4 shadow-[0_18px_48px_rgba(0,0,0,0.45)]"
      >
        <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-white">
          Personal details
        </h2>

        <div className="rounded-2xl bg-[#07060B] border border-[#261C3B] divide-y divide-[#261C3B] overflow-hidden">
          {/* Name */}
          <label className="flex items-start gap-3.5 px-4 py-3.5 cursor-text focus-within:bg-[#9333EA]/[0.06] transition-colors">
            <span className="w-9 h-9 rounded-full bg-[#0D0B14] border border-[#261C3B] flex items-center justify-center shrink-0 mt-0.5">
              <User className="w-4 h-4 text-[#C084FC]" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1 space-y-0.5">
              <span className="block text-[11px] font-medium text-[#A49EBD]">Name</span>
              <input
                type="text"
                value={name}
                maxLength={40}
                onChange={(e) => {
                  setName(e.target.value);
                  if (formError) setFormError('');
                }}
                placeholder="Your name"
                className="w-full bg-transparent text-sm sm:text-[15px] font-semibold text-white placeholder-[#A49EBD]/45 focus:outline-none"
              />
            </div>
          </label>

          {/* WhatsApp Number */}
          <label className="flex items-start gap-3.5 px-4 py-3.5 cursor-text focus-within:bg-[#9333EA]/[0.06] transition-colors">
            <span className="w-9 h-9 rounded-full bg-[#0D0B14] border border-[#261C3B] flex items-center justify-center shrink-0 mt-0.5">
              <Phone className="w-4 h-4 text-[#C084FC]" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1 space-y-0.5">
              <span className="block text-[11px] font-medium text-[#A49EBD]">
                WhatsApp number
              </span>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                value={wa}
                onChange={(e) => {
                  setWa(e.target.value.replace(/\D/g, '').slice(0, 10));
                  if (formError) setFormError('');
                }}
                placeholder="10-digit WhatsApp number"
                className="w-full bg-transparent text-sm sm:text-[15px] font-semibold text-white placeholder-[#A49EBD]/45 font-[family-name:var(--font-mono)] tabular-nums focus:outline-none"
              />
              <span className="block text-[11px] text-[#A49EBD]/75 pt-0.5">
                Registered Mobile: +91 {user.phone}
              </span>
            </div>
          </label>

          {/* Free Fire Name */}
          <label className="flex items-start gap-3.5 px-4 py-3.5 cursor-text focus-within:bg-[#9333EA]/[0.06] transition-colors">
            <span className="w-9 h-9 rounded-full bg-[#0D0B14] border border-[#261C3B] flex items-center justify-center shrink-0 mt-0.5">
              <Gamepad2 className="w-4 h-4 text-[#C084FC]" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1 space-y-0.5">
              <span className="block text-[11px] font-medium text-[#A49EBD]">
                Free Fire name
              </span>
              <input
                type="text"
                value={gameName}
                maxLength={40}
                onChange={(e) => {
                  setGameName(e.target.value);
                  if (formError) setFormError('');
                }}
                placeholder="Your game name"
                className="w-full bg-transparent text-sm sm:text-[15px] font-semibold text-white placeholder-[#A49EBD]/45 focus:outline-none"
              />
            </div>
          </label>

          {/* Free Fire UID */}
          <label className="flex items-start gap-3.5 px-4 py-3.5 cursor-text focus-within:bg-[#9333EA]/[0.06] transition-colors">
            <span className="w-9 h-9 rounded-full bg-[#0D0B14] border border-[#261C3B] flex items-center justify-center shrink-0 mt-0.5">
              <IdCard className="w-4 h-4 text-[#C084FC]" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1 space-y-0.5">
              <span className="block text-[11px] font-medium text-[#A49EBD]">
                Free Fire UID
              </span>
              <input
                type="text"
                inputMode="numeric"
                maxLength={12}
                value={uid}
                onChange={(e) => {
                  setUid(e.target.value.replace(/\D/g, '').slice(0, 12));
                  if (formError) setFormError('');
                }}
                placeholder="Your game UID"
                className="w-full bg-transparent text-sm sm:text-[15px] font-semibold text-white placeholder-[#A49EBD]/45 font-[family-name:var(--font-mono)] tabular-nums focus:outline-none"
              />
            </div>
          </label>
        </div>

        {formError && (
          <p
            role="alert"
            className="text-xs font-semibold text-[#F0ABFC] bg-[#9333EA]/15 border border-[#A855F7]/40 rounded-lg px-3 py-2"
          >
            {formError}
          </p>
        )}

        <div className="flex justify-end pt-1">
          <button
            type="submit"
            disabled={saving || !isDirty}
            className={`min-h-[44px] px-6 rounded-xl text-sm font-bold transition-all whitespace-nowrap ${
              saving || !isDirty
                ? 'bg-[#261C3B] border border-[#32254D] text-[#A49EBD] cursor-not-allowed'
                : 'bg-[#9333EA] hover:bg-[#A855F7] active:scale-[0.99] text-white cursor-pointer shadow-[0_0_20px_rgba(147,51,234,0.35)]'
            }`}
          >
            {saving ? 'Saving...' : 'Save changes'}
          </button>
        </div>
      </form>

      {/* Support Desk & Quick Actions */}
      <div className="bg-[#0D0B14] border border-[#261C3B] rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-white">
            Support &amp; Settings
          </h2>
          <span className="text-xs font-[family-name:var(--font-mono)] text-[#A49EBD] tabular-nums select-all">
            +{supportWhatsapp.replace(/\D/g, '')}
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenSupport}
          className="w-full min-h-[46px] rounded-xl bg-[#9333EA] hover:bg-[#A855F7] text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap shadow-[0_8px_24px_rgba(147,51,234,0.35)] border border-[#C084FC]/35 cursor-pointer"
        >
          <Headphones className="w-4 h-4" aria-hidden="true" />
          <span>Customer Support</span>
          <ChevronRight className="w-4 h-4" aria-hidden="true" />
        </button>

        <div className="pt-2 border-t border-[#261C3B] space-y-2.5">
          <button
            type="button"
            onClick={onOpenAbout}
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#07060B] border border-[#261C3B] hover:border-[#A855F7]/70 text-white font-bold text-sm flex items-center justify-between transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <Info className="w-4 h-4 text-[#C084FC]" aria-hidden="true" />
              <span>About Gamer Adda</span>
            </span>
            <ChevronRight className="w-4 h-4 text-[#A49EBD]" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => setLegalModal('terms')}
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#07060B] border border-[#261C3B] hover:border-[#A855F7]/70 text-white font-bold text-sm flex items-center justify-between transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#C084FC]" aria-hidden="true" />
              <span>Terms &amp; Conditions</span>
            </span>
            <ChevronRight className="w-4 h-4 text-[#A49EBD]" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => setLegalModal('privacy')}
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#07060B] border border-[#261C3B] hover:border-[#A855F7]/70 text-white font-bold text-sm flex items-center justify-between transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#C084FC]" aria-hidden="true" />
              <span>Privacy Policy</span>
            </span>
            <ChevronRight className="w-4 h-4 text-[#A49EBD]" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => setBannersOpen(true)}
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#07060B] border border-[#261C3B] hover:border-[#A855F7]/70 text-white font-bold text-sm flex items-center justify-between transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-[#C084FC]" aria-hidden="true" />
              <span>Match Banners</span>
            </span>
            <ChevronRight className="w-4 h-4 text-[#A49EBD]" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onOpenReportBug}
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#07060B] border border-[#261C3B] hover:border-[#A855F7]/70 text-white font-bold text-sm flex items-center justify-between transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <Bug className="w-4 h-4 text-[#C084FC]" aria-hidden="true" />
              <span>Report Bugs</span>
            </span>
            <ChevronRight className="w-4 h-4 text-[#A49EBD]" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onLogout}
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#261C3B] hover:border-[#C084FC]/70 text-[#A49EBD] hover:text-[#C084FC] font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>Logout</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setDeleteConfirmText('');
              setDeleteError('');
              setDeleteModalOpen(true);
            }}
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-rose-500/25 hover:border-rose-500/60 hover:bg-rose-500/10 text-rose-400 hover:text-rose-300 font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
            <span>Delete Account</span>
          </button>
        </div>
      </div>

      {/* Permanent Account Deletion Modal / Bottom Sheet */}
      <AnimatePresence>
        {deleteModalOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-account-title"
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center"
          >
            <motion.div
              aria-hidden="true"
              onClick={closeDeleteModal}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="fixed inset-0 bg-black/80 backdrop-blur-sm"
            />

            <motion.form
              onSubmit={(e) => void handleConfirmDelete(e)}
              initial={{ opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 18, scale: 0.98 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 w-full sm:max-w-md bg-[#0D0B14] border-t sm:border border-[#261C3B] rounded-t-3xl sm:rounded-2xl max-h-[90dvh] flex flex-col shadow-[0_24px_64px_rgba(0,0,0,0.75)] overflow-hidden"
            >
              {/* Mobile Drag Handle */}
              <div
                aria-hidden="true"
                className="sm:hidden w-10 h-1 rounded-full bg-[#32254D] mx-auto mt-3 shrink-0"
              />

              {/* Header */}
              <div className="flex items-start justify-between gap-3 px-5 pt-4 pb-3 border-b border-[#261C3B]">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-10 h-10 rounded-full bg-rose-500/15 border border-rose-500/30 flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-5 h-5 text-rose-400" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h2
                      id="delete-account-title"
                      className="text-base sm:text-lg font-extrabold tracking-tight text-white"
                    >
                      Delete your account?
                    </h2>
                    <p className="text-xs text-[#A49EBD] font-[family-name:var(--font-mono)] tabular-nums truncate">
                      +91 {user.phone}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeDeleteModal}
                  disabled={deleting}
                  aria-label="Close delete account dialog"
                  className="w-10 h-10 -mr-2 -mt-1 rounded-full flex items-center justify-center text-[#A49EBD] hover:text-white hover:bg-[#261C3B]/60 disabled:opacity-50 transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>

              {/* Body */}
              <div className="px-5 py-4 space-y-4 overflow-y-auto">
                <p className="text-sm text-[#D6D0EB] leading-relaxed">
                  Closing your Gamer Adda account is permanent and takes effect right away.
                </p>

                <div className="divide-y divide-[#261C3B] border-y border-[#261C3B] text-xs sm:text-[13px]">
                  <div className="py-2.5 flex items-center justify-between gap-4">
                    <span className="text-[#D6D0EB]">Profile &amp; Free Fire UID</span>
                    <span className="text-[#A49EBD] whitespace-nowrap">Removed</span>
                  </div>
                  <div className="py-2.5 flex items-center justify-between gap-4">
                    <span className="text-[#D6D0EB]">Wallet &amp; match history</span>
                    <span className="text-[#A49EBD] whitespace-nowrap">Cleared</span>
                  </div>
                  <div className="py-2.5 flex items-center justify-between gap-4">
                    <span className="text-[#D6D0EB]">Signed-in devices</span>
                    <span className="text-[#A49EBD] whitespace-nowrap">Logged out</span>
                  </div>
                </div>

                {coins > 0 && (
                  <p
                    role="note"
                    className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3.5 py-2.5 flex items-center gap-2.5 text-xs text-rose-200"
                  >
                    <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" aria-hidden="true" />
                    <span>
                      Current balance: <strong className="font-bold text-white tabular-nums">{coins.toLocaleString('en-IN')} Coins</strong> — cannot be recovered after deletion.
                    </span>
                  </p>
                )}

                <label className="block space-y-1.5">
                  <span className="block text-xs font-semibold text-[#D6D0EB]">
                    Enter <span className="font-[family-name:var(--font-mono)] text-rose-300">DELETE</span> to continue
                  </span>
                  <input
                    type="text"
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    value={deleteConfirmText}
                    onChange={(e) => {
                      setDeleteConfirmText(e.target.value);
                      if (deleteError) setDeleteError('');
                    }}
                    placeholder="DELETE"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#07060B] border border-[#261C3B] focus:border-rose-500/70 focus:outline-none text-sm font-bold tracking-widest text-white placeholder-[#A49EBD]/40 font-[family-name:var(--font-mono)]"
                  />
                </label>

                {deleteError && (
                  <p
                    role="alert"
                    className="text-xs font-semibold text-rose-200 bg-rose-500/15 border border-rose-500/40 rounded-lg px-3 py-2"
                  >
                    {deleteError}
                  </p>
                )}
              </div>

              {/* Footer Actions */}
              <div className="px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] border-t border-[#261C3B] grid grid-cols-2 gap-3 shrink-0 bg-[#0D0B14]">
                <button
                  type="button"
                  onClick={closeDeleteModal}
                  disabled={deleting}
                  className="min-h-[44px] px-4 rounded-xl border border-[#261C3B] hover:border-[#32254D] text-[#D6D0EB] hover:text-white text-sm font-bold transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  Keep Account
                </button>
                <button
                  type="submit"
                  disabled={!canConfirmDelete}
                  className={`min-h-[44px] px-4 rounded-xl text-sm font-bold transition-all whitespace-nowrap flex items-center justify-center gap-1.5 ${
                    canConfirmDelete
                      ? 'bg-rose-600 hover:bg-rose-500 active:scale-[0.98] text-white cursor-pointer shadow-[0_8px_24px_rgba(225,29,72,0.35)]'
                      : 'bg-[#261C3B] text-[#A49EBD] cursor-not-allowed'
                  }`}
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                  <span>{deleting ? 'Deleting...' : 'Delete Account'}</span>
                </button>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>

      {legalModal && (
        <LegalPage
          mode="modal"
          page={legalModal}
          onBack={() => setLegalModal(null)}
          onSwitchPage={setLegalModal}
        />
      )}

      {bannersOpen && (
        <BannersGalleryModal onBack={() => setBannersOpen(false)} />
      )}
    </section>
  );
}
