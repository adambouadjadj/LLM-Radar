// Les réponses derrière un filtre. Les pages et les recherches ne sont lues en base que si le filtre en parle.
import { filtrer, type Filtre } from './filtre';
import { chargerDetails } from './sources';
import type { Vue } from './vue';

export const chercher = (v: Vue, f: Filtre) => filtrer(v.lignes, v.erreurs, v.cible.id, f,
  f.url || f.requete ? chargerDetails(v.lignes.filter((x) => !f.moteur || x.moteur === f.moteur), { pages: Boolean(f.url), requetes: Boolean(f.requete) }) : undefined);
