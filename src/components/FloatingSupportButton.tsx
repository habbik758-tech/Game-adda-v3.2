import { Headphones } from 'lucide-react';

interface FloatingSupportButtonProps {
  onClick: () => void;
  hasBottomNav?: boolean;
}

export function FloatingSupportButton({
  onClick,
  hasBottomNav = true,
}: FloatingSupportButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Customer Support"
      className={`fixed right-4 md:right-6 z-40 inline-flex items-center gap-2 rounded-full bg-[#9333EA] hover:bg-[#A855F7] active:scale-[0.97] text-white font-bold text-sm px-4 py-2.5 shadow-[0_8px_24px_rgba(147,51,234,0.45)] border border-[#C084FC]/40 transition-all whitespace-nowrap cursor-pointer ${
        hasBottomNav ? 'bottom-20 md:bottom-6' : 'bottom-5 md:bottom-6'
      }`}
    >
      <Headphones className="w-4 h-4 shrink-0" aria-hidden="true" />
      <span>Support</span>
    </button>
  );
}
