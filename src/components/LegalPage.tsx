import { useEffect, useRef } from 'react';
import { ArrowLeft, FileText, ShieldCheck } from 'lucide-react';
import { BrandMark } from './BrandMark';

export type LegalPageType = 'terms' | 'privacy';

interface LegalSection {
  title: string;
  bullets?: string[];
  paragraphs?: string[];
}

interface LegalPageProps {
  page: LegalPageType;
  mode?: 'modal' | 'page';
  onBack: () => void;
  onSwitchPage: (page: LegalPageType) => void;
}

const TERMS_SECTIONS: LegalSection[] = [
  {
    title: '1. Tournament Participation',
    bullets: [
      'Users participate in tournaments at their own responsibility.',
      'You must be at least 18 years old to join paid tournaments on GAMER ADDA.',
      'Tournament entry fees must be paid before joining paid tournaments.',
      'Players must follow all tournament rules and instructions.',
      'Any loss, defeat, or failure to win a tournament is not the responsibility of GAMER ADDA.',
      'Tournament results and outcomes depend on player performance.',
    ],
  },
  {
    title: '2. Deposits and Payments',
    bullets: [
      'Users are responsible for making deposits at their own risk.',
      'Please verify all payment details before completing a deposit.',
      'GAMER ADDA is not responsible for incorrect transactions caused by users.',
      "Deposited funds must be used according to the platform's rules.",
    ],
  },
  {
    title: '3. Withdrawals',
    bullets: [
      "Users can request withdrawals according to the platform's withdrawal rules.",
      'We aim to process and pay valid withdrawal requests within the specified processing time.',
      'Incorrect payment details or verification issues may cause delays.',
    ],
  },
  {
    title: '4. Fair Play',
    bullets: [
      'Cheating, hacking, exploiting bugs, or using unfair methods is strictly prohibited.',
      'GAMER ADDA reserves the right to disqualify users who violate tournament rules.',
    ],
  },
  {
    title: '5. Limitation of Liability',
    paragraphs: [
      'GAMER ADDA is not responsible for tournament losses, player defeats, internet connectivity issues, device problems, or other circumstances beyond our reasonable control.',
    ],
  },
  {
    title: '6. Account Responsibility',
    paragraphs: [
      'Users are responsible for maintaining the security of their accounts and providing accurate information.',
    ],
  },
  {
    title: '7. Changes to Terms',
    paragraphs: [
      'GAMER ADDA reserves the right to update these Terms & Conditions whenever necessary.',
    ],
  },
  {
    title: '8. Acceptance',
    paragraphs: [
      'By registering or using GAMER ADDA, you acknowledge that you have read and agreed to these Terms & Conditions.',
    ],
  },
];

const PRIVACY_SECTIONS: LegalSection[] = [
  {
    title: '1. Information We Collect',
    bullets: [
      'Username and account details.',
      'Mobile number and email address (if provided).',
      'Free Fire Player ID (UID) and in-game name (IGN).',
      'Deposit and withdrawal transaction details.',
      'Tournament participation and match history.',
    ],
  },
  {
    title: '2. How We Use Your Information',
    bullets: [
      'Create and manage user accounts.',
      'Organize and manage Free Fire tournaments.',
      'Verify deposits and process withdrawals.',
      'Maintain tournament records and results.',
      'Prevent fraudulent activities and maintain platform security.',
    ],
  },
  {
    title: '3. Payment Information',
    paragraphs: [
      'Payment and transaction information may be used to verify deposits and withdrawals. We do not intend to collect unnecessary sensitive financial information.',
    ],
  },
  {
    title: '4. Data Protection',
    paragraphs: [
      'We take reasonable security measures to protect user information against unauthorized access, misuse, or disclosure.',
      'However, no online platform can guarantee 100% security.',
    ],
  },
  {
    title: '5. Information Sharing',
    paragraphs: [
      "We do not sell users' personal information. Information may be shared with payment providers or service providers when necessary to operate the platform or comply with applicable laws.",
    ],
  },
  {
    title: '6. User Responsibility',
    paragraphs: [
      'Users must provide accurate information and keep their account credentials secure.',
    ],
  },
  {
    title: '7. Policy Updates',
    paragraphs: [
      'GAMER ADDA may update this Privacy Policy from time to time. Any changes will be published within the application.',
    ],
  },
  {
    title: '8. Contact Us',
    paragraphs: [
      'For any questions or concerns regarding this Privacy Policy, please contact the GAMER ADDA support team through the application.',
    ],
  },
];

function LegalSectionsContent({ sections }: { sections: LegalSection[] }) {
  return (
    <div className="space-y-5">
      {sections.map((section) => (
        <section key={section.title} className="space-y-2">
          <h2 className="text-sm font-bold text-white leading-snug">
            {section.title}
          </h2>
          {section.bullets && section.bullets.length > 0 && (
            <ul className="list-disc pl-5 space-y-1.5 text-[13px] sm:text-sm text-[#A49EBD] leading-relaxed marker:text-[#A49EBD]/70">
              {section.bullets.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )}
          {section.paragraphs && section.paragraphs.length > 0 && (
            <div className="space-y-2.5 text-[13px] sm:text-sm text-[#A49EBD] leading-relaxed">
              {section.paragraphs.map((text) => (
                <p key={text}>{text}</p>
              ))}
            </div>
          )}
        </section>
      ))}
    </div>
  );
}

export function LegalPage({
  page,
  mode = 'modal',
  onBack,
  onSwitchPage,
}: LegalPageProps) {
  const sections = page === 'terms' ? TERMS_SECTIONS : PRIVACY_SECTIONS;
  const title = page === 'terms' ? 'Terms & Conditions' : 'Privacy Policy';
  const Icon = page === 'terms' ? FileText : ShieldCheck;
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [page]);

  useEffect(() => {
    if (mode !== 'modal') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onBack();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mode, onBack]);

  if (mode === 'modal') {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="legal-modal-title"
        onClick={onBack}
        className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-md sm:max-w-lg max-h-[84vh] flex flex-col bg-[#0D0B14] border border-[#261C3B] rounded-2xl shadow-[0_24px_80px_rgba(0,0,0,0.88)] overflow-hidden"
        >
          {/* Modal Header */}
          <div className="px-5 sm:px-6 pt-5 pb-3.5 border-b border-[#261C3B] shrink-0 flex items-center justify-between gap-3">
            <h1
              id="legal-modal-title"
              className="text-lg sm:text-xl font-extrabold tracking-tight text-white truncate"
            >
              {title}
            </h1>

            <div className="inline-flex items-center gap-0.5 p-0.5 bg-[#07060B] border border-[#261C3B] rounded-lg shrink-0">
              {(
                [
                  { id: 'terms', label: 'Terms' },
                  { id: 'privacy', label: 'Privacy' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSwitchPage(tab.id)}
                  className={`min-h-[30px] px-2.5 rounded-md text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    page === tab.id
                      ? 'bg-[#9333EA] text-white'
                      : 'text-[#A49EBD] hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Scrollable Body */}
          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto px-5 sm:px-6 py-4 overscroll-contain"
          >
            <LegalSectionsContent sections={sections} />
          </div>

          {/* Pinned Close Footer */}
          <div className="px-5 sm:px-6 py-4 border-t border-[#261C3B] bg-[#0D0B14] shrink-0">
            <button
              type="button"
              onClick={onBack}
              className="w-full min-h-[46px] rounded-xl bg-[#9333EA] hover:bg-[#A855F7] active:scale-[0.99] text-white text-sm font-bold transition-all cursor-pointer shadow-[0_0_20px_rgba(147,51,234,0.35)]"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen bg-[#050507] text-white flex flex-col overflow-x-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_18%_18%,rgba(168,85,247,0.16),transparent_48%),radial-gradient(circle_at_85%_82%,rgba(147,51,234,0.12),transparent_45%)]"
      />

      <header className="sticky top-0 z-20 h-14 bg-[#050507]/90 backdrop-blur-md border-b border-[#261C3B]">
        <div className="max-w-3xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[40px] inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#C084FC] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Back</span>
          </button>

          <BrandMark size="sm" />
        </div>
      </header>

      <main className="relative flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
        <div className="bg-[#0D0B14] border border-[#261C3B] border-t-2 border-t-[#A855F7] rounded-2xl p-5 sm:p-8 space-y-6 shadow-[0_24px_60px_rgba(0,0,0,0.75)]">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-[#261C3B]">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#9333EA]/15 border border-[#A855F7]/35 flex items-center justify-center shrink-0">
                <Icon className="w-5 h-5 text-[#C084FC]" aria-hidden="true" />
              </div>
              <div>
                <h1 className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                  {title}
                </h1>
                <p className="text-xs text-[#A49EBD] mt-0.5">
                  GAMER ADDA · Last updated: December 2026
                </p>
              </div>
            </div>

            <div className="inline-flex items-center gap-1 p-1 bg-[#07060B] border border-[#261C3B] rounded-xl self-start sm:self-auto">
              {(
                [
                  { id: 'terms', label: 'Terms' },
                  { id: 'privacy', label: 'Privacy' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSwitchPage(tab.id)}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    page === tab.id
                      ? 'bg-[#9333EA] text-white'
                      : 'text-[#A49EBD] hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <LegalSectionsContent sections={sections} />

          <div className="pt-4 border-t border-[#261C3B] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <p className="text-xs text-[#A49EBD]">
              18+ required for paid tournaments.
            </p>
            <button
              type="button"
              onClick={onBack}
              className="min-h-[44px] px-5 rounded-xl bg-[#9333EA] hover:bg-[#A855F7] text-white text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              Close
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
