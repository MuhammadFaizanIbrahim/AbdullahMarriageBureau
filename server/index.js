import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import { createDatabase } from './lib/db.js';
import { createStorage, hasValidImageMagicBytes } from './lib/storage.js';
import {
  DEFAULT_SETTINGS,
  extractProfilePayload,
  validateProfilePayload,
  toAdminProfile,
  toPublicProfile
} from './lib/profileSchema.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '.env') });
dotenv.config({ path: path.join(__dirname, '..', '.env.local') });

const isProduction = process.env.NODE_ENV === 'production';
const port = Number(process.env.PORT || 4000);
const uploadsDir = path.join(__dirname, 'uploads');

// Security configuration checks
const JWT_SECRET = (process.env.JWT_SECRET || '').trim() || (isProduction ? '' : 'dev-only-change-me');
const ADMIN_USERNAME = (process.env.ADMIN_USERNAME || 'admin').trim();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD !== undefined
  ? process.env.ADMIN_PASSWORD
  : (isProduction ? '' : 'ChangeThisPassword123!');
const ADMIN_PASSWORD_HASH = (process.env.ADMIN_PASSWORD_HASH || '').trim();

if (isProduction) {
  if (!JWT_SECRET || JWT_SECRET === 'dev-only-change-me' || JWT_SECRET.length < 32) {
    console.error('FATAL: In production, JWT_SECRET must be set to a random string of at least 32 characters.');
    process.exit(1);
  }
  if (!ADMIN_PASSWORD_HASH && (!ADMIN_PASSWORD || ADMIN_PASSWORD === 'ChangeThisPassword123!')) {
    console.error('FATAL: In production, set a strong ADMIN_PASSWORD or ADMIN_PASSWORD_HASH.');
    process.exit(1);
  }
  if (!process.env.CLIENT_ORIGIN) {
    console.error('FATAL: In production, CLIENT_ORIGIN must be set to your deployed frontend URL.');
    process.exit(1);
  }
}

const allowedOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean);

const app = express();
app.set('trust proxy', 1);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' }
  })
);

app.use(
  cors({
    origin(origin, callback) {
      // Allow non-browser requests (health checks, server-to-server)
      if (!origin) return callback(null, true);
      const clean = origin.replace(/\/+$/, '');
      if (allowedOrigins.includes(clean)) return callback(null, true);
      if (!isProduction && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(clean)) {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS'));
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
  })
);

app.use(express.json({ limit: '1mb' }));

app.use('/api', (_req, res, next) => {
  res.set({
    'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
    Pragma: 'no-cache',
    Expires: '0'
  });
  next();
});

// Block direct public access to any local profile photos stored in uploadsDir.
app.use('/uploads', (req, res, next) => {
  const filename = path.basename(req.path || '');
  if (filename.startsWith('profile-')) {
    return res.status(403).json({ error: 'Private photo access denied.' });
  }
  next();
});
app.use('/uploads', express.static(uploadsDir, { fallthrough: true }));

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many login attempts. Please wait 15 minutes and try again.' }
});

const PROFILE_ALLOWED_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const GALLERY_ALLOWED_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);

function createUploadMiddleware(allowedMimes, message) {
  return multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 8 * 1024 * 1024 },
    fileFilter(_req, file, cb) {
      if (!allowedMimes.has(file.mimetype)) {
        return cb(new Error(message));
      }
      cb(null, true);
    }
  });
}

const uploadProfileImage = createUploadMiddleware(
  PROFILE_ALLOWED_MIMES,
  'Only JPG, JPEG, PNG and WEBP images are allowed for profile photos.'
);
const uploadGalleryImage = createUploadMiddleware(
  GALLERY_ALLOWED_MIMES,
  'Only JPG, JPEG, PNG, WEBP and AVIF images are allowed for gallery images.'
);

function parseId(raw) {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function safeEqualString(a, b) {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) {
    // Still run timingSafeEqual to avoid leaking length timing trivially
    crypto.timingSafeEqual(bufA, bufA);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

function auth(req, res, next) {
  const header = req.headers.authorization || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return res.status(401).json({ error: 'Please sign in to continue.' });
  }
  try {
    req.admin = jwt.verify(match[1], JWT_SECRET);
    return next();
  } catch {
    return res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
  }
}

function formatGalleryItem(item) {
  const url = item.url && /^https?:\/\//i.test(item.url)
    ? item.url
    : `/uploads/${item.filename}`;
  return {
    id: Number(item.id),
    filename: item.filename,
    caption: item.caption || '',
    url,
    storageProvider: item.storage_provider || 'local'
  };
}

const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

const db = await createDatabase();
const storage = createStorage({ uploadsDir });

// Health check for Render / monitoring
app.get(
  '/api/health',
  asyncHandler(async (_req, res) => {
    await db.healthCheck();
    res.json({
      status: 'ok',
      database: db.mode,
      storage: storage.mode,
      timestamp: new Date().toISOString()
    });
  })
);

// Public site payload (ONLY published profiles with ONLY admin-approved public fields)
app.get(
  '/api/site',
  asyncHandler(async (_req, res) => {
    const [settings, galleryRows, profileRows] = await Promise.all([
      db.getSettings(),
      db.listGallery(),
      db.listProfiles({ publishedOnly: true })
    ]);

    res.json({
      settings: { ...DEFAULT_SETTINGS, ...(settings || {}) },
      gallery: galleryRows.map(formatGalleryItem),
      profiles: profileRows.map(toPublicProfile).filter(Boolean)
    });
  })
);

// Public single profile endpoint (ONLY if published, ONLY public fields)
app.get(
  '/api/profiles/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid profile ID.' });
    const row = await db.getProfile(id);
    if (!row || !row.published) {
      return res.status(404).json({ error: 'Profile not found.' });
    }
    res.json({ profile: toPublicProfile(row) });
  })
);

// Public profile photo endpoint (STRICTLY checks published AND visibility.photo === true)
app.get(
  '/api/profiles/:id/image',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(404).json({ error: 'Profile photo not found.' });
    const row = await db.getProfile(id);
    if (!row || !row.published || !row.filename) {
      return res.status(404).json({ error: 'Profile photo not found.' });
    }
    const pub = toPublicProfile(row);
    if (!pub?.hasPhoto) {
      return res.status(404).json({ error: 'Profile photo is private.' });
    }
    return storage.sendProfilePhoto(res, row);
  })
);

// Admin login
app.post(
  '/api/admin/login',
  loginLimiter,
  asyncHandler(async (req, res) => {
    const { username, password } = req.body || {};
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required.' });
    }

    const userMatches = safeEqualString(String(username).trim(), ADMIN_USERNAME);
    let passMatches = false;
    if (ADMIN_PASSWORD_HASH) {
      passMatches = await bcrypt.compare(String(password), ADMIN_PASSWORD_HASH);
    } else {
      passMatches = safeEqualString(String(password), ADMIN_PASSWORD);
    }

    if (!userMatches || !passMatches) {
      return res.status(401).json({ error: 'Incorrect username or password.' });
    }

    const token = jwt.sign({ username: ADMIN_USERNAME, role: 'admin' }, JWT_SECRET, {
      expiresIn: '12h'
    });
    res.json({ token, username: ADMIN_USERNAME });
  })
);

// Admin session/status check
app.get('/api/admin/meta', auth, (_req, res) => {
  res.json({
    username: ADMIN_USERNAME,
    database: db.mode,
    storage: storage.mode
  });
});

// Admin settings
app.put(
  '/api/admin/settings',
  auth,
  asyncHandler(async (req, res) => {
    const current = { ...DEFAULT_SETTINGS, ...(await db.getSettings()) };
    const allowed = [
      'businessName',
      'eyebrow',
      'headline',
      'intro',
      'phone',
      'email',
      'location',
      'primaryCta',
      'trustItems',
      'footerLine',
      'footerItems'
    ];
    for (const key of allowed) {
      if (req.body[key] === undefined) continue;
      if (key === 'trustItems') {
        if (Array.isArray(req.body[key])) {
          current[key] = req.body[key].slice(0, 6).map((item) => ({
            title: String(item?.title || '').trim(),
            detail: String(item?.detail || '').trim(),
            icon: String(item?.icon || 'heart').trim()
          }));
        }
      } else if (key === 'footerItems') {
        if (Array.isArray(req.body[key])) {
          current[key] = req.body[key].map((item) => String(item || '').trim()).filter(Boolean);
        }
      } else {
        current[key] = String(req.body[key] ?? '').trim();
      }
    }
    const saved = await db.saveSettings(current);
    res.json({ settings: saved });
  })
);

// Admin profiles list
app.get(
  '/api/admin/profiles',
  auth,
  asyncHandler(async (_req, res) => {
    const rows = await db.listProfiles({ publishedOnly: false });
    res.json({ profiles: rows.map(toAdminProfile) });
  })
);

// Admin create profile
app.post(
  '/api/admin/profiles',
  auth,
  uploadProfileImage.single('image'),
  asyncHandler(async (req, res) => {
    const payload = extractProfilePayload(req.body);
    const error = validateProfilePayload(payload);
    if (error) {
      return res.status(400).json({ error });
    }

    let filename = null;
    let imageProvider = null;

    if (req.file) {
      if (!hasValidImageMagicBytes(req.file.buffer, req.file.mimetype)) {
        return res.status(400).json({
          error: 'The uploaded file does not appear to be a valid JPG, PNG, or WEBP image.'
        });
      }
      const savedImg = await storage.saveProfilePhoto(req.file);
      filename = savedImg.filename;
      imageProvider = savedImg.provider;
    }

    const row = await db.createProfile(payload, { filename, imageProvider });
    res.status(201).json({ profile: toAdminProfile(row) });
  })
);

// Admin update profile (preserves existing data & handles photo replace / remove)
app.put(
  '/api/admin/profiles/:id',
  auth,
  uploadProfileImage.single('image'),
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid profile ID.' });

    const existing = await db.getProfile(id);
    if (!existing) {
      return res.status(404).json({ error: 'Profile not found.' });
    }

    const payload = extractProfilePayload(req.body, existing);
    const error = validateProfilePayload(payload);
    if (error) {
      return res.status(400).json({ error });
    }

    let filename = existing.filename || null;
    let imageProvider = existing.image_provider || (filename ? 'local' : null);
    let oldImageToDelete = null;

    const removePhoto = String(req.body.removePhoto || '').toLowerCase() === 'true';

    if (req.file) {
      if (!hasValidImageMagicBytes(req.file.buffer, req.file.mimetype)) {
        return res.status(400).json({
          error: 'The uploaded file does not appear to be a valid JPG, PNG, or WEBP image.'
        });
      }
      const savedImg = await storage.saveProfilePhoto(req.file);
      if (existing.filename) {
        oldImageToDelete = {
          filename: existing.filename,
          provider: existing.image_provider || 'local'
        };
      }
      filename = savedImg.filename;
      imageProvider = savedImg.provider;
    } else if (removePhoto && existing.filename) {
      oldImageToDelete = {
        filename: existing.filename,
        provider: existing.image_provider || 'local'
      };
      filename = null;
      imageProvider = null;
      // Also reset photo visibility when photo is removed
      payload.visibility.photo = false;
    }

    const updated = await db.updateProfile(id, payload, { filename, imageProvider });

    if (oldImageToDelete) {
      await storage.deleteImage(oldImageToDelete.filename, oldImageToDelete.provider, true);
    }

    res.json({ profile: toAdminProfile(updated) });
  })
);

// Admin publish / unpublish profile
app.patch(
  '/api/admin/profiles/:id/publish',
  auth,
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid profile ID.' });

    const existing = await db.getProfile(id);
    if (!existing) return res.status(404).json({ error: 'Profile not found.' });

    const published = Boolean(req.body?.published);
    const updated = await db.setProfilePublished(id, published);
    res.json({ profile: toAdminProfile(updated) });
  })
);

// Admin profile photo viewer (authenticated only)
app.get(
  '/api/admin/profiles/:id/image',
  auth,
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid profile ID.' });
    const row = await db.getProfile(id);
    if (!row?.filename) {
      return res.status(404).json({ error: 'Profile photo not found.' });
    }
    return storage.sendProfilePhoto(res, row);
  })
);

// Admin delete profile (removes DB row AND stored photo)
app.delete(
  '/api/admin/profiles/:id',
  auth,
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid profile ID.' });

    const existing = await db.getProfile(id);
    if (!existing) return res.status(404).json({ error: 'Profile not found.' });

    await db.deleteProfile(id);
    if (existing.filename) {
      await storage.deleteImage(existing.filename, existing.image_provider || 'local', true);
    }
    res.json({ success: true });
  })
);

// Admin gallery upload
app.post(
  '/api/admin/gallery',
  auth,
  uploadGalleryImage.single('image'),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      return res.status(400).json({ error: 'Choose an image first.' });
    }
    if (!hasValidImageMagicBytes(req.file.buffer, req.file.mimetype)) {
      return res.status(400).json({
        error: 'The uploaded file does not appear to be a valid image.'
      });
    }

    const savedImg = await storage.saveGalleryImage(req.file);
    const caption = String(req.body?.caption || '').trim().slice(0, 200);
    const item = await db.addGalleryItem({
      filename: savedImg.filename,
      caption,
      url: savedImg.url,
      storageProvider: savedImg.provider
    });

    res.status(201).json({ image: formatGalleryItem(item) });
  })
);

// Admin gallery delete
app.delete(
  '/api/admin/gallery/:id',
  auth,
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid image ID.' });

    const item = await db.getGalleryItem(id);
    if (!item) return res.status(404).json({ error: 'Image not found.' });

    await db.deleteGalleryItem(id);
    await storage.deleteImage(item.filename, item.storage_provider || 'local', false);
    res.json({ success: true });
  })
);

// 404 for unknown API routes
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// Centralized error handler
app.use((err, _req, res, _next) => {
  if (err?.message === 'Not allowed by CORS') {
    return res.status(403).json({ error: 'Origin not allowed.' });
  }
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ error: 'Image must be 8 MB or smaller.' });
    }
    return res.status(400).json({ error: err.message });
  }
  if (err?.message && /Only JPG|allowed/i.test(err.message)) {
    return res.status(400).json({ error: err.message });
  }

  if (err?.isSafeMessage) {
    return res.status(err.statusCode || 502).json({ error: err.message });
  }

  console.error('Server error:', err);
  res.status(500).json({
    error: isProduction ? 'An unexpected server error occurred.' : (err?.message || 'Server error.')
  });
});

app.listen(port, () => {
  console.log(
    `Abdullah Marriage Bureau API running on http://localhost:${port} (db=${db.mode}, storage=${storage.mode})`
  );
});
