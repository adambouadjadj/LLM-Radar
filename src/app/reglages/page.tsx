import type { Metadata } from 'next';
import { cleAction, modeleAction, supprimerProjetAction } from '@/actions';
import { clesPresentes } from '@/base/cles';
import { un } from '@/base/connexion';
import { lireProjet, listerProjets } from '@/base/donnees';
import { MOTEURS } from '@/base/types';
import { lireEntier, type Params } from '@/composants/adresse';
import { Tete, Zone } from '@/composants/base';
import { Cadre } from '@/composants/cadre';
import { dollars, pluriel } from '@/composants/format';
import { Envoyer, Formulaire } from '@/composants/formulaire';
import { Theme } from '@/composants/interactif';
import { modeleChoisi } from '@/execution/lancements';
import { CATALOGUE } from '@/moteurs/catalogue';

export const metadata: Metadata = { title: 'Réglages' };

export default async function Reglages({ searchParams }: { searchParams: Promise<Params> }) {
  const projet = lireProjet(lireEntier(await searchParams, 'projet') ?? 0) ?? listerProjets()[0];
  const cles = clesPresentes();
  const total = projet ? un<{ n: number }>("SELECT count(*) n FROM reponses WHERE projet_id=? AND statut='ok'", projet.id)!.n : 0;
  return (
    <Cadre projet={projet?.id}>
      <Tete titre="Réglages">Les clés restent sur cette machine, en clair, dans <span className="code">data/cles.json</span>. Elles ne sont jamais renvoyées au navigateur. Une seule clé suffit pour commencer.</Tete>
      {MOTEURS.map((m) => {
        const c = CATALOGUE[m];
        return (
          <Zone key={m} titre={c.nom} note={c.note} outils={<a href={c.urlCle} target="_blank" rel="noopener noreferrer">Créer une clé {c.nom}</a>}>
            <div className="duo">
              <div>
                <Formulaire action={cleAction} vider className="ligne-form">
                  <input type="hidden" name="moteur" value={m} />
                  <label className="champ" style={{ flexBasis: 240 }}>Clé API<input type="password" name="cle" required autoComplete="off" spellCheck={false} placeholder={cles[m] ? 'Enregistrée, saisir pour remplacer' : 'Aucune clé'} /></label>
                  <Envoyer className="btn">{cles[m] ? 'Remplacer' : 'Enregistrer'}</Envoyer>
                </Formulaire>
                {cles[m] && <Formulaire action={cleAction} confirmer={`Retirer la clé ${c.nom} de cette machine ?`}><input type="hidden" name="moteur" value={m} /><input type="hidden" name="quoi" value="retirer" /><Envoyer className="btn nu">Retirer la clé</Envoyer></Formulaire>}
              </div>
              <Formulaire action={modeleAction} className="ligne-form">
                <input type="hidden" name="moteur" value={m} />
                <label className="champ" style={{ flexBasis: 240 }}>Modèle interrogé<select name="modele" defaultValue={modeleChoisi(m)}>
                  {c.modeles.map((x) => <option key={x.id} value={x.id}>{x.nom} : {dollars(x.entree)} lus, {dollars(x.sortie)} écrits par million de tokens</option>)}</select></label>
                {c.modeles.length > 1 && <Envoyer className="btn">Changer</Envoyer>}
              </Formulaire>
            </div>
          </Zone>
        );
      })}
      <Zone titre="Apparence"><Theme /></Zone>
      {projet && (
        <Zone titre={`Données de ${projet.nom}`} note={`${pluriel(total, 'réponse')} ${total > 1 ? 'enregistrées' : 'enregistrée'} sur cette machine, dans data/radar.sqlite.`}>
          <div className="outils">
            <a className="btn" href={`/p/${projet.id}/export`} download>Exporter en CSV</a>
            <Formulaire action={supprimerProjetAction} confirmer={`Supprimer définitivement le suivi de ${projet.nom} et ses ${total} réponses ? Cette action ne s'annule pas.`}>
              <input type="hidden" name="projet" value={projet.id} /><Envoyer className="btn nu">Supprimer ce suivi</Envoyer>
            </Formulaire>
          </div>
        </Zone>
      )}
    </Cadre>
  );
}
