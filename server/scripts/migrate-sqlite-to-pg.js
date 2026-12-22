/**
 * Safe, idempotent migration script: SQLite (read-only) -> PostgreSQL (Neon / Supabase).
 *
 * - NEVER modifies or deletes server/data.sqlite.
 * - Normalizes legacy gender labels ('Groom' -> 'Male', 'Bride' -> 'Female').
 * - Preserves settings, gallery rows, marriage profiles, publication status, and timestamps.
 * - Optional: if Cloudinary credentials are set AND local image files exist in server/uploads,
 *   uploads them automatically to Cloudinary and updates the Postgres records.
 *
 * Usage (from server/):
 *   DATABASE_URL="postgres://..." node scripts/migrate-sqlite-to-pg.js
 */
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import Database from 'better-sqlite3';
import pg from 'pg';
import { createStorage } from '../lib/storage.js';
import { DEFAULT_VISIBILITY, PROFILE_FIELD_MAP, normalizeGender, normalizeVisibility } from '../lib/profileSchema.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '..', '.env') });
dotenv.config({ path: path.join(__dirname, '..', '..', '.env.local') });
const sqlitePath = path.resolve(process.env.SQLITE_PATH || path.join(__dirname, '..', 'data.sqlite'));
const uploadsDir = path.resolve(path.join(__dirname, '..', 'uploads'));
const databaseUrl = (process.env.DATABASE_URL || '').trim();

if (!databaseUrl || !/^postgres(ql)?:\/\//i.test(databaseUrl)) {
  console.error('ERROR: Please set DATABASE_URL to your PostgreSQL connection string (e.g. from Neon or Supabase).');
  process.exit(1);
}

if (!fs.existsSync(sqlitePath)) {
  console.error(`ERROR: SQLite database not found at ${sqlitePath}`);
  process.exit(1);
}

function guessMime(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.png') return 'image/png';
  if (ext === '.webp') return 'image/webp';
  if (ext === '.avif') return 'image/avif';
  return 'image/jpeg';
}

async function run() {
  console.log(`Reading SQLite database (read-only): ${sqlitePath}`);
  const sqlite = new Database(sqlitePath, { readonly: true });

  const ssl = process.env.DATABASE_SSL === 'false'
    ? false
    : (/localhost|127\.0\.0\.1/i.test(databaseUrl) ? false : { rejectUnauthorized: false });

  const pool = new pg.Pool({ connectionString: databaseUrl, ssl });
  const storage = createStorage({ uploadsDir });
  console.log(`Image upload mode during migration: ${storage.mode}`);

  // Ensure Postgres schema exists
  await pool.query(`
    CREATE TABLE IF NOT EXISTS settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      data JSONB NOT NULL
    );

    CREATE TABLE IF NOT EXISTS gallery (
      id SERIAL PRIMARY KEY,
      filename TEXT NOT NULL,
      caption TEXT DEFAULT '',
      url TEXT DEFAULT '',
      storage_provider TEXT DEFAULT 'local',
      created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS profiles (
      id SERIAL PRIMARY KEY,
      gender TEXT NOT NULL,
      age INTEGER NOT NULL,
      date_of_birth TEXT DEFAULT '',
      height TEXT DEFAULT '',
      marital_status TEXT DEFAULT 'Never married',
      religion TEXT DEFAULT '',
      sect TEXT DEFAULT '',
      caste TEXT DEFAULT '',
      mother_tongue TEXT DEFAULT '',
      nationality TEXT DEFAULT '',
      city TEXT NOT NULL,
      country TEXT DEFAULT '',
      education TEXT DEFAULT '',
      profession TEXT DEFAULT '',
      organization TEXT DEFAULT '',
      monthly_income TEXT DEFAULT '',
      father_profession TEXT DEFAULT '',
      mother_profession TEXT DEFAULT '',
      brothers INTEGER,
      sisters INTEGER,
      married_brothers INTEGER,
      married_sisters INTEGER,
      family_type TEXT DEFAULT '',
      family_residence TEXT DEFAULT '',
      preferred_age_range TEXT DEFAULT '',
      preferred_height TEXT DEFAULT '',
      preferred_education TEXT DEFAULT '',
      preferred_city TEXT DEFAULT '',
      preferred_profession TEXT DEFAULT '',
      other_expectations TEXT DEFAULT '',
      introduction TEXT DEFAULT '',
      hobbies TEXT DEFAULT '',
      additional_notes TEXT DEFAULT '',
      filename TEXT,
      image_provider TEXT DEFAULT 'local',
      visibility_json TEXT NOT NULL DEFAULT '{}',
      published BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    );
  `);

  const tables = new Set(
    sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((t) => t.name)
  );

  // 1. Migrate settings
  if (tables.has('settings')) {
    const row = sqlite.prepare('SELECT data FROM settings WHERE id = 1').get();
    if (row?.data) {
      await pool.query(
        `INSERT INTO settings (id, data) VALUES (1, $1::jsonb)
         ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`,
        [row.data]
      );
      console.log('✓ Migrated website settings.');
    }
  }

  // 2. Migrate gallery
  let galleryMigrated = 0;
  let gallerySkipped = 0;
  if (tables.has('gallery')) {
    const rows = sqlite.prepare('SELECT * FROM gallery ORDER BY id ASC').all();
    for (const row of rows) {
      const exists = await pool.query('SELECT id FROM gallery WHERE id = $1', [row.id]);
      if (exists.rowCount > 0) {
        gallerySkipped++;
        continue;
      }

      let filename = row.filename;
      let url = row.url || `/uploads/${row.filename}`;
      let provider = row.storage_provider || 'local';

      const localPath = path.join(uploadsDir, path.basename(String(row.filename || '')));
      if (storage.isCloudinary && row.filename && fs.existsSync(localPath) && provider !== 'cloudinary') {
        const buffer = await fs.promises.readFile(localPath);
        const uploaded = await storage.saveGalleryImage({
          buffer,
          mimetype: guessMime(localPath)
        });
        filename = uploaded.filename;
        url = uploaded.url;
        provider = 'cloudinary';
        console.log(`  ↑ Uploaded gallery image #${row.id} to Cloudinary.`);
      } else if (row.filename && !fs.existsSync(localPath) && provider !== 'cloudinary') {
        console.warn(`  ! Warning: gallery image #${row.id} file missing locally (${row.filename}).`);
      }

      await pool.query(
        `INSERT INTO gallery (id, filename, caption, url, storage_provider, created_at)
         VALUES ($1, $2, $3, $4, $5, COALESCE($6::timestamptz, CURRENT_TIMESTAMP))`,
        [row.id, filename, row.caption || '', url, provider, row.created_at || null]
      );
      galleryMigrated++;
    }
    await pool.query(
      "SELECT setval(pg_get_serial_sequence('gallery', 'id'), COALESCE((SELECT MAX(id) FROM gallery), 1), (SELECT COUNT(*) > 0 FROM gallery))"
    );
    console.log(`✓ Gallery: ${galleryMigrated} migrated, ${gallerySkipped} already present.`);
  }

  // 3. Migrate profiles
  let profilesMigrated = 0;
  let profilesSkipped = 0;
  if (tables.has('profiles')) {
    const rows = sqlite.prepare('SELECT * FROM profiles ORDER BY id ASC').all();
    const cols = PROFILE_FIELD_MAP.map((f) => f.column);

    for (const row of rows) {
      const exists = await pool.query('SELECT id FROM profiles WHERE id = $1', [row.id]);
      if (exists.rowCount > 0) {
        profilesSkipped++;
        continue;
      }

      let filename = row.filename || null;
      let imageProvider = row.image_provider || (filename ? 'local' : null);

      if (filename) {
        const localPath = path.join(uploadsDir, path.basename(String(filename)));
        if (storage.isCloudinary && fs.existsSync(localPath) && imageProvider !== 'cloudinary') {
          const buffer = await fs.promises.readFile(localPath);
          const uploaded = await storage.saveProfilePhoto({
            buffer,
            mimetype: guessMime(localPath)
          });
          filename = uploaded.filename;
          imageProvider = 'cloudinary';
          console.log(`  ↑ Uploaded profile #${row.id} photo to Cloudinary (authenticated/private).`);
        } else if (!fs.existsSync(localPath) && imageProvider !== 'cloudinary') {
          console.warn(
            `  ! Warning: profile #${row.id} references "${filename}", which was not found in server/uploads/. Clearing missing photo reference.`
          );
          filename = null;
          imageProvider = null;
        }
      }

      const visibility = row.visibility_json
        ? normalizeVisibility(row.visibility_json)
        : { ...DEFAULT_VISIBILITY };
      if (!filename) visibility.photo = false;

      const fieldValues = PROFILE_FIELD_MAP.map((f) => {
        if (f.key === 'gender') return normalizeGender(row[f.column]);
        if (f.type === 'int') return Number(row[f.column]);
        if (f.type === 'nullable_int') {
          const v = row[f.column];
          return v === null || v === undefined || v === '' ? null : Number(v);
        }
        return row[f.column] ?? (f.key === 'maritalStatus' ? 'Never married' : '');
      });

      const allCols = [
        'id',
        ...cols,
        'filename',
        'image_provider',
        'visibility_json',
        'published',
        'created_at',
        'updated_at'
      ];
      const allValues = [
        row.id,
        ...fieldValues,
        filename,
        imageProvider,
        JSON.stringify(visibility),
        Boolean(row.published),
        row.created_at || null,
        row.updated_at || null
      ];

      const placeholders = allValues.map((_, i) => {
        const idx = i + 1;
        if (allCols[i] === 'created_at' || allCols[i] === 'updated_at') {
          return `COALESCE($${idx}::timestamptz, CURRENT_TIMESTAMP)`;
        }
        return `$${idx}`;
      });

      await pool.query(
        `INSERT INTO profiles (${allCols.join(', ')}) VALUES (${placeholders.join(', ')})`,
        allValues
      );
      profilesMigrated++;
    }

    await pool.query(
      "SELECT setval(pg_get_serial_sequence('profiles', 'id'), COALESCE((SELECT MAX(id) FROM profiles), 1), (SELECT COUNT(*) > 0 FROM profiles))"
    );
    console.log(`✓ Profiles: ${profilesMigrated} migrated, ${profilesSkipped} already present.`);
  }

  sqlite.close();
  await pool.end();
  console.log('\nMigration finished safely. Your original server/data.sqlite was NOT modified or deleted.');
}

run().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
