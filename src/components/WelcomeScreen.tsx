import { useEffect, useRef, useState } from 'react';
import { ArrowRight, MoreVertical } from 'lucide-react';
import { BRAND_INFO, CAFE_IMAGES } from '../data/menuData';
import { CafeSettings } from '../types/menu';
import { ImageWithFallback } from './ImageWithFallback';

interface WelcomeScreenProps {
  onOpenMenu: () => void;
  tableNumber: string;
  settings?: CafeSettings;
  onOpenAbout: () => void;
  onOpenContact: () => void;
  onOpenAdminLogin: () => void;
}

export function WelcomeScreen({
  onOpenMenu,
  tableNumber,
  settings,
  onOpenAbout,
  onOpenContact,
  onOpenAdminLogin,
}: WelcomeScreenProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [menuOpen]);

  const cafeName = settings?.cafeName || BRAND_INFO.name;
  const tagline = settings?.tagline || BRAND_INFO.tagline;
  const hours = settings?.hours || BRAND_INFO.hours;
  const heroImage = settings?.bannerImageUrl || CAFE_IMAGES.heroTable;

  return (
    <div className="min-h-[100svh] w-full bg-[#F4EBDD] text-[#282820] flex flex-col">
      {/* Subtle top hairline bar */}
      <div className="w-full max-w-[1320px] mx-auto px-6 md:px-12 pt-5 pb-4 flex items-center justify-between border-b border-[#DDD0BC]/80 animate-fade-in-soft">
        <span className="text-xs tracking-[0.18em] uppercase text-[#79543C] font-medium whitespace-nowrap">
          Digital Table Menu
        </span>
        <div className="flex items-center gap-3 text-xs text-[#58554A] whitespace-nowrap">
          <span>{tableNumber}</span>
          <span aria-hidden="true" className="text-[#C8B8A0]">·</span>
          <span className="hidden sm:inline">{hours}</span>
          <span className="sm:hidden">Open Daily</span>

          <div ref={dropdownRef} className="relative ml-1">
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label="More options"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              className="w-8 h-8 flex items-center justify-center rounded-[2px] text-[#174B36] hover:bg-[#ECE0CE] transition-colors cursor-pointer"
            >
              <MoreVertical className="w-4 h-4 stroke-[1.8]" />
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-[176px] bg-[#F9F4EB] border border-[#DDD0BC] rounded-[2px] shadow-[0_18px_40px_-14px_rgba(40,40,32,0.28)] py-1.5 z-50"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => setMenuOpen(false)}
                  className="w-full text-left px-4 py-2.5 text-[13px] text-[#282820] hover:bg-[#ECE0CE] hover:text-[#174B36] cursor-pointer"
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
                  className="w-full text-left px-4 py-2.5 text-[13px] text-[#282820] hover:bg-[#ECE0CE] hover:text-[#174B36] cursor-pointer"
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
                  className="w-full text-left px-4 py-2.5 text-[13px] text-[#282820] hover:bg-[#ECE0CE] hover:text-[#174B36] cursor-pointer"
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
                  className="w-full text-left px-4 py-2.5 text-[13px] font-medium text-[#79543C] hover:bg-[#ECE0CE] hover:text-[#174B36] cursor-pointer"
                >
                  Admin Login
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main split composition */}
      <main className="flex-1 w-full max-w-[1320px] mx-auto px-6 md:px-12 py-10 md:py-14 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
        {/* Left editorial typography column */}
        <div className="lg:col-span-6 flex flex-col items-start justify-center order-2 lg:order-1">
          <div className="flex items-center gap-3 text-xs tracking-[0.22em] uppercase text-[#79543C] mb-6 animate-fade-rise">
            <span className="w-8 h-px bg-[#D8B987]" aria-hidden="true" />
            <span>Welcome to Our Table</span>
          </div>

          <h1 className="font-serif font-medium text-[#174B36] leading-[0.94] tracking-[-0.02em] text-[clamp(3.15rem,6.8vw,6rem)] animate-fade-rise-delay-1">
            {cafeName}
          </h1>

          <p className="mt-7 max-w-[440px] text-[13px] sm:text-sm tracking-[0.16em] leading-[1.9] uppercase text-[#58554A] animate-fade-rise-delay-2">
            {tagline}
          </p>

          <p className="mt-5 max-w-[460px] text-[15px] leading-[1.7] text-[#58554A] animate-fade-rise-delay-2">
            A warm sanctuary for unhurried pours, comforting kulhad classics, and plates meant to be shared across the table.
          </p>

          <div className="mt-10 flex flex-wrap items-center gap-5 animate-fade-rise-delay-3">
            <button
              type="button"
              onClick={onOpenMenu}
              className="group inline-flex items-center justify-center gap-3.5 min-h-[54px] px-9 py-3.5 bg-[#174B36] text-[#F4EBDD] text-[13px] font-medium tracking-[0.18em] uppercase rounded-[2px] border border-[#174B36] hover:bg-[#113A29] transition-all duration-200 active:scale-[0.98] whitespace-nowrap cursor-pointer"
            >
              <span>Open Menu</span>
              <ArrowRight
                className="w-4 h-4 stroke-[1.75] transition-transform duration-200 group-hover:translate-x-1"
                aria-hidden="true"
              />
            </button>
          </div>

          {/* Quiet index metadata */}
          <div className="mt-12 pt-6 border-t border-[#DDD0BC] w-full max-w-[440px] flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#58554A] animate-fade-rise-delay-3">
            <span>Curated Sections</span>
            <span aria-hidden="true" className="text-[#C8B8A0]">·</span>
            <span>Prepared Fresh</span>
            <span aria-hidden="true" className="text-[#C8B8A0]">·</span>
            <span>Dine-In &amp; Pickup</span>
          </div>
        </div>

        {/* Right arched photography column */}
        <div className="lg:col-span-6 flex items-center justify-center lg:justify-end order-1 lg:order-2 animate-fade-rise-delay-1">
          <div className="relative w-full max-w-[440px] lg:max-w-[500px]">
            <div
              className="hidden sm:block absolute -inset-3 translate-x-2.5 translate-y-2.5 rounded-t-[260px] rounded-b-[4px] border border-[#D8B987]/80 pointer-events-none"
              aria-hidden="true"
            />
            <div className="relative rounded-t-[260px] rounded-b-[4px] overflow-hidden shadow-[0_24px_60px_-24px_rgba(40,40,32,0.22)]">
              <ImageWithFallback
                src={heroImage}
                alt={`Sunlit corner table at ${settings?.displayName || BRAND_INFO.displayName}`}
                loading="eager"
                containerClassName="aspect-[3/4] w-full"
                className="hover:scale-[1.03]"
                fallbackLabel={settings?.displayName || BRAND_INFO.displayName}
              />
              <div
                className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#282820]/30 via-transparent to-transparent pointer-events-none"
                aria-hidden="true"
              />
            </div>

            <div className="mt-4 flex items-center justify-between text-[11px] tracking-[0.14em] uppercase text-[#79543C]">
              <span>House Hospitality</span>
              <span className="font-serif italic normal-case tracking-normal text-sm text-[#58554A]">
                Warmth in every cup
              </span>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
