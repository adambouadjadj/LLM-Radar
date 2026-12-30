// Retrouve les réponses derrière un chiffre, avec les mêmes règles que le calcul : le compte est donc le même.
import type { Moteur, TypePrompt } from '@/base/types';
import { casDe, concurrentSansVous, nomme, nonSoufflee, organiques, rangDe, type Cas, type Ligne } from './calcul';
import type { Erreur } from './lignes';
import type { Details } from './sources';

export type Filtre = {
  // valide : toutes sauf les erreurs. sans-vous : un concurrent nommé, pas la marque. ensemble : la marque et `marque` nommées. devant-vous : idem, `marque` en premier.
  etat?: 'citee' | 'absente' | 'erreur' | 'valide' | 'sans-vous' | 'ensemble' | 'devant-vous';
  moteur?: Moteur; modele?: string; prompt?: number; lancement?: number; jour?: string; type?: TypePrompt; 
  // Site ou page web, cité ou seulement consulté. Sans usage : l'un ou l'autre.
  site?: string; url?: string; usage?: 'citee' | 'consultee'; requete?: string; web?: 'oui';
 
  // organique : hors questions qui nomment `marque`, ou la marque suivie.
  base?: 'organique'; marque?: number; rang?: number;
  // Nommée, prise comme source, les deux ou aucun. Les réponses sans recherche web n'ont pas de cas.
  cas?: Cas;
};
export type Trouvee = { id: number; prompt_id: number; lancement_id: number; repetition: number; moteur: Moteur; jour: string; erreur: boolean; rang: number | null; citees: number };

export function filtrer(lignes: Ligne[], erreurs: Erreur[], cible: number, f: Filtre, details: Details = new Map()): Trouvee[] {
  const marque = f.marque ?? cible;
  const commun = (x: Erreur) => (!f.moteur || x.moteur === f.moteur) && (!f.modele || x.modele === f.modele) && (!f.prompt || x.prompt_id === f.prompt)
    && (!f.lancement || x.lancement_id === f.lancement) && (!f.type || x.type === f.type) && (!f.jour || x.jour === f.jour);

  let l = f.etat === 'erreur' ? [] : lignes.filter(commun);
  if (f.base === 'organique') l = nonSoufflee(organiques(l), marque);
  if (f.etat === 'citee') l = l.filter((x) => nomme(x, marque));
  if (f.etat === 'absente') l = l.filter((x) => !nomme(x, marque));
  if (f.etat === 'sans-vous') l = l.filter((x) => concurrentSansVous(x, cible));
  if (f.etat === 'ensemble' || f.etat === 'devant-vous') l = l.filter((x) => !x.nommees.includes(cible) && !x.nommees.includes(marque) && nomme(x, cible) && nomme(x, marque) && (f.etat === 'ensemble' || rangDe(x, marque)! < rangDe(x, cible)!));
  if (f.web) l = l.filter((x) => x.recherche_web);
  if (f.site) l = l.filter((x) => (f.usage !== 'consultee' && x.domaines.includes(f.site!)) || (f.usage !== 'citee' && x.consultes.includes(f.site!)));
  if (f.url) l = l.filter((x) => details.get(x.id)?.pages.some((p) => p.cle === f.url && (!f.usage || p.citee === (f.usage === 'citee'))));
  if (f.requete) l = l.filter((x) => details.get(x.id)?.requetes.includes(f.requete!));
  if (f.cas) l = l.filter((x) => casDe(x, marque) === f.cas);
  if (f.rang) l = l.filter((x) => { const r = rangDe(x, marque); return r !== null && (f.rang === 4 ? r >= 4 : r === f.rang); });

  // Une erreur n'a ni marque, ni source, ni rang : elle ne sort que sans ces filtres.
  const avecErreurs = f.etat === 'erreur' || (!f.etat && !f.base && !f.site && !f.url && !f.requete && !f.web && !f.rang && !f.cas && !f.marque);
  const e = avecErreurs ? erreurs.filter(commun) : [];
  const ligne = (x: Erreur) => ({ id: x.id, prompt_id: x.prompt_id, lancement_id: x.lancement_id, repetition: x.repetition, moteur: x.moteur, jour: x.jour });
  return [
    ...l.map((x) => ({ ...ligne(x), erreur: false, rang: rangDe(x, cible), citees: x.mentions.filter((m) => m.marque_id === cible || !x.nommees.includes(m.marque_id)).length })),
    ...e.map((x) => ({ ...ligne(x), erreur: true, rang: null, citees: 0 })),
  ].sort((a, b) => b.lancement_id - a.lancement_id || a.id - b.id);
}
