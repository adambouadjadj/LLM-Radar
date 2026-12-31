'use client';
import { useActionState, useState } from 'react';
import { enregistrerMoniteurAction, lancerAction } from '@/actions';
import type { Moteur } from '@/base/types';
import { wilson } from '@/kpi/stats';
import type { ReactNode } from 'react';
import { Lien, Zone } from './base';
import { Suite } from './etapes';
import { dollars, JOURS, margeAttendue, nb, pluriel } from './format';
import { Envoyer, Message, type Etat } from './formulaire';
import { Intervalle } from './signes';

export type MoteurOffert = { id: Moteur; nom: string; modele: string; note: string; cle: boolean; prix: number; constate: boolean };

// Même formulaire pour lancer une fois ou programmer : on voit la marge et le coût avant de s'engager.
export function Composeur({ projet, demo, moteurs, prompts, promptsHorsMarque, maximum, occupe, guide, note, outils }: {
  projet: number; demo: boolean; moteurs: MoteurOffert[]; prompts: number; promptsHorsMarque: number; maximum: number; occupe: boolean;
  guide: boolean; note: string; outils: ReactNode; // `guide` : première mesure, le bouton passe dans la barre d'étape
}) {
  const prets = moteurs.filter((m) => m.cle || demo);
  const [choisis, setChoisis] = useState<Moteur[]>(prets.map((m) => m.id));
  const [n, setN] = useState(3);
  const [quand, setQuand] = useState<'maintenant' | 'quotidien' | 'hebdomadaire'>('maintenant');
  const [etat, envoyer, attente] = useActionState<Etat, FormData>((e, f) => (quand === 'maintenant' ? lancerAction(e, f) : enregistrerMoniteurAction(e, f)), null);

  const actifs = prets.filter((m) => choisis.includes(m.id));
  const appels = prompts * n * actifs.length;
  const prix = demo ? 0 : actifs.reduce((a, m) => a + m.prix * prompts * n, 0);
  const parMois = quand === 'quotidien' ? 365 / 12 : 52 / 12;
  const attendu = wilson((promptsHorsMarque * n) / 2, promptsHorsMarque * n);
  const trop = appels > maximum;

  const maintenant = quand === 'maintenant';
  const blocage = !prets.length ? <>Aucune clé API enregistrée. <Lien href={`/reglages?projet=${projet}`}>Ajouter une clé</Lien></>
    : !prompts ? <>Aucun prompt suivi. <Lien href={`/p/${projet}/prompts`}>En ajouter</Lien></>
      : !actifs.length ? 'Choisissez au moins un moteur.'
        : trop ? `Le maximum est de ${nb(maximum)} appels par mesure. Réduisez les répétitions ou les moteurs.`
          : maintenant && occupe ? 'Une mesure est déjà en cours ou à reprendre.'
            : !maintenant && demo ? 'La démo ne se programme pas.' : null;
  const facture = demo ? 'simulés, rien n\'est facturé' : `environ ${dollars(prix)}, facturés par ${actifs.length > 1 ? 'les moteurs' : 'le moteur'} sur ${actifs.length > 1 ? 'vos clés' : 'votre clé'}`;

  const formulaire = (
    <form id="composeur" action={envoyer} onReset={(e) => e.preventDefault()}>
      <input type="hidden" name="projet" value={projet} />
      <div className="duo">
        <div className="pile">
          <fieldset className="moteurs"><legend className="vh">Moteurs</legend>
            {moteurs.map((m) => {
              const pret = m.cle || demo;
              return (
                <label key={m.id}>
                  <input type="checkbox" name="moteurs" value={m.id} disabled={!pret} checked={choisis.includes(m.id)}
                    onChange={(e) => setChoisis(e.target.checked ? [...choisis, m.id] : choisis.filter((x) => x !== m.id))} />
                  <b>{m.nom}</b><span className="code pale">{m.modele}</span>
                  <small>{pret ? m.note : <>Clé manquante. <Lien href={`/reglages?projet=${projet}`}>L&apos;ajouter dans les réglages</Lien></>}</small>
                </label>
              );
            })}
          </fieldset>
          <label className="champ">Répétitions par prompt : {n}
            <input type="range" name="repetitions" min="1" max="20" value={n} onChange={(e) => setN(Number(e.target.value))} />
            <small>Une IA ne répond pas deux fois pareil. Plus vous répétez, plus la marge se resserre.</small>
          </label>
          <fieldset><legend><b>Quand</b></legend>
            {([['maintenant', 'Une fois, maintenant'], ['quotidien', 'Chaque jour'], ['hebdomadaire', 'Chaque semaine']] as const).map(([v, t]) => (
              <label key={v} className="choix"><input type="radio" name="frequence" value={v} checked={quand === v} onChange={() => setQuand(v)} />{t}</label>
            ))}
          </fieldset>
          {quand !== 'maintenant' && (
            <div className="ligne-form">
              <label className="champ">Nom<input name="nom" required maxLength={100} defaultValue={quand === 'quotidien' ? 'Suivi quotidien' : 'Suivi hebdomadaire'} key={quand} /></label>
              {quand === 'hebdomadaire' && <label className="champ">Jour<select name="jour" defaultValue="1">{[1, 2, 3, 4, 5, 6, 0].map((j) => <option key={j} value={j}>{JOURS[j]}</option>)}</select></label>}
              <label className="champ">Heure<input type="time" name="heure" required defaultValue="09:00" /></label>
            </div>
          )}
        </div>
        <div className="pile">
          <div>
            <h3>Marge attendue sur une mesure</h3>
            <p className="aide">Par moteur, au plus large, sur {pluriel(promptsHorsMarque, 'prompt')} hors type marque.</p>
            <div style={{ marginTop: 14 }}><Intervalle t={attendu} l={300} /></div>
          </div>
          <dl className="bilan">
            <div><dt>Marge</dt><dd>{attendu ? margeAttendue(attendu) : '\u2013'}</dd></div>
            <div><dt>Appels</dt><dd>{nb(appels)}</dd></div>
            <div><dt>Coût estimé</dt><dd>{dollars(prix)}</dd></div>
          </dl>
          <p className="aide">
            {demo ? 'Démo : les réponses sont simulées sur cette machine, rien n\'est facturé.'
              : <>{actifs.length > 0 && actifs.every((m) => m.constate) ? 'Moyenne de vos réponses déjà payées.' : 'Ordre de grandeur d\'après les prix publics, affiné après vos premières réponses.'}
                {quand !== 'maintenant' && ` Environ ${dollars(prix * parMois)} par mois.`} La facture vient du compte de chaque clé.</>}
          </p>
          {!guide && (
            <div>
              <Envoyer className={`btn geant ${blocage ? '' : 'fort'}`} disabled={blocage !== null}>{maintenant ? `Lancer ${pluriel(appels, 'appel')}` : 'Programmer'}</Envoyer>
              {blocage ? <p className="message err">{blocage}</p> : <Message etat={etat} />}
            </div>
          )}
        </div>
      </div>
    </form>
  );
  return (
    <>
      <Zone id="lancer" titre={guide ? 'Choisir les moteurs' : 'Lancer ou programmer une mesure'} note={note} outils={outils}>{formulaire}</Zone>
      {guide && (
        <Suite etape={4} alerte={blocage !== null || Boolean(etat?.erreur)} bouton={
          <button form="composeur" className={`btn geant ${blocage ? '' : 'fort'}`} disabled={blocage !== null || attente} aria-describedby="suite-etat">
            {attente ? 'En cours...' : maintenant ? 'Lancer la première mesure' : 'Programmer les mesures'}</button>}>
          {blocage ?? etat?.erreur ?? etat?.ok ?? `Prêt : ${pluriel(appels, 'appel')}${maintenant ? '' : ' à chaque passage'}, ${facture}.`}
        </Suite>
      )}
    </>
  );
}
