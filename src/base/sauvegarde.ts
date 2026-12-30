// Copies de la base dans data/sauvegardes : avant chaque changement de schéma, et une par semaine.
// Seul radar.sqlite est copié. Les clés sont dans un autre fichier et n'y entrent jamais.
import { backup, type DatabaseSync } from 'node:sqlite';
import { mkdirSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';

const SEMAINE_MS = 7 * 86_400_000;
export const GARDEES = { semaine: 4, version: 2 };
const MOTIFS = { semaine: /^radar-\d{4}-\d{2}-\d{2}T[\d-]+Z\.sqlite$/, version: /^avant-version-\d+-\d{4}-\d{2}-\d{2}T[\d-]+Z\.sqlite$/ };
type Genre = keyof typeof MOTIFS;

export type Copie = { nom: string; genre: Genre; octets: number; date: Date };

// Heure UTC dans le nom : une copie déplacée ou restaurée garde sa date.
const horodatage = (d: Date) => d.toISOString().replace(/\.\d+Z$/, 'Z').replace(/:/g, '-');
const dateDe = (nom: string) => new Date(nom.replace(/^.*?(\d{4}-\d{2}-\d{2}T)(\d{2})-(\d{2})-(\d{2})Z\.sqlite$/, '$1$2:$3:$4Z'));

export function listerCopies(dossier: string): Copie[] {
  let noms: string[];
  try { noms = readdirSync(dossier); } catch { return []; }
  return noms.flatMap((nom): Copie[] => {
    const genre = (Object.keys(MOTIFS) as Genre[]).find((g) => MOTIFS[g].test(nom));
    return genre ? [{ nom, genre, octets: statSync(join(dossier, nom)).size, date: dateDe(nom) }] : [];
  }).sort((a, b) => b.date.getTime() - a.date.getTime());
}

// Nettoyage après un échec : s'il échoue aussi, c'est la première erreur qui doit être dite.
const jeter = (chemin: string) => { try { rmSync(chemin, { force: true }); } catch { /* rien à nettoyer */ } };

// Une copie en cours porte un autre nom : coupée au milieu, elle ne passe jamais pour une sauvegarde.
function finir(dossier: string, provisoire: string, nom: string, genre: Genre) {
  renameSync(provisoire, join(dossier, nom));
  for (const c of listerCopies(dossier).filter((x) => x.genre === genre).slice(GARDEES[genre])) rmSync(join(dossier, c.nom), { force: true });
}

// Avant une migration, rien d'autre ne tourne : la copie peut bloquer. Si elle échoue, la base n'est pas modifiée.
export function copierAvantMigration(db: DatabaseSync, chemin: string, version: number, maintenant = new Date()) {
  const dossier = join(dirname(chemin), 'sauvegardes');
  const provisoire = join(dossier, 'migration.partielle');
  try {
    mkdirSync(dossier, { recursive: true });
    rmSync(provisoire, { force: true });
    db.prepare('VACUUM INTO ?').run(provisoire);
    finir(dossier, provisoire, `avant-version-${version}-${horodatage(maintenant)}.sqlite`, 'version');
  } catch (err) {
    jeter(provisoire);
    throw new Error(`Copie de sécurité impossible avant la mise à jour de la base : ${err instanceof Error ? err.message : 'erreur inconnue'}. La base n'a pas été modifiée. Vérifiez la place sur le disque.`);
  }
}

let enCours = false;
// Par petits morceaux : l'application et une mesure continuent pendant la copie.
export async function copierSiBesoin(db: DatabaseSync, dossier: string, maintenant = new Date()): Promise<boolean> {
  const derniere = listerCopies(dossier)[0]; // une copie faite avant une mise à jour compte aussi
  if (enCours || (derniere && maintenant.getTime() - derniere.date.getTime() < SEMAINE_MS)) return false;
  enCours = true;
  const provisoire = join(dossier, 'semaine.partielle');
  try {
    mkdirSync(dossier, { recursive: true });
    rmSync(provisoire, { force: true });
    await backup(db, provisoire, { rate: 500 });
    finir(dossier, provisoire, `radar-${horodatage(maintenant)}.sqlite`, 'semaine');
    return true;
  } catch (err) {
    jeter(provisoire);
    throw err;
  } finally {
    enCours = false;
  }
}
