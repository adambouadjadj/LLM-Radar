// Filtres lus et écrits dans l'adresse : une vue se recharge, se garde en favori et revient avec « Précédent ».
import { MOTEURS, TYPES_PROMPT, type Moteur, type TypePrompt } from '@/base/types';
import { CAS } from '@/kpi/calcul';
import type { Filtre } from '@/kpi/filtre';

export type Params = Record<string, string | string[] | undefined>;
export const PERIODES = [7, 30, 90, 365] as const;
export const NOMS_PERIODE: Record<number, string> = { 7: '7 jours', 30: '30 jours', 90: '90 jours', 365: '1 an' };

const texte = (p: Params, cle: string) => (typeof p[cle] === 'string' && p[cle] ? (p[cle] as string) : undefined);
const entier = (p: Params, cle: string) => { const v = Number(texte(p, cle)); return Number.isInteger(v) && v > 0 ? v : undefined; };
const parmi = <T extends string>(p: Params, cle: string, l: readonly T[]) => l.find((x) => x === p[cle]);

export const lireJours = (p: Params): number => PERIODES.find((x) => x === Number(texte(p, 'jours'))) ?? 30;
export const lireMoteur = (p: Params): Moteur | undefined => parmi(p, 'moteur', MOTEURS);
export const lirePage = (p: Params) => entier(p, 'page') ?? 1;
export const lireEntier = entier;

export function lireFiltre(p: Params): Filtre {
  const jour = texte(p, 'jour');
  return {
    etat: parmi(p, 'etat', ['citee', 'absente', 'erreur', 'valide', 'sans-vous', 'ensemble', 'devant-vous'] as const), moteur: lireMoteur(p), modele: texte(p, 'modele'), prompt: entier(p, 'prompt'), lancement: entier(p, 'lancement'),
    type: parmi<TypePrompt>(p, 'type', TYPES_PROMPT), site: texte(p, 'site'), url: texte(p, 'url'), requete: texte(p, 'requete'),
    usage: parmi(p, 'usage', ['citee', 'consultee'] as const), web: parmi(p, 'web', ['oui'] as const), base: parmi(p, 'base', ['organique'] as const),
    marque: entier(p, 'marque'), rang: entier(p, 'rang'), cas: parmi(p, 'cas', CAS), jour: jour && /^\d{4}-\d{2}-\d{2}$/.test(jour) ? jour : undefined,
  };
}

export function adresse(chemin: string, params: Record<string, string | number | undefined | null> = {}): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') q.set(k, String(v));
  const s = q.toString();
  return s ? `${chemin}?${s}` : chemin;
}
