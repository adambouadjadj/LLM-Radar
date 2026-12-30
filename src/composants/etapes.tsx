// Guide de création : où on en est, ce qui manque, et un seul gros bouton qui nomme la suite.
import type { ReactNode } from 'react';
import { Lien } from './base';

const ETAPES = [
  ['Votre site', "L'adresse, pour préremplir la fiche", ''],
  ['Votre marque', 'La fiche, et toutes les écritures du nom', '/marque'],
  ['Vos prompts', 'Les questions posées aux moteurs', '/prompts'],
  ['Première mesure', 'Les moteurs, puis le lancement', '/moniteurs'],
] as const;

// `ici` vaut 4 quand tout est fait. Une étape faite reste ouverte aux corrections.
export const Etapes = ({ ici, chemin }: { ici: number; chemin?: string }) => (
  <ol className="etapes" aria-label="Étapes de création">
    {ETAPES.map(([nom, quoi, page], i) => {
      const fait = i < ici;
      return (
        <li key={nom} className={fait ? 'fait' : undefined} aria-current={i === ici ? 'step' : undefined}>
          <b>{i + 1}. {fait && chemin && page ? <Lien href={`${chemin}${page}`}>{nom}</Lien> : nom}</b>
          <small>{fait ? 'Fait' : quoi}</small>
        </li>
      );
    })}
  </ol>
);

// Barre collée en bas de l'écran. `children` dit ce qui manque, ou que tout est prêt.
export const Suite = ({ etape, alerte = false, children, bouton }: { etape: number; alerte?: boolean; children: ReactNode; bouton: ReactNode }) => (
  <div className="suite" role="group" aria-label={`Étape ${etape} sur ${ETAPES.length}`}>
    <div><b>Étape {etape} sur {ETAPES.length}</b><p id="suite-etat" role="status" className={alerte ? 'manque' : undefined}>{children}</p></div>
    {bouton}
  </div>
);
