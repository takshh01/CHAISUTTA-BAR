import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  Menu,
  Music,
  RotateCcw,
  Save,
  Send,
  Settings,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import {
  AdminStatePayload,
  CafeSettings,
  MediaAsset,
  MenuCategory,
  MusicTrack,
} from '../../types/menu';
import { MenuManagerSection } from './MenuManagerSection';
import { MusicManagerSection } from './MusicManagerSection';
import { ImageManagerSection } from './ImageManagerSection';
import { CafeSettingsSection } from './CafeSettingsSection';

type AdminTab = 'overview' | 'menu' | 'music' | 'images' | 'settings';

interface AdminDashboardProps {
  token: string;
  adminEmail: string;
  onLogout: () => void;
  onOpenCustomerMenu: () => void;
  onPublishedLive: () => void;
}

export function AdminDashboard({
  token,
  adminEmail,
  onLogout,
  onOpenCustomerMenu,
  onPublishedLive,
}: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [state, setState] = useState<AdminStatePayload | null>(null);
  const [draftCategories, setDraftCategories] = useState<MenuCategory[]>([]);
  const [draftSettings, setDraftSettings] = useState<CafeSettings | null>(null);
  const [draftTracks, setDraftTracks] = useState<MusicTrack[]>([]);
  const [mediaAssets, setMediaAssets] = useState<MediaAsset[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [feedback, setFeedback] = useState<{ msg: string; isError?: boolean } | null>(null);

  const authHeaders = useMemo(
    () => ({
      Authorization: `Bearer ${token}`,
    }),
    [token]
  );

  const notify = useCallback((msg: string, isError = false) => {
    setFeedback({ msg, isError });
    window.setTimeout(() => {
      setFeedback((prev) => (prev?.msg === msg ? null : prev));
    }, 3500);
  }, []);

  const applyServerState = useCallback((payload: AdminStatePayload, resetDirty = false) => {
    setState(payload);
    setDraftCategories(payload.categories);
    setDraftSettings(payload.settings);
    setDraftTracks(payload.musicTracks);
    setMediaAssets(payload.mediaAssets);
    if (resetDirty) setDirty(payload.hasDraftChanges);
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/admin/state', { headers: authHeaders })
      .then(async (res) => {
        if (res.status === 401 || res.status === 403) {
          onLogout();
          throw new Error('Session expired. Please sign in again.');
        }
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to load dashboard.');
        return data as AdminStatePayload;
      })
      .then((payload) => {
        if (!active) return;
        applyServerState(payload, true);
      })
      .catch((err) => {
        if (!active) return;
        notify(err instanceof Error ? err.message : 'Unable to load dashboard.', true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authHeaders, applyServerState, notify, onLogout]);

  const handleSaveDraft = async () => {
    if (!draftSettings) return;
    setSaving(true);
    try {
      const res = await fetch('/api/admin/state', {
        method: 'PUT',
        headers: { ...authHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          settings: draftSettings,
          categories: draftCategories,
          musicTracks: draftTracks,
        }),
      });
      if (res.status === 401) {
        onLogout();
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save changes.');
      applyServerState(data.state);
      setDirty(true);
      notify('Changes saved as draft. Click Publish Changes to update the live QR menu.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not save changes.', true);
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    if (!draftSettings) return;
    setPublishing(true);
    try {
      const res = await fetch('/api/admin/publish', {
        method: 'POST',
        headers: { ...authHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          settings: draftSettings,
          categories: draftCategories,
          musicTracks: draftTracks,
        }),
      });
      if (res.status === 401) {
        onLogout();
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to publish changes.');
      applyServerState(data.state);
      setDirty(false);
      onPublishedLive();
      notify(`Published live (v${data.publishedVersion}). Customers see updates immediately.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not publish changes.', true);
    } finally {
      setPublishing(false);
    }
  };

  const handleDiscard = async () => {
    try {
      const res = await fetch('/api/admin/discard', {
        method: 'POST',
        headers: authHeaders,
      });
      if (res.status === 401) {
        onLogout();
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to discard draft.');
      applyServerState(data.state);
      setDirty(false);
      notify('Draft changes discarded.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not discard draft.', true);
    }
  };

  const handleUploadImage = async (
    file: File,
    kind: 'image' | 'logo' | 'banner',
    title: string
  ): Promise<MediaAsset | null> => {
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('kind', kind);
      formData.append('title', title);
      const res = await fetch('/api/admin/upload/image', {
        method: 'POST',
        headers: authHeaders,
        body: formData,
      });
      if (res.status === 401) {
        onLogout();
        return null;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Image upload failed.');
      setMediaAssets(data.mediaAssets);
      notify(`Uploaded "${data.asset.title}".`);
      return data.asset as MediaAsset;
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Image upload failed.', true);
      return null;
    }
  };

  const handleUploadAudio = async (file: File, title: string, artist: string) => {
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('title', title);
      formData.append('artist', artist);
      const res = await fetch('/api/admin/upload/audio', {
        method: 'POST',
        headers: authHeaders,
        body: formData,
      });
      if (res.status === 401) {
        onLogout();
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Audio upload failed.');
      applyServerState(data.state);
      setDirty(true);
      notify(`Uploaded "${data.track.title}". Click Publish Changes to make it live.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Audio upload failed.', true);
    }
  };

  const handleReplaceAudio = async (trackId: string, file: File) => {
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch(
        `/api/admin/upload/audio/replace/${encodeURIComponent(trackId)}`,
        {
          method: 'POST',
          headers: authHeaders,
          body: formData,
        }
      );
      if (res.status === 401) {
        onLogout();
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not change song file.');
      applyServerState(data.state);
      setDirty(true);
      notify(`Replaced audio for "${data.track.title}". Click Publish Changes to go live.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not change song file.', true);
    }
  };

  const handleDeleteMedia = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/media/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: authHeaders,
      });
      if (res.status === 401) {
        onLogout();
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete media.');
      applyServerState(data.state);
      setDirty(true);
      notify('Media item deleted.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to delete media.', true);
    }
  };

  const stats = useMemo(() => {
    let totalItems = 0;
    let availableItems = 0;
    let soldOutItems = 0;

    for (const cat of draftCategories) {
      const list = cat.momoRows || cat.items || [];
      totalItems += list.length;
      for (const entry of list) {
        if (entry.available === false) soldOutItems += 1;
        else availableItems += 1;
      }
    }
    return {
      totalItems,
      totalCategories: draftCategories.length,
      availableItems,
      soldOutItems,
      musicCount: draftTracks.length,
      imageCount: mediaAssets.filter((m) => m.kind !== 'audio').length,
    };
  }, [draftCategories, draftTracks, mediaAssets]);

  const navItems: { id: AdminTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'menu', label: 'Menu Manager', icon: UtensilsCrossed },
    { id: 'music', label: 'Music Manager', icon: Music },
    { id: 'images', label: 'Image Manager', icon: ImageIcon },
    { id: 'settings', label: 'Café Settings', icon: Settings },
  ];

  if (loading || !draftSettings) {
    return (
      <div className="min-h-screen bg-[#F4EBDD] flex items-center justify-center text-[#174B36]">
        <p className="font-serif text-[26px]">Loading admin dashboard...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F4EBDD] text-[#282820] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-[256px] shrink-0 bg-[#174B36] text-[#F4EBDD] flex-col justify-between border-r border-[#113A29]">
        <div>
          <div className="px-6 py-6 border-b border-[#F4EBDD]/15">
            <p className="font-serif text-[24px] tracking-[0.04em] leading-none">
              {draftSettings.displayName}
            </p>
            <p className="mt-1.5 text-[11px] tracking-[0.16em] uppercase text-[#D8B987]">
              Admin Console
            </p>
          </div>

          <nav className="p-3 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 px-4 h-[44px] rounded-[2px] text-[13px] font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#F4EBDD] text-[#174B36]'
                      : 'text-[#F4EBDD]/85 hover:bg-[#113A29] hover:text-[#F4EBDD]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-[#F4EBDD]/15 space-y-2">
          <p className="px-2 text-[11px] text-[#F4EBDD]/70 truncate">{adminEmail}</p>
          <button
            type="button"
            onClick={onOpenCustomerMenu}
            className="w-full flex items-center gap-2.5 px-3 h-[40px] rounded-[2px] text-[13px] text-[#D8B987] hover:bg-[#113A29] cursor-pointer"
          >
            <ExternalLink className="w-4 h-4" />
            <span>View Live QR Menu</span>
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center gap-2.5 px-3 h-[40px] rounded-[2px] text-[13px] text-[#F4EBDD]/85 hover:bg-[#113A29] cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Mobile Nav Drawer */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#282820]/50 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        >
          <div
            className="w-[260px] h-full bg-[#174B36] text-[#F4EBDD] flex flex-col justify-between p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <div className="flex items-center justify-between pb-4 mb-3 border-b border-[#F4EBDD]/15">
                <span className="font-serif text-[22px]">{draftSettings.displayName}</span>
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  className="w-9 h-9 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        setMobileNavOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-4 h-[44px] rounded-[2px] text-[13px] font-medium cursor-pointer ${
                        active ? 'bg-[#F4EBDD] text-[#174B36]' : 'text-[#F4EBDD]/85'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
            <div className="space-y-2 border-t border-[#F4EBDD]/15 pt-4">
              <button
                type="button"
                onClick={onOpenCustomerMenu}
                className="w-full flex items-center gap-2.5 px-3 h-[40px] text-[13px] text-[#D8B987] cursor-pointer"
              >
                <ExternalLink className="w-4 h-4" />
                <span>View Live QR Menu</span>
              </button>
              <button
                type="button"
                onClick={onLogout}
                className="w-full flex items-center gap-2.5 px-3 h-[40px] text-[13px] text-[#F4EBDD]/85 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Logout</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Sticky Top Action Bar */}
        <header className="sticky top-0 z-30 bg-[#F9F4EB]/95 backdrop-blur-md border-b border-[#DDD0BC] px-4 sm:px-8 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden w-10 h-10 flex items-center justify-center border border-[#DDD0BC] rounded-[2px] text-[#174B36] cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <p className="text-[12px] font-medium text-[#174B36]">
                {dirty ? 'Unpublished draft changes' : `Live Menu · Version ${state?.publishedVersion ?? 1}`}
              </p>
              <p className="text-[11px] text-[#58554A]">
                {state?.supabaseConfigured
                  ? 'Connected to Supabase Cloud'
                  : 'Local server storage (Supabase optional)'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {dirty && (
              <button
                type="button"
                onClick={handleDiscard}
                className="inline-flex items-center gap-1.5 h-[40px] px-3 border border-[#DDD0BC] text-[12px] font-medium text-[#58554A] rounded-[2px] hover:border-[#79543C] cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Discard</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleSaveDraft}
              disabled={saving}
              className="inline-flex items-center gap-1.5 h-[40px] px-4 border border-[#174B36] text-[#174B36] text-[12px] font-medium rounded-[2px] hover:bg-[#ECE0CE] cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving...' : 'Save Changes'}</span>
            </button>
            <button
              type="button"
              onClick={handlePublish}
              disabled={publishing}
              className="inline-flex items-center gap-1.5 h-[40px] px-4 bg-[#174B36] text-[#F4EBDD] text-[12px] font-medium rounded-[2px] hover:bg-[#113A29] cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{publishing ? 'Publishing...' : 'Publish Changes'}</span>
            </button>
          </div>
        </header>

        {/* Feedback Banner */}
        {feedback && (
          <div className="px-4 sm:px-8 pt-4">
            <div
              role="status"
              className={`px-4 py-3 text-[13px] rounded-[2px] border flex items-center gap-2 ${
                feedback.isError
                  ? 'bg-[#F6E6E2] border-[#D9B4AA] text-[#6E2A20]'
                  : 'bg-[#E8EFE6] border-[#A5AD7B] text-[#174B36]'
              }`}
            >
              {!feedback.isError && <CheckCircle2 className="w-4 h-4 shrink-0" />}
              <span>{feedback.msg}</span>
            </div>
          </div>
        )}

        {/* Active Tab Workspace */}
        <main className="flex-1 px-4 sm:px-8 py-8 max-w-[1280px] w-full">
          {activeTab === 'overview' && (
            <div className="space-y-8">
              <div>
                <h1 className="font-serif text-[34px] text-[#174B36] font-medium leading-tight">
                  Dashboard Overview
                </h1>
                <p className="text-[14px] text-[#58554A] mt-1">
                  Manage your live QR menu, pricing, recipes, background music, and café details without redeploying.
                </p>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-5 bg-[#F9F4EB] border border-[#DDD0BC] rounded-[2px]">
                  <p className="text-[11px] uppercase tracking-[0.14em] text-[#79543C]">
                    Total Menu Items
                  </p>
                  <p className="mt-2 font-serif text-[36px] text-[#174B36] tabular-nums leading-none">
                    {stats.totalItems}
                  </p>
                </div>
                <div className="p-5 bg-[#F9F4EB] border border-[#DDD0BC] rounded-[2px]">
                  <p className="text-[11px] uppercase tracking-[0.14em] text-[#79543C]">
                    Categories
                  </p>
                  <p className="mt-2 font-serif text-[36px] text-[#174B36] tabular-nums leading-none">
                    {stats.totalCategories}
                  </p>
                </div>
                <div className="p-5 bg-[#F9F4EB] border border-[#DDD0BC] rounded-[2px]">
                  <p className="text-[11px] uppercase tracking-[0.14em] text-[#79543C]">
                    Available
                  </p>
                  <p className="mt-2 font-serif text-[36px] text-[#174B36] tabular-nums leading-none">
                    {stats.availableItems}
                  </p>
                </div>
                <div className="p-5 bg-[#F9F4EB] border border-[#DDD0BC] rounded-[2px]">
                  <p className="text-[11px] uppercase tracking-[0.14em] text-[#79543C]">
                    Sold Out
                  </p>
                  <p className="mt-2 font-serif text-[36px] text-[#79543C] tabular-nums leading-none">
                    {stats.soldOutItems}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="p-6 bg-[#F9F4EB] border border-[#DDD0BC] rounded-[2px] space-y-4">
                  <h2 className="font-serif text-[24px] text-[#174B36]">Quick Actions</h2>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setActiveTab('menu')}
                      className="min-h-[44px] px-4 border border-[#174B36] text-[#174B36] text-[13px] font-medium rounded-[2px] hover:bg-[#174B36] hover:text-[#F4EBDD] transition-colors cursor-pointer"
                    >
                      Edit Menu Items
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('music')}
                      className="min-h-[44px] px-4 border border-[#174B36] text-[#174B36] text-[13px] font-medium rounded-[2px] hover:bg-[#174B36] hover:text-[#F4EBDD] transition-colors cursor-pointer"
                    >
                      Manage Music ({stats.musicCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('images')}
                      className="min-h-[44px] px-4 border border-[#174B36] text-[#174B36] text-[13px] font-medium rounded-[2px] hover:bg-[#174B36] hover:text-[#F4EBDD] transition-colors cursor-pointer"
                    >
                      Upload Photos ({stats.imageCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('settings')}
                      className="min-h-[44px] px-4 border border-[#174B36] text-[#174B36] text-[13px] font-medium rounded-[2px] hover:bg-[#174B36] hover:text-[#F4EBDD] transition-colors cursor-pointer"
                    >
                      Café Settings
                    </button>
                  </div>
                </div>

                <div className="p-6 bg-[#ECE0CE]/70 border border-[#D8B987]/80 rounded-[2px] space-y-2.5">
                  <h2 className="font-serif text-[24px] text-[#174B36]">
                    Cloud Storage &amp; Sync
                  </h2>
                  {state?.supabaseConfigured ? (
                    <p className="text-[14px] leading-[1.65] text-[#282820]">
                      Supabase PostgreSQL, Auth, and Storage buckets are active. Every published update syncs live across open QR menus.
                    </p>
                  ) : (
                    <div className="text-[13px] leading-[1.65] text-[#58554A] space-y-1.5">
                      <p className="text-[#282820] font-medium">
                        Currently running on persistent server storage.
                      </p>
                      <p>
                        To connect Supabase Cloud (PostgreSQL + RLS + Cloud Storage), run{' '}
                        <code className="text-[12px] bg-[#F4EBDD] px-1.5 py-0.5 border border-[#DDD0BC]">
                          supabase/schema.sql
                        </code>{' '}
                        in your Supabase SQL Editor and add <code className="text-[12px]">SUPABASE_URL</code>,{' '}
                        <code className="text-[12px]">SUPABASE_ANON_KEY</code>, and{' '}
                        <code className="text-[12px]">SUPABASE_SERVICE_ROLE_KEY</code> in Settings → Secrets.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'menu' && (
            <MenuManagerSection
              categories={draftCategories}
              mediaAssets={mediaAssets}
              onChangeCategories={(next) => {
                setDraftCategories(next);
                setDirty(true);
              }}
              onUploadImage={handleUploadImage}
              onNotify={notify}
            />
          )}

          {activeTab === 'music' && (
            <MusicManagerSection
              tracks={draftTracks}
              settings={draftSettings}
              onChangeTracks={(next) => {
                setDraftTracks(next);
                setDirty(true);
              }}
              onChangeSettings={(next) => {
                setDraftSettings(next);
                setDirty(true);
              }}
              onUploadAudio={handleUploadAudio}
              onReplaceAudio={handleReplaceAudio}
              onDeleteMedia={handleDeleteMedia}
            />
          )}

          {activeTab === 'images' && (
            <ImageManagerSection
              mediaAssets={mediaAssets}
              settings={draftSettings}
              onChangeSettings={(next) => {
                setDraftSettings(next);
                setDirty(true);
              }}
              onUploadImage={handleUploadImage}
              onDeleteMedia={handleDeleteMedia}
              onNotify={notify}
            />
          )}

          {activeTab === 'settings' && (
            <CafeSettingsSection
              settings={draftSettings}
              mediaAssets={mediaAssets}
              onChangeSettings={(next) => {
                setDraftSettings(next);
                setDirty(true);
              }}
              onUploadImage={handleUploadImage}
            />
          )}
        </main>
      </div>
    </div>
  );
}
