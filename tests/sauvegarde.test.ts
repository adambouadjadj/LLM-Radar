import { copyFileSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { ouvrir } from '@/base/connexion';
import { MIGRATIONS } from '@/base/migrations';
import { copierSiBesoin, GARDEES, listerCopies } from '@/base/sauvegarde';

let dossier: string;
let db: DatabaseSync | undefined;
beforeEach(() => { dossier = mkdtempSync(join(tmpdir(), 'radar-')); });
afterEach(() => { db?.close(); db = undefined; rmSync(dossier, { recursive: true, force: true }); });
const copies = () => join(dossier, 'sauvegardes');
const chemin = () => join(dossier, 'radar.sqlite');

// Base laissée par une version précédente de l'outil.
function ancienne() {
  const a = new DatabaseSync(chemin());
  for (const m of MIGRATIONS.slice(0, -1)) a.exec(m);
  a.exec(`PRAGMA user_version = ${MIGRATIONS.length - 1}; INSERT INTO reglages VALUES ('temoin', 'avant')`);
  a.close();
}

it('copie la base avant de la mettre à jour, sans les clés', () => {
  ancienne();
  writeFileSync(join(dossier, 'cles.json'), '{"openai":"cle-essai"}');
  db = ouvrir(chemin());
  const [c] = listerCopies(copies());
  expect(c).toMatchObject({ genre: 'version' });
  expect(readdirSync(copies())).toEqual([c!.nom]);
  const copie = new DatabaseSync(join(copies(), c!.nom), { readOnly: true });
  expect(copie.prepare('PRAGMA user_version').get()).toEqual({ user_version: MIGRATIONS.length - 1 });
  expect(copie.prepare("SELECT valeur FROM reglages WHERE cle='temoin'").get()).toEqual({ valeur: 'avant' });
  copie.close();
  db.close();
  db = ouvrir(chemin());
  expect(listerCopies(copies())).toHaveLength(1);
});
it('ne touche pas à la base si la copie échoue', () => {
  ancienne();
  writeFileSync(copies(), 'un fichier à la place du dossier');
  expect(() => ouvrir(chemin())).toThrow(/Copie de sécurité impossible/);
  const a = new DatabaseSync(chemin());
  expect(a.prepare('PRAGMA user_version').get()).toEqual({ user_version: MIGRATIONS.length - 1 });
  a.close();
});
it('ne copie pas une base neuve', async () => {
  db = ouvrir(chemin());
  expect(await copierSiBesoin(db, copies())).toBe(false);
  expect(listerCopies(copies())).toEqual([]);
});
it('restaure les premières réponses hors démo malgré les copies récentes sans mesure utile', async () => {
  ancienne();
  db = ouvrir(chemin());
  db.exec(`INSERT INTO projets (nom,url,cree_le,demo) VALUES ('Démo','https://demo.example',datetime(),1);
    INSERT INTO prompts (projet_id,type,texte,cree_le) VALUES (1,'info','Où partir ?',datetime());
    INSERT INTO lancements (projet_id,origine,statut,battement,cree_le) VALUES (1,'manuel','termine',datetime(),datetime());
    INSERT INTO reponses (projet_id,lancement_id,prompt_id,type,moteur,modele,repetition,statut,brut)
    VALUES (1,1,1,'info','openai','test',1,'ok','exemple')`);
  const demain = new Date(Date.now() + 86_400_000);
  expect(await copierSiBesoin(db, copies(), demain)).toBe(false);
  const semaine = new Date(Date.now() + 8 * 86_400_000);
  expect(await copierSiBesoin(db, copies(), semaine)).toBe(true);
  db.exec("UPDATE projets SET demo=0; UPDATE reponses SET brut='témoin'");
  const apres = new Date(semaine.getTime() + 60_000);
  expect(await copierSiBesoin(db, copies(), apres)).toBe(true);
  expect(await copierSiBesoin(db, copies(), apres)).toBe(false);
  const cheminRestaure = join(dossier, 'restauree.sqlite');
  copyFileSync(join(copies(), listerCopies(copies())[0]!.nom), cheminRestaure);
  const restauree = ouvrir(cheminRestaure);
  try {
    expect(restauree.prepare('PRAGMA integrity_check').get()).toEqual({ integrity_check: 'ok' });
    expect(restauree.prepare('SELECT statut, brut FROM reponses').get()).toEqual({ statut: 'ok', brut: 'témoin' });
  } finally { restauree.close(); }
});
it('copie une fois par semaine et garde les dernières', async () => {
  db = ouvrir(chemin());
  db.exec("INSERT INTO projets (nom,url,cree_le) VALUES ('Exemple','https://test.example',datetime())");
  const jour = (n: number) => new Date(Date.UTC(2027, 0, 1 + n, 9));
  expect(await copierSiBesoin(db, copies(), jour(0))).toBe(true);
  expect(await copierSiBesoin(db, copies(), jour(6))).toBe(false);
  for (let s = 1; s <= 5; s++) expect(await copierSiBesoin(db, copies(), jour(7 * s))).toBe(true);
  expect(listerCopies(copies()).map((c) => c.date)).toEqual([5, 4, 3, 2].map((s) => jour(7 * s)));
  expect(listerCopies(copies())).toHaveLength(GARDEES.semaine);
  expect(readdirSync(copies()).some((n) => n.includes('partielle'))).toBe(false);
});
