// Regroupe les messages d'erreur enregistrés, pour dire en une phrase ce qui a échoué et quoi faire.
import type { Moteur } from '@/base/types';
import { CATALOGUE } from './catalogue';

// De la plus bloquante à la moins bloquante : la première présente donne le conseil.
// bloque : la prochaine mesure échouera aussi tant que rien n'est fait. geste : où aller le faire.
export type Geste = 'reglages' | 'compte';
const CAUSES: { motif: RegExp; pour: string; faire: (nom: string) => string; bloque?: true; geste?: Geste }[] = [
  { motif: /^Pays non/, bloque: true, pour: 'pour pays non pris en charge', faire: (n) => `${n} refuse les appels depuis votre pays ou votre VPN.` },
  { motif: /^Offre gratuite/, bloque: true, geste: 'compte', pour: 'pour offre gratuite non disponible dans votre pays', faire: (n) => `Activez la facturation chez ${n}, puis relancez.` },
  { motif: /^Plafond de dépense/, bloque: true, geste: 'compte', pour: 'pour plafond de dépense atteint', faire: (n) => `Relevez votre plafond de dépense chez ${n}, puis relancez.` },
  { motif: /^Clé /, bloque: true, geste: 'reglages', pour: 'pour clé refusée ou manquante', faire: (n) => `Vérifiez la clé ${n} dans les réglages avant de relancer.` },
  { motif: /^Limite du jour/, bloque: true, geste: 'compte', pour: 'pour limite du jour atteinte', faire: (n) => `Relancez demain, ou activez la facturation chez ${n}.` },
  { motif: /^(Crédit|Quota)/, bloque: true, geste: 'compte', pour: 'pour quota ou crédit épuisé', faire: (n) => `Vérifiez l'offre et la facturation chez ${n} avant de relancer.` },
  { motif: /^Modèle introuvable/, bloque: true, geste: 'reglages', pour: 'pour modèle introuvable', faire: (n) => `Choisissez un autre modèle ${n} dans les réglages, puis relancez.` },
  { motif: /^(Trop d'appels|Erreur 429)/, pour: 'pour trop d\'appels par minute', faire: (n) => `Attendez une minute, puis relancez. Si cela se répète, l'offre ${n} est trop juste.` },
  { motif: /^Refus de répondre/, pour: 'pour refus de répondre', faire: () => 'Le moteur ne veut pas traiter cette question : reformulez le prompt.' },
  { motif: /^(Pas de réponse|Appel non envoyé|Erreur 5|Connexion)/, pour: 'sans réponse', faire: (n) => `${n} était lent ou injoignable : relancez plus tard.` },
];
const AUTRE: Omit<(typeof CAUSES)[number], 'motif'> = { pour: 'pour une cause non reconnue', faire: () => 'Le détail est dans les réponses en erreur.' };

// Le moteur a pu travailler, donc facturer, sans que la réponse arrive.
export const peutEtreFactures = (l: Echec[]) => l.reduce((a, e) => a + (/^(Pas de réponse|Erreur (408|504|52\d))/.test(e.erreur ?? '') ? e.n : 0), 0);

export type Echec = { moteur: Moteur; erreur: string | null; n: number };

export function resumerEchecs(echecs: Echec[]): { moteur: Moteur; n: number; quoi: string; faire: string; bloque: boolean; geste?: Geste }[] {
  return [...new Set(echecs.map((e) => e.moteur))].map((moteur) => {
    const { nom } = CATALOGUE[moteur];
    const parCause = new Map<number, number>();
    for (const e of echecs) if (e.moteur === moteur) {
      const i = CAUSES.findIndex((c) => c.motif.test(e.erreur ?? ''));
      const rang = i < 0 ? CAUSES.length : i;
      parCause.set(rang, (parCause.get(rang) ?? 0) + e.n);
    }
    const tri = [...parCause].sort((a, b) => a[0] - b[0]);
    const cause = (i: number) => CAUSES[i] ?? AUTRE;
    const pire = cause(tri[0]![0]);
    return { moteur, n: tri.reduce((s, [, n]) => s + n, 0), bloque: Boolean(pire.bloque), geste: pire.geste, quoi: `${nom} : ${tri.map(([i, n]) => `${n} ${cause(i).pour}`).join(', ')}.`, faire: pire.faire(nom) };
  });
}
