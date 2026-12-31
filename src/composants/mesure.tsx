// Une mesure pendant qu'elle tourne : chaque réponse reçue ajoute son trait, à sa vraie hauteur.
import type { CSSProperties, ReactNode } from 'react';
import type { Moteur } from '@/base/types';
import type { EtatCase, SuiviMoteur } from '@/execution/lecture';
import type { Taux } from '@/kpi/stats';
import { CATALOGUE } from '@/moteurs/catalogue';
import { duree, marge, nb, pct, pluriel } from './format';
import { ERREUR, Intervalle, Legende, Trait } from './signes';

const classe = (e: EtatCase) => (typeof e === 'number' ? `r${Math.min(e, 4)}` : e);

function Mur({ m, nom }: { m: SuiviMoteur; nom: string }) {
  const n = m.cases.length;
  const cites = m.cases.filter((c) => typeof c.etat === 'number' && c.etat > 0).length;
  return (
    <div className="mur" role="img" aria-label={`${nom} : ${m.recues} sur ${pluriel(n, 'appel')}, ${pluriel(cites, 'réponse')} où vous êtes cité, ${pluriel(m.erreurs, 'erreur')}.`}
      style={{ '--c': Math.min(n, 48), '--m': Math.min(n, 30) } as CSSProperties}>
      {m.cases.map((c) => (
        <i key={c.id} className={classe(c.etat)}>{c.etat === 'erreur' && <svg width="6" height="22" viewBox="0 0 6 22"><Trait rang={ERREUR} /></svg>}</i>
      ))}
    </div>
  );
}

function etatDe(m: SuiviMoteur, tourne: boolean): string {
  if (m.enCours && tourne) return `${pluriel(m.enCours, 'appel')} en cours`;
  if (m.recues < m.cases.length) return tourne ? 'en attente' : `${nb(m.cases.length - m.recues)} à demander`;
  if (m.erreurs === m.cases.length) return 'en échec';
  return m.erreurs ? `terminé, dont ${pluriel(m.erreurs, 'erreur')}` : 'terminé';
}

export function Mesure({ moteurs, presences, tourne, reste, children }: {
  moteurs: SuiviMoteur[]; presences: Map<Moteur, Taux | null>; tourne: boolean; reste: number | null; children: ReactNode;
}) {
  const total = moteurs.reduce((a, m) => a + m.cases.length, 0);
  const recues = moteurs.reduce((a, m) => a + m.recues, 0);
  return (
    <div className="mesure">
      <div className="avance">
        <p><b className="grand">{nb(recues)}</b> sur {pluriel(total, 'appel')}</p>
        <progress max={total} value={recues} aria-label="Avancement de la mesure" />
        {tourne && <p className="doux">{reste === null ? 'Temps restant calculé après 3 réponses par moteur.' : `Encore ${duree(reste)}, d'après les réponses déjà reçues.`}</p>}
      </div>
      <ul>{moteurs.map((m) => {
        const { nom } = CATALOGUE[m.moteur];
        const t = presences.get(m.moteur) ?? null;
        return (
          <li key={m.moteur}>
            <div>
              <h3>{nom}</h3>
              <p className="doux">{nb(m.recues)} sur {nb(m.cases.length)}, {etatDe(m, tourne)}</p>
              {t ? <><p>Présence <b>{pct(t.taux)}</b></p><p className="doux">Intervalle à 95 % : {marge(t)}</p><Intervalle t={t} l={220} /></> : <p className="pale">Présence : pas encore de réponse</p>}
            </div>
            <Mur m={m} nom={nom} />
          </li>
        );
      })}</ul>
      <Legende>{tourne && <><span><i className="cle-cours" />en cours</span><span><i className="cle-attente" />à venir</span></>}</Legende>
      <p className="aide">Prompts « Marque » compris dans les traits, exclus de la présence.{tourne && ' Vous pouvez changer d\'écran : la mesure continue tant que l\'application tourne.'}</p>
      {children}
    </div>
  );
}
