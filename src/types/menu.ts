export type CategoryGroup = 'small-plates' | 'mains' | 'sweet' | 'beverages';

export interface AddOnOption {
  id: string;
  name: string;
  price: number;
}

export interface MenuItem {
  id: string;
  categoryId: string;
  name: string;
  price: number;
  note: string;
  recipe?: string;
  ingredients?: string[];
  image?: string;
  imageAlt?: string;
  available?: boolean;
  enabled?: boolean;
  isSignature?: boolean;
  isHouseSpecial?: boolean;
  sortOrder?: number;
}

export interface MomoRow {
  id: string;
  categoryId: string;
  name: string;
  note: string;
  recipe?: string;
  ingredients?: string[];
  image?: string;
  steamPrice: number | null;
  friedPrice: number;
  available?: boolean;
  enabled?: boolean;
  isSignature?: boolean;
  sortOrder?: number;
}

export interface MenuCategory {
  id: string;
  index: string;
  name: string;
  subtitle: string;
  group: CategoryGroup;
  image?: string;
  imageAlt?: string;
  enabled?: boolean;
  sortOrder?: number;
  items?: MenuItem[];
  momoRows?: MomoRow[];
  addOns?: AddOnOption[];
  addOnHeading?: string;
}

export interface MusicTrack {
  id: string;
  title: string;
  artist: string;
  url: string;
  storagePath?: string;
  sizeBytes?: number;
  isDefault: boolean;
  enabled: boolean;
  sortOrder: number;
  uploadedAt: string;
}

export interface MediaAsset {
  id: string;
  title: string;
  url: string;
  storagePath?: string;
  kind: 'image' | 'logo' | 'banner' | 'audio';
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
}

export interface CafeSettings {
  cafeName: string;
  displayName: string;
  tagline: string;
  logoUrl: string;
  address: string;
  phone: string;
  email: string;
  hours: string;
  kitchenNote: string;
  socialInstagram: string;
  socialFacebook: string;
  socialWhatsapp: string;
  bannerEnabled: boolean;
  bannerTitle: string;
  bannerSubtitle: string;
  bannerImageUrl: string;
  announcementEnabled: boolean;
  announcementText: string;
  aboutText: string;
  musicEnabled: boolean;
  defaultTrackId: string | null;
  publishedVersion: number;
  updatedAt: string;
}

export interface PublicMenuPayload {
  settings: CafeSettings;
  categories: MenuCategory[];
  musicTracks: MusicTrack[];
  backendMode: 'supabase' | 'local';
  publishedVersion: number;
}

export interface AdminStatePayload extends PublicMenuPayload {
  mediaAssets: MediaAsset[];
  adminEmail: string;
  supabaseConfigured: boolean;
  hasDraftChanges: boolean;
}

export interface AuthStatusPayload {
  authenticated: boolean;
  adminEmail: string;
  requiresFirstRunSetup: boolean;
  backendMode: 'supabase' | 'local';
  userEmail?: string;
  passwordManagedByEnv: boolean;
}

export interface CartEntry {
  key: string;
  itemId: string;
  categoryId: string;
  categoryName: string;
  name: string;
  variant?: 'Steam' | 'Fried';
  unitPrice: number;
  addOns: AddOnOption[];
  specialNote: string;
  quantity: number;
}

export interface ConfirmedOrder {
  orderCode: string;
  tableNumber: string;
  guestName: string;
  items: CartEntry[];
  subtotal: number;
  placedAt: string;
}
