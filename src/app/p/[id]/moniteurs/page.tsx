import type { Metadata } from 'next';
import { actionMoniteur, piloterLancementAction } from '@/actions';
import { clesPresentes } from '@/base/cles';
import { lireReglage, listerMarques, listerMoniteurs, listerPrompts } from '@/base/donnees';
import { MOTEURS } from '@/base/types';
import { adresse } from '@/composants/adresse';
import { Lien, Tete, Zone } from '@/composants/base';
import { Etapes } from '@/composants/etapes';
import { dateHeure, dollars, JOURS, marge, nb, pct, pluriel } from '@/composants/format';
import { Envoyer, Formulaire } from '@/composants/formulaire';
import { Composeur } from '@/composants/lancement';
import { projetDe, type PropsPage } from '@/composants/projet';
import { Intervalle } from '@/composants/signes';
import { coutUnitaire, MAX_REPONSES, modeleChoisi } from '@/execution/lancements';
import { listerLancements, mesureActive } from '@/execution/lecture';
import { organiques, presence } from '@/kpi/calcul';
import { chargerErreurs, chargerLignes } from '@/kpi/lignes';
import { CATALOGUE } from '@/moteurs/catalogue';

export const metadata: Metadata = { title: 'Moniteurs' };
const STATUTS = { en_cours: 'En cours', termine: 'Terminée', interrompu: 'Interrompue', annule: 'Arrêtée' };
const ORIGINES = { manuel: 'à la main', planifie: 'programmée', demo: "exemple" };

export default async function Moniteurs({ params }: PropsPage) {
  const projet = await projetDe(params);
  const cles = clesPresentes();
  const prompts = listerPrompts(projet.id).filter((p) => p.statut === 'actif');
  const moniteurs = listerMoniteurs(projet.id);
  const lancements = listerLancements(projet.id);
  const active = mesureActive(projet.id);
  const cible = active && listerMarques(projet.id).find((m) => m.cible)!;
  const direct = active ? organiques(chargerLignes(projet.id).filter((l) => l.lancement_id === active.id)) : [];
  const enEchec = new Set(active ? chargerErreurs(projet.id).filter((e) => e.lancement_id === active.id).map((e) => e.moteur) : []);
  const piloter = (quoi: 'arreter' | 'reprendre', texte: string, classe: string, confirmer?: string) => (
    <Formulaire action={piloterLancementAction} confirmer={confirmer}>
      <input type="hidden" name="projet" value={projet.id} /><input type="hidden" name="lancement" value={active!.id} /><input type="hidden" name="quoi" value={quoi} /><Envoyer className={classe}>{texte}</Envoyer>
    </Formulaire>
  );
  return (
    <>
      <Tete titre="Moniteurs">Un moniteur relance les mêmes prompts à intervalle fixe, tant que l&apos;application est ouverte. Un passage manqué est rattrapé une fois à la réouverture.</Tete>
      {!lancements.length && <Etapes ici={3} />}
      {active && (
        <Zone titre={active.statut === 'en_cours' ? 'Mesure en cours' : 'Mesure interrompue'} note={active.statut === 'en_cours' ? `${nb(active.recues)} sur ${pluriel(active.total, 'appel')}. La marge se resserre à mesure que les réponses arrivent.`
          : `L'application s'est arrêtée pendant la mesure. ${pluriel(active.valides, 'réponse')} déjà reçues sont gardées, il en reste ${nb(active.restantes)} à demander.`}>
          <ul className="direct" style={{ margin: 0 }}>{active.moteurs.map((m) => {
            const t = presence(direct.filter((l) => l.moteur === m), cible!.id);
            return <li key={m}><b>{CATALOGUE[m].nom}</b><b className="num">{t ? pct(t.taux) : ''}</b><Intervalle t={t} l={300} /><small className="doux num">{t ? `${marge(t)}, ${t.n} rép.` : enEchec.has(m) ? 'en échec' : 'en attente'}</small></li>;
          })}</ul>
          {active.erreurs > 0 && <p className="message err">{pluriel(active.erreurs, 'appel')} en erreur. <Lien href={adresse(`${projet.chemin}/reponses`, { lancement: active.id, etat: 'erreur' })}>Voir pourquoi</Lien></p>}
          <div className="outils" style={{ marginTop: 16 }}>
            {active.statut === 'interrompu' && piloter('reprendre', `Reprendre les ${nb(active.restantes)} appels restants`, 'btn fort')}
            {piloter('arreter', 'Arrêter la mesure', 'btn', 'Arrêter cette mesure ? Les réponses déjà reçues sont gardées.')}
          </div>
        </Zone>
      )}
      <Zone titre="Lancer ou programmer une mesure" note={`${pluriel(prompts.length, 'prompt')} ${prompts.length > 1 ? 'suivis' : 'suivi'}, posés tels quels à chaque moteur.`} outils={<Lien href={`${projet.chemin}/prompts`}>Modifier les prompts</Lien>}>
        <Composeur projet={projet.id} demo={projet.demo} occupe={Boolean(active)} maximum={MAX_REPONSES} prompts={prompts.length} promptsHorsMarque={prompts.filter((p) => p.type !== 'marque').length}
          moteurs={MOTEURS.map((m) => { const c = coutUnitaire(m); return { id: m, nom: CATALOGUE[m].nom, modele: modeleChoisi(m), note: CATALOGUE[m].note, cle: cles[m], prix: c.dollars, constate: c.constate }; })} />
      </Zone>
      <Zone titre="Mesures programmées">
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
      </Zone>
      {lancements.length > 0 && (
        <Zone titre="Historique" note={lancements.length === 30 ? 'Les 30 dernières mesures.' : undefined}>
          <div className="scroll"><table style={{ minWidth: 760 }}>
            <thead><tr><th>Mesure</th><th>État</th><th>Moteurs</th><th className="num">Prompts</th><th className="num">Répétitions</th><th className="num">Réponses</th><th className="num">Erreurs</th><th className="num">Coût connu</th></tr></thead>
            <tbody>{lancements.map((l) => (
              <tr key={l.id}><td>{dateHeure(l.cree_le)}, {ORIGINES[l.origine]}</td><td>{STATUTS[l.statut]}</td><td>{l.moteurs.map((m) => CATALOGUE[m].nom).join(', ')}</td>
                <td className="num">{l.prompts}</td><td className="num">{l.repetitions}</td>
                <td className="num">{l.valides ? <Lien href={adresse(`${projet.chemin}/reponses`, { jours: 365, lancement: l.id, etat: 'valide' })}>{nb(l.valides)}</Lien> : 0}</td>
                <td className="num">{l.erreurs ? <Lien href={adresse(`${projet.chemin}/reponses`, { jours: 365, lancement: l.id, etat: 'erreur' })}>{nb(l.erreurs)}</Lien> : 0}</td>
                <td className="num">{l.cout === null ? <span className="pale">aucun</span> : dollars(l.cout)}</td></tr>
            ))}</tbody>
          </table></div>
        </Zone>
      )}
    </>
  );
}
