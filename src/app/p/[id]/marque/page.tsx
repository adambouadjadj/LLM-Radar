import type { Metadata } from 'next';
import { modifierFicheAction } from '@/actions';
import { listerMarques } from '@/base/donnees';
import { Tete, Zone } from '@/composants/base';
import { TestDetection } from '@/composants/detection';
import { ChampsFiche } from '@/composants/fiche';
import { Envoyer, Formulaire } from '@/composants/formulaire';
import { projetDe, type PropsPage } from '@/composants/projet';

export const metadata: Metadata = { title: 'Brand book' };

export default async function Marque({ params }: PropsPage) {
  const projet = await projetDe(params);
  const marques = listerMarques(projet.id);
  const cible = marques.find((m) => m.cible)!;
  return (
    <>
      <Tete titre="Brand book">Ce que l&apos;outil cherche dans les réponses. Un nom mal saisi, et vos mentions ne sont pas comptées.</Tete>
      <Zone>
        <div className="duo">
          <Formulaire action={modifierFicheAction} className="pile">
            <input type="hidden" name="projet" value={projet.id} />
            <ChampsFiche v={{ ...projet, nom: cible.nom, alias: cible.alias, sensible_casse: cible.sensible_casse, exclusions: cible.exclusions }} />
            <div><Envoyer>Enregistrer la fiche</Envoyer></div>
            <p className="aide">Changer le nom, ses écritures ou le site recalcule tout l&apos;historique, sans nouvel appel aux moteurs.</p>
          </Formulaire>
          <TestDetection marques={marques} cible={cible} />
        </div>
      </Zone>
    </>
  );
}
