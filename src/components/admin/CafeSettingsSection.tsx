import { useRef, useState } from 'react';
import { ImagePlus } from 'lucide-react';
import { CafeSettings, MediaAsset } from '../../types/menu';
import { ImageWithFallback } from '../ImageWithFallback';

interface CafeSettingsSectionProps {
  settings: CafeSettings;
  mediaAssets: MediaAsset[];
  onChangeSettings: (next: CafeSettings) => void;
  onUploadImage: (
    file: File,
    kind: 'logo' | 'banner',
    title: string
  ) => Promise<MediaAsset | null>;
}

export function CafeSettingsSection({
  settings,
  mediaAssets,
  onChangeSettings,
  onUploadImage,
}: CafeSettingsSectionProps) {
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const bannerInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState<'logo' | 'banner' | null>(null);

  const images = mediaAssets.filter((a) => a.kind !== 'audio');

  const update = <K extends keyof CafeSettings>(key: K, value: CafeSettings[K]) => {
    onChangeSettings({ ...settings, [key]: value });
  };

  const handleUpload = async (file: File, kind: 'logo' | 'banner') => {
    setUploading(kind);
    const asset = await onUploadImage(file, kind, `${settings.displayName} ${kind}`);
    setUploading(null);
    if (asset) {
      update(kind === 'logo' ? 'logoUrl' : 'bannerImageUrl', asset.url);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-serif text-[30px] text-[#174B36] font-medium leading-tight">
          Café Settings
        </h2>
        <p className="text-[14px] text-[#58554A] mt-1">
          Update branding, contact details, hours, homepage banner, and announcements.
        </p>
      </div>

      {/* Brand Identity */}
      <div className="bg-[#F9F4EB] border border-[#DDD0BC] rounded-[2px] p-5 sm:p-6 space-y-5">
        <h3 className="font-serif text-[22px] text-[#174B36]">Brand Identity</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[11px] uppercase tracking-[0.14em] text-[#79543C] font-medium mb-1">
              Hero Brand Name (Uppercase)
            </label>
            <input
              type="text"
              value={settings.cafeName}
              onChange={(e) => update('cafeName', e.target.value)}
              className="w-full h-[42px] px-3 bg-[#F4EBDD] border border-[#DDD0BC] rounded-[2px] text-[14px]"
            />
          </div>
          <div>
            <label className="block text-[11px] uppercase tracking-[0.14em] text-[#79543C] font-medium mb-1">
              Header Display Name
            </label>
            <input
              type="text"
              value={settings.displayName}
              onChange={(e) => update('displayName', e.target.value)}
              className="w-full h-[42px] px-3 bg-[#F4EBDD] border border-[#DDD0BC] rounded-[2px] text-[14px]"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] uppercase tracking-[0.14em] text-[#79543C] font-medium mb-1">
            Tagline
          </label>
          <input
            type="text"
            value={settings.tagline}
            onChange={(e) => update('tagline', e.target.value)}
            className="w-full h-[42px] px-3 bg-[#F4EBDD] border border-[#DDD0BC] rounded-[2px] text-[14px]"
          />
        </div>

        <div>
          <label className="block text-[11px] uppercase tracking-[0.14em] text-[#79543C] font-medium mb-2">
            Logo (Optional)
          </label>
          <div className="flex flex-wrap items-center gap-3">
            {settings.logoUrl && (
              <ImageWithFallback
                src={settings.logoUrl}
                alt="Café logo preview"
                containerClassName="w-12 h-12 rounded-[2px] border border-[#DDD0BC]"
                className="object-contain bg-white"
              />
            )}
            <input
              ref={logoInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleUpload(file, 'logo');
              }}
            />
            <button
              type="button"
              onClick={() => logoInputRef.current?.click()}
              disabled={uploading === 'logo'}
              className="inline-flex items-center gap-2 h-[40px] px-4 border border-[#174B36] text-[#174B36] text-[12px] font-medium rounded-[2px] cursor-pointer"
            >
              <ImagePlus className="w-4 h-4" />
              <span>{uploading === 'logo' ? 'Uploading...' : 'Upload Logo'}</span>
            </button>
            {settings.logoUrl && (
              <button
                type="button"
                onClick={() => update('logoUrl', '')}
                className="text-[12px] text-[#79543C] underline underline-offset-4 cursor-pointer"
              >
                Remove logo
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Contact & Hours */}
      <div className="bg-[#F9F4EB] border border-[#DDD0BC] rounded-[2px] p-5 sm:p-6 space-y-4">
        <h3 className="font-serif text-[22px] text-[#174B36]">Contact, Hours &amp; About Us</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[11px] uppercase tracking-[0.14em] text-[#79543C] font-medium mb-1">
              Phone Number
            </label>
            <input
              type="text"
              value={settings.phone}
              onChange={(e) => update('phone', e.target.value)}
              className="w-full h-[42px] px-3 bg-[#F4EBDD] border border-[#DDD0BC] rounded-[2px] text-[14px]"
            />
          </div>
          <div>
            <label className="block text-[11px] uppercase tracking-[0.14em] text-[#79543C] font-medium mb-1">
              Public Email
            </label>
            <input
              type="email"
              value={settings.email}
              onChange={(e) => update('email', e.target.value)}
              className="w-full h-[42px] px-3 bg-[#F4EBDD] border border-[#DDD0BC] rounded-[2px] text-[14px]"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] uppercase tracking-[0.14em] text-[#79543C] font-medium mb-1">
            Opening &amp; Closing Hours
          </label>
          <input
            type="text"
            value={settings.hours}
            onChange={(e) => update('hours', e.target.value)}
            className="w-full h-[42px] px-3 bg-[#F4EBDD] border border-[#DDD0BC] rounded-[2px] text-[14px]"
          />
        </div>

        <div>
          <label className="block text-[11px] uppercase tracking-[0.14em] text-[#79543C] font-medium mb-1">
            Address
          </label>
          <textarea
            rows={2}
            value={settings.address}
            onChange={(e) => update('address', e.target.value)}
            className="w-full px-3 py-2 bg-[#F4EBDD] border border-[#DDD0BC] rounded-[2px] text-[14px]"
          />
        </div>

        <div>
          <label className="block text-[11px] uppercase tracking-[0.14em] text-[#79543C] font-medium mb-1">
            About Us Story
          </label>
          <textarea
            rows={3}
            value={settings.aboutText}
            onChange={(e) => update('aboutText', e.target.value)}
            className="w-full px-3 py-2 bg-[#F4EBDD] border border-[#DDD0BC] rounded-[2px] text-[14px]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
          <div>
            <label className="block text-[11px] uppercase tracking-[0.14em] text-[#79543C] font-medium mb-1">
              Instagram URL
            </label>
            <input
              type="url"
              value={settings.socialInstagram}
              onChange={(e) => update('socialInstagram', e.target.value)}
              placeholder="https://instagram.com/..."
              className="w-full h-[42px] px-3 bg-[#F4EBDD] border border-[#DDD0BC] rounded-[2px] text-[14px]"
            />
          </div>
          <div>
            <label className="block text-[11px] uppercase tracking-[0.14em] text-[#79543C] font-medium mb-1">
              Facebook URL
            </label>
            <input
              type="url"
              value={settings.socialFacebook}
              onChange={(e) => update('socialFacebook', e.target.value)}
              placeholder="https://facebook.com/..."
              className="w-full h-[42px] px-3 bg-[#F4EBDD] border border-[#DDD0BC] rounded-[2px] text-[14px]"
            />
          </div>
          <div>
            <label className="block text-[11px] uppercase tracking-[0.14em] text-[#79543C] font-medium mb-1">
              WhatsApp URL
            </label>
            <input
              type="url"
              value={settings.socialWhatsapp}
              onChange={(e) => update('socialWhatsapp', e.target.value)}
              placeholder="https://wa.me/..."
              className="w-full h-[42px] px-3 bg-[#F4EBDD] border border-[#DDD0BC] rounded-[2px] text-[14px]"
            />
          </div>
        </div>
      </div>

      {/* Homepage Banner & Special Announcements */}
      <div className="bg-[#F9F4EB] border border-[#DDD0BC] rounded-[2px] p-5 sm:p-6 space-y-5">
        <h3 className="font-serif text-[22px] text-[#174B36]">
          Homepage Banner &amp; Special Announcements
        </h3>

        <label className="flex items-center gap-2.5 text-[14px] font-medium text-[#174B36] cursor-pointer">
          <input
            type="checkbox"
            checked={settings.announcementEnabled}
            onChange={(e) => update('announcementEnabled', e.target.checked)}
          />
          <span>Show Announcement / Special Offer Strip</span>
        </label>
        <input
          type="text"
          value={settings.announcementText}
          onChange={(e) => update('announcementText', e.target.value)}
          placeholder="e.g. Weekend Pairing: Any Kulhad Maggi + Cardamom Lassi at ₹249"
          className="w-full h-[42px] px-3 bg-[#F4EBDD] border border-[#DDD0BC] rounded-[2px] text-[14px]"
        />

        <div className="pt-4 border-t border-[#DDD0BC] space-y-4">
          <label className="flex items-center gap-2.5 text-[14px] font-medium text-[#174B36] cursor-pointer">
            <input
              type="checkbox"
              checked={settings.bannerEnabled}
              onChange={(e) => update('bannerEnabled', e.target.checked)}
            />
            <span>Show Featured Banner on Menu Page</span>
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              type="text"
              value={settings.bannerTitle}
              onChange={(e) => update('bannerTitle', e.target.value)}
              placeholder="Banner headline"
              className="w-full h-[42px] px-3 bg-[#F4EBDD] border border-[#DDD0BC] rounded-[2px] text-[14px]"
            />
            <input
              type="text"
              value={settings.bannerSubtitle}
              onChange={(e) => update('bannerSubtitle', e.target.value)}
              placeholder="Banner subtitle"
              className="w-full h-[42px] px-3 bg-[#F4EBDD] border border-[#DDD0BC] rounded-[2px] text-[14px]"
            />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {settings.bannerImageUrl && (
              <ImageWithFallback
                src={settings.bannerImageUrl}
                alt="Banner preview"
                containerClassName="w-28 h-16 rounded-[2px]"
              />
            )}
            <input
              ref={bannerInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleUpload(file, 'banner');
              }}
            />
            <button
              type="button"
              onClick={() => bannerInputRef.current?.click()}
              disabled={uploading === 'banner'}
              className="inline-flex items-center gap-2 h-[40px] px-4 border border-[#174B36] text-[#174B36] text-[12px] font-medium rounded-[2px] cursor-pointer"
            >
              <ImagePlus className="w-4 h-4" />
              <span>{uploading === 'banner' ? 'Uploading...' : 'Upload Banner Image'}</span>
            </button>
            <select
              value={settings.bannerImageUrl}
              onChange={(e) => update('bannerImageUrl', e.target.value)}
              className="h-[40px] px-3 text-[12px] bg-[#F4EBDD] border border-[#DDD0BC] rounded-[2px]"
            >
              {images.map((img) => (
                <option key={img.id} value={img.url}>
                  {img.title}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
    </div>
  );
}
