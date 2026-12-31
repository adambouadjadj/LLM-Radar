// Dans le conteneur uniquement. La base copiée reste indépendante du journal WAL.
import { copyFileSync, constants, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { DatabaseSync, backup } from 'node:sqlite';

const base = join(process.env.LLM_RADAR_DATA, 'radar.sqlite');
const action = process.argv[2];
const entree = '/copie.sqlite';

function verifier(chemin) {
  const db = new DatabaseSync(chemin, { readOnly: true });
  try {
    if (db.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok' ||
        db.prepare('PRAGMA foreign_key_check').get()) throw Error('Copie SQLite invalide.');
    db.prepare('SELECT 1 FROM projets, reponses LIMIT 0').get();
  } finally { db.close(); }
}

if (action === 'exporter') {
  const dir = mkdtempSync(join(tmpdir(), 'radar-'));
  const sortie = join(dir, 'copie.sqlite');
  try {
    const db = new DatabaseSync(base, { readOnly: true });
    try { await backup(db, sortie); } finally { db.close(); }
    // Ouvrable ensuite depuis un montage en lecture seule, sans fichiers annexes.
    const copie = new DatabaseSync(sortie);
    try { copie.exec('PRAGMA journal_mode=DELETE'); } finally { copie.close(); }
    verifier(sortie);
    console.log(sortie);
  } catch (e) {
    rmSync(dir, { recursive: true, force: true });
    throw e;
  }
} else if (action === 'restaurer') {
  // Ne jamais écraser une base ou lui associer le journal d'une autre.
  if (['', '-wal', '-shm', '-journal'].some(s => existsSync(base + s)))
    throw Error('Utilisez un volume neuf pour restaurer.');
  verifier(entree);
  copyFileSync(entree, base, constants.COPYFILE_EXCL);
  console.log('Copie restaurée sans les clés.');
} else {
  throw Error('Commande attendue : exporter ou restaurer.');
}
