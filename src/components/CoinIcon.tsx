import { useState } from 'react';
import gamerAddaCoin from '../assets/images/gamer_adda_coin.webp';

interface CoinIconProps {
  className?: string;
  alt?: string;
}

export const COIN_IMAGE_SRC = gamerAddaCoin;

export function CoinIcon({
  className = 'w-5 h-5',
  alt = 'Gamer Adda Coin',
}: CoinIconProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <span
        aria-hidden="true"
        className={`${className} inline-flex items-center justify-center rounded-full bg-[#9333EA]/25 border border-[#A855F7] text-[#D8B4FE] font-[family-name:var(--font-mono)] text-[10px] font-bold shrink-0`}
      >
        GA
      </span>
    );
  }

  return (
    <img
      src={COIN_IMAGE_SRC}
      alt={alt}
      loading="eager"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${className} rounded-full object-cover bg-black shrink-0 select-none`}
    />
  );
}
