import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

dotenv.config();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const port = process.env.PORT || 4000;
const uploadsDir = path.join(__dirname, 'uploads');
fs.mkdirSync(uploadsDir, { recursive: true });
app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }));
app.use(express.json({ limit: '1mb' }));
app.use('/uploads', express.static(uploadsDir));

const db = new Database(path.join(__dirname, 'data.sqlite'));
db.pragma('journal_mode = WAL');
db.exec(`CREATE TABLE IF NOT EXISTS settings (id INTEGER PRIMARY KEY CHECK (id = 1), data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS gallery (id INTEGER PRIMARY KEY AUTOINCREMENT, filename TEXT NOT NULL, caption TEXT DEFAULT '', created_at TEXT DEFAULT CURRENT_TIMESTAMP);`);
const defaults = {
  businessName: 'Abdullah Marriage Bureau',
  eyebrow: 'Trusted Connections, Lifelong Relations',
  headline: 'Your Partner for a Beautiful Beginning',
  intro: 'At Abdullah Marriage Bureau, we understand the importance of finding the right life partner. We are dedicated to helping individuals and families connect for a happy, respectful and successful future together.',
  phone: '03219435207',
  email: '',
  location: 'Lahore, Pakistan',
  primaryCta: 'Start a Conversation',
  trustItems: [
    { title: '100% Verified Profiles', detail: 'Profiles reviewed with care', icon: 'shield' },
    { title: 'Confidential & Secure Service', detail: 'Your privacy comes first', icon: 'privacy' },
    { title: 'Trusted by Thousands', detail: 'A thoughtful, personal approach', icon: 'diamond' },
    { title: 'Personalized Matchmaking', detail: 'Connections that matter', icon: 'heart' }
  ],
  footerLine: 'Your dream match is our mission',
  footerItems: ['All religions welcome', 'Family environment', 'Experienced matchmakers', 'Privacy guaranteed']
};
if (!db.prepare('SELECT id FROM settings WHERE id = 1').get()) {
  db.prepare('INSERT INTO settings (id, data) VALUES (1, ?)').run(JSON.stringify(defaults));
}
const getSettings = () => JSON.parse(db.prepare('SELECT data FROM settings WHERE id = 1').get().data);
const auth = (req, res, next) => {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  try { req.admin = jwt.verify(token, process.env.JWT_SECRET || 'dev-only-change-me'); next(); }
  catch { res.status(401).json({ error: 'Please sign in again.' }); }
};
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => cb(null, `${Date.now()}-${Math.round(Math.random()*1e8)}${path.extname(file.originalname).toLowerCase()}`)
});
const upload = multer({ storage, limits: { fileSize: 8 * 1024 * 1024 }, fileFilter: (_req, file, cb) => {
  if (!['image/jpeg','image/png','image/webp','image/avif'].includes(file.mimetype)) return cb(new Error('Only JPG, PNG, WEBP and AVIF images are allowed.'));
  cb(null, true);
}});

app.get('/api/site', (_req, res) => {
  const images = db.prepare('SELECT id, filename, caption FROM gallery ORDER BY id DESC').all().map(x => ({ ...x, url: `/uploads/${x.filename}` }));
  res.json({ settings: getSettings(), gallery: images });
});
app.post('/api/admin/login', (req, res) => {
  const { username, password } = req.body || {};
  if (username !== (process.env.ADMIN_USERNAME || 'admin') || password !== (process.env.ADMIN_PASSWORD || 'ChangeThisPassword123!')) return res.status(401).json({ error: 'Incorrect username or password.' });
  const token = jwt.sign({ username }, process.env.JWT_SECRET || 'dev-only-change-me', { expiresIn: '12h' });
  res.json({ token, username });
});
app.put('/api/admin/settings', auth, (req, res) => {
  const current = getSettings();
  const allowed = ['businessName','eyebrow','headline','intro','phone','email','location','primaryCta','trustItems','footerLine','footerItems'];
  for (const key of allowed) if (req.body[key] !== undefined) current[key] = req.body[key];
  db.prepare('UPDATE settings SET data = ? WHERE id = 1').run(JSON.stringify(current));
  res.json({ settings: current });
});
app.post('/api/admin/gallery', auth, upload.single('image'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Choose an image first.' });
  const result = db.prepare('INSERT INTO gallery (filename, caption) VALUES (?, ?)').run(req.file.filename, req.body.caption || '');
  res.status(201).json({ image: { id: result.lastInsertRowid, filename: req.file.filename, caption: req.body.caption || '', url: `/uploads/${req.file.filename}` } });
});
app.delete('/api/admin/gallery/:id', auth, (req, res) => {
  const item = db.prepare('SELECT filename FROM gallery WHERE id = ?').get(req.params.id);
  if (!item) return res.status(404).json({ error: 'Image not found.' });
  db.prepare('DELETE FROM gallery WHERE id = ?').run(req.params.id);
  fs.rm(path.join(uploadsDir, item.filename), { force: true }, () => {});
  res.json({ success: true });
});
app.use((err, _req, res, _next) => res.status(400).json({ error: err.message || 'Something went wrong.' }));
app.listen(port, () => console.log(`Abdullah Marriage Bureau API running on http://localhost:${port}`));
