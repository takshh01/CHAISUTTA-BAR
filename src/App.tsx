import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  X,
  Plus,
  Heart,
  SlidersHorizontal,
  ShoppingBag,
  ArrowUp,
} from 'lucide-react';
import {
  BRAND_INFO,
  CAFE_IMAGES,
  GROUP_FILTERS,
  MENU_CATEGORIES,
  SIGNATURE_SHOWCASE,
  TABLE_OPTIONS,
  formatRupees,
} from './data/menuData';
import {
  AddOnOption,
  CafeSettings,
  CartEntry,
  CategoryGroup,
  ConfirmedOrder,
  MenuCategory,
  MenuItem,
  MomoRow,
  MusicTrack,
  PublicMenuPayload,
} from './types/menu';
import { WelcomeScreen } from './components/WelcomeScreen';
import { Header } from './components/Header';
import { MomoMatrix } from './components/MomoMatrix';
import { ImageWithFallback } from './components/ImageWithFallback';
import { DetailTarget, ItemDetailModal } from './components/ItemDetailModal';
import { OrderTrayDrawer } from './components/OrderTrayDrawer';
import { CafeInfoModal } from './components/CafeInfoModal';
import { CustomerMusicPlayer } from './components/CustomerMusicPlayer';
import { AdminLoginView } from './components/AdminLoginView';
import { AdminDashboard } from './components/admin/AdminDashboard';

const STORAGE_KEYS = {
  tray: 'csb_table_tray_v1',
  favorites: 'csb_favorites_v1',
  table: 'csb_table_number_v1',
  lastOrder: 'csb_last_order_v1',
};

const DEFAULT_SETTINGS: CafeSettings = {
  cafeName: BRAND_INFO.name,
  displayName: BRAND_INFO.displayName,
  tagline: BRAND_INFO.tagline,
  logoUrl: '',
  address: 'Visit our flagship café lounge for fresh pours & warm hospitality.',
  phone: '+91 98765 43210',
  email: 'chawariyatakshh@gmail.com',
  hours: BRAND_INFO.hours,
  kitchenNote: BRAND_INFO.kitchenNote,
  socialInstagram: '',
  socialFacebook: '',
  socialWhatsapp: '',
  bannerEnabled: false,
  bannerTitle: 'Evenings made warmer',
  bannerSubtitle: 'Try our signature clay-cup kulhad classics paired with chilled cardamom lassi.',
  bannerImageUrl: CAFE_IMAGES.heroTable,
  announcementEnabled: false,
  announcementText: '',
  aboutText:
    'Chai Sutta Bar brings together the unhurried charm of a European café and the comforting warmth of contemporary Indian hospitality. Every kulhad pour, crisp plate, and lingering evening is crafted to turn simple gatherings into beautiful moments.',
  musicEnabled: true,
  defaultTrackId: null,
  publishedVersion: 1,
  updatedAt: '',
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [view, setView] = useState<'welcome' | 'menu' | 'admin-login' | 'admin-dashboard'>('welcome');

  // Admin session token held strictly in JS memory (never stored in localStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminEmail, setAdminEmail] = useState<string>('');

  // Live published menu data from server/Supabase
  const [liveCategories, setLiveCategories] = useState<MenuCategory[]>(MENU_CATEGORIES);
  const [liveSettings, setLiveSettings] = useState<CafeSettings>(DEFAULT_SETTINGS);
  const [liveMusicTracks, setLiveMusicTracks] = useState<MusicTrack[]>([]);

  const [tray, setTray] = useState<CartEntry[]>(() =>
    readStorage<CartEntry[]>(STORAGE_KEYS.tray, [])
  );
  const [favorites, setFavorites] = useState<string[]>(() =>
    readStorage<string[]>(STORAGE_KEYS.favorites, [])
  );
  const [tableNumber, setTableNumber] = useState<string>(() =>
    readStorage<string>(STORAGE_KEYS.table, TABLE_OPTIONS[0])
  );
  const [confirmedOrder, setConfirmedOrder] = useState<ConfirmedOrder | null>(
    () => readStorage<ConfirmedOrder | null>(STORAGE_KEYS.lastOrder, null)
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [activeGroup, setActiveGroup] = useState<'all' | CategoryGroup>('all');
  const [isSavedView, setIsSavedView] = useState(false);
  const [activeCategoryId, setActiveCategoryId] = useState<string>('bruschetta');
  const [detailTarget, setDetailTarget] = useState<DetailTarget | null>(null);
  const [isTrayOpen, setIsTrayOpen] = useState(false);
  const [infoModal, setInfoModal] = useState<'about' | 'contact' | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [showBackToTop, setShowBackToTop] = useState(false);

  const toastTimerRef = useRef<number | null>(null);
  const categoryBarRef = useRef<HTMLDivElement | null>(null);

  const fetchLiveMenu = useCallback(async () => {
    try {
      const res = await fetch('/api/menu', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as PublicMenuPayload;
      if (Array.isArray(data.categories) && data.categories.length > 0) {
        setLiveCategories(data.categories);
      }
      if (data.settings) {
        setLiveSettings(data.settings);
      }
      if (Array.isArray(data.musicTracks)) {
        setLiveMusicTracks(data.musicTracks);
      }
    } catch {
      // Keep bundled menu visible if backend is momentarily unreachable
    }
  }, []);

  useEffect(() => {
    void fetchLiveMenu();

    let source: EventSource | null = null;
    try {
      source = new EventSource('/api/menu/stream');
      source.addEventListener('menu-updated', () => {
        void fetchLiveMenu();
      });
    } catch {
      // Graceful fallback if SSE unsupported
    }

    const onFocus = () => {
      void fetchLiveMenu();
    };
    window.addEventListener('focus', onFocus);

    return () => {
      source?.close();
      window.removeEventListener('focus', onFocus);
    };
  }, [fetchLiveMenu]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.tray, JSON.stringify(tray));
    } catch {
      // ignore storage quota errors
    }
  }, [tray]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.favorites, JSON.stringify(favorites));
    } catch {
      // ignore
    }
  }, [favorites]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.table, JSON.stringify(tableNumber));
    } catch {
      // ignore
    }
  }, [tableNumber]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.lastOrder,
        JSON.stringify(confirmedOrder)
      );
    } catch {
      // ignore
    }
  }, [confirmedOrder]);

  useEffect(() => {
    if (view !== 'menu') return;
    const onScroll = () => {
      setShowBackToTop(window.scrollY > 700);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [view]);

  const showToastMessage = (message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2200);
  };

  const handleOpenAdminLogin = () => {
    if (adminToken) {
      setView('admin-dashboard');
    } else {
      setView('admin-login');
    }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handleAdminLogout = () => {
    void fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    setAdminToken(null);
    setAdminEmail('');
    setView('menu');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const addToTray = (payload: {
    itemId: string;
    categoryId: string;
    categoryName: string;
    name: string;
    variant?: 'Steam' | 'Fried';
    unitPrice: number;
    addOns: AddOnOption[];
    specialNote: string;
    quantity: number;
  }) => {
    const addOnKey = payload.addOns
      .map((a) => a.id)
      .sort()
      .join(',');
    const key = `${payload.itemId}|${payload.variant ?? ''}|${addOnKey}|${payload.specialNote}`;

    setTray((prev) => {
      const existing = prev.find((x) => x.key === key);
      if (existing) {
        return prev.map((x) =>
          x.key === key ? { ...x, quantity: x.quantity + payload.quantity } : x
        );
      }
      return [
        ...prev,
        {
          key,
          ...payload,
        },
      ];
    });

    const label = payload.variant
      ? `${payload.name} (${payload.variant})`
      : payload.name;
    showToastMessage(`Added ${label} to tray`);
  };

  const handleQuickAddItem = (category: MenuCategory, item: MenuItem) => {
    if (item.available === false) return;
    addToTray({
      itemId: item.id,
      categoryId: category.id,
      categoryName: category.name,
      name: item.name,
      unitPrice: item.price,
      addOns: [],
      specialNote: '',
      quantity: 1,
    });
  };

  const handleQuickAddMomo = (
    category: MenuCategory,
    row: MomoRow,
    variant: 'Steam' | 'Fried'
  ) => {
    if (row.available === false) return;
    const price = variant === 'Steam' ? row.steamPrice : row.friedPrice;
    if (price === null) return;
    addToTray({
      itemId: row.id,
      categoryId: category.id,
      categoryName: category.name,
      name: `${row.name} Momos`,
      variant,
      unitPrice: price,
      addOns: [],
      specialNote: '',
      quantity: 1,
    });
  };

  const handleToggleFavorite = (id: string) => {
    setFavorites((prev) => {
      const exists = prev.includes(id);
      if (exists) {
        showToastMessage('Removed from saved');
        return prev.filter((x) => x !== id);
      }
      showToastMessage('Saved for next visit');
      return [...prev, id];
    });
  };

  const handleUpdateQty = (key: string, delta: number) => {
    setTray((prev) =>
      prev
        .map((entry) =>
          entry.key === key
            ? { ...entry, quantity: entry.quantity + delta }
            : entry
        )
        .filter((entry) => entry.quantity > 0)
    );
  };

  const handleRemoveItem = (key: string) => {
    setTray((prev) => prev.filter((entry) => entry.key !== key));
  };

  const handleConfirmOrder = (guestName: string) => {
    const subtotal = tray.reduce((sum, entry) => {
      const addOnTotal = entry.addOns.reduce((a, x) => a + x.price, 0);
      return sum + (entry.unitPrice + addOnTotal) * entry.quantity;
    }, 0);

    const codeNum = Math.floor(100 + Math.random() * 900);
    const now = new Date();
    const formattedTime = now.toLocaleTimeString('en-IN', {
      hour: 'numeric',
      minute: '2-digit',
    });

    setConfirmedOrder({
      orderCode: `CSB-${codeNum}`,
      tableNumber,
      guestName,
      items: tray,
      subtotal,
      placedAt: formattedTime,
    });
    setTray([]);
  };

  const totalTrayItems = useMemo(
    () => tray.reduce((sum, entry) => sum + entry.quantity, 0),
    [tray]
  );

  const traySubtotal = useMemo(
    () =>
      tray.reduce((sum, entry) => {
        const addOnTotal = entry.addOns.reduce((a, x) => a + x.price, 0);
        return sum + (entry.unitPrice + addOnTotal) * entry.quantity;
      }, 0),
    [tray]
  );

  const filteredCategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return liveCategories.map((category): MenuCategory | null => {
      if (activeGroup !== 'all' && category.group !== activeGroup) return null;

      if (category.momoRows) {
        const rows = category.momoRows.filter((row) => {
          if (isSavedView && !favorites.includes(row.id)) return false;
          if (!q) return true;
          return (
            row.name.toLowerCase().includes(q) ||
            row.note.toLowerCase().includes(q) ||
            category.name.toLowerCase().includes(q)
          );
        });
        if (rows.length === 0) return null;
        return { ...category, momoRows: rows };
      }

      const items = (category.items ?? []).filter((item) => {
        if (isSavedView && !favorites.includes(item.id)) return false;
        if (!q) return true;
        const addOnMatches = (category.addOns ?? []).some((a) =>
          a.name.toLowerCase().includes(q)
        );
        return (
          item.name.toLowerCase().includes(q) ||
          item.note.toLowerCase().includes(q) ||
          category.name.toLowerCase().includes(q) ||
          addOnMatches
        );
      });

      if (items.length === 0) return null;
      return { ...category, items };
    }).filter((cat): cat is MenuCategory => cat !== null);
  }, [liveCategories, activeGroup, searchQuery, isSavedView, favorites]);

  const jumpToCategory = (categoryId: string) => {
    setIsSavedView(false);
    setActiveGroup('all');
    setSearchQuery('');
    setActiveCategoryId(categoryId);

    window.requestAnimationFrame(() => {
      window.setTimeout(() => {
        const el = document.getElementById(`cat-${categoryId}`);
        if (el) {
          const offset = 128;
          const top = el.getBoundingClientRect().top + window.scrollY - offset;
          window.scrollTo({ top, behavior: 'smooth' });
        }
      }, 40);
    });
  };

  const handleJumpToSection = (sectionId: string) => {
    if (sectionId.startsWith('cat-')) {
      jumpToCategory(sectionId.replace('cat-', ''));
      return;
    }
    setIsSavedView(false);
    window.setTimeout(() => {
      const el = document.getElementById(sectionId);
      if (el) {
        const offset = 76;
        const top = el.getBoundingClientRect().top + window.scrollY - offset;
        window.scrollTo({ top, behavior: 'smooth' });
      }
    }, 30);
  };

  const handleOpenMenu = () => {
    setView('menu');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  // Dedicated Admin Login & Dashboard Routes
  if (view === 'admin-login') {
    return (
      <AdminLoginView
        cafeDisplayName={liveSettings.displayName}
        onBackToMenu={() => setView('menu')}
        onAuthenticated={(token, email) => {
          setAdminToken(token);
          setAdminEmail(email);
          setView('admin-dashboard');
        }}
      />
    );
  }

  if (view === 'admin-dashboard' && adminToken) {
    return (
      <AdminDashboard
        token={adminToken}
        adminEmail={adminEmail}
        onLogout={handleAdminLogout}
        onOpenCustomerMenu={() => {
          void fetchLiveMenu();
          setView('menu');
        }}
        onPublishedLive={() => {
          void fetchLiveMenu();
        }}
      />
    );
  }

  return (
    <>
      {view === 'welcome' ? (
        <WelcomeScreen
          onOpenMenu={handleOpenMenu}
          tableNumber={tableNumber}
          settings={liveSettings}
          onOpenAbout={() => setInfoModal('about')}
          onOpenContact={() => setInfoModal('contact')}
          onOpenAdminLogin={handleOpenAdminLogin}
        />
      ) : (
        <div className="min-h-screen bg-[#F4EBDD] text-[#282820] flex flex-col">
          {/* Optional admin-controlled special offer / announcement bar */}
          {liveSettings.announcementEnabled && liveSettings.announcementText && (
            <div className="w-full bg-[#174B36] text-[#F4EBDD] text-[12px] tracking-[0.06em] py-2 px-4 text-center">
              {liveSettings.announcementText}
            </div>
          )}

          <Header
            displayName={liveSettings.displayName}
            logoUrl={liveSettings.logoUrl}
            onGoHome={() => {
              setView('welcome');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onJumpToSection={handleJumpToSection}
            onToggleSavedView={() => {
              setIsSavedView((prev) => !prev);
              setActiveGroup('all');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            isSavedView={isSavedView}
            trayCount={totalTrayItems}
            onOpenTray={() => setIsTrayOpen(true)}
            onOpenAbout={() => setInfoModal('about')}
            onOpenContact={() => setInfoModal('contact')}
            onOpenAdminLogin={handleOpenAdminLogin}
          />

          {/* Editorial Menu Intro Band */}
          <section className="w-full max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12 pt-10 pb-8 md:pt-14 md:pb-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[#DDD0BC] pb-8">
              <div className="max-w-[660px]">
                <p className="text-[11px] tracking-[0.2em] uppercase text-[#79543C] font-medium mb-3">
                  {liveSettings.cafeName} · Official Menu
                </p>
                <h1 className="font-serif font-medium text-[#174B36] text-[clamp(2.5rem,5vw,4rem)] leading-[1.02] tracking-[-0.015em]">
                  Crafted for long conversations
                </h1>
                <p className="mt-3 text-[15px] leading-[1.65] text-[#58554A] max-w-[540px]">
                  {liveSettings.kitchenNote}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-4 shrink-0">
                <label
                  htmlFor="header-table-select"
                  className="text-[12px] uppercase tracking-[0.12em] text-[#79543C] font-medium"
                >
                  Serving
                </label>
                <select
                  id="header-table-select"
                  value={tableNumber}
                  onChange={(e) => setTableNumber(e.target.value)}
                  className="h-[42px] px-3.5 text-[13px] font-medium bg-[#F9F4EB] border border-[#DDD0BC] rounded-[2px] text-[#174B36] cursor-pointer"
                >
                  {TABLE_OPTIONS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Optional Admin-Controlled Promotional Banner */}
            {liveSettings.bannerEnabled && liveSettings.bannerTitle && (
              <div className="mt-8 grid grid-cols-1 md:grid-cols-12 border border-[#DDD0BC] bg-[#ECE0CE]/60 rounded-[2px] overflow-hidden">
                {liveSettings.bannerImageUrl && (
                  <div className="md:col-span-5">
                    <ImageWithFallback
                      src={liveSettings.bannerImageUrl}
                      alt={liveSettings.bannerTitle}
                      containerClassName="aspect-[16/9] md:aspect-auto md:h-full w-full"
                    />
                  </div>
                )}
                <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-center">
                  <p className="text-[11px] tracking-[0.18em] uppercase text-[#79543C] font-medium">
                    Featured Now
                  </p>
                  <h2 className="mt-2 font-serif text-[30px] text-[#174B36] leading-tight">
                    {liveSettings.bannerTitle}
                  </h2>
                  {liveSettings.bannerSubtitle && (
                    <p className="mt-2 text-[14px] leading-[1.65] text-[#58554A] max-w-[460px]">
                      {liveSettings.bannerSubtitle}
                    </p>
                  )}
                </div>
              </div>
            )}
          </section>

          {/* Signatures Showcase — Muted Olive tonal hospitality section */}
          {!isSavedView && !searchQuery && activeGroup === 'all' && (
            <section
              id="signatures"
              className="w-full bg-[#A5AD7B]/20 border-y border-[#A5AD7B]/40 py-10 md:py-14"
            >
              <div className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12">
                <div className="flex items-end justify-between gap-4 mb-8">
                  <div>
                    <p className="text-[11px] tracking-[0.2em] uppercase text-[#79543C] font-medium">
                      House Selection
                    </p>
                    <h2 className="mt-1 font-serif text-[30px] sm:text-[34px] leading-tight text-[#174B36] font-medium">
                      Guest Favourites
                    </h2>
                  </div>
                  <span className="hidden sm:inline text-[13px] text-[#58554A]">
                    Tap any card to jump to its section
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
                  {SIGNATURE_SHOWCASE.map((sig) => (
                    <button
                      key={sig.title}
                      type="button"
                      onClick={() => jumpToCategory(sig.categoryId)}
                      className="group text-left flex flex-col cursor-pointer"
                    >
                      <ImageWithFallback
                        src={sig.image}
                        alt={sig.imageAlt}
                        containerClassName="aspect-[4/3] w-full rounded-[2px]"
                        className="group-hover:scale-[1.04]"
                        fallbackLabel={sig.title}
                      />
                      <div className="pt-4 flex items-baseline justify-between gap-3">
                        <div>
                          <p className="text-[11px] tracking-[0.16em] uppercase text-[#79543C]">
                            {sig.subtitle}
                          </p>
                          <h3 className="mt-0.5 font-serif text-[23px] leading-snug text-[#174B36] group-hover:text-[#113A29]">
                            {sig.title}
                          </h3>
                        </div>
                        <span className="text-[15px] font-medium tabular-nums text-[#282820] shrink-0">
                          {formatRupees(sig.price)}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* Search, Filters & Sticky Category Navigation */}
          <div
            id="menu-catalog"
            className="w-full max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12 pt-10"
          >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 pb-6">
              <div className="relative w-full lg:max-w-[380px]">
                <Search
                  className="w-4 h-4 text-[#79543C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search dishes, kulhad, paneer, pesto..."
                  aria-label="Search menu items"
                  className="w-full h-[46px] pl-10 pr-10 text-[14px] bg-[#F9F4EB] border border-[#DDD0BC] rounded-[2px] text-[#282820] placeholder:text-[#58554A]/65 focus:border-[#174B36]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-[#58554A] hover:text-[#174B36] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                {GROUP_FILTERS.map((group) => {
                  const active = !isSavedView && activeGroup === group.id;
                  return (
                    <button
                      key={group.id}
                      type="button"
                      onClick={() => {
                        setIsSavedView(false);
                        setActiveGroup(group.id);
                      }}
                      className={`min-h-[40px] px-4 text-[13px] font-medium rounded-[2px] border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-[#174B36] text-[#F4EBDD] border-[#174B36]'
                          : 'bg-transparent text-[#58554A] border-[#DDD0BC] hover:border-[#174B36] hover:text-[#174B36]'
                      }`}
                    >
                      {group.label}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setIsSavedView((prev) => !prev)}
                  className={`min-h-[40px] px-4 inline-flex items-center gap-1.5 text-[13px] font-medium rounded-[2px] border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isSavedView
                      ? 'bg-[#174B36] text-[#F4EBDD] border-[#174B36]'
                      : 'bg-transparent text-[#58554A] border-[#DDD0BC] hover:border-[#174B36] hover:text-[#174B36]'
                  }`}
                >
                  <Heart
                    className={`w-3.5 h-3.5 ${isSavedView ? 'fill-[#F4EBDD]' : ''}`}
                  />
                  <span>Saved</span>
                  {favorites.length > 0 && (
                    <span className="tabular-nums opacity-80">{favorites.length}</span>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Horizontal Category Jump Strip */}
          <div
            ref={categoryBarRef}
            className="sticky top-[60px] z-30 bg-[#F4EBDD]/95 backdrop-blur-md border-y border-[#DDD0BC]"
          >
            <div className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12 overflow-x-auto no-scrollbar">
              <nav
                aria-label="Menu categories"
                className="flex items-center gap-6 h-[48px]"
              >
                {liveCategories.map((category) => {
                  const isCurrent =
                    activeCategoryId === category.id &&
                    !isSavedView &&
                    activeGroup === 'all';
                  return (
                    <button
                      key={category.id}
                      type="button"
                      onClick={() => jumpToCategory(category.id)}
                      className={`h-full flex items-center text-[13px] font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isCurrent
                          ? 'border-[#174B36] text-[#174B36]'
                          : 'border-transparent text-[#58554A] hover:text-[#174B36]'
                      }`}
                    >
                      {category.name}
                    </button>
                  );
                })}
              </nav>
            </div>
          </div>

          {/* Main Complete Menu Listing */}
          <main className="flex-1 w-full max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12 py-12 md:py-16">
            {filteredCategories.length === 0 ? (
              <div className="py-20 text-center border border-[#DDD0BC] bg-[#F9F4EB] rounded-[2px] px-6">
                <SlidersHorizontal
                  className="w-7 h-7 mx-auto text-[#79543C] stroke-[1.5]"
                  aria-hidden="true"
                />
                <h2 className="mt-4 font-serif text-[28px] text-[#174B36]">
                  {isSavedView ? 'No saved dishes yet' : 'No matching menu items'}
                </h2>
                <p className="mt-2 text-[14px] text-[#58554A] max-w-[380px] mx-auto">
                  {isSavedView
                    ? 'Tap the heart next to any dish while browsing to keep your favourites close at hand.'
                    : 'Try searching for another dish name or clear your active filter.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setActiveGroup('all');
                    setIsSavedView(false);
                  }}
                  className="mt-6 min-h-[44px] px-6 bg-[#174B36] text-[#F4EBDD] text-[13px] font-medium tracking-[0.08em] uppercase rounded-[2px] cursor-pointer"
                >
                  Show Full Menu
                </button>
              </div>
            ) : (
              <div className="space-y-16 md:space-y-24">
                {filteredCategories.map((category) => {
                  const hasPhoto = Boolean(category.image) && !searchQuery && !isSavedView;
                  return (
                    <section
                      key={category.id}
                      id={`cat-${category.id}`}
                      className="scroll-mt-[132px]"
                      onMouseEnter={() => setActiveCategoryId(category.id)}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-5 border-b border-[#174B36]/25">
                        <div>
                          <span className="text-[11px] font-medium tracking-[0.2em] uppercase text-[#79543C] tabular-nums">
                            {category.index}
                          </span>
                          <h2 className="mt-1 font-serif text-[clamp(2rem,3.6vw,2.75rem)] leading-[1.06] font-medium text-[#174B36]">
                            {category.name}
                          </h2>
                        </div>
                        <p className="text-[14px] text-[#58554A] max-w-[380px] sm:text-right">
                          {category.subtitle}
                        </p>
                      </div>

                      <div
                        className={`mt-8 grid grid-cols-1 gap-10 lg:gap-12 ${
                          hasPhoto ? 'lg:grid-cols-12 items-start' : ''
                        }`}
                      >
                        {hasPhoto && category.image && (
                          <div className="lg:col-span-5 lg:sticky lg:top-[132px]">
                            <ImageWithFallback
                              src={category.image}
                              alt={category.imageAlt || category.name}
                              containerClassName="aspect-[4/3] w-full rounded-[2px]"
                              fallbackLabel={category.name}
                            />
                            <div className="mt-3 flex items-center justify-between text-[11px] tracking-[0.14em] uppercase text-[#79543C]">
                              <span>From the Kitchen</span>
                              <span className="font-serif italic normal-case tracking-normal text-[14px] text-[#58554A]">
                                Prepared fresh to order
                              </span>
                            </div>
                          </div>
                        )}

                        <div className={hasPhoto ? 'lg:col-span-7' : 'w-full'}>
                          {category.momoRows ? (
                            <MomoMatrix
                              rows={category.momoRows}
                              favorites={favorites}
                              onToggleFavorite={handleToggleFavorite}
                              onQuickAddMomo={(row, variant) =>
                                handleQuickAddMomo(category, row, variant)
                              }
                              onOpenMomoDetail={(row) =>
                                setDetailTarget({ kind: 'momo', category, row })
                              }
                            />
                          ) : (
                            <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-10">
                              {(category.items ?? []).map((item) => {
                                const isFav = favorites.includes(item.id);
                                const isSoldOut = item.available === false;
                                return (
                                  <li
                                    key={item.id}
                                    className={`py-5 border-b border-[#DDD0BC] flex items-start justify-between gap-4 group ${
                                      isSoldOut ? 'opacity-65' : ''
                                    }`}
                                  >
                                    <div className="flex items-start gap-3 min-w-0 flex-1">
                                      {item.image && (
                                        <ImageWithFallback
                                          src={item.image}
                                          alt={item.imageAlt || item.name}
                                          containerClassName="w-16 h-14 rounded-[2px] shrink-0"
                                        />
                                      )}
                                      <div className="min-w-0 flex-1">
                                        <div className="flex items-start gap-1.5">
                                          <button
                                            type="button"
                                            disabled={isSoldOut}
                                            onClick={() =>
                                              setDetailTarget({
                                                kind: 'item',
                                                category,
                                                item,
                                              })
                                            }
                                            className="text-left text-[16px] font-medium leading-[1.35] text-[#282820] group-hover:text-[#174B36] transition-colors cursor-pointer disabled:cursor-default"
                                          >
                                            {item.name}
                                          </button>
                                        </div>

                                        {isSoldOut ? (
                                          <p className="mt-1 text-[11px] tracking-[0.12em] uppercase text-[#6E2A20] font-medium">
                                            Sold Out
                                          </p>
                                        ) : (
                                          (item.isHouseSpecial || item.isSignature) && (
                                            <p className="mt-1 text-[11px] tracking-[0.12em] uppercase text-[#79543C]">
                                              {item.isHouseSpecial
                                                ? 'House Special'
                                                : 'Guest Favourite'}
                                            </p>
                                          )
                                        )}

                                        <p className="mt-1.5 text-[13px] leading-[1.58] text-[#58554A]">
                                          {item.note}
                                        </p>
                                      </div>
                                    </div>

                                    <div className="flex flex-col items-end gap-2.5 shrink-0">
                                      <span className="text-[16px] font-medium tabular-nums text-[#282820]">
                                        {formatRupees(item.price)}
                                      </span>

                                      <div className="flex items-center gap-1.5">
                                        <button
                                          type="button"
                                          onClick={() => handleToggleFavorite(item.id)}
                                          aria-label={
                                            isFav
                                              ? `Remove ${item.name} from saved`
                                              : `Save ${item.name}`
                                          }
                                          className="min-w-[36px] min-h-[36px] flex items-center justify-center text-[#79543C]/65 hover:text-[#174B36] transition-colors cursor-pointer"
                                        >
                                          <Heart
                                            className={`w-4 h-4 stroke-[1.6] ${
                                              isFav
                                                ? 'fill-[#174B36] text-[#174B36]'
                                                : ''
                                            }`}
                                          />
                                        </button>
                                        <button
                                          type="button"
                                          disabled={isSoldOut}
                                          onClick={() => {
                                            if (
                                              category.addOns &&
                                              category.addOns.length > 0 &&
                                              item.id !== 'fries-extra-dip'
                                            ) {
                                              setDetailTarget({
                                                kind: 'item',
                                                category,
                                                item,
                                              });
                                            } else {
                                              handleQuickAddItem(category, item);
                                            }
                                          }}
                                          aria-label={`Add ${item.name} to tray`}
                                          className="inline-flex items-center gap-1 min-h-[36px] px-3 border border-[#DDD0BC] bg-[#F9F4EB] hover:border-[#174B36] hover:bg-[#174B36] hover:text-[#F4EBDD] text-[#174B36] text-[12px] font-medium rounded-[2px] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-[#F9F4EB] disabled:hover:text-[#174B36] disabled:hover:border-[#DDD0BC]"
                                        >
                                          {isSoldOut ? (
                                            <span>Sold Out</span>
                                          ) : (
                                            <>
                                              <Plus className="w-3.5 h-3.5 stroke-[2]" />
                                              <span>Add</span>
                                            </>
                                          )}
                                        </button>
                                      </div>
                                    </div>
                                  </li>
                                );
                              })}
                            </ul>
                          )}

                          {category.addOns &&
                            category.addOns.length > 0 &&
                            category.id !== 'fries-wedges' && (
                              <div className="mt-8 p-5 sm:p-6 bg-[#ECE0CE]/65 border border-[#D8B987]/70 rounded-[2px]">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3.5">
                                  <h3 className="font-serif text-[21px] text-[#174B36] font-medium">
                                    {category.addOnHeading || 'Add-ons'}
                                  </h3>
                                  <span className="text-[12px] text-[#58554A]">
                                    Tap any {category.name.toLowerCase()} above to include
                                  </span>
                                </div>
                                <div className="flex flex-wrap gap-x-8 gap-y-2">
                                  {category.addOns.map((addOn) => (
                                    <div
                                      key={addOn.id}
                                      className="flex items-baseline gap-2.5 text-[14px]"
                                    >
                                      <span className="font-medium text-[#282820]">
                                        {addOn.name}
                                      </span>
                                      <span className="text-[#79543C] tabular-nums">
                                        {formatRupees(addOn.price)}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                        </div>
                      </div>
                    </section>
                  );
                })}
              </div>
            )}
          </main>

          {/* Hospitality Brand Footer */}
          <footer className="mt-16 w-full bg-[#174B36] text-[#F4EBDD]">
            <div className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12 py-14 md:py-16">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-[#F4EBDD]/15">
                <div className="md:col-span-6">
                  <p className="font-serif text-[32px] sm:text-[38px] tracking-[0.04em] leading-none text-[#F4EBDD]">
                    {liveSettings.cafeName}
                  </p>
                  <p className="mt-4 text-[12px] tracking-[0.18em] uppercase text-[#D8B987] leading-[1.8] max-w-[420px]">
                    {liveSettings.tagline}
                  </p>
                </div>

                <div className="md:col-span-3 space-y-2.5 text-[14px] text-[#F4EBDD]/85">
                  <p className="text-[11px] tracking-[0.16em] uppercase text-[#D8B987] mb-3">
                    Explore
                  </p>
                  <button
                    type="button"
                    onClick={() => handleJumpToSection('signatures')}
                    className="block hover:text-[#D8B987] transition-colors cursor-pointer"
                  >
                    Guest Favourites
                  </button>
                  <button
                    type="button"
                    onClick={() => setInfoModal('about')}
                    className="block hover:text-[#D8B987] transition-colors cursor-pointer"
                  >
                    About Us
                  </button>
                  <button
                    type="button"
                    onClick={() => setInfoModal('contact')}
                    className="block hover:text-[#D8B987] transition-colors cursor-pointer"
                  >
                    Contact Us
                  </button>
                  <button
                    type="button"
                    onClick={() => setView('welcome')}
                    className="block hover:text-[#D8B987] transition-colors cursor-pointer"
                  >
                    Welcome Screen
                  </button>
                </div>

                <div className="md:col-span-3 space-y-2 text-[14px] text-[#F4EBDD]/85">
                  <p className="text-[11px] tracking-[0.16em] uppercase text-[#D8B987] mb-3">
                    Hospitality
                  </p>
                  <p>{liveSettings.hours}</p>
                  <p className="text-[#F4EBDD]/70 text-[13px] pt-1">
                    All prices in Indian Rupees (₹).
                  </p>
                </div>
              </div>

              <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-[12px] text-[#F4EBDD]/70">
                <p>
                  © {new Date().getFullYear()} {liveSettings.displayName}. All rights reserved.
                </p>
                <button
                  type="button"
                  onClick={() => setIsTrayOpen(true)}
                  className="hover:text-[#D8B987] transition-colors cursor-pointer"
                >
                  Open Table Tray ({totalTrayItems})
                </button>
              </div>
            </div>
          </footer>

          {/* Mobile compact tray bar when items exist */}
          {totalTrayItems > 0 && !isTrayOpen && (
            <div className="md:hidden fixed bottom-4 inset-x-4 z-30">
              <button
                type="button"
                onClick={() => setIsTrayOpen(true)}
                className="w-full min-h-[52px] px-5 bg-[#174B36] text-[#F4EBDD] rounded-[2px] shadow-[0_14px_36px_-10px_rgba(23,75,54,0.55)] flex items-center justify-between text-[13px] font-medium cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5">
                  <ShoppingBag className="w-4 h-4 text-[#D8B987]" />
                  <span>
                    View Tray · <span className="tabular-nums">{totalTrayItems}</span>
                  </span>
                </span>
                <span className="tabular-nums text-[#D8B987] font-semibold">
                  {formatRupees(traySubtotal)}
                </span>
              </button>
            </div>
          )}

          {/* Subtle Back to Top */}
          {showBackToTop && (
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              aria-label="Scroll back to top"
              className="hidden md:flex fixed bottom-6 right-6 z-30 w-11 h-11 items-center justify-center rounded-[2px] border border-[#DDD0BC] bg-[#F9F4EB]/95 text-[#174B36] shadow-sm hover:bg-[#174B36] hover:text-[#F4EBDD] hover:border-[#174B36] transition-colors cursor-pointer"
            >
              <ArrowUp className="w-4 h-4 stroke-[1.75]" />
            </button>
          )}

          {/* Subtle Toast feedback */}
          {toast && (
            <div
              role="status"
              aria-live="polite"
              className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 bg-[#282820] text-[#F4EBDD] text-[13px] font-medium rounded-[2px] shadow-lg animate-fade-in-soft whitespace-nowrap"
            >
              {toast}
            </div>
          )}

          <ItemDetailModal
            target={detailTarget}
            onClose={() => setDetailTarget(null)}
            isFavorite={
              detailTarget
                ? favorites.includes(
                    detailTarget.kind === 'momo'
                      ? detailTarget.row.id
                      : detailTarget.item.id
                  )
                : false
            }
            onToggleFavorite={handleToggleFavorite}
            onAddToTray={addToTray}
          />

          <OrderTrayDrawer
            isOpen={isTrayOpen}
            onClose={() => setIsTrayOpen(false)}
            items={tray}
            tableNumber={tableNumber}
            onChangeTable={setTableNumber}
            onUpdateQty={handleUpdateQty}
            onRemoveItem={handleRemoveItem}
            onClearTray={() => setTray([])}
            confirmedOrder={confirmedOrder}
            onConfirmOrder={handleConfirmOrder}
            onStartNewOrder={() => setConfirmedOrder(null)}
          />
        </div>
      )}

      {/* Persistent Cafe Background Music Player (mounted above view transitions so audio never interrupts navigation) */}
      <CustomerMusicPlayer
        tracks={liveMusicTracks}
        enabled={liveSettings.musicEnabled}
        defaultTrackId={liveSettings.defaultTrackId}
        hasBottomTrayBar={view === 'menu' && totalTrayItems > 0 && !isTrayOpen}
      />

      {/* About Us / Contact Us Modal */}
      <CafeInfoModal
        mode={infoModal}
        settings={liveSettings}
        onClose={() => setInfoModal(null)}
      />
    </>
  );
}
