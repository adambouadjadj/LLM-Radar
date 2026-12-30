// Connexion SQLite unique du processus. Le fichier vit dans data/ (ignoré par git).
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { MIGRATIONS } from './migrations';
import { copierAvantMigration } from './sauvegarde';

export function dossierDonnees(): string {
  const dossier = process.env.LLM_RADAR_DATA ? resolve(process.env.LLM_RADAR_DATA) : join(process.cwd(), 'data');
  mkdirSync(dossier, { recursive: true });
  return dossier;
}

// globalThis : Next charge ce module plusieurs fois (pages, actions, instrumentation).
const partage = globalThis as unknown as { __radarBase?: DatabaseSync };

function migrer(db: DatabaseSync, chemin: string) {
  const version = Number((db.prepare('PRAGMA user_version').get() as { user_version: number }).user_version);
  if (version > 0 && version < MIGRATIONS.length && chemin !== ':memory:') copierAvantMigration(db, chemin, version + 1);
  for (let v = version; v < MIGRATIONS.length; v++) {
    db.exec('BEGIN IMMEDIATE');
    try {
      db.exec(MIGRATIONS[v]!);
      db.exec(`PRAGMA user_version = ${v + 1}`);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }
}

export function ouvrir(chemin: string): DatabaseSync {
  const db = new DatabaseSync(chemin);
  try {
    db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
    migrer(db, chemin);
  } catch (err) {
    db.close(); // sinon le fichier resterait verrouillé, et chaque page en ouvrirait un de plus
    throw err;
  }
  return db;
}

export function base(): DatabaseSync {
  partage.__radarBase ??= ouvrir(join(dossierDonnees(), 'radar.sqlite'));
  return partage.__radarBase;
}

// Réservé aux tests : remplace la base par une base en mémoire.
export function utiliserBase(db: DatabaseSync) {
  partage.__radarBase = db;
}

export function tous<T>(sql: string, ...p: SQLInputValue[]): T[] {
  // Copie : node:sqlite rend des objets sans prototype, refusés par React entre serveur et client.
  return base().prepare(sql).all(...p).map((l) => ({ ...l })) as T[];
}
export function un<T>(sql: string, ...p: SQLInputValue[]): T | undefined {
  const l = base().prepare(sql).get(...p);
  return l ? ({ ...l } as T) : undefined;
}
export function executer(sql: string, ...p: SQLInputValue[]) {
  const r = base().prepare(sql).run(...p);
  return { id: Number(r.lastInsertRowid), changements: Number(r.changes) };
}
// Change à la moindre écriture, d'ici ou d'un autre programme : deux valeurs égales garantissent la même base.
export const etatBase = () => `${un<{ data_version: number }>('PRAGMA data_version')!.data_version}|${un<{ n: number }>('SELECT total_changes() n')!.n}`;
export function transaction<T>(action: () => T): T {
  const db = base();
  if (db.isTransaction) return action();
  db.exec('BEGIN IMMEDIATE');
  try {
    const r = action();
    db.exec('COMMIT');
    return r;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}
