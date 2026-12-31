import type { Metadata } from 'next';
import { actionMoniteur, piloterLancementAction } from '@/actions';
import { clesPresentes } from '@/base/cles';
import { lireReglage, listerMarques, listerMoniteurs, listerPrompts } from '@/base/donnees';
import { MOTEURS } from '@/base/types';
import { adresse } from '@/composants/adresse';
import { Lien, Tete, Zone } from '@/composants/base';
import { Etapes, Suite } from '@/composants/etapes';
import { dateHeure, dollars, JOURS, nb, pluriel } from '@/composants/format';
import { Envoyer, Formulaire } from '@/composants/formulaire';
import { Composeur } from '@/composants/lancement';
import { Mesure } from '@/composants/mesure';
import { projetDe, type PropsPage } from '@/composants/projet';
import { aReprendre, coutUnitaire, MAX_REPONSES, modeleChoisi } from '@/execution/lancements';
import { derniereFin, interruptions, listerEchecs, listerLancements, mesureActive, resteEstime, suivreMesure, type Bilan } from '@/execution/lecture';
import { organiques, presence } from '@/kpi/calcul';
import { chargerLignes } from '@/kpi/lignes';
import { CATALOGUE } from '@/moteurs/catalogue';
import { peutEtreFactures, resumerEchecs } from '@/moteurs/causes';

export const metadata: Metadata = { title: 'Moniteurs' };
const STATUTS = { en_cours: 'En cours', termine: 'Terminée', interrompu: 'Interrompue', annule: 'Arrêtée' };
const ORIGINES = { manuel: 'à la main', planifie: 'programmée', demo: "exemple" };

function coutConnu(l: Bilan, demo: boolean) {
  if (demo) return 'simulé';
  if (l.cout === null) return l.coutIncomplet ? 'inconnu' : 'aucun appel chiffré';
  return dollars(l.cout) + (l.coutIncomplet ? ' (partiel)' : '');
}

function Reprise({ mesure: m, demo, occupe }: { mesure: Bilan; demo: boolean; occupe: boolean }) {
  const appels = aReprendre(m.id);
  const chiffrable = appels.every((a) => CATALOGUE[a.moteur].modeles.some((x) => x.id === a.modele));
  const prix = chiffrable ? appels.reduce((s, a) => s + a.n * coutUnitaire(a.moteur, a.modele).dollars, 0) : null;
  const avertissement = demo ? 'Simulation sans frais.' : [
    prix === null ? 'Coût de reprise inconnu.' : `Reprise estimée à ${dollars(prix)} sur vos clés.`,
    "Un appel en cours lors de la coupure a pu être facturé sans réponse. Le renvoyer peut le faire payer deux fois.",
  ].join(' ');
  const piloter = (quoi: 'reprendre' | 'abandonner', texte: string, confirmation: string) => (
    <Formulaire action={piloterLancementAction} confirmer={confirmation}>
      <input type="hidden" name="projet" value={m.projet_id} /><input type="hidden" name="lancement" value={m.id} /><input type="hidden" name="quoi" value={quoi} />
      <Envoyer className={quoi === 'reprendre' ? 'btn fort' : 'btn nu'} disabled={occupe && quoi === 'reprendre'}>{texte}</Envoyer>
    </Formulaire>
  );
  return (
    <div id={`interruption-${m.id}`} className="mesure">
      <h3>{dateHeure(m.cree_le)}, {ORIGINES[m.origine]} · mesure {m.id}</h3>
      <p>Réponses conservées : {nb(m.valides)} sur {nb(m.total)}, {pluriel(m.erreurs, 'erreur')}. Coût : {coutConnu(m, demo)}.</p>
      <p>À demander sur les modèles d&apos;origine : {appels.map((a) => `${nb(a.n)} chez ${CATALOGUE[a.moteur].nom} (${a.modele})`).join(', ')}.</p>
      <p className="doux">{avertissement}</p>
      {occupe && <p>Attendez la fin de la mesure en cours pour reprendre.</p>}
      <div className="outils">
        {piloter('reprendre', `Reprendre (${pluriel(m.restantes, 'appel')})`, `Reprendre ${pluriel(m.restantes, 'appel')} du ${dateHeure(m.cree_le)} ? ${avertissement}`)}
        {m.valides > 0 && <Lien className="btn" href={adresse(`/p/${m.projet_id}/reponses`, { lancement: m.id, etat: 'valide' })}>Lire les réponses conservées</Lien>}
        {piloter('abandonner', 'Abandonner la reprise', `Abandonner les appels restants du ${dateHeure(m.cree_le)} ? Les réponses reçues sont conservées. La programmation reste inchangée.`)}
      </div>
    </div>
  );
}

export default async function Moniteurs({ params }: PropsPage) {
  const projet = await projetDe(params);
  const cles = clesPresentes();
  const prompts = listerPrompts(projet.id).filter((p) => p.statut === 'actif');
  const moniteurs = listerMoniteurs(projet.id);
  const lancements = listerLancements(projet.id);
  const active = mesureActive(projet.id);
  const reprises = interruptions(projet.id);
  // Une mesure finie reste affichée une heure, et tant qu'elle n'a pas été vue ou qu'il reste des échecs à relancer.
  const derniere = lancements[0];
  const tourne = active?.statut === 'en_cours';
  const fin = !tourne && !derniere?.erreurs ? derniereFin(projet.id) : undefined;
  const repriseFinie = fin && derniere && fin.id !== derniere.id && fin.statut === 'termine' && fin.termine_le && fin.termine_le > derniere.cree_le
    && Date.now() - Date.parse(fin.termine_le) < 3_600_000 ? fin : undefined;
  const finie = !tourne && !repriseFinie && derniere?.origine !== 'demo' && derniere?.termine_le
    && (!derniere.vue || derniere.erreurs > 0 || Date.now() - Date.parse(derniere.termine_le) < 3_600_000) ? derniere : undefined;
  const montree = tourne ? active : repriseFinie ?? finie ?? (derniere?.statut === 'interrompu' ? derniere : undefined);
  const cible = listerMarques(projet.id).find((m) => m.cible)!;
  const direct = montree ? organiques(chargerLignes(projet.id, { lancement: montree.id })) : [];
  const suivi = montree ? suivreMesure(montree.id, cible.id) : [];
  // Création : aucune mesure passée n'a encore donné de réponse.
  const guide = !lancements.some((l) => l.valides && l.id !== active?.id);
  const premiere = finie && finie.valides > 0 && lancements.length === 1;
  const reponses = `${projet.chemin}/reponses`;
  const titre = tourne ? 'Mesure en cours' : repriseFinie ? 'Reprise terminée' : !finie ? 'Mesure interrompue' : finie.statut === 'annule' ? 'Mesure arrêtée' : finie.valides ? 'Mesure terminée' : 'Mesure terminée sans réponse';
  const echecs = montree?.erreurs ? listerEchecs(montree.id) : [];
  const prixEchecs = echecs.reduce((a, e) => a + e.n * coutUnitaire(e.moteur).dollars, 0);
  const muets = peutEtreFactures(echecs);
  const facture = projet.demo ? 'Simulé, rien ne sera facturé.' : `Environ ${dollars(prixEchecs)}, facturés sur vos clés.${muets ? ` ${pluriel(muets, 'appel')} sans réponse ${muets > 1 ? 'ont' : 'a'} déjà pu être ${muets > 1 ? 'facturés' : 'facturé'} : relancer peut faire payer deux fois.` : ''}`;
  const piloter = (quoi: 'arreter' | 'relancer', texte: string, classe: string, confirmer?: string) => (
    <Formulaire action={piloterLancementAction} confirmer={confirmer}>
      <input type="hidden" name="projet" value={projet.id} /><input type="hidden" name="lancement" value={montree!.id} /><input type="hidden" name="quoi" value={quoi} /><Envoyer className={classe}>{texte}</Envoyer>
    </Formulaire>
  );
  return (
    <>
      <Tete titre="Moniteurs">{guide ? 'Dernière étape : vos prompts partent aux moteurs, et leurs réponses remplissent le dashboard.'
        : "Un moniteur relance les mêmes prompts à intervalle fixe, tant que l'application est ouverte. Un passage manqué est rattrapé une fois à la réouverture."}</Tete>
      {(guide || premiere) && <Etapes ici={guide ? 3 : 4} chemin={projet.chemin} />}
      {montree && (
        <Zone id="mesure" titre={titre} note={`Mesure du ${dateHeure(montree.cree_le)}. Coût : ${coutConnu(montree, projet.demo)}.`}>
          <Mesure moteurs={suivi} tourne={tourne} reste={tourne ? resteEstime(suivi) : null}
            presences={new Map(suivi.map((m) => [m.moteur, presence(direct.filter((l) => l.moteur === m.moteur), cible.id)]))}>
            {montree.erreurs > 0 && (
              <div className="message">
                <p className="message err">{pluriel(montree.erreurs, 'appel')} en erreur, hors calcul. <Lien href={adresse(reponses, { jours: 365, lancement: montree.id, etat: 'erreur' })}>Voir le détail</Lien></p>
                {resumerEchecs(echecs).map((e) => <p key={e.quoi}>{e.quoi} {!tourne && e.faire}</p>)}
              </div>
            )}
            <div className="outils">
              {finie && finie.valides > 0 && <Lien className="btn fort geant" href={projet.chemin}>Voir les résultats</Lien>}
              {finie && finie.erreurs > 0 && piloter('relancer', finie.erreurs > 1 ? `Relancer les ${nb(finie.erreurs)} échecs` : "Relancer l'échec", finie.valides ? 'btn' : 'btn fort geant',
                `Relancer ${pluriel(finie.erreurs, 'appel')} ? ${facture}`)}
              {montree.valides > 0 && <Lien className="btn" href={adresse(reponses, { jours: 365, lancement: montree.id, etat: 'valide' })}>Lire les réponses reçues</Lien>}
              {tourne && piloter('arreter', 'Arrêter la mesure', 'btn nu', 'Arrêter cette mesure ? Les réponses déjà reçues sont gardées.')}
            </div>
            {finie && finie.erreurs > 0 && <p className="aide">Relancer ne redemande que les appels en échec. {facture}</p>}
          </Mesure>
        </Zone>
      )}
      {reprises.length > 0 && (
        <Zone id="reprises" titre="Mesures à reprendre" note="La programmation continue. Seuls les appels restants de la mesure choisie repartiront.">
          {reprises.map((m) => <Reprise key={m.id} mesure={m} demo={projet.demo} occupe={tourne} />)}
        </Zone>
      )}
      {!(guide && active) && (
        <Composeur projet={projet.id} demo={projet.demo} occupe={Boolean(active)} maximum={MAX_REPONSES} prompts={prompts.length} promptsHorsMarque={prompts.filter((p) => p.type !== 'marque').length}
          guide={guide} note={`${pluriel(prompts.length, 'prompt')} ${prompts.length > 1 ? 'suivis' : 'suivi'}, posés tels quels à chaque moteur.`} outils={<Lien href={`${projet.chemin}/prompts`}>Modifier les prompts</Lien>}
          moteurs={MOTEURS.map((m) => { const c = coutUnitaire(m); return { id: m, nom: CATALOGUE[m].nom, modele: modeleChoisi(m), note: CATALOGUE[m].note, cle: cles[m], prix: c.dollars, constate: c.constate }; })} />
      )}
      {(!guide || moniteurs.length > 0) && <Zone titre="Mesures programmées">
        {!moniteurs.length ? <p className="doux">Aucune. Choisissez « Chaque jour » ou « Chaque semaine » ci-dessus pour suivre l&apos;évolution sans y penser.</p> : (
          <div className="scroll"><table style={{ minWidth: 760 }}>
            <thead><tr><th>Moniteur</th><th>Contenu</th><th>Rythme</th><th>Prochain passage</th><th><span className="vh">Actions</span></th></tr></thead>
            <tbody>{moniteurs.map((m) => {
              const erreur = lireReglage(`moniteur.erreur.${m.id}`);
              return (
                <tr key={m.id}><td><b>{m.nom}</b>{erreur && <p className="message err">Dernier passage non lancé : {erreur}</p>}</td>
                  <td>{m.moteurs.map((x) => CATALOGUE[x].nom).join(', ')}, {pluriel(m.repetitions, 'répétition')}</td>
                  <td>{m.frequence === 'quotidien' ? 'Chaque jour' : `Chaque ${JOURS[m.jour]}`} à {m.heure.replace(':', ' h ')}</td>
                  <td>{m.actif ? dateHeure(m.prochain_le) : 'en pause'}</td>
                  <td><div className="outils">
                    <Formulaire action={actionMoniteur}><input type="hidden" name="projet" value={projet.id} /><input type="hidden" name="moniteur" value={m.id} /><input type="hidden" name="quoi" value="basculer" /><Envoyer className="btn">{m.actif ? 'Mettre en pause' : 'Réactiver'}</Envoyer></Formulaire>
                    <Formulaire action={actionMoniteur} confirmer={`Supprimer « ${m.nom} » ? Ses réponses déjà reçues sont gardées.`}><input type="hidden" name="projet" value={projet.id} /><input type="hidden" name="moniteur" value={m.id} /><input type="hidden" name="quoi" value="supprimer" /><Envoyer className="btn nu">Supprimer</Envoyer></Formulaire>
                  </div></td></tr>
              );
            })}</tbody>
          </table></div>
        )}
      </Zone>}
      {lancements.length > 0 && !(guide && active) && (
        <Zone titre="Historique" note={lancements.length === 30 ? 'Les 30 dernières mesures.' : undefined}>
          <div className="scroll"><table style={{ minWidth: 760 }}>
            <thead><tr><th>Mesure</th><th>État</th><th>Moteurs</th><th className="num">Prompts</th><th className="num">Répétitions</th><th className="num">Réponses</th><th className="num">Erreurs</th><th className="num">Coût connu</th></tr></thead>
            <tbody>{lancements.map((l) => (
              <tr key={l.id}><td>{dateHeure(l.cree_le)}, {ORIGINES[l.origine]}</td><td>{STATUTS[l.statut]}</td><td>{l.moteurs.map((m) => CATALOGUE[m].nom).join(', ')}</td>
                <td className="num">{l.prompts}</td><td className="num">{l.repetitions}</td>
                <td className="num">{l.valides ? <Lien href={adresse(`${projet.chemin}/reponses`, { jours: 365, lancement: l.id, etat: 'valide' })}>{nb(l.valides)}</Lien> : 0}</td>
                <td className="num">{l.erreurs ? <Lien href={adresse(`${projet.chemin}/reponses`, { jours: 365, lancement: l.id, etat: 'erreur' })}>{nb(l.erreurs)}</Lien> : 0}</td>
                <td className="num">{coutConnu(l, projet.demo)}</td></tr>
            ))}</tbody>
          </table></div>
        </Zone>
      )}
      {guide && tourne && (
        <Suite etape={4} alerte={!active.valides} bouton={active.valides ? <Lien className="btn fort geant" href={projet.chemin}>Voir les premiers résultats</Lien>
          : <button type="button" className="btn geant" disabled aria-describedby="suite-etat">Voir les premiers résultats</button>}>
          {active.valides ? 'Le dashboard se remplit déjà. La mesure continue si vous quittez cet écran.' : 'Mesure lancée. On attend la première réponse.'}
        </Suite>
      )}
    </>
  );
}
