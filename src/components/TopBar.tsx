import { Home } from 'lucide-react';

interface TopBarProps {
  onGoHome: () => void;
  showHomeButton: boolean;
}

export function TopBar({ onGoHome, showHomeButton }: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 h-14 bg-[#FFFFFF]/95 backdrop-blur-md border-b border-[#DCE4EC] pt-safe">
      <div className="max-w-5xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onGoHome}
          className="font-display text-base sm:text-lg font-bold text-[#14202E] whitespace-nowrap shrink-0 truncate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E5A8A] rounded-lg px-1 -mx-1 cursor-pointer"
        >
          تطبيق ولي الأمر - اختبارات المراجعة
        </button>

        {showHomeButton ? (
          <button
            type="button"
            onClick={onGoHome}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#ECF1F6] hover:bg-[#E1E9F1] active:scale-[0.98] text-[#14202E] text-sm font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E5A8A]"
          >
            <Home className="w-4 h-4" />
            <span>الرئيسية</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onGoHome}
            className="min-h-[40px] px-3 rounded-xl text-[#4D6073] hover:text-[#14202E] text-sm font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E5A8A]"
          >
            <Home className="w-4 h-4" />
            <span>الرئيسية</span>
          </button>
        )}
      </div>
    </header>
  );
}
