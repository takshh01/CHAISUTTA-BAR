import { useRef, useState } from 'react';
import { Copy, Trash2, Upload, X } from 'lucide-react';
import { CafeSettings, MediaAsset } from '../../types/menu';
import { ImageWithFallback } from '../ImageWithFallback';

interface ImageManagerSectionProps {
  mediaAssets: MediaAsset[];
  settings: CafeSettings;
  onChangeSettings: (next: CafeSettings) => void;
  onUploadImage: (
    file: File,
    kind: 'image' | 'logo' | 'banner',
    title: string
  ) => Promise<MediaAsset | null>;
  onDeleteMedia: (id: string) => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function ImageManagerSection({
  mediaAssets,
  settings,
  onChangeSettings,
  onUploadImage,
  onDeleteMedia,
  onNotify,
}: ImageManagerSectionProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [filter, setFilter] = useState<'all' | 'image' | 'logo' | 'banner'>('all');
  const [uploadKind, setUploadKind] = useState<'image' | 'logo' | 'banner'>('image');
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploading, setUploading] = useState(false);
  const [previewAsset, setPreviewAsset] = useState<MediaAsset | null>(null);

  const images = mediaAssets
    .filter((a) => a.kind !== 'audio')
    .filter((a) => filter === 'all' || a.kind === filter);

  const handleUpload = async (file: File) => {
    setUploading(true);
    const title = uploadTitle.trim() || file.name.replace(/\.[^/.]+$/, '');
    await onUploadImage(file, uploadKind, title);
    setUploadTitle('');
    setUploading(false);
    if (inputRef.current) inputRef.current.value = '';
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-serif text-[30px] text-[#174B36] font-medium leading-tight">
          Image Manager
        </h2>
        <p className="text-[14px] text-[#58554A] mt-1">
          Upload and preview food photography, logos, and homepage banners.
        </p>
      </div>

      {/* Upload Bar */}
      <div className="bg-[#F9F4EB] border border-[#DDD0BC] rounded-[2px] p-5 sm:p-6">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
          <div className="sm:col-span-2">
            <label className="block text-[11px] uppercase tracking-[0.14em] text-[#79543C] font-medium mb-1">
              Image Title
            </label>
            <input
              type="text"
              value={uploadTitle}
              onChange={(e) => setUploadTitle(e.target.value)}
              placeholder="e.g. Pesto Pasta Overhead"
              className="w-full h-[42px] px-3 bg-[#F4EBDD] border border-[#DDD0BC] rounded-[2px] text-[14px]"
            />
          </div>
          <div>
            <label className="block text-[11px] uppercase tracking-[0.14em] text-[#79543C] font-medium mb-1">
              Usage
            </label>
            <select
              value={uploadKind}
              onChange={(e) =>
                setUploadKind(e.target.value as 'image' | 'logo' | 'banner')
              }
              className="w-full h-[42px] px-3 bg-[#F4EBDD] border border-[#DDD0BC] rounded-[2px] text-[14px]"
            >
              <option value="image">Food Image</option>
              <option value="logo">Café Logo</option>
              <option value="banner">Homepage Banner</option>
            </select>
          </div>
          <div>
            <input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleUpload(file);
              }}
            />
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={uploading}
              className="w-full h-[42px] inline-flex items-center justify-center gap-2 bg-[#174B36] text-[#F4EBDD] text-[13px] font-medium rounded-[2px] hover:bg-[#113A29] transition-colors cursor-pointer disabled:opacity-60"
            >
              <Upload className="w-4 h-4" />
              <span>{uploading ? 'Uploading...' : 'Upload Image'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        {(['all', 'image', 'logo', 'banner'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={`px-4 h-[38px] text-[13px] font-medium border rounded-[2px] capitalize cursor-pointer ${
              filter === tab
                ? 'bg-[#174B36] text-[#F4EBDD] border-[#174B36]'
                : 'bg-transparent border-[#DDD0BC] text-[#58554A] hover:border-[#174B36]'
            }`}
          >
            {tab === 'image' ? 'Food Images' : tab}
          </button>
        ))}
      </div>

      {/* Gallery Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {images.map((asset) => (
          <div
            key={asset.id}
            className="bg-[#F9F4EB] border border-[#DDD0BC] rounded-[2px] overflow-hidden flex flex-col"
          >
            <button
              type="button"
              onClick={() => setPreviewAsset(asset)}
              className="w-full cursor-pointer text-left"
            >
              <ImageWithFallback
                src={asset.url}
                alt={asset.title}
                containerClassName="aspect-[4/3] w-full"
              />
            </button>
            <div className="p-4 flex-1 flex flex-col justify-between gap-3">
              <div>
                <p className="text-[11px] uppercase tracking-[0.14em] text-[#79543C]">
                  {asset.kind}
                </p>
                <p className="font-medium text-[15px] text-[#174B36] truncate mt-0.5">
                  {asset.title}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#DDD0BC]">
                <button
                  type="button"
                  onClick={() => {
                    onChangeSettings({ ...settings, bannerImageUrl: asset.url });
                    onNotify(`Assigned "${asset.title}" as homepage banner.`);
                  }}
                  className="text-[11px] font-medium text-[#174B36] hover:underline cursor-pointer"
                >
                  Use as Banner
                </button>
                <span className="text-[#C8B8A0]">·</span>
                <button
                  type="button"
                  onClick={() => {
                    onChangeSettings({ ...settings, logoUrl: asset.url });
                    onNotify(`Assigned "${asset.title}" as café logo.`);
                  }}
                  className="text-[11px] font-medium text-[#174B36] hover:underline cursor-pointer"
                >
                  Use as Logo
                </button>
                <div className="ml-auto flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(asset.url).catch(() => {});
                      onNotify('Image URL copied.');
                    }}
                    aria-label="Copy image URL"
                    className="w-8 h-8 flex items-center justify-center text-[#58554A] hover:text-[#174B36] cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  {asset.storagePath && (
                    <button
                      type="button"
                      onClick={() => void onDeleteMedia(asset.id)}
                      aria-label={`Delete ${asset.title}`}
                      className="w-8 h-8 flex items-center justify-center text-[#79543C] hover:text-[#6E2A20] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Preview Lightbox */}
      {previewAsset && (
        <div
          className="fixed inset-0 z-50 bg-[#282820]/70 flex items-center justify-center p-4"
          onClick={() => setPreviewAsset(null)}
        >
          <div
            className="max-w-[780px] w-full bg-[#F4EBDD] border border-[#DDD0BC] rounded-[4px] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3 flex items-center justify-between border-b border-[#DDD0BC]">
              <p className="font-serif text-[22px] text-[#174B36]">{previewAsset.title}</p>
              <button
                type="button"
                onClick={() => setPreviewAsset(null)}
                className="w-9 h-9 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4">
              <ImageWithFallback
                src={previewAsset.url}
                alt={previewAsset.title}
                containerClassName="w-full max-h-[70svh] aspect-[4/3] rounded-[2px]"
                className="object-contain bg-[#ECE0CE]"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
