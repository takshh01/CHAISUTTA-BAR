import { useEffect } from 'react';
import { X, MapPin, Phone, Mail, Clock, ExternalLink } from 'lucide-react';
import { CafeSettings } from '../types/menu';

interface CafeInfoModalProps {
  mode: 'about' | 'contact' | null;
  settings: CafeSettings;
  onClose: () => void;
}

export function CafeInfoModal({ mode, settings, onClose }: CafeInfoModalProps) {
  useEffect(() => {
    if (!mode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [mode, onClose]);

  if (!mode) return null;

  const hasSocial =
    Boolean(settings.socialInstagram) ||
    Boolean(settings.socialFacebook) ||
    Boolean(settings.socialWhatsapp);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#282820]/50 backdrop-blur-[2px] p-4 sm:p-6 animate-fade-in-soft"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'about' ? 'About Us' : 'Contact Us'}
      onClick={onClose}
    >
      <div
        className="w-full max-w-[520px] bg-[#F4EBDD] text-[#282820] border border-[#DDD0BC] rounded-[4px] shadow-[0_28px_80px_-20px_rgba(40,40,32,0.35)] overflow-hidden animate-slide-up-sheet"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-5 flex items-center justify-between border-b border-[#DDD0BC]">
          <div>
            <p className="text-[11px] tracking-[0.18em] uppercase text-[#79543C] font-medium">
              {settings.displayName}
            </p>
            <h2 className="mt-1 font-serif text-[30px] leading-none text-[#174B36] font-medium">
              {mode === 'about' ? 'About Us' : 'Contact Us'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center text-[#58554A] hover:text-[#174B36] cursor-pointer"
          >
            <X className="w-5 h-5 stroke-[1.6]" />
          </button>
        </div>

        <div className="px-6 py-6 space-y-5">
          {mode === 'about' ? (
            <>
              <p className="text-[12px] tracking-[0.18em] uppercase text-[#79543C]">
                {settings.tagline}
              </p>
              <p className="text-[15px] leading-[1.75] text-[#58554A] whitespace-pre-line">
                {settings.aboutText}
              </p>
              <div className="pt-4 border-t border-[#DDD0BC] text-[13px] text-[#58554A] space-y-1.5">
                <p className="font-medium text-[#174B36]">{settings.hours}</p>
                <p>{settings.kitchenNote}</p>
              </div>
            </>
          ) : (
            <>
              <div className="space-y-4 text-[14px]">
                {settings.address && (
                  <div className="flex items-start gap-3">
                    <MapPin className="w-4 h-4 text-[#174B36] mt-0.5 shrink-0" />
                    <div>
                      <p className="text-[11px] tracking-[0.14em] uppercase text-[#79543C] font-medium">
                        Address
                      </p>
                      <p className="mt-0.5 text-[#282820] leading-relaxed">
                        {settings.address}
                      </p>
                    </div>
                  </div>
                )}

                {settings.phone && (
                  <div className="flex items-start gap-3">
                    <Phone className="w-4 h-4 text-[#174B36] mt-0.5 shrink-0" />
                    <div>
                      <p className="text-[11px] tracking-[0.14em] uppercase text-[#79543C] font-medium">
                        Phone
                      </p>
                      <a
                        href={`tel:${settings.phone.replace(/[^+\d]/g, '')}`}
                        className="mt-0.5 inline-block text-[#282820] hover:text-[#174B36] tabular-nums"
                      >
                        {settings.phone}
                      </a>
                    </div>
                  </div>
                )}

                {settings.email && (
                  <div className="flex items-start gap-3">
                    <Mail className="w-4 h-4 text-[#174B36] mt-0.5 shrink-0" />
                    <div>
                      <p className="text-[11px] tracking-[0.14em] uppercase text-[#79543C] font-medium">
                        Email
                      </p>
                      <a
                        href={`mailto:${settings.email}`}
                        className="mt-0.5 inline-block text-[#282820] hover:text-[#174B36] break-all"
                      >
                        {settings.email}
                      </a>
                    </div>
                  </div>
                )}

                <div className="flex items-start gap-3">
                  <Clock className="w-4 h-4 text-[#174B36] mt-0.5 shrink-0" />
                  <div>
                    <p className="text-[11px] tracking-[0.14em] uppercase text-[#79543C] font-medium">
                      Hours
                    </p>
                    <p className="mt-0.5 text-[#282820]">{settings.hours}</p>
                  </div>
                </div>
              </div>

              {hasSocial && (
                <div className="pt-4 border-t border-[#DDD0BC] flex flex-wrap gap-4 text-[13px] font-medium">
                  {settings.socialInstagram && (
                    <a
                      href={settings.socialInstagram}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-[#174B36] border-b border-[#D8B987] pb-0.5 hover:border-[#174B36]"
                    >
                      <span>Instagram</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                  {settings.socialFacebook && (
                    <a
                      href={settings.socialFacebook}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-[#174B36] border-b border-[#D8B987] pb-0.5 hover:border-[#174B36]"
                    >
                      <span>Facebook</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                  {settings.socialWhatsapp && (
                    <a
                      href={settings.socialWhatsapp}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-[#174B36] border-b border-[#D8B987] pb-0.5 hover:border-[#174B36]"
                    >
                      <span>WhatsApp</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
