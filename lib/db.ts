import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
// Seul fichier d'accès à la base. Les données vivent dans BIN_DATA (par défaut ./data).
export const DATA = process.env.BIN_DATA || 'data';
export const FILES = DATA + '/files';

// ÉVOLUTIONS : ne jamais modifier une migration déjà livrée, en ajouter une à la fin.
// Chacune est appliquée une seule fois, dans une transaction, au démarrage.
const MIGRATIONS: ((d: DatabaseSync) => void)[] = [
  d => d.exec(`
    CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT, email TEXT UNIQUE, pass TEXT, role TEXT, pole TEXT, perms TEXT, president INTEGER DEFAULT 0, active INTEGER DEFAULT 1);
    CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, uid INTEGER, expires INTEGER);
    CREATE TABLE IF NOT EXISTS records(id INTEGER PRIMARY KEY, kind TEXT, data TEXT, author TEXT, uid INTEGER, created TEXT, updated TEXT, deleted INTEGER DEFAULT 0);
    CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY, at TEXT, user TEXT, action TEXT, detail TEXT)`),
  // Notifications : date de dernière consultation. Documents : nouveau format des pièces jointes.
  d => {
    d.exec(`ALTER TABLE users ADD COLUMN seen TEXT DEFAULT ''`);
    for (const r of d.prepare("SELECT id,data FROM records WHERE kind='doc'").all() as any[]) {
      const x = JSON.parse(r.data);
      if (!x.stored) continue;
      x.files = { file: { stored: x.stored, name: x.filename } }; delete x.stored; delete x.filename;
      d.prepare('UPDATE records SET data=? WHERE id=?').run(JSON.stringify(x), r.id);
    }
  },
];

let d: DatabaseSync;
function open() {
  if (d) return d;
  fs.mkdirSync(FILES, { recursive: true });
  const db = new DatabaseSync(DATA + '/bin.db');
  db.exec('PRAGMA busy_timeout=5000; BEGIN IMMEDIATE');
  try {
    const v = (db.prepare('PRAGMA user_version').get() as any).user_version;
    MIGRATIONS.slice(v).forEach(m => m(db));
    db.exec(`PRAGMA user_version=${Math.max(v, MIGRATIONS.length)}; COMMIT`);
  } catch (e) { db.exec('ROLLBACK'); db.close(); throw e; }
  return (d = db);
}
export async function q(sql: string, ...p: any[]): Promise<any[]> { return open().prepare(sql).all(...p); }
