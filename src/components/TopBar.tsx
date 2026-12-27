import { Home, LogOut } from 'lucide-react';

interface TopBarProps {
  onGoHome: () => void;
  showHomeButton: boolean;
  parentEmail?: string | null;
  onLogout?: () => void;
}

export function TopBar({
  onGoHome,
  showHomeButton,
  parentEmail,
  onLogout,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 bg-[#FFFFFF]/95 backdrop-blur-md border-b border-[#DCE4EC] pt-safe">
      <div className="max-w-5xl mx-auto min-h-[56px] px-4 sm:px-6 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onGoHome}
          className="font-display text-base sm:text-lg font-bold text-[#14202E] whitespace-nowrap shrink-0 truncate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E5A8A] rounded-lg px-1 -mx-1 cursor-pointer"
        >
          تطبيق ولي الأمر - اختبارات المراجعة
        </button>

        <div className="flex items-center gap-2 shrink-0 min-w-0">
          {parentEmail && (
            <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-[#DCE4EC] min-w-0">
              <span
                dir="ltr"
                className="text-xs sm:text-sm text-[#4D6073] font-medium truncate max-w-[200px]"
              >
                {parentEmail}
              </span>
              {onLogout && (
                <button
                  type="button"
                  onClick={onLogout}
                  className="min-h-[38px] px-3 rounded-xl text-[#B42318] hover:bg-[#FDEEEC] text-xs sm:text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>خروج</span>
                </button>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={onGoHome}
            className={`min-h-[40px] px-3.5 rounded-xl text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E5A8A] ${
              showHomeButton
                ? 'bg-[#ECF1F6] hover:bg-[#E1E9F1] text-[#14202E]'
                : 'text-[#4D6073] hover:text-[#14202E]'
            }`}
          >
            <Home className="w-4 h-4" />
            <span>الرئيسية</span>
          </button>
        </div>
      </div>

      {/* Mobile-only compact account strip when logged in */}
      {parentEmail && (
        <div className="sm:hidden border-t border-[#ECF1F6] px-4 py-1.5 flex items-center justify-between gap-2 bg-[#F8FAFC]">
          <span
            dir="ltr"
            className="text-xs text-[#4D6073] font-medium truncate"
          >
            {parentEmail}
          </span>
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="min-h-[32px] px-2.5 rounded-lg text-[#B42318] hover:bg-[#FDEEEC] text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>تسجيل الخروج</span>
            </button>
          )}
        </div>
      )}
    </header>
  );
}
