import { useEffect, useState } from 'react';
import { ArrowLeft, Check, Download } from 'lucide-react';
import alpineMapImg from '../assets/images/map_alpine_1797267804513.webp';
import bermudaMapImg from '../assets/images/map_bermuda_1797267802913.webp';
import kalahariMapImg from '../assets/images/map_kalahari_1797267804094.webp';
import nexterraMapImg from '../assets/images/map_nexterra_1798258718466.webp';
import purgatoryMapImg from '../assets/images/map_purgatory_1797267804694.webp';

interface BannerItem {
  name: string;
  filename: string;
  src: string;
}

const MATCH_BANNERS: BannerItem[] = [
  { name: 'Nexterra', filename: 'nexterra-banner.png', src: nexterraMapImg },
  { name: 'Bermuda', filename: 'bermuda-banner.png', src: bermudaMapImg },
  { name: 'Purgatory', filename: 'purgatory-banner.png', src: purgatoryMapImg },
  { name: 'Kalahari', filename: 'kalahari-banner.png', src: kalahariMapImg },
  { name: 'Alpine', filename: 'alpine-banner.png', src: alpineMapImg },
];

function downloadImageAsPng(item: BannerItem): Promise<void> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      try {
        const w = img.naturalWidth || 720;
        const h = img.naturalHeight || 402;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error('Could not create PNG image'));
              return;
            }
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = item.filename;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.setTimeout(() => URL.revokeObjectURL(url), 1500);
            resolve();
          },
          'image/png'
        );
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => reject(new Error('Could not load image'));
    img.src = item.src;
  });
}

interface BannersGalleryModalProps {
  onBack: () => void;
}

export function BannersGalleryModal({ onBack }: BannersGalleryModalProps) {
  const [downloadedName, setDownloadedName] = useState<string | null>(null);
  const [downloadingAll, setDownloadingAll] = useState(false);
  const [errorText, setErrorText] = useState('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onBack();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onBack]);

  const handleDownload = async (item: BannerItem) => {
    setErrorText('');
    try {
      await downloadImageAsPng(item);
      setDownloadedName(item.name);
      window.setTimeout(() => {
        setDownloadedName((prev) => (prev === item.name ? null : prev));
      }, 2000);
    } catch {
      setErrorText(`Could not download ${item.name}. Long-press the image to save.`);
    }
  };

  const handleDownloadAll = async () => {
    setErrorText('');
    setDownloadingAll(true);
    try {
      for (const banner of MATCH_BANNERS) {
        await downloadImageAsPng(banner);
        await new Promise((r) => window.setTimeout(r, 250));
      }
      setDownloadedName('ALL');
      window.setTimeout(() => {
        setDownloadedName((prev) => (prev === 'ALL' ? null : prev));
      }, 2500);
    } catch {
      setErrorText('Some banners could not be downloaded. Try downloading one by one.');
    } finally {
      setDownloadingAll(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Match Banners Gallery"
      className="fixed inset-0 z-50 bg-[#050507] text-white flex flex-col overflow-y-auto"
    >
      <header className="sticky top-0 z-10 h-14 bg-[#050507]/95 backdrop-blur-md border-b border-[#261C3B] shrink-0">
        <div className="max-w-4xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[40px] px-2 -ml-2 inline-flex items-center gap-2 text-sm font-bold text-white hover:text-[#C084FC] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            <span>Back</span>
          </button>
          <h1 className="font-[family-name:var(--font-display)] text-xl font-extrabold tracking-tight truncate">
            Match Banners
          </h1>
          <span className="text-xs font-[family-name:var(--font-mono)] text-[#A49EBD] tabular-nums shrink-0">
            PNG · 5
          </span>
        </div>
      </header>

      <div className="max-w-4xl w-full mx-auto px-4 sm:px-6 py-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <p className="text-xs sm:text-sm text-[#A49EBD]">
            Tap <strong className="text-white">Download PNG</strong> to save any banner to your gallery, or long-press the image.
          </p>
          <button
            type="button"
            disabled={downloadingAll}
            onClick={() => void handleDownloadAll()}
            className="min-h-[42px] px-4 rounded-xl bg-[#9333EA] hover:bg-[#A855F7] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-[0_0_16px_rgba(147,51,234,0.3)]"
          >
            {downloadedName === 'ALL' ? (
              <>
                <Check className="w-4 h-4" aria-hidden="true" />
                <span>All 5 Saved</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>{downloadingAll ? 'Saving...' : 'Download All PNG'}</span>
              </>
            )}
          </button>
        </div>

        {errorText && (
          <p className="text-xs font-semibold text-[#F0ABFC] bg-[#9333EA]/15 border border-[#A855F7]/40 rounded-lg px-3 py-2">
            {errorText}
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {MATCH_BANNERS.map((banner) => {
            const isDone = downloadedName === banner.name;
            return (
              <article
                key={banner.name}
                className="bg-[#0D0B14] border border-[#261C3B] rounded-2xl overflow-hidden flex flex-col"
              >
                <div className="aspect-[16/9] bg-[#07060B] overflow-hidden">
                  <img
                    src={banner.src}
                    alt={`${banner.name} match banner`}
                    decoding="async"
                    className="w-full h-full object-cover object-center"
                  />
                </div>
                <div className="p-4 flex items-center justify-between gap-3">
                  <h2 className="font-[family-name:var(--font-display)] text-xl font-extrabold text-white">
                    {banner.name}
                  </h2>
                  <button
                    type="button"
                    onClick={() => void handleDownload(banner)}
                    className="min-h-[40px] px-4 rounded-xl bg-[#9333EA] hover:bg-[#A855F7] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shadow-[0_0_16px_rgba(147,51,234,0.3)]"
                  >
                    {isDone ? (
                      <>
                        <Check className="w-4 h-4" aria-hidden="true" />
                        <span>Saved</span>
                      </>
                    ) : (
                      <>
                        <Download className="w-4 h-4" aria-hidden="true" />
                        <span>Download PNG</span>
                      </>
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
