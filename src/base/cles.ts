// Clés API, en clair dans data/cles.json sur la machine de l'utilisateur.
// Seules les fonctions serveur les lisent. L'interface ne reçoit que « présente ou non ».
import 'server-only';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { dossierDonnees } from './connexion';
import { MOTEURS, type Moteur } from './types';

const chemin = () => join(dossierDonnees(), 'cles.json');

function lire(): Partial<Record<Moteur, string>> {
  if (!existsSync(chemin())) return {};
  try {
    return JSON.parse(readFileSync(chemin(), 'utf8')) as Partial<Record<Moteur, string>>;
  } catch {
    throw new Error('Le fichier data/cles.json est illisible. Supprimez-le puis ressaisissez vos clés.');
  }
}

export const lireCle = (m: Moteur): string | undefined => lire()[m] || undefined;

export function enregistrerCle(m: Moteur, cle: string | null) {
  const cles = lire();
  if (cle) cles[m] = cle;
  else delete cles[m];
  // Écriture puis renommage : jamais de fichier à moitié écrit.
  const temporaire = `${chemin()}.tmp`;
  writeFileSync(temporaire, JSON.stringify(cles), { mode: 0o600 });
  renameSync(temporaire, chemin());
}

export function clesPresentes(): Record<Moteur, boolean> {
  const cles = lire();
  return Object.fromEntries(MOTEURS.map((m) => [m, Boolean(cles[m])])) as Record<Moteur, boolean>;
}
