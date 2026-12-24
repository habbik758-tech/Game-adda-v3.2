import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AtSign,
  Bug,
  Camera,
  ChevronRight,
  FileText,
  Gamepad2,
  Headphones,
  IdCard,
  Info,
  LogOut,
  Phone,
  ShieldCheck,
  User,
} from 'lucide-react';
import type { TournamentMatch, UserProfile } from '../types';
import { LegalPage, type LegalPageType } from './LegalPage';

interface ProfileViewProps {
  user: UserProfile;
  matches: TournamentMatch[];
  joinedIds: Record<string, boolean>;
  supportWhatsapp: string;
  onSaveProfile: (
    ign: string,
    uid: string,
    gameName: string,
    wa: string,
    phone: string,
    username?: string
  ) => Promise<string | null>;
  onOpenAbout: () => void;
  onOpenReportBug: () => void;
  onOpenSupport: () => void;
  onLogout: () => void;
}

const ALLOWED_AVATAR_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_AVATAR_BYTES = 1.5 * 1024 * 1024;

function formatJoinedDate(timestamp?: number): string {
  if (!timestamp || Number.isNaN(timestamp)) return '—';
  return new Date(timestamp).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function getStoredAvatar(phone: string): string | null {
  try {
    const val = localStorage.getItem(`ga_avatar_${phone}`);
    if (val && /^data:image\/(png|jpeg|webp);base64,/.test(val)) return val;
    return null;
  } catch {
    return null;
  }
}

export function ProfileView({
  user,
  matches,
  joinedIds,
  supportWhatsapp,
  onSaveProfile,
  onOpenAbout,
  onOpenReportBug,
  onOpenSupport,
  onLogout,
}: ProfileViewProps) {
  const [name, setName] = useState(user.ign);
  const [username, setUsername] = useState(user.username || '');
  const [wa, setWa] = useState(user.wa);
  const [gameName, setGameName] = useState(user.gameName);
  const [uid, setUid] = useState(user.uid);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(() => getStoredAvatar(user.phone));
  const [avatarError, setAvatarError] = useState('');
  const [legalModal, setLegalModal] = useState<LegalPageType | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setName(user.ign);
    setUsername(user.username || '');
    setWa(user.wa);
    setGameName(user.gameName);
    setUid(user.uid);
    setAvatarUrl(getStoredAvatar(user.phone));
    setFormError('');
  }, [user]);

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
    username.trim().toLowerCase().replace(/^@+/, '') !== (user.username || '') ||
    wa.trim() !== user.wa ||
    gameName.trim() !== user.gameName ||
    uid.trim() !== user.uid;

  const initials = (user.ign || user.gameName || 'GA').slice(0, 2).toUpperCase();
  const subtitle = user.username ? `@${user.username}` : `+91 ${user.phone}`;

  const handleAvatarChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!ALLOWED_AVATAR_TYPES.has(file.type)) {
      setAvatarError('Please choose a PNG, JPG, or WebP image.');
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setAvatarError('Image size must be 1.5 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const rawResult = typeof reader.result === 'string' ? reader.result : '';
      if (!/^data:image\/(png|jpeg|webp);base64,/.test(rawResult)) {
        setAvatarError('Invalid image file.');
        return;
      }

      const img = new Image();
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        let finalDataUrl = rawResult;

        if (ctx) {
          const minDim = Math.min(img.width, img.height);
          const sx = (img.width - minDim) / 2;
          const sy = (img.height - minDim) / 2;
          ctx.fillStyle = '#07060B';
          ctx.fillRect(0, 0, size, size);
          ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);
          finalDataUrl = canvas.toDataURL('image/jpeg', 0.86);
        }

        if (!/^data:image\/(png|jpeg|webp);base64,/.test(finalDataUrl)) {
          setAvatarError('Invalid image file.');
          return;
        }

        setAvatarError('');
        setAvatarUrl(finalDataUrl);
        try {
          localStorage.setItem(`ga_avatar_${user.phone}`, finalDataUrl);
        } catch {
          // Ignore storage quota errors
        }
      };
      img.onerror = () => setAvatarError('Invalid image file.');
      img.src = rawResult;
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanGameName = (gameName.trim() || cleanName).slice(0, 40);
    const cleanUsername = username.trim().toLowerCase().replace(/^@+/, '');
    const cleanWa = wa.replace(/\D/g, '').slice(0, 10);
    const cleanUid = uid.replace(/\D/g, '').slice(0, 12);

    if (!cleanName || cleanName.length > 40) {
      setFormError('Please enter a valid name (up to 40 characters).');
      return;
    }
    if (cleanUsername && !/^[a-z0-9_.]{3,24}$/.test(cleanUsername)) {
      setFormError('Username must be 3–24 chars (letters, numbers, _ or .).');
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
        user.phone,
        cleanUsername || undefined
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
              onClick={() => fileInputRef.current?.click()}
              aria-label="Change profile photo"
              className="absolute bottom-0 right-0 w-9 h-9 rounded-full bg-[#0D0B14] border border-[#261C3B] hover:border-[#A855F7] text-[#C084FC] hover:text-white flex items-center justify-center shadow-lg transition-colors cursor-pointer"
            >
              <Camera className="w-4 h-4" aria-hidden="true" />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleAvatarChange}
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

          {/* Username */}
          <label className="flex items-start gap-3.5 px-4 py-3.5 cursor-text focus-within:bg-[#9333EA]/[0.06] transition-colors">
            <span className="w-9 h-9 rounded-full bg-[#0D0B14] border border-[#261C3B] flex items-center justify-center shrink-0 mt-0.5">
              <AtSign className="w-4 h-4 text-[#C084FC]" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1 space-y-0.5">
              <span className="block text-[11px] font-medium text-[#A49EBD]">
                Username
              </span>
              <input
                type="text"
                value={username}
                maxLength={24}
                onChange={(e) => {
                  setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_.]/g, ''));
                  if (formError) setFormError('');
                }}
                placeholder="your_username"
                className="w-full bg-transparent text-sm sm:text-[15px] font-semibold text-white placeholder-[#A49EBD]/45 font-[family-name:var(--font-mono)] focus:outline-none"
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
        </div>
      </div>

      {legalModal && (
        <LegalPage
          mode="modal"
          page={legalModal}
          onBack={() => setLegalModal(null)}
          onSwitchPage={setLegalModal}
        />
      )}
    </section>
  );
}
