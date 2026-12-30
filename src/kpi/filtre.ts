// Retrouve les réponses derrière un chiffre, avec les mêmes règles que le calcul : le compte est donc le même.
import type { Moteur, TypePrompt } from '@/base/types';
import { neutres, nomme, nonSoufflee, organiques, rangDe, type Ligne } from './calcul';
import type { Erreur } from './lignes';

export type Filtre = {
  etat?: 'citee' | 'absente' | 'erreur' | 'valide'; // valide : toutes sauf les erreurs
  moteur?: Moteur; prompt?: number; lancement?: number; jour?: string; type?: TypePrompt; source?: string; consulte?: string;
  // organique : hors prompts qui nomment la marque. neutre : prompts qui ne nomment aucune marque suivie.
  base?: 'organique' | 'neutre'; marque?: number; rang?: number;
};
export type Trouvee = { id: number; prompt_id: number; lancement_id: number; repetition: number; moteur: Moteur; jour: string; erreur: boolean; rang: number | null; citees: number };

export function filtrer(lignes: Ligne[], erreurs: Erreur[], cible: number, f: Filtre): Trouvee[] {
  const marque = f.marque ?? cible;
  const commun = (x: Erreur) => (!f.moteur || x.moteur === f.moteur) && (!f.prompt || x.prompt_id === f.prompt)
    && (!f.lancement || x.lancement_id === f.lancement) && (!f.type || x.type === f.type) && (!f.jour || x.jour === f.jour);

  let l = f.etat === 'erreur' ? [] : lignes.filter(commun);
  if (f.base === 'organique') l = nonSoufflee(organiques(l), marque);
  if (f.base === 'neutre') l = neutres(organiques(l));
  if (f.etat === 'citee') l = l.filter((x) => nomme(x, marque));
  if (f.etat === 'absente') l = l.filter((x) => !nomme(x, marque));
  if (f.source) l = l.filter((x) => x.domaines.includes(f.source!));
  if (f.consulte) l = l.filter((x) => x.consultes.includes(f.consulte!));
  if (f.rang) l = l.filter((x) => { const r = rangDe(x, marque); return r !== null && (f.rang === 4 ? r >= 4 : r === f.rang); });

  // Une erreur n'a ni marque, ni source, ni rang : elle ne sort que sans ces filtres.
  const avecErreurs = f.etat === 'erreur' || (!f.etat && !f.base && !f.source && !f.consulte && !f.rang && !f.marque);
  const e = avecErreurs ? erreurs.filter(commun) : [];
  const ligne = (x: Erreur) => ({ id: x.id, prompt_id: x.prompt_id, lancement_id: x.lancement_id, repetition: x.repetition, moteur: x.moteur, jour: x.jour });
  return [
    ...l.map((x) => ({ ...ligne(x), erreur: false, rang: rangDe(x, cible), citees: x.mentions.length })),
    ...e.map((x) => ({ ...ligne(x), erreur: true, rang: null, citees: 0 })),
  ].sort((a, b) => b.lancement_id - a.lancement_id || a.id - b.id);
}
