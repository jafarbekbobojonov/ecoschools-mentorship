import fs from 'node:fs';
import path from 'node:path';
import type { AppDatabase } from '../src/types/domain';
import { createSeedDatabase } from './seedData';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const DB_FILE = path.resolve(DATA_DIR, 'greennavoiy.json');

export function ensureDataDirs() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

export function getUploadsDir(): string {
  ensureDataDirs();
  return UPLOADS_DIR;
}

let cachedDb: AppDatabase | null = null;

export function loadDatabase(): AppDatabase {
  if (cachedDb) return cachedDb;
  ensureDataDirs();
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw) as AppDatabase;
      if (parsed && Array.isArray(parsed.schools) && Array.isArray(parsed.users)) {
        cachedDb = parsed;
        return cachedDb;
      }
    } catch (err) {
      console.error('Failed to read database JSON, re-seeding:', err);
    }
  }
  cachedDb = createSeedDatabase();
  saveDatabase(cachedDb);
  return cachedDb;
}

export function saveDatabase(db: AppDatabase): void {
  ensureDataDirs();
  cachedDb = db;
  const tmpPath = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_FILE);
}

export function resetDemoDatabase(): AppDatabase {
  const seeded = createSeedDatabase();
  saveDatabase(seeded);
  return seeded;
}
