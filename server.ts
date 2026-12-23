import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import express, { Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import {
  ALLOWED_AUDIO_MIMES,
  ALLOWED_IMAGE_MIMES,
  resolveConfinedPath,
  signSessionToken,
  verifySessionToken,
} from './server/security.ts';
import {
  UPLOADS_AUDIO_DIR,
  UPLOADS_IMAGES_DIR,
  buildAdminPayload,
  buildPublicPayload,
  claimFirstRunPassword,
  confirmLocalPasswordReset,
  createLocalResetCode,
  emitMenuUpdate,
  getAuthorizedAdminEmail,
  getBackendMode,
  getSupabaseAnonClient,
  isPasswordManagedByEnv,
  isSupabaseConfigured,
  loadState,
  persistState,
  removeStoredFile,
  requiresFirstRunSetup,
  sanitizeDraftUpdate,
  storeUploadedFile,
  subscribeMenuUpdates,
  verifyLocalAdminCredentials,
} from './server/store.ts';
import { MusicTrack } from './src/types/menu.ts';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

interface AuthenticatedRequest extends Request {
  adminEmail?: string;
}

const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
});

const audioUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
});

async function extractVerifiedAdminEmail(req: Request): Promise<string | null> {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (!token) return null;

  // Try HMAC server session token first (local mode)
  const session = verifySessionToken(token);
  if (session && session.email.toLowerCase() === getAuthorizedAdminEmail()) {
    return session.email;
  }

  // Try Supabase Auth JWT if Supabase is configured
  const supabaseAnon = getSupabaseAnonClient();
  if (supabaseAnon && isSupabaseConfigured()) {
    try {
      const { data, error } = await supabaseAnon.auth.getUser(token);
      if (!error && data?.user?.email) {
        const email = data.user.email.trim().toLowerCase();
        if (email === getAuthorizedAdminEmail()) {
          return email;
        }
      }
    } catch {
      return null;
    }
  }
  return null;
}

async function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const email = await extractVerifiedAdminEmail(req);
  if (!email) {
    res.status(401).json({ error: 'Authentication required. Please log in as an authorized administrator.' });
    return;
  }
  req.adminEmail = email;
  next();
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  // Basic security headers (compatible with AI Studio preview iframe)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // =========================================================================
  // PUBLIC CUSTOMER MENU ROUTES
  // =========================================================================
  app.get('/api/menu', async (_req, res) => {
    try {
      const data = await loadState();
      res.setHeader('Cache-Control', 'no-store');
      res.json(buildPublicPayload(data));
    } catch (err) {
      console.error('[api/menu] error:', err);
      res.status(500).json({ error: 'Unable to load the café menu right now.' });
    }
  });

  // Live synchronization stream (Server-Sent Events)
  app.get('/api/menu/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    res.write('event: connected\ndata: ok\n\n');

    const keepAlive = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        // ignore
      }
    }, 25000);

    const unsubscribe = subscribeMenuUpdates(() => {
      try {
        res.write(`event: menu-updated\ndata: ${Date.now()}\n\n`);
      } catch {
        // ignore
      }
    });

    req.on('close', () => {
      clearInterval(keepAlive);
      unsubscribe();
    });
  });

  // Safe uploaded media streaming with HTTP Range support for mobile MP3 playback
  app.get('/api/media/:kind/:filename', (req, res) => {
    const { kind, filename } = req.params;
    if (kind !== 'images' && kind !== 'audio') {
      res.status(404).end();
      return;
    }
    const baseDir = kind === 'audio' ? UPLOADS_AUDIO_DIR : UPLOADS_IMAGES_DIR;
    const resolved = resolveConfinedPath(baseDir, filename);
    if (!resolved || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Media file not found.' });
      return;
    }

    const ext = path.extname(resolved).toLowerCase();
    const mimeMap: Record<string, string> = {
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
      '.webp': 'image/webp',
      '.avif': 'image/avif',
      '.mp3': 'audio/mpeg',
      '.wav': 'audio/wav',
      '.ogg': 'audio/ogg',
      '.m4a': 'audio/mp4',
    };
    const contentType = mimeMap[ext] || 'application/octet-stream';
    const stat = fs.statSync(resolved);

    res.setHeader('Content-Type', contentType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=86400');

    if (kind === 'audio') {
      const range = req.headers.range;
      res.setHeader('Accept-Ranges', 'bytes');
      if (range) {
        const match = /^bytes=(\d*)-(\d*)$/.exec(range);
        if (match) {
          const start = match[1] ? Number(match[1]) : 0;
          const end = match[2] ? Math.min(Number(match[2]), stat.size - 1) : stat.size - 1;
          if (start <= end && start < stat.size) {
            res.status(206);
            res.setHeader('Content-Range', `bytes ${start}-${end}/${stat.size}`);
            res.setHeader('Content-Length', String(end - start + 1));
            fs.createReadStream(resolved, { start, end }).pipe(res);
            return;
          }
        }
      }
    }

    res.setHeader('Content-Length', String(stat.size));
    fs.createReadStream(resolved).pipe(res);
  });

  // =========================================================================
  // ADMIN AUTHENTICATION ROUTES
  // =========================================================================
  app.get('/api/auth/status', async (req, res) => {
    const verifiedEmail = await extractVerifiedAdminEmail(req);
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      authenticated: Boolean(verifiedEmail),
      adminEmail: getAuthorizedAdminEmail(),
      requiresFirstRunSetup: requiresFirstRunSetup(),
      backendMode: getBackendMode(),
      userEmail: verifiedEmail ?? undefined,
      passwordManagedByEnv: isPasswordManagedByEnv(),
    });
  });

  app.post('/api/auth/setup', (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const result = claimFirstRunPassword(email, password);
    if (!result.ok) {
      res.status(400).json({ error: result.error || 'Setup failed.' });
      return;
    }
    const token = signSessionToken({
      email: getAuthorizedAdminEmail(),
      role: 'admin',
      mode: 'local',
    });
    res.json({
      token,
      userEmail: getAuthorizedAdminEmail(),
      backendMode: getBackendMode(),
    });
  });

  app.post('/api/auth/login', async (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Please enter both email and password.' });
      return;
    }

    if (email !== getAuthorizedAdminEmail()) {
      res.status(403).json({ error: 'This email is not authorized for administrator access.' });
      return;
    }

    const supabaseAnon = getSupabaseAnonClient();
    if (supabaseAnon && isSupabaseConfigured()) {
      try {
        const { data, error } = await supabaseAnon.auth.signInWithPassword({ email, password });
        if (error || !data?.session?.access_token) {
          res.status(401).json({ error: error?.message || 'Invalid email or password.' });
          return;
        }
        res.json({
          token: data.session.access_token,
          userEmail: email,
          backendMode: 'supabase',
        });
        return;
      } catch (err) {
        console.error('[auth/login] supabase error:', err);
        res.status(500).json({ error: 'Authentication service temporarily unavailable.' });
        return;
      }
    }

    if (requiresFirstRunSetup()) {
      res.status(409).json({
        error: 'First-time setup required. Please set your admin password first.',
      });
      return;
    }

    const ok = verifyLocalAdminCredentials(email, password);
    if (!ok) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signSessionToken({ email, role: 'admin', mode: 'local' });
    res.json({
      token,
      userEmail: email,
      backendMode: 'local',
    });
  });

  app.post('/api/auth/forgot-password', async (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!email) {
      res.status(400).json({ error: 'Please enter your administrator email address.' });
      return;
    }

    const supabaseAnon = getSupabaseAnonClient();
    if (supabaseAnon && isSupabaseConfigured()) {
      try {
        const redirectTo = process.env.APP_URL?.trim() || undefined;
        await supabaseAnon.auth.resetPasswordForEmail(email, redirectTo ? { redirectTo } : undefined);
        res.json({
          ok: true,
          mode: 'supabase',
          message: 'If that email belongs to an authorized account, a password reset link has been sent.',
        });
        return;
      } catch (err) {
        console.error('[auth/forgot] supabase error:', err);
        res.status(500).json({ error: 'Unable to send reset email right now.' });
        return;
      }
    }

    const result = createLocalResetCode(email);
    res.json({
      ...result,
      mode: 'local',
      passwordManagedByEnv: isPasswordManagedByEnv(),
    });
  });

  app.post('/api/auth/reset-confirm', (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email : '';
    const code = typeof req.body?.code === 'string' ? req.body.code : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    const result = confirmLocalPasswordReset(email, code, newPassword);
    if (!result.ok) {
      res.status(400).json({ error: result.error || 'Could not reset password.' });
      return;
    }
    res.json({ ok: true, message: 'Password updated. You can now sign in.' });
  });

  app.post('/api/auth/logout', (_req, res) => {
    res.json({ ok: true });
  });

  // =========================================================================
  // PROTECTED ADMIN ROUTES (require valid Bearer token + authorized email)
  // =========================================================================
  app.get('/api/admin/state', requireAdmin, async (_req, res) => {
    try {
      const data = await loadState();
      res.setHeader('Cache-Control', 'no-store');
      res.json(buildAdminPayload(data));
    } catch (err) {
      console.error('[admin/state] error:', err);
      res.status(500).json({ error: 'Failed to load admin dashboard state.' });
    }
  });

  app.put('/api/admin/state', requireAdmin, async (req, res) => {
    try {
      const data = await loadState();
      const nextDraft = sanitizeDraftUpdate(req.body ?? {}, data.draft);
      data.draft = nextDraft;
      data.hasDraftChanges = true;
      await persistState(data);
      res.json({
        ok: true,
        state: buildAdminPayload(data),
      });
    } catch (err) {
      console.error('[admin/state PUT] error:', err);
      res.status(500).json({ error: 'Failed to save draft changes.' });
    }
  });

  app.post('/api/admin/publish', requireAdmin, async (req, res) => {
    try {
      const data = await loadState();
      if (req.body && (req.body.settings || req.body.categories || req.body.musicTracks)) {
        data.draft = sanitizeDraftUpdate(req.body, data.draft);
      }
      const nextVersion = (data.published.settings.publishedVersion || 1) + 1;
      const now = new Date().toISOString();
      data.draft.settings = {
        ...data.draft.settings,
        publishedVersion: nextVersion,
        updatedAt: now,
      };
      data.published = structuredClone(data.draft);
      data.hasDraftChanges = false;
      await persistState(data);
      emitMenuUpdate();
      res.json({
        ok: true,
        publishedVersion: nextVersion,
        state: buildAdminPayload(data),
      });
    } catch (err) {
      console.error('[admin/publish] error:', err);
      res.status(500).json({ error: 'Failed to publish menu changes.' });
    }
  });

  app.post('/api/admin/discard', requireAdmin, async (_req, res) => {
    try {
      const data = await loadState();
      data.draft = structuredClone(data.published);
      data.hasDraftChanges = false;
      await persistState(data);
      res.json({
        ok: true,
        state: buildAdminPayload(data),
      });
    } catch (err) {
      console.error('[admin/discard] error:', err);
      res.status(500).json({ error: 'Failed to discard draft changes.' });
    }
  });

  app.post(
    '/api/admin/upload/image',
    requireAdmin,
    imageUpload.single('file'),
    async (req, res) => {
      try {
        const file = req.file;
        if (!file) {
          res.status(400).json({ error: 'Please select an image file to upload.' });
          return;
        }
        const ext = ALLOWED_IMAGE_MIMES[file.mimetype.toLowerCase()];
        if (!ext) {
          res.status(400).json({ error: 'Unsupported image format. Please use JPG, PNG, WebP, or AVIF.' });
          return;
        }
        const rawKind = typeof req.body?.kind === 'string' ? req.body.kind : 'image';
        const kind: 'image' | 'logo' | 'banner' =
          rawKind === 'logo' || rawKind === 'banner' ? rawKind : 'image';
        const title =
          typeof req.body?.title === 'string' && req.body.title.trim()
            ? req.body.title.trim()
            : path.basename(file.originalname, path.extname(file.originalname));

        const asset = await storeUploadedFile({
          buffer: file.buffer,
          kind,
          extension: ext,
          mimeType: file.mimetype,
          originalTitle: title,
        });

        const data = await loadState();
        data.mediaAssets = [asset, ...data.mediaAssets];
        await persistState(data);

        res.json({ ok: true, asset, mediaAssets: data.mediaAssets });
      } catch (err) {
        console.error('[admin/upload/image] error:', err);
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Image upload failed.',
        });
      }
    }
  );

  app.post(
    '/api/admin/upload/audio',
    requireAdmin,
    audioUpload.single('file'),
    async (req, res) => {
      try {
        const file = req.file;
        if (!file) {
          res.status(400).json({ error: 'Please select an MP3 or audio file to upload.' });
          return;
        }
        const ext =
          ALLOWED_AUDIO_MIMES[file.mimetype.toLowerCase()] ||
          (path.extname(file.originalname).toLowerCase() === '.mp3' ? '.mp3' : '');
        if (!ext) {
          res.status(400).json({ error: 'Unsupported audio format. Please upload MP3, WAV, OGG, or M4A.' });
          return;
        }
        const title =
          typeof req.body?.title === 'string' && req.body.title.trim()
            ? req.body.title.trim()
            : path.basename(file.originalname, path.extname(file.originalname));
        const artist =
          typeof req.body?.artist === 'string' && req.body.artist.trim()
            ? req.body.artist.trim()
            : 'Chai Sutta Bar';

        const asset = await storeUploadedFile({
          buffer: file.buffer,
          kind: 'audio',
          extension: ext,
          mimeType: file.mimetype === 'application/octet-stream' ? 'audio/mpeg' : file.mimetype,
          originalTitle: title,
        });

        const data = await loadState();
        const isFirst = data.draft.musicTracks.length === 0;
        const newTrack: MusicTrack = {
          id: asset.id,
          title: asset.title,
          artist,
          url: asset.url,
          storagePath: asset.storagePath,
          sizeBytes: asset.sizeBytes,
          isDefault: isFirst,
          enabled: true,
          sortOrder: data.draft.musicTracks.length,
          uploadedAt: asset.uploadedAt,
        };

        data.mediaAssets = [asset, ...data.mediaAssets];
        data.draft.musicTracks = [...data.draft.musicTracks, newTrack];
        if (isFirst && !data.draft.settings.defaultTrackId) {
          data.draft.settings.defaultTrackId = newTrack.id;
        }
        data.hasDraftChanges = true;
        await persistState(data);

        res.json({ ok: true, track: newTrack, state: buildAdminPayload(data) });
      } catch (err) {
        console.error('[admin/upload/audio] error:', err);
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Audio upload failed.',
        });
      }
    }
  );

  app.post(
    '/api/admin/upload/audio/replace/:id',
    requireAdmin,
    audioUpload.single('file'),
    async (req, res) => {
      try {
        const { id } = req.params;
        const file = req.file;
        if (!file) {
          res.status(400).json({ error: 'Please select an MP3 or audio file to replace this song.' });
          return;
        }
        const ext =
          ALLOWED_AUDIO_MIMES[file.mimetype.toLowerCase()] ||
          (path.extname(file.originalname).toLowerCase() === '.mp3' ? '.mp3' : '');
        if (!ext) {
          res.status(400).json({ error: 'Unsupported audio format. Please upload MP3, WAV, OGG, or M4A.' });
          return;
        }

        const data = await loadState();
        const existingTrack = data.draft.musicTracks.find((t) => t.id === id);
        if (!existingTrack) {
          res.status(404).json({ error: 'Song not found in playlist.' });
          return;
        }

        const asset = await storeUploadedFile({
          buffer: file.buffer,
          kind: 'audio',
          extension: ext,
          mimeType: file.mimetype === 'application/octet-stream' ? 'audio/mpeg' : file.mimetype,
          originalTitle: existingTrack.title || path.basename(file.originalname, path.extname(file.originalname)),
        });

        // Clean up previous uploaded physical file (preserve bundled seed audio files)
        if (existingTrack.storagePath) {
          const oldAsset = data.mediaAssets.find((a) => a.storagePath === existingTrack.storagePath);
          if (oldAsset) {
            await removeStoredFile(oldAsset);
          }
        }

        const updatedTrack: MusicTrack = {
          ...existingTrack,
          url: asset.url,
          storagePath: asset.storagePath,
          sizeBytes: asset.sizeBytes,
          uploadedAt: asset.uploadedAt,
        };

        data.mediaAssets = [
          asset,
          ...data.mediaAssets.filter((a) => a.id !== existingTrack.id && a.storagePath !== existingTrack.storagePath),
        ];
        data.draft.musicTracks = data.draft.musicTracks.map((t) =>
          t.id === id ? updatedTrack : t
        );
        data.hasDraftChanges = true;
        await persistState(data);

        res.json({ ok: true, track: updatedTrack, state: buildAdminPayload(data) });
      } catch (err) {
        console.error('[admin/upload/audio/replace] error:', err);
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Failed to replace audio file.',
        });
      }
    }
  );

  app.delete('/api/admin/media/:id', requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const data = await loadState();
      const target = data.mediaAssets.find((a) => a.id === id);
      if (!target) {
        res.status(404).json({ error: 'Media asset not found.' });
        return;
      }

      // Only delete physical storage file for uploaded assets (preserve bundled seed images)
      if (target.storagePath) {
        await removeStoredFile(target);
      }

      data.mediaAssets = data.mediaAssets.filter((a) => a.id !== id);
      if (target.kind === 'audio') {
        data.draft.musicTracks = data.draft.musicTracks.filter((t) => t.id !== id);
        data.published.musicTracks = data.published.musicTracks.filter((t) => t.id !== id);
        if (data.draft.settings.defaultTrackId === id) {
          data.draft.settings.defaultTrackId = data.draft.musicTracks[0]?.id ?? null;
        }
      }
      data.hasDraftChanges = true;
      await persistState(data);
      res.json({ ok: true, state: buildAdminPayload(data) });
    } catch (err) {
      console.error('[admin/media DELETE] error:', err);
      res.status(500).json({ error: 'Failed to delete media asset.' });
    }
  });

  // Handle multer upload errors gracefully
  app.use((err: Error, _req: Request, res: Response, next: NextFunction) => {
    if (err instanceof multer.MulterError) {
      res.status(400).json({
        error:
          err.code === 'LIMIT_FILE_SIZE'
            ? 'File is too large. Images max 8 MB; audio files max 25 MB.'
            : err.message,
      });
      return;
    }
    next(err);
  });

  // =========================================================================
  // VITE DEV MIDDLEWARE OR PRODUCTION STATIC ASSETS
  // =========================================================================
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Chai Sutta Bar] Server listening on http://0.0.0.0:${PORT} (${getBackendMode()} mode)`);
  });
}

startServer().catch((err) => {
  console.error('[Chai Sutta Bar] Fatal startup error:', err);
  process.exit(1);
});
