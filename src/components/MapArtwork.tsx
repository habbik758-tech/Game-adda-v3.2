import { memo, useEffect, useState } from 'react';
import { Crosshair } from 'lucide-react';
import alpineMapImg from '../assets/images/map_alpine_1797267804513.webp';
import bermudaMapImg from '../assets/images/map_bermuda_1797267802913.webp';
import kalahariMapImg from '../assets/images/map_kalahari_1797267804094.webp';
import nexterraMapImg from '../assets/images/map_nexterra_1798258718466.webp';
import purgatoryMapImg from '../assets/images/map_purgatory_1797267804694.webp';

const MAP_IMAGE_URLS: Record<string, string> = {
  Bermuda: bermudaMapImg,
  Purgatory: purgatoryMapImg,
  Kalahari: kalahariMapImg,
  Alpine: alpineMapImg,
  Nexterra: nexterraMapImg,
};

let preloaded = false;

export function preloadMapArtwork(): void {
  if (preloaded || typeof window === 'undefined') return;
  preloaded = true;
  Object.values(MAP_IMAGE_URLS).forEach((url) => {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    if (typeof img.decode === 'function') {
      img.decode().catch(() => {});
    }
  });
}

const MAP_GRADIENTS: Record<string, string> = {
  Bermuda: 'from-[#1B1230] via-[#0D0B14] to-[#050507]',
  Purgatory: 'from-[#23143D] via-[#0F0B1A] to-[#050507]',
  Kalahari: 'from-[#241629] via-[#100B14] to-[#050507]',
  Alpine: 'from-[#161933] via-[#0C0B16] to-[#050507]',
  Nexterra: 'from-[#22103B] via-[#0D0B14] to-[#050507]',
};

interface MapArtworkProps {
  mapName: string;
  alt: string;
  className?: string;
}

export const MapArtwork = memo(function MapArtwork({
  mapName,
  alt,
  className = '',
}: MapArtworkProps) {
  const [failed, setFailed] = useState(false);
  const src = MAP_IMAGE_URLS[mapName];
  const fallbackGradient = MAP_GRADIENTS[mapName] ?? 'from-[#1D1333] via-[#0D0B14] to-[#050507]';

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={`relative overflow-hidden bg-gradient-to-br ${fallbackGradient} ${className}`}
        aria-label={alt}
      >
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-25"
          style={{
            backgroundImage:
              'radial-gradient(circle at 25% 25%, rgba(168,85,247,0.35), transparent 55%), radial-gradient(circle at 80% 75%, rgba(147,51,234,0.25), transparent 50%)',
          }}
        />
        <div className="relative h-full w-full flex items-center justify-center gap-2 text-[#C084FC]/70">
          <Crosshair className="w-5 h-5" aria-hidden="true" />
          <span className="font-[family-name:var(--font-display)] text-lg font-extrabold tracking-wider uppercase">
            {mapName}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[#07060B] ${className}`}>
      <img
        src={src}
        alt={alt}
        loading="eager"
        decoding="async"
        fetchPriority="high"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
      />
    </div>
  );
});
