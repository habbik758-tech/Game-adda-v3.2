import { useEffect } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Mail,
  MessageCircle,
  Send,
  Zap,
} from 'lucide-react';
import type { SupportConfig, UserProfile } from '../types';

interface CustomerSupportViewProps {
  open: boolean;
  user?: UserProfile | null;
  supportConfig: SupportConfig;
  onClose: () => void;
}

export function CustomerSupportView({
  open,
  user,
  supportConfig,
  onClose,
}: CustomerSupportViewProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const message = user
    ? `Help chahiye. IGN: ${user.gameName || user.ign} | UID: ${user.uid}`
    : 'Help chahiye — Gamer Adda Support.';

  const rawEmail = supportConfig.email.trim();
  const safeEmail = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(rawEmail)
    ? rawEmail
    : 'support@gameradda.in';
  const safeTelegram = supportConfig.telegram.replace(/[^a-zA-Z0-9_]/g, '');
  const safeWhatsapp = supportConfig.whatsapp.replace(/\D/g, '');

  const whatsappUrl = `https://wa.me/${safeWhatsapp}?text=${encodeURIComponent(message)}`;
  const emailUrl = `mailto:${encodeURIComponent(safeEmail)}?subject=${encodeURIComponent(
    'Gamer Adda Support'
  )}&body=${encodeURIComponent(message)}`;
  const telegramUrl = `https://t.me/${safeTelegram}`;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#050507] text-white flex flex-col overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Customer Support"
    >
      {/* Top App Bar */}
      <header className="sticky top-0 z-20 h-14 bg-[#050507]/98 md:bg-[#050507]/90 md:backdrop-blur-md border-b border-[#261C3B]">
        <div className="max-w-4xl mx-auto h-full px-4 sm:px-6 flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            aria-label="Back"
            className="min-h-[40px] min-w-[40px] -ml-2 inline-flex items-center justify-center rounded-lg text-white hover:text-[#C084FC] transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </button>
          <span className="font-[family-name:var(--font-display)] text-lg font-extrabold tracking-wide uppercase text-white truncate">
            Customer Support
          </span>
        </div>
      </header>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-5">
          {/* Hero Address Banner */}
          <div className="relative overflow-hidden rounded-3xl bg-[#0D0B14] border border-[#261C3B] p-6 sm:p-8 shadow-[0_24px_60px_rgba(0,0,0,0.6)]">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 -right-24 w-64 h-64 rounded-full bg-[#9333EA]/20 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-24 -left-24 w-56 h-56 rounded-full bg-[#C084FC]/12 blur-3xl"
            />

            <div className="relative space-y-2">
              <p className="text-xs font-semibold text-[#A49EBD]">Address</p>
              <h1 className="font-[family-name:var(--font-display)] text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-[1.05] text-balance break-words">
                {supportConfig.addressNotice}
                <Zap
                  className="inline-block w-6 h-6 sm:w-8 sm:h-8 ml-2 -mt-1 text-[#FACC15] fill-[#FACC15]"
                  aria-hidden="true"
                />
              </h1>
            </div>
          </div>

          {/* 3 Contact Channel Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 sm:gap-4">
            {/* Email Card */}
            <a
              href={emailUrl}
              className="group relative overflow-hidden rounded-2xl bg-[#0D0B14] border border-[#261C3B] hover:border-[#A855F7]/80 p-5 flex flex-col justify-between gap-6 transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-8 -top-8 w-24 h-24 rounded-full bg-[#A855F7]/15 blur-2xl transition-opacity group-hover:opacity-100 opacity-60"
              />
              <div className="relative flex items-start justify-between gap-3">
                <span className="w-12 h-12 rounded-2xl bg-[#9333EA]/20 border border-[#A855F7]/50 text-[#C084FC] inline-flex items-center justify-center shrink-0">
                  <Mail className="w-6 h-6" aria-hidden="true" />
                </span>
                <ArrowUpRight
                  className="w-5 h-5 text-[#A49EBD] group-hover:text-white group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0"
                  aria-hidden="true"
                />
              </div>
              <div className="relative min-w-0 space-y-1">
                <p className="text-xs font-medium text-[#A49EBD]">Email</p>
                <p className="text-sm sm:text-base font-bold text-white truncate">
                  {safeEmail}
                </p>
              </div>
            </a>

            {/* Telegram Card */}
            <a
              href={telegramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group relative overflow-hidden rounded-2xl bg-[#0D0B14] border border-[#261C3B] hover:border-[#29B6F6]/80 p-5 flex flex-col justify-between gap-6 transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-8 -top-8 w-24 h-24 rounded-full bg-[#29B6F6]/15 blur-2xl transition-opacity group-hover:opacity-100 opacity-60"
              />
              <div className="relative flex items-start justify-between gap-3">
                <span className="w-12 h-12 rounded-2xl bg-[#29B6F6]/20 border border-[#29B6F6]/50 text-[#38BDF8] inline-flex items-center justify-center shrink-0">
                  <Send className="w-5 h-5 -ml-0.5 mt-0.5" aria-hidden="true" />
                </span>
                <ArrowUpRight
                  className="w-5 h-5 text-[#A49EBD] group-hover:text-white group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0"
                  aria-hidden="true"
                />
              </div>
              <div className="relative min-w-0 space-y-1">
                <p className="text-xs font-medium text-[#A49EBD]">Telegram</p>
                <p className="text-sm sm:text-base font-bold text-white truncate">
                  @{safeTelegram}
                </p>
              </div>
            </a>

            {/* WhatsApp Card */}
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group relative overflow-hidden rounded-2xl bg-[#0D0B14] border border-[#261C3B] hover:border-[#A855F7]/80 p-5 flex flex-col justify-between gap-6 transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-8 -top-8 w-24 h-24 rounded-full bg-[#9333EA]/18 blur-2xl transition-opacity group-hover:opacity-100 opacity-60"
              />
              <div className="relative flex items-start justify-between gap-3">
                <span className="w-12 h-12 rounded-2xl bg-[#9333EA]/20 border border-[#A855F7]/50 text-[#C084FC] inline-flex items-center justify-center shrink-0">
                  <MessageCircle className="w-6 h-6" aria-hidden="true" />
                </span>
                <ArrowUpRight
                  className="w-5 h-5 text-[#A49EBD] group-hover:text-white group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0"
                  aria-hidden="true"
                />
              </div>
              <div className="relative min-w-0 space-y-1">
                <p className="text-xs font-medium text-[#A49EBD]">WhatsApp</p>
                <p className="text-sm sm:text-base font-bold text-white font-[family-name:var(--font-mono)] tabular-nums truncate">
                  +{safeWhatsapp}
                </p>
              </div>
            </a>
          </div>

          {/* Street & Time Bento Split */}
          <div className="grid grid-cols-1 sm:grid-cols-2 rounded-2xl bg-[#0D0B14] border border-[#261C3B] divide-y sm:divide-y-0 sm:divide-x divide-[#261C3B] overflow-hidden">
            <div className="p-5 sm:p-6 space-y-1.5">
              <p className="text-xs font-medium text-[#A49EBD]">Street</p>
              <p className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-extrabold tracking-tight text-white leading-tight break-words">
                {supportConfig.street}
                <Zap
                  className="inline-block w-5 h-5 ml-1.5 -mt-1 text-[#FACC15] fill-[#FACC15]"
                  aria-hidden="true"
                />
              </p>
            </div>

            <div className="p-5 sm:p-6 space-y-1.5">
              <p className="text-xs font-medium text-[#A49EBD]">Time</p>
              <p className="text-sm sm:text-base font-bold text-white leading-relaxed break-words">
                {supportConfig.timeNotice}
                <Zap
                  className="inline-block w-4 h-4 ml-1.5 -mt-0.5 text-[#FACC15] fill-[#FACC15] align-middle"
                  aria-hidden="true"
                />
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
