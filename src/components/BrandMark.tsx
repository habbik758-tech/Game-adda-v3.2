import { useState } from 'react';
import gamerAddaLogo from '../assets/images/gamer_adda_logo.webp';

interface BrandMarkProps {
  size?: 'sm' | 'lg';
}

export const BRAND_LOGO_SRC = gamerAddaLogo;

export function BrandMark({ size = 'sm' }: BrandMarkProps) {
  const isLarge = size === 'lg';
  const [failed, setFailed] = useState(false);

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      {failed ? (
        <span
          aria-hidden="true"
          className={`${
            isLarge ? 'w-12 h-12 text-lg' : 'w-8 h-8 text-xs'
          } rounded-xl bg-[#0D0B14] border border-[#A855F7]/70 inline-flex items-center justify-center font-[family-name:var(--font-display)] font-extrabold text-[#C084FC] shrink-0`}
        >
          GA
        </span>
      ) : (
        <img
          src={BRAND_LOGO_SRC}
          alt="Gamer Adda Logo"
          loading="eager"
          decoding="async"
          fetchPriority="high"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className={`${
            isLarge
              ? 'w-14 h-14 rounded-2xl border border-[#A855F7]/40 shadow-[0_0_24px_rgba(168,85,247,0.3)]'
              : 'w-9 h-9 rounded-lg border border-[#A855F7]/30'
          } object-contain bg-black shrink-0`}
        />
      )}
      <span
        className={`font-[family-name:var(--font-display)] font-extrabold italic tracking-wider uppercase ${
          isLarge ? 'text-4xl leading-none' : 'text-xl leading-none'
        }`}
      >
        <span className="text-white">GAMER</span>{' '}
        <span className="text-[#C084FC]">ADDA</span>
      </span>
    </span>
  );
}
