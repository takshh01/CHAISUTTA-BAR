import { useEffect, useRef, useState } from 'react';
import { MoreVertical, ShoppingBag } from 'lucide-react';
import { BRAND_INFO } from '../data/menuData';

interface HeaderProps {
  displayName?: string;
  logoUrl?: string;
  onGoHome: () => void;
  onJumpToSection: (sectionId: string) => void;
  onToggleSavedView: () => void;
  isSavedView: boolean;
  trayCount: number;
  onOpenTray: () => void;
  onOpenAbout: () => void;
  onOpenContact: () => void;
  onOpenAdminLogin: () => void;
}

export function Header({
  displayName,
  logoUrl,
  onGoHome,
  onJumpToSection,
  onToggleSavedView,
  isSavedView,
  trayCount,
  onOpenTray,
  onOpenAbout,
  onOpenContact,
  onOpenAdminLogin,
}: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [menuOpen]);

  return (
    <header className="sticky top-0 z-40 w-full bg-[#F4EBDD]/95 backdrop-blur-md border-b border-[#DDD0BC]">
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12 h-[60px] flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Single text element wordmark (+ optional custom uploaded logo) */}
        <button
          type="button"
          onClick={onGoHome}
          className="inline-flex items-center gap-2.5 font-serif text-[21px] sm:text-[24px] font-semibold tracking-[0.04em] text-[#174B36] hover:text-[#113A29] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {logoUrl && (
            <img
              src={logoUrl}
              alt=""
              referrerPolicy="no-referrer"
              className="w-7 h-7 object-contain rounded-[2px]"
            />
          )}
          <span>{displayName || BRAND_INFO.displayName}</span>
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="Primary menu navigation"
          className="hidden md:flex items-center gap-7 text-[13px] font-medium text-[#58554A]"
        >
          <button
            type="button"
            onClick={() => onJumpToSection('menu-catalog')}
            className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-0.5 border-b ${
              !isSavedView
                ? 'text-[#174B36] border-[#174B36]'
                : 'border-transparent hover:text-[#174B36] hover:border-[#D8B987]'
            }`}
          >
            Menu
          </button>
          <button
            type="button"
            onClick={() => onJumpToSection('signatures')}
            className="border-b border-transparent hover:text-[#174B36] hover:border-[#D8B987] transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-0.5"
          >
            Signatures
          </button>
          <button
            type="button"
            onClick={() => onJumpToSection('cat-lassi')}
            className="border-b border-transparent hover:text-[#174B36] hover:border-[#D8B987] transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-0.5"
          >
            Drinks
          </button>
          <button
            type="button"
            onClick={onToggleSavedView}
            className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-0.5 border-b ${
              isSavedView
                ? 'text-[#174B36] border-[#174B36]'
                : 'border-transparent hover:text-[#174B36] hover:border-[#D8B987]'
            }`}
          >
            Saved
          </button>
        </nav>

        {/* Zone 3: Primary Tray Action + Subtle Three-Dot Menu (⋮) */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenTray}
            className="inline-flex items-center gap-2.5 min-h-[40px] px-4 py-2 bg-[#174B36] text-[#F4EBDD] text-[13px] font-medium tracking-[0.04em] rounded-[2px] hover:bg-[#113A29] transition-colors active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4 stroke-[1.75]" aria-hidden="true" />
            <span>Tray</span>
            <span className="tabular-nums text-[#D8B987] font-semibold">
              {trayCount}
            </span>
          </button>

          <div ref={dropdownRef} className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label="More options"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              className="w-[40px] h-[40px] flex items-center justify-center rounded-[2px] text-[#174B36] hover:bg-[#ECE0CE] transition-colors cursor-pointer"
            >
              <MoreVertical className="w-5 h-5 stroke-[1.75]" />
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-[184px] bg-[#F9F4EB] border border-[#DDD0BC] rounded-[2px] shadow-[0_18px_40px_-14px_rgba(40,40,32,0.28)] py-1.5 z-50 animate-fade-in-soft"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onGoHome();
                  }}
                  className="w-full text-left px-4 py-2.5 text-[13px] text-[#282820] hover:bg-[#ECE0CE] hover:text-[#174B36] transition-colors cursor-pointer"
                >
                  Home
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenAbout();
                  }}
                  className="w-full text-left px-4 py-2.5 text-[13px] text-[#282820] hover:bg-[#ECE0CE] hover:text-[#174B36] transition-colors cursor-pointer"
                >
                  About Us
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenContact();
                  }}
                  className="w-full text-left px-4 py-2.5 text-[13px] text-[#282820] hover:bg-[#ECE0CE] hover:text-[#174B36] transition-colors cursor-pointer"
                >
                  Contact Us
                </button>
                <div className="my-1 border-t border-[#DDD0BC]" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenAdminLogin();
                  }}
                  className="w-full text-left px-4 py-2.5 text-[13px] font-medium text-[#79543C] hover:bg-[#ECE0CE] hover:text-[#174B36] transition-colors cursor-pointer"
                >
                  Admin Login
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
