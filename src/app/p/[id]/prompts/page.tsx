import type { Metadata } from 'next';
import { ajouterPromptsAction, genererPromptsAction } from '@/actions';
import { avancerDates, datePassee } from '@/analyse/dates';
import { NOM_TYPE, TYPES_PROMPT, type TypePrompt } from '@/base/types';
import { adresse } from '@/composants/adresse';
import { Compte, Lien, Tete, Zone } from '@/composants/base';
import { Etapes, Suite } from '@/composants/etapes';
import { pct, pluriel } from '@/composants/format';
import { Envoyer, Formulaire } from '@/composants/formulaire';
import { projetDe, type PropsPage } from '@/composants/projet';
import { CorrigerDates, RetirerPrompt, SuiviPrompt, TextePrompt } from '@/composants/prompts';
import { Garde } from '@/composants/quitter';
import { assistantDisponible } from '@/generation/assistant';
import { vue } from '@/kpi/vue';
import { CATALOGUE } from '@/moteurs/catalogue';

export const metadata: Metadata = { title: 'Prompts' };
const NOTES: Record<TypePrompt, string> = {
  info: 'Une question générale sur votre marché.', transac: "Une intention d'achat ou de réservation.",
  concurrent: 'Une question qui nomme un concurrent.', marque: 'Contient votre nom, donc exclu du taux de présence.',
};

export default async function Prompts({ params }: PropsPage) {
  const projet = await projetDe(params);
  const v = vue(projet.id, 30);
  const prompts = v.prompts.filter((p) => p.prompt.statut !== 'archive');
  const perimes = new Map(prompts.flatMap(({ prompt }) => { const d = datePassee(prompt.texte); return d ? [[prompt.id, { vise: d, propose: avancerDates(prompt.texte) }] as const] : []; }));
  const passes = prompts.filter((p) => p.prompt.statut === 'actif' && perimes.has(p.prompt.id));
  const aRevoir = passes.length;
  const corriges = passes.flatMap(({ prompt }) => { const propose = perimes.get(prompt.id)!.propose; return propose ? [{ id: prompt.id, texte: prompt.texte, propose }] : []; });
  const suivis = prompts.filter((p) => p.prompt.statut === 'actif').length;
  const aide = projet.demo ? null : assistantDisponible();
  const mesurer = `${projet.chemin}/moniteurs`;
  const suite = suivis > 0 && !v.vide && <Lien className="btn fort etroit" href={mesurer}>Lancer une mesure</Lien>;
  const horsMarque = prompts.some((p) => p.prompt.statut === 'actif' && p.prompt.type !== 'marque');
  return (
    <>
      <Garde />
      <Tete titre="Prompts" outils={suite}>{suivis === 1 ? '1 prompt suivi' : `${suivis} prompts suivis`}. Cliquez sur un texte pour le modifier, puis sur « Enregistrer ». Il part tel quel au moteur, sans consigne ajoutée.{aRevoir > 0 && <b> {pluriel(aRevoir, 'prompt')} {aRevoir > 1 ? 'visent' : 'vise'} une date passée, à corriger avant la prochaine mesure.</b>}</Tete>
      {v.vide && <Etapes ici={2} chemin={projet.chemin} />}
      {corriges.length > 1 && <Zone titre="Dates passées" note="La même question, avancée à la prochaine période. Relisez avant d'enregistrer : la nouvelle question repart de zéro, les réponses déjà reçues restent avec l'ancienne.">
        <CorrigerDates key={corriges.map((p) => p.id).join()} projet={projet.id} prompts={corriges} />
      </Zone>}
      <Zone id="ajouter" titre="Ajouter des prompts">
        <div className="duo">
          <Formulaire action={ajouterPromptsAction} vider className="pile">
            <input type="hidden" name="projet" value={projet.id} />
            <label className="champ">Vos questions<small>Une par ligne, écrites comme un client les poserait.</small><textarea name="textes" required /></label>
            <div className="ligne-form">
              <label className="champ">Catégorie<select name="type" defaultValue="info">{TYPES_PROMPT.map((t) => <option key={t} value={t}>{NOM_TYPE[t]}</option>)}</select></label>
              <Envoyer className="btn">Ajouter</Envoyer>
            </div>
          </Formulaire>
          <Formulaire action={genererPromptsAction} className="pile">
            <input type="hidden" name="projet" value={projet.id} />
            <div><h3>Obtenir des propositions</h3>
              <p className="aide" style={{ marginTop: 4 }}>{aide ? "L'assistant écrit 3 questions par catégorie d'après la fiche, les concurrents et les personas."
                : 'Des questions types, remplies avec votre offre et vos concurrents.'} À relire avant de lancer.</p></div>
            {aide && <label className="choix"><input type="checkbox" name="ia" defaultChecked />Utiliser {CATALOGUE[aide].nom}, un appel facturé sur votre clé</label>}
            <div><Envoyer className={suivis ? 'btn' : 'btn fort'} attente="Écriture">Proposer des prompts</Envoyer></div>
          </Formulaire>
        </div>
      </Zone>
      {TYPES_PROMPT.map((type) => {
        const l = prompts.filter((p) => p.prompt.type === type);
        return (
          <Zone key={type} titre={NOM_TYPE[type]} note={NOTES[type]}>
            {!l.length ? <p className="pale">Aucun prompt dans cette catégorie.</p> : (
              <div className="scroll"><table className="serre prompts">
                <thead><tr><th style={{ width: 44 }}><span className="vh">Suivi</span></th><th>Prompt</th>{v.moteurs.map((m) => <th key={m.moteur} className="num" style={{ width: 96 }}>{CATALOGUE[m.moteur].nom}</th>)}<th style={{ width: 40 }}><span className="vh">Retirer</span></th></tr></thead>
                <tbody>{l.map(({ prompt, presence }) => (
                  <tr key={prompt.id}>
                    <td><SuiviPrompt projet={projet.id} prompt={prompt} /></td>
                    <td><TextePrompt projet={projet.id} prompt={prompt} perime={perimes.get(prompt.id)} /></td>
                    {v.moteurs.map((m) => {
                      const p = presence(m.moteur);
                      const vers = (etat: string) => adresse(`${projet.chemin}/reponses`, { jours: 30, moteur: m.moteur, prompt: prompt.id, etat });
                      return <td key={m.moteur} className="num" data-nom={CATALOGUE[m.moteur].nom}>{p ? <>
                        <Lien href={vers(p.oui ? 'citee' : 'valide')} data-tip="Sur 30 jours" aria-label={`${pct(p.taux)} de présence chez ${CATALOGUE[m.moteur].nom} : ${prompt.texte}`}>{pct(p.taux)}</Lien>
                        <small className="sous"><Compte n={p.oui} href={vers('citee')} quoi={`${v.cible.nom} nommée par ${CATALOGUE[m.moteur].nom}, ${prompt.texte}`} /> {/* « sur » entre dans le lien : deux chiffres seuls seraient trop petits au doigt. */}<Lien href={vers('valide')} aria-label={`sur ${pluriel(p.n, 'réponse')} de ${CATALOGUE[m.moteur].nom} : ${prompt.texte}`}>sur {p.n}</Lien></small>
                      </> : <span className="pale">{'\u2013'}</span>}</td>;
                    })}
                    <td><RetirerPrompt projet={projet.id} prompt={prompt} /></td>
                  </tr>
                ))}</tbody>
              </table></div>
            )}
          </Zone>
        );
      })}
      {v.vide && (
        <Suite etape={3} alerte={!suivis} bouton={suivis ? <Lien className="btn fort geant" href={mesurer}>Passer à la première mesure</Lien>
          : <button type="button" className="btn geant" disabled aria-describedby="suite-etat">Passer à la première mesure</button>}>
          {!suivis ? <>Il faut au moins un prompt suivi. <a href="#ajouter">Demander des propositions ou écrire les vôtres</a></>
            : horsMarque ? `Prêt : ${suivis > 1 ? `${suivis} prompts suivis. Relisez-les` : '1 prompt suivi. Relisez-le'}, puis passez à la mesure.`
              : 'Tous vos prompts nomment votre marque : la présence ne pourra pas être calculée. Ajoutez une question sans votre nom.'}
        </Suite>
      )}
    </>
  );
}
