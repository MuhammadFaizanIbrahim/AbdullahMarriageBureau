import path from 'path';
import { fileURLToPath } from 'url';
import { DEFAULT_SETTINGS, DEFAULT_VISIBILITY, PROFILE_FIELD_MAP, normalizeGender } from './profileSchema.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const defaultSqlitePath = path.join(__dirname, '..', 'data.sqlite');

const NEW_SQLITE_COLUMNS = [
  { name: 'date_of_birth', def: "TEXT DEFAULT ''" },
  { name: 'religion', def: "TEXT DEFAULT ''" },
  { name: 'sect', def: "TEXT DEFAULT ''" },
  { name: 'caste', def: "TEXT DEFAULT ''" },
  { name: 'mother_tongue', def: "TEXT DEFAULT ''" },
  { name: 'nationality', def: "TEXT DEFAULT ''" },
  { name: 'country', def: "TEXT DEFAULT ''" },
  { name: 'organization', def: "TEXT DEFAULT ''" },
  { name: 'monthly_income', def: "TEXT DEFAULT ''" },
  { name: 'father_profession', def: "TEXT DEFAULT ''" },
  { name: 'mother_profession', def: "TEXT DEFAULT ''" },
  { name: 'brothers', def: 'INTEGER' },
  { name: 'sisters', def: 'INTEGER' },
  { name: 'married_brothers', def: 'INTEGER' },
  { name: 'married_sisters', def: 'INTEGER' },
  { name: 'family_type', def: "TEXT DEFAULT ''" },
  { name: 'family_residence', def: "TEXT DEFAULT ''" },
  { name: 'preferred_age_range', def: "TEXT DEFAULT ''" },
  { name: 'preferred_height', def: "TEXT DEFAULT ''" },
  { name: 'preferred_education', def: "TEXT DEFAULT ''" },
  { name: 'preferred_city', def: "TEXT DEFAULT ''" },
  { name: 'preferred_profession', def: "TEXT DEFAULT ''" },
  { name: 'other_expectations', def: "TEXT DEFAULT ''" },
  { name: 'hobbies', def: "TEXT DEFAULT ''" },
  { name: 'additional_notes', def: "TEXT DEFAULT ''" },
  { name: 'image_provider', def: "TEXT DEFAULT 'local'" },
  { name: 'visibility_json', def: `TEXT DEFAULT '${JSON.stringify(DEFAULT_VISIBILITY).replace(/'/g, "''")}'` }
];

const GALLERY_NEW_SQLITE_COLUMNS = [
  { name: 'url', def: "TEXT DEFAULT ''" },
  { name: 'storage_provider', def: "TEXT DEFAULT 'local'" }
];

function isPostgresUrl(url) {
  return Boolean(url && /^postgres(ql)?:\/\//i.test(url.trim()));
}

function getSslConfig(databaseUrl) {
  if (process.env.DATABASE_SSL === 'false') return false;
  if (/localhost|127\.0\.0\.1/i.test(databaseUrl) && process.env.DATABASE_SSL !== 'true') return false;
  return { rejectUnauthorized: false };
}

export async function createDatabase() {
  const databaseUrl = (process.env.DATABASE_URL || '').trim();

  if (isPostgresUrl(databaseUrl)) {
    const pg = await import('pg');
    const Pool = pg.default?.Pool || pg.Pool;
    const pool = new Pool({
      connectionString: databaseUrl,
      ssl: getSslConfig(databaseUrl),
      max: 10,
      idleTimeoutMillis: 30000
    });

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

    const existingSettings = await pool.query('SELECT id FROM settings WHERE id = 1');
    if (existingSettings.rowCount === 0) {
      await pool.query('INSERT INTO settings (id, data) VALUES (1, $1::jsonb)', [
        JSON.stringify(DEFAULT_SETTINGS)
      ]);
    }

    const profileCols = PROFILE_FIELD_MAP.map((f) => f.column);

    return {
      mode: 'postgres',
      async healthCheck() {
        await pool.query('SELECT 1');
        return true;
      },
      async getSettings() {
        const { rows } = await pool.query('SELECT data FROM settings WHERE id = 1');
        return rows[0]?.data || DEFAULT_SETTINGS;
      },
      async saveSettings(data) {
        await pool.query(
          'INSERT INTO settings (id, data) VALUES (1, $1::jsonb) ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data',
          [JSON.stringify(data)]
        );
        return data;
      },
      async listGallery() {
        const { rows } = await pool.query(
          'SELECT id, filename, caption, url, storage_provider, created_at FROM gallery ORDER BY id DESC'
        );
        return rows;
      },
      async getGalleryItem(id) {
        const { rows } = await pool.query('SELECT * FROM gallery WHERE id = $1', [id]);
        return rows[0] || null;
      },
      async addGalleryItem({ filename, caption, url, storageProvider }) {
        const { rows } = await pool.query(
          'INSERT INTO gallery (filename, caption, url, storage_provider) VALUES ($1, $2, $3, $4) RETURNING *',
          [filename, caption || '', url || '', storageProvider || 'local']
        );
        return rows[0];
      },
      async deleteGalleryItem(id) {
        await pool.query('DELETE FROM gallery WHERE id = $1', [id]);
      },
      async listProfiles({ publishedOnly = false } = {}) {
        const sql = publishedOnly
          ? 'SELECT * FROM profiles WHERE published = TRUE ORDER BY id DESC'
          : 'SELECT * FROM profiles ORDER BY id DESC';
        const { rows } = await pool.query(sql);
        return rows;
      },
      async getProfile(id) {
        const { rows } = await pool.query('SELECT * FROM profiles WHERE id = $1', [id]);
        return rows[0] || null;
      },
      async createProfile(payload, { filename = null, imageProvider = 'local' } = {}) {
        const cols = [...profileCols, 'filename', 'image_provider', 'visibility_json', 'published'];
        const values = [
          ...PROFILE_FIELD_MAP.map((f) => payload[f.key]),
          filename,
          filename ? imageProvider : null,
          JSON.stringify(payload.visibility || DEFAULT_VISIBILITY),
          false
        ];
        const placeholders = values.map((_, i) => `$${i + 1}`).join(', ');
        const { rows } = await pool.query(
          `INSERT INTO profiles (${cols.join(', ')}) VALUES (${placeholders}) RETURNING *`,
          values
        );
        return rows[0];
      },
      async updateProfile(id, payload, { filename, imageProvider }) {
        const sets = [];
        const values = [];
        PROFILE_FIELD_MAP.forEach((f) => {
          values.push(payload[f.key]);
          sets.push(`${f.column} = $${values.length}`);
        });
        values.push(filename);
        sets.push(`filename = $${values.length}`);
        values.push(filename ? imageProvider : null);
        sets.push(`image_provider = $${values.length}`);
        values.push(JSON.stringify(payload.visibility || DEFAULT_VISIBILITY));
        sets.push(`visibility_json = $${values.length}`);
        sets.push('updated_at = CURRENT_TIMESTAMP');
        values.push(id);
        const { rows } = await pool.query(
          `UPDATE profiles SET ${sets.join(', ')} WHERE id = $${values.length} RETURNING *`,
          values
        );
        return rows[0] || null;
      },
      async setProfilePublished(id, published) {
        const { rows } = await pool.query(
          'UPDATE profiles SET published = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 RETURNING *',
          [Boolean(published), id]
        );
        return rows[0] || null;
      },
      async deleteProfile(id) {
        await pool.query('DELETE FROM profiles WHERE id = $1', [id]);
      },
      async close() {
        await pool.end();
      }
    };
  }

  // Local SQLite fallback (preserves existing data.sqlite safely!)
  const { default: Database } = await import('better-sqlite3');
  const dbPath = process.env.SQLITE_PATH ? path.resolve(process.env.SQLITE_PATH) : defaultSqlitePath;
  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');

  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (id INTEGER PRIMARY KEY CHECK (id = 1), data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS gallery (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      filename TEXT NOT NULL,
      caption TEXT DEFAULT '',
      url TEXT DEFAULT '',
      storage_provider TEXT DEFAULT 'local',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      gender TEXT NOT NULL,
      age INTEGER NOT NULL,
      height TEXT DEFAULT '',
      education TEXT DEFAULT '',
      profession TEXT DEFAULT '',
      city TEXT NOT NULL,
      marital_status TEXT DEFAULT 'Never married',
      introduction TEXT DEFAULT '',
      filename TEXT,
      published INTEGER NOT NULL DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Safe non-destructive ALTER TABLE migrations for existing SQLite databases
  const existingProfileCols = new Set(db.prepare('PRAGMA table_info(profiles)').all().map((c) => c.name));
  for (const col of NEW_SQLITE_COLUMNS) {
    if (!existingProfileCols.has(col.name)) {
      db.exec(`ALTER TABLE profiles ADD COLUMN ${col.name} ${col.def}`);
    }
  }

  const existingGalleryCols = new Set(db.prepare('PRAGMA table_info(gallery)').all().map((c) => c.name));
  for (const col of GALLERY_NEW_SQLITE_COLUMNS) {
    if (!existingGalleryCols.has(col.name)) {
      db.exec(`ALTER TABLE gallery ADD COLUMN ${col.name} ${col.def}`);
    }
  }

  // Normalize legacy gender labels ('Groom' -> 'Male', 'Bride' -> 'Female') safely
  const legacyRows = db.prepare("SELECT id, gender FROM profiles WHERE gender IN ('Groom','Bride','groom','bride')").all();
  for (const row of legacyRows) {
    db.prepare('UPDATE profiles SET gender = ? WHERE id = ?').run(normalizeGender(row.gender), row.id);
  }

  if (!db.prepare('SELECT id FROM settings WHERE id = 1').get()) {
    db.prepare('INSERT INTO settings (id, data) VALUES (1, ?)').run(JSON.stringify(DEFAULT_SETTINGS));
  }

  const profileCols = PROFILE_FIELD_MAP.map((f) => f.column);

  return {
    mode: 'sqlite',
    async healthCheck() {
      db.prepare('SELECT 1').get();
      return true;
    },
    async getSettings() {
      const row = db.prepare('SELECT data FROM settings WHERE id = 1').get();
      return row ? JSON.parse(row.data) : DEFAULT_SETTINGS;
    },
    async saveSettings(data) {
      db.prepare('INSERT INTO settings (id, data) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data').run(
        JSON.stringify(data)
      );
      return data;
    },
    async listGallery() {
      return db.prepare('SELECT id, filename, caption, url, storage_provider, created_at FROM gallery ORDER BY id DESC').all();
    },
    async getGalleryItem(id) {
      return db.prepare('SELECT * FROM gallery WHERE id = ?').get(id) || null;
    },
    async addGalleryItem({ filename, caption, url, storageProvider }) {
      const result = db
        .prepare('INSERT INTO gallery (filename, caption, url, storage_provider) VALUES (?, ?, ?, ?)')
        .run(filename, caption || '', url || '', storageProvider || 'local');
      return db.prepare('SELECT * FROM gallery WHERE id = ?').get(result.lastInsertRowid);
    },
    async deleteGalleryItem(id) {
      db.prepare('DELETE FROM gallery WHERE id = ?').run(id);
    },
    async listProfiles({ publishedOnly = false } = {}) {
      const sql = publishedOnly
        ? 'SELECT * FROM profiles WHERE published = 1 ORDER BY id DESC'
        : 'SELECT * FROM profiles ORDER BY id DESC';
      return db.prepare(sql).all();
    },
    async getProfile(id) {
      return db.prepare('SELECT * FROM profiles WHERE id = ?').get(id) || null;
    },
    async createProfile(payload, { filename = null, imageProvider = 'local' } = {}) {
      const cols = [...profileCols, 'filename', 'image_provider', 'visibility_json', 'published'];
      const values = [
        ...PROFILE_FIELD_MAP.map((f) => payload[f.key]),
        filename,
        filename ? imageProvider : null,
        JSON.stringify(payload.visibility || DEFAULT_VISIBILITY),
        0
      ];
      const placeholders = values.map(() => '?').join(', ');
      const result = db
        .prepare(`INSERT INTO profiles (${cols.join(', ')}) VALUES (${placeholders})`)
        .run(...values);
      return db.prepare('SELECT * FROM profiles WHERE id = ?').get(result.lastInsertRowid);
    },
    async updateProfile(id, payload, { filename, imageProvider }) {
      const sets = PROFILE_FIELD_MAP.map((f) => `${f.column} = ?`);
      const values = PROFILE_FIELD_MAP.map((f) => payload[f.key]);
      sets.push('filename = ?', 'image_provider = ?', 'visibility_json = ?', 'updated_at = CURRENT_TIMESTAMP');
      values.push(filename, filename ? imageProvider : null, JSON.stringify(payload.visibility || DEFAULT_VISIBILITY), id);
      db.prepare(`UPDATE profiles SET ${sets.join(', ')} WHERE id = ?`).run(...values);
      return db.prepare('SELECT * FROM profiles WHERE id = ?').get(id) || null;
    },
    async setProfilePublished(id, published) {
      db.prepare('UPDATE profiles SET published = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(
        published ? 1 : 0,
        id
      );
      return db.prepare('SELECT * FROM profiles WHERE id = ?').get(id) || null;
    },
    async deleteProfile(id) {
      db.prepare('DELETE FROM profiles WHERE id = ?').run(id);
    },
    async close() {
      db.close();
    }
  };
}
