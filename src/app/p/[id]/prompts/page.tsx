import type { Metadata } from 'next';
import { ajouterPromptsAction, genererPromptsAction } from '@/actions';
import { NOM_TYPE, TYPES_PROMPT, type TypePrompt } from '@/base/types';
import { adresse } from '@/composants/adresse';
import { Lien, Tete, Zone } from '@/composants/base';
import { Etapes } from '@/composants/etapes';
import { pct, pluriel } from '@/composants/format';
import { Envoyer, Formulaire } from '@/composants/formulaire';
import { projetDe, type PropsPage } from '@/composants/projet';
import { RetirerPrompt, SuiviPrompt, TextePrompt } from '@/composants/prompts';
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
  const suivis = prompts.filter((p) => p.prompt.statut === 'actif').length;
  const aide = projet.demo ? null : assistantDisponible();
  const suite = suivis > 0 && <Lien className="btn fort" href={`${projet.chemin}/moniteurs`}>{v.vide ? 'Continuer vers la première mesure' : 'Lancer une mesure'}</Lien>;
  return (
    <>
      <Tete titre="Prompts" outils={suite}>{suivis === 1 ? '1 prompt suivi' : `${suivis} prompts suivis`}. Cliquez sur un texte pour le modifier. Il part tel quel au moteur, sans consigne ajoutée.</Tete>
      {v.vide && <Etapes ici={2} />}
      <Zone titre="Ajouter des prompts">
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
            <div><Envoyer className="btn" attente="Écriture">Proposer des prompts</Envoyer></div>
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
                    <td><TextePrompt projet={projet.id} prompt={prompt} /></td>
                    {v.moteurs.map((m) => {
                      const p = presence(m.moteur);
                      return <td key={m.moteur} className="num" data-nom={CATALOGUE[m.moteur].nom}>{p ? <Lien href={adresse(`${projet.chemin}/reponses`, { jours: 30, moteur: m.moteur, prompt: prompt.id, etat: 'valide' })} data-tip={`${pct(p.taux)} sur 30 jours|${p.oui} sur ${pluriel(p.n, 'réponse')}`}>{pct(p.taux)}</Lien> : <span className="pale">{'\u2013'}</span>}</td>;
                    })}
                    <td><RetirerPrompt projet={projet.id} prompt={prompt} /></td>
                  </tr>
                ))}</tbody>
              </table></div>
            )}
          </Zone>
        );
      })}
    </>
  );
}
