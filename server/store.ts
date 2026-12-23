import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  AdminStatePayload,
  CafeSettings,
  MediaAsset,
  MenuCategory,
  MenuItem,
  MomoRow,
  MusicTrack,
  PublicMenuPayload,
} from '../src/types/menu.ts';
import {
  SEED_CATEGORIES,
  SEED_MEDIA_ASSETS,
  SEED_MUSIC_TRACKS,
  SEED_SETTINGS,
} from './seedData.ts';
import {
  hashPassword,
  resolveConfinedPath,
  safeCompareStrings,
  sanitizeUrl,
  verifyPassword,
} from './security.ts';

export interface PersistedCafeData {
  published: {
    settings: CafeSettings;
    categories: MenuCategory[];
    musicTracks: MusicTrack[];
  };
  draft: {
    settings: CafeSettings;
    categories: MenuCategory[];
    musicTracks: MusicTrack[];
  };
  mediaAssets: MediaAsset[];
  hasDraftChanges: boolean;
}

interface AdminAuthRecord {
  email: string;
  passwordHash: string;
  updatedAt: string;
}

interface ResetTokenRecord {
  email: string;
  codeHash: string;
  expiresAt: number;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STATE_FILE = path.join(DATA_DIR, 'cafe-state.json');
const AUTH_FILE = path.join(DATA_DIR, 'admin-auth.json');
export const UPLOADS_ROOT = path.resolve(process.cwd(), 'uploads');
export const UPLOADS_IMAGES_DIR = path.join(UPLOADS_ROOT, 'images');
export const UPLOADS_AUDIO_DIR = path.join(UPLOADS_ROOT, 'audio');

const IMAGE_BUCKET = 'cafe-images';
const MUSIC_BUCKET = 'cafe-music';

const sseListeners = new Set<() => void>();
let pendingResetToken: ResetTokenRecord | null = null;
let cachedState: PersistedCafeData | null = null;

function ensureDirs(): void {
  for (const dir of [DATA_DIR, UPLOADS_ROOT, UPLOADS_IMAGES_DIR, UPLOADS_AUDIO_DIR]) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
}

export function getAuthorizedAdminEmail(): string {
  return (process.env.ADMIN_EMAIL || 'chawariyatakshh@gmail.com').trim().toLowerCase();
}

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.SUPABASE_URL?.trim() &&
      process.env.SUPABASE_ANON_KEY?.trim() &&
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  );
}

export function getBackendMode(): 'supabase' | 'local' {
  return isSupabaseConfigured() ? 'supabase' : 'local';
}

export function getSupabaseAdminClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  return createClient(
    process.env.SUPABASE_URL!.trim(),
    process.env.SUPABASE_SERVICE_ROLE_KEY!.trim(),
    { auth: { persistSession: false, autoRefreshToken: false } }
  );
}

export function getSupabaseAnonClient(): SupabaseClient | null {
  if (!process.env.SUPABASE_URL?.trim() || !process.env.SUPABASE_ANON_KEY?.trim()) {
    return null;
  }
  return createClient(
    process.env.SUPABASE_URL!.trim(),
    process.env.SUPABASE_ANON_KEY!.trim(),
    { auth: { persistSession: false, autoRefreshToken: false } }
  );
}

function createInitialData(): PersistedCafeData {
  const snapshot = {
    settings: structuredClone(SEED_SETTINGS),
    categories: structuredClone(SEED_CATEGORIES),
    musicTracks: structuredClone(SEED_MUSIC_TRACKS),
  };
  return {
    published: structuredClone(snapshot),
    draft: structuredClone(snapshot),
    mediaAssets: structuredClone(SEED_MEDIA_ASSETS),
    hasDraftChanges: false,
  };
}

function readLocalState(): PersistedCafeData {
  ensureDirs();
  if (cachedState) return cachedState;
  try {
    if (fs.existsSync(STATE_FILE)) {
      const raw = fs.readFileSync(STATE_FILE, 'utf8');
      const parsed = JSON.parse(raw) as PersistedCafeData;
      if (parsed?.published && parsed?.draft && Array.isArray(parsed.mediaAssets)) {
        cachedState = parsed;
        return parsed;
      }
    }
  } catch (err) {
    console.error('[store] Failed reading local state, initializing fresh seed:', err);
  }
  const initial = createInitialData();
  writeLocalState(initial);
  return initial;
}

function writeLocalState(data: PersistedCafeData): void {
  ensureDirs();
  cachedState = data;
  const tmpFile = `${STATE_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpFile, STATE_FILE);
}

export async function loadState(): Promise<PersistedCafeData> {
  const supabase = getSupabaseAdminClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('cafe_state_store')
        .select('payload')
        .eq('id', 'main')
        .maybeSingle();

      if (!error && data?.payload) {
        const parsed = data.payload as PersistedCafeData;
        if (parsed?.published && parsed?.draft) {
          return parsed;
        }
      }
      // First-time seed into Supabase if table exists and is empty
      const initial = createInitialData();
      const { error: upsertErr } = await supabase.from('cafe_state_store').upsert([
        { id: 'main', payload: initial, updated_at: new Date().toISOString() },
        { id: 'published', payload: initial.published, updated_at: new Date().toISOString() },
      ]);
      if (!upsertErr) {
        return initial;
      }
      console.error('[store] Supabase store table unavailable, falling back cleanly:', upsertErr.message);
    } catch (err) {
      console.error('[store] Supabase load error:', err);
    }
  }
  return readLocalState();
}

export async function persistState(data: PersistedCafeData): Promise<void> {
  const supabase = getSupabaseAdminClient();
  if (supabase) {
    try {
      const { error } = await supabase.from('cafe_state_store').upsert([
        { id: 'main', payload: data, updated_at: new Date().toISOString() },
        { id: 'published', payload: data.published, updated_at: new Date().toISOString() },
      ]);
      if (error) {
        console.error('[store] Supabase persist error:', error.message);
        throw new Error('Failed to save changes to Supabase.');
      }
      await syncNormalizedSupabaseTables(supabase, data.published);
      return;
    } catch (err) {
      console.error('[store] Supabase save failed:', err);
      throw err instanceof Error ? err : new Error('Failed to save changes to database.');
    }
  }
  writeLocalState(data);
}

async function syncNormalizedSupabaseTables(
  supabase: SupabaseClient,
  published: PersistedCafeData['published']
): Promise<void> {
  try {
    await supabase.from('cafe_settings').upsert({
      id: 'default',
      data: published.settings,
      published_version: published.settings.publishedVersion,
      updated_at: new Date().toISOString(),
    });

    if (published.categories.length > 0) {
      const catRows = published.categories.map((cat, idx) => ({
        id: cat.id,
        index_label: cat.index || String(idx + 1).padStart(2, '0'),
        name: cat.name,
        subtitle: cat.subtitle || '',
        group_name: cat.group || 'mains',
        image_url: cat.image || null,
        image_alt: cat.imageAlt || null,
        add_on_heading: cat.addOnHeading || null,
        add_ons: cat.addOns || [],
        enabled: cat.enabled !== false,
        sort_order: cat.sortOrder ?? idx,
        updated_at: new Date().toISOString(),
      }));
      await supabase.from('menu_categories').upsert(catRows);
    }

    const itemRows = published.categories.flatMap((cat) =>
      (cat.items || []).map((item, idx) => ({
        id: item.id,
        category_id: cat.id,
        name: item.name,
        price: Number(item.price),
        note: item.note || '',
        recipe: item.recipe || '',
        ingredients: item.ingredients || [],
        image_url: item.image || null,
        image_alt: item.imageAlt || null,
        available: item.available !== false,
        enabled: item.enabled !== false,
        is_signature: Boolean(item.isSignature),
        is_house_special: Boolean(item.isHouseSpecial),
        sort_order: item.sortOrder ?? idx,
        updated_at: new Date().toISOString(),
      }))
    );
    if (itemRows.length > 0) {
      await supabase.from('menu_items').upsert(itemRows);
    }

    const momoRows = published.categories.flatMap((cat) =>
      (cat.momoRows || []).map((row, idx) => ({
        id: row.id,
        category_id: cat.id,
        name: row.name,
        note: row.note || '',
        recipe: row.recipe || '',
        ingredients: row.ingredients || [],
        image_url: row.image || null,
        steam_price: row.steamPrice,
        fried_price: Number(row.friedPrice),
        available: row.available !== false,
        enabled: row.enabled !== false,
        is_signature: Boolean(row.isSignature),
        sort_order: row.sortOrder ?? idx,
        updated_at: new Date().toISOString(),
      }))
    );
    if (momoRows.length > 0) {
      await supabase.from('momo_rows').upsert(momoRows);
    }

    if (published.musicTracks.length > 0) {
      const musicRows = published.musicTracks.map((t, idx) => ({
        id: t.id,
        title: t.title,
        artist: t.artist || 'Chai Sutta Bar',
        url: t.url,
        storage_path: t.storagePath || null,
        size_bytes: t.sizeBytes || 0,
        is_default: Boolean(t.isDefault),
        enabled: t.enabled !== false,
        sort_order: t.sortOrder ?? idx,
        uploaded_at: t.uploadedAt || new Date().toISOString(),
      }));
      await supabase.from('music_tracks').upsert(musicRows);
    }
  } catch (err) {
    // Non-fatal: cafe_state_store remains authoritative
    console.warn('[store] Normalized table sync skipped:', err);
  }
}

export function subscribeMenuUpdates(listener: () => void): () => void {
  sseListeners.add(listener);
  return () => {
    sseListeners.delete(listener);
  };
}

export function emitMenuUpdate(): void {
  for (const listener of sseListeners) {
    try {
      listener();
    } catch {
      // ignore disconnected listeners
    }
  }
}

export function buildPublicPayload(data: PersistedCafeData): PublicMenuPayload {
  const pub = data.published;
  const categories: MenuCategory[] = pub.categories
    .filter((cat) => cat.enabled !== false)
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
    .map((cat) => ({
      ...cat,
      items: cat.items
        ?.filter((item) => item.enabled !== false)
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
        .map((item) => ({
          id: item.id,
          categoryId: item.categoryId,
          name: item.name,
          price: item.price,
          note: item.note,
          image: item.image,
          imageAlt: item.imageAlt,
          available: item.available !== false,
          enabled: true,
          isSignature: item.isSignature,
          isHouseSpecial: item.isHouseSpecial,
          sortOrder: item.sortOrder,
        })),
      momoRows: cat.momoRows
        ?.filter((row) => row.enabled !== false)
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
        .map((row) => ({
          id: row.id,
          categoryId: row.categoryId,
          name: row.name,
          note: row.note,
          image: row.image,
          steamPrice: row.steamPrice,
          friedPrice: row.friedPrice,
          available: row.available !== false,
          enabled: true,
          isSignature: row.isSignature,
          sortOrder: row.sortOrder,
        })),
    }))
    .filter(
      (cat) =>
        (cat.items && cat.items.length > 0) || (cat.momoRows && cat.momoRows.length > 0)
    );

  const musicTracks = pub.musicTracks
    .filter((t) => t.enabled !== false)
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));

  return {
    settings: pub.settings,
    categories,
    musicTracks,
    backendMode: getBackendMode(),
    publishedVersion: pub.settings.publishedVersion,
  };
}

export function buildAdminPayload(data: PersistedCafeData): AdminStatePayload {
  return {
    settings: data.draft.settings,
    categories: data.draft.categories,
    musicTracks: data.draft.musicTracks,
    mediaAssets: data.mediaAssets,
    backendMode: getBackendMode(),
    publishedVersion: data.published.settings.publishedVersion,
    adminEmail: getAuthorizedAdminEmail(),
    supabaseConfigured: isSupabaseConfigured(),
    hasDraftChanges: data.hasDraftChanges,
  };
}

// ============================================================================
// Admin Local Credential Store (used ONLY when Supabase Auth is not configured)
// ============================================================================
function readAuthRecord(): AdminAuthRecord | null {
  ensureDirs();
  try {
    if (!fs.existsSync(AUTH_FILE)) return null;
    const parsed = JSON.parse(fs.readFileSync(AUTH_FILE, 'utf8')) as AdminAuthRecord;
    if (parsed?.passwordHash && parsed?.email) return parsed;
    return null;
  } catch {
    return null;
  }
}

function writeAuthRecord(record: AdminAuthRecord): void {
  ensureDirs();
  const tmpFile = `${AUTH_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(record, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpFile, AUTH_FILE);
}

export function isPasswordManagedByEnv(): boolean {
  return Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.length > 0);
}

export function requiresFirstRunSetup(): boolean {
  if (isSupabaseConfigured()) return false;
  if (isPasswordManagedByEnv()) return false;
  return readAuthRecord() === null;
}

export function claimFirstRunPassword(email: string, password: string): { ok: boolean; error?: string } {
  if (isSupabaseConfigured()) {
    return { ok: false, error: 'Use Supabase Auth to manage admin credentials.' };
  }
  if (!requiresFirstRunSetup()) {
    return { ok: false, error: 'Admin password is already configured.' };
  }
  const normalizedEmail = email.trim().toLowerCase();
  if (normalizedEmail !== getAuthorizedAdminEmail()) {
    return { ok: false, error: 'Only the authorized administrator email can set up this dashboard.' };
  }
  if (password.length < 8) {
    return { ok: false, error: 'Please choose a password with at least 8 characters.' };
  }
  writeAuthRecord({
    email: normalizedEmail,
    passwordHash: hashPassword(password),
    updatedAt: new Date().toISOString(),
  });
  return { ok: true };
}

export function verifyLocalAdminCredentials(email: string, password: string): boolean {
  const normalizedEmail = email.trim().toLowerCase();
  if (normalizedEmail !== getAuthorizedAdminEmail()) return false;

  const envPassword = process.env.ADMIN_PASSWORD;
  if (envPassword && envPassword.length > 0) {
    return safeCompareStrings(password, envPassword);
  }
  const record = readAuthRecord();
  if (!record) return false;
  return verifyPassword(password, record.passwordHash);
}

export function createLocalResetCode(email: string): { ok: boolean; message: string } {
  const normalizedEmail = email.trim().toLowerCase();
  if (normalizedEmail === getAuthorizedAdminEmail() && !isPasswordManagedByEnv()) {
    const code = String(crypto.randomInt(100000, 999999));
    pendingResetToken = {
      email: normalizedEmail,
      codeHash: hashPassword(code),
      expiresAt: Date.now() + 15 * 60 * 1000,
    };
    console.log(
      `[Chai Sutta Bar Admin Reset] One-time password reset code for ${normalizedEmail}: ${code} (expires in 15 minutes)`
    );
  }
  return {
    ok: true,
    message: isPasswordManagedByEnv()
      ? 'Your admin password is managed by the ADMIN_PASSWORD secret. Update it in Settings → Secrets to reset.'
      : 'If that email matches the authorized administrator, a 6-digit reset code has been logged in the server console (valid for 15 minutes).',
  };
}

export function confirmLocalPasswordReset(
  email: string,
  code: string,
  newPassword: string
): { ok: boolean; error?: string } {
  if (isPasswordManagedByEnv()) {
    return {
      ok: false,
      error: 'Password is managed via ADMIN_PASSWORD environment secret.',
    };
  }
  const normalizedEmail = email.trim().toLowerCase();
  if (!pendingResetToken || pendingResetToken.expiresAt < Date.now()) {
    return { ok: false, error: 'Reset code expired or not requested. Please request a new code.' };
  }
  if (normalizedEmail !== pendingResetToken.email) {
    return { ok: false, error: 'Invalid email or reset code.' };
  }
  if (!verifyPassword(code.trim(), pendingResetToken.codeHash)) {
    return { ok: false, error: 'Invalid reset code.' };
  }
  if (newPassword.length < 8) {
    return { ok: false, error: 'New password must be at least 8 characters.' };
  }
  writeAuthRecord({
    email: normalizedEmail,
    passwordHash: hashPassword(newPassword),
    updatedAt: new Date().toISOString(),
  });
  pendingResetToken = null;
  return { ok: true };
}

// ============================================================================
// Storage Helpers (Supabase Storage OR confined local uploads/)
// ============================================================================
export async function storeUploadedFile(opts: {
  buffer: Buffer;
  kind: 'image' | 'logo' | 'banner' | 'audio';
  extension: string;
  mimeType: string;
  originalTitle: string;
}): Promise<MediaAsset> {
  const safeId = crypto.randomUUID();
  const filename = `${safeId}${opts.extension}`;
  const isAudio = opts.kind === 'audio';
  const bucket = isAudio ? MUSIC_BUCKET : IMAGE_BUCKET;

  const supabase = getSupabaseAdminClient();
  if (supabase) {
    const storagePath = `${opts.kind}/${filename}`;
    const { error } = await supabase.storage.from(bucket).upload(storagePath, opts.buffer, {
      contentType: opts.mimeType,
      upsert: false,
    });
    if (error) {
      throw new Error(`Cloud storage upload failed: ${error.message}`);
    }
    const { data: publicUrlData } = supabase.storage.from(bucket).getPublicUrl(storagePath);
    return {
      id: safeId,
      title: opts.originalTitle.slice(0, 120),
      url: publicUrlData.publicUrl,
      storagePath,
      kind: opts.kind,
      mimeType: opts.mimeType,
      sizeBytes: opts.buffer.length,
      uploadedAt: new Date().toISOString(),
    };
  }

  ensureDirs();
  const targetDir = isAudio ? UPLOADS_AUDIO_DIR : UPLOADS_IMAGES_DIR;
  const resolved = resolveConfinedPath(targetDir, filename);
  if (!resolved) throw new Error('Invalid upload path.');
  fs.writeFileSync(resolved, opts.buffer);

  return {
    id: safeId,
    title: opts.originalTitle.slice(0, 120),
    url: `/api/media/${isAudio ? 'audio' : 'images'}/${filename}`,
    storagePath: filename,
    kind: opts.kind,
    mimeType: opts.mimeType,
    sizeBytes: opts.buffer.length,
    uploadedAt: new Date().toISOString(),
  };
}

export async function removeStoredFile(asset: MediaAsset): Promise<void> {
  if (!asset.storagePath) return;
  const isAudio = asset.kind === 'audio';
  const bucket = isAudio ? MUSIC_BUCKET : IMAGE_BUCKET;

  const supabase = getSupabaseAdminClient();
  if (supabase && asset.url.includes('supabase')) {
    await supabase.storage.from(bucket).remove([asset.storagePath]);
    return;
  }

  const targetDir = isAudio ? UPLOADS_AUDIO_DIR : UPLOADS_IMAGES_DIR;
  const resolved = resolveConfinedPath(targetDir, asset.storagePath);
  if (resolved && fs.existsSync(resolved)) {
    fs.unlinkSync(resolved);
  }
}

// ============================================================================
// Payload Sanitizers
// ============================================================================
function clampString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function sanitizeNumber(val: unknown, fallback = 0): number {
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0) return fallback;
  return Math.round(num * 100) / 100;
}

export function sanitizeDraftUpdate(input: {
  settings?: Partial<CafeSettings>;
  categories?: MenuCategory[];
  musicTracks?: MusicTrack[];
}, fallback: PersistedCafeData['draft']): PersistedCafeData['draft'] {
  const prevSettings = fallback.settings;
  const nextSettings: CafeSettings = input.settings
    ? {
        ...prevSettings,
        cafeName: clampString(input.settings.cafeName, 100) || prevSettings.cafeName,
        displayName: clampString(input.settings.displayName, 100) || prevSettings.displayName,
        tagline: clampString(input.settings.tagline, 200),
        logoUrl: sanitizeUrl(input.settings.logoUrl),
        address: clampString(input.settings.address, 300),
        phone: clampString(input.settings.phone, 60),
        email: clampString(input.settings.email, 120),
        hours: clampString(input.settings.hours, 120),
        kitchenNote: clampString(input.settings.kitchenNote, 240),
        socialInstagram: sanitizeUrl(input.settings.socialInstagram),
        socialFacebook: sanitizeUrl(input.settings.socialFacebook),
        socialWhatsapp: sanitizeUrl(input.settings.socialWhatsapp),
        bannerEnabled: Boolean(input.settings.bannerEnabled),
        bannerTitle: clampString(input.settings.bannerTitle, 140),
        bannerSubtitle: clampString(input.settings.bannerSubtitle, 280),
        bannerImageUrl: sanitizeUrl(input.settings.bannerImageUrl),
        announcementEnabled: Boolean(input.settings.announcementEnabled),
        announcementText: clampString(input.settings.announcementText, 240),
        aboutText: clampString(input.settings.aboutText, 1200),
        musicEnabled: Boolean(input.settings.musicEnabled),
        defaultTrackId:
          typeof input.settings.defaultTrackId === 'string' && input.settings.defaultTrackId.trim()
            ? input.settings.defaultTrackId.trim()
            : null,
        publishedVersion: prevSettings.publishedVersion,
        updatedAt: new Date().toISOString(),
      }
    : prevSettings;

  const nextCategories: MenuCategory[] = Array.isArray(input.categories)
    ? input.categories.slice(0, 60).map((cat, idx) => {
        const safeCatId = clampString(cat.id, 80) || `cat-${idx + 1}`;
        const items: MenuItem[] | undefined = Array.isArray(cat.items)
          ? cat.items.slice(0, 200).map((item, iIdx) => ({
              id: clampString(item.id, 100) || `item-${safeCatId}-${iIdx + 1}`,
              categoryId: safeCatId,
              name: clampString(item.name, 120) || 'Untitled Item',
              price: sanitizeNumber(item.price, 0),
              note: clampString(item.note, 360),
              recipe: clampString(item.recipe, 2000),
              ingredients: Array.isArray(item.ingredients)
                ? item.ingredients
                    .map((g) => clampString(g, 80))
                    .filter(Boolean)
                    .slice(0, 40)
                : [],
              image: sanitizeUrl(item.image),
              imageAlt: clampString(item.imageAlt, 160),
              available: item.available !== false,
              enabled: item.enabled !== false,
              isSignature: Boolean(item.isSignature),
              isHouseSpecial: Boolean(item.isHouseSpecial),
              sortOrder: iIdx,
            }))
          : undefined;

        const momoRows: MomoRow[] | undefined = Array.isArray(cat.momoRows)
          ? cat.momoRows.slice(0, 60).map((row, rIdx) => ({
              id: clampString(row.id, 100) || `momo-${safeCatId}-${rIdx + 1}`,
              categoryId: safeCatId,
              name: clampString(row.name, 100) || 'Untitled Momo',
              note: clampString(row.note, 320),
              recipe: clampString(row.recipe, 2000),
              ingredients: Array.isArray(row.ingredients)
                ? row.ingredients
                    .map((g) => clampString(g, 80))
                    .filter(Boolean)
                    .slice(0, 40)
                : [],
              image: sanitizeUrl(row.image),
              steamPrice:
                row.steamPrice === null || row.steamPrice === undefined
                  ? null
                  : sanitizeNumber(row.steamPrice, 0),
              friedPrice: sanitizeNumber(row.friedPrice, 0),
              available: row.available !== false,
              enabled: row.enabled !== false,
              isSignature: Boolean(row.isSignature),
              sortOrder: rIdx,
            }))
          : undefined;

        const validGroups = new Set(['small-plates', 'mains', 'sweet', 'beverages']);
        const group = validGroups.has(cat.group) ? cat.group : 'mains';

        return {
          id: safeCatId,
          index: String(idx + 1).padStart(2, '0'),
          name: clampString(cat.name, 100) || 'Untitled Category',
          subtitle: clampString(cat.subtitle, 240),
          group,
          image: sanitizeUrl(cat.image),
          imageAlt: clampString(cat.imageAlt, 160),
          enabled: cat.enabled !== false,
          sortOrder: idx,
          addOnHeading: clampString(cat.addOnHeading, 80) || undefined,
          addOns: Array.isArray(cat.addOns)
            ? cat.addOns.slice(0, 30).map((a, aIdx) => ({
                id: clampString(a.id, 80) || `addon-${safeCatId}-${aIdx + 1}`,
                name: clampString(a.name, 80) || 'Add-on',
                price: sanitizeNumber(a.price, 0),
              }))
            : undefined,
          ...(momoRows ? { momoRows } : { items: items ?? [] }),
        };
      })
    : fallback.categories;

  const nextTracks: MusicTrack[] = Array.isArray(input.musicTracks)
    ? input.musicTracks.slice(0, 100).map((track, idx) => ({
        id: clampString(track.id, 100) || `track-${idx + 1}`,
        title: clampString(track.title, 120) || 'Untitled Track',
        artist: clampString(track.artist, 100) || 'Chai Sutta Bar',
        url: sanitizeUrl(track.url),
        storagePath: clampString(track.storagePath, 240) || undefined,
        sizeBytes: typeof track.sizeBytes === 'number' ? track.sizeBytes : undefined,
        isDefault: Boolean(track.isDefault),
        enabled: track.enabled !== false,
        sortOrder: idx,
        uploadedAt: typeof track.uploadedAt === 'string' ? track.uploadedAt : new Date().toISOString(),
      }))
    : fallback.musicTracks;

  return {
    settings: nextSettings,
    categories: nextCategories,
    musicTracks: nextTracks,
  };
}
