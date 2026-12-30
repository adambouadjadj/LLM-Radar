import type { Metadata } from 'next';
import { enregistrerPersonaAction, supprimerPersonaAction } from '@/actions';
import { listerPersonas } from '@/base/donnees';
import type { Persona } from '@/base/types';
import { Tete, Zone } from '@/composants/base';
import { Envoyer, Formulaire } from '@/composants/formulaire';
import { projetDe, type PropsPage } from '@/composants/projet';

export const metadata: Metadata = { title: 'Personas' };

const Champs = ({ projet, p }: { projet: number; p?: Persona }) => (
  <>
    <input type="hidden" name="projet" value={projet} />{p && <input type="hidden" name="persona" value={p.id} />}
    <div className="ligne-form">
      <label className="champ" style={{ flexGrow: 3 }}>Nom<input name="nom" required maxLength={100} defaultValue={p?.nom} /></label>
      <label className="champ">Âge<input name="age" maxLength={50} defaultValue={p?.age} /></label>
    </div>
    <label className="champ">Profil<textarea name="profil" maxLength={1000} defaultValue={p?.profil} /></label>
    <label className="champ">Ce que cette personne cherche<textarea name="objectifs" maxLength={1000} defaultValue={p?.objectifs} /></label>
    <div><Envoyer className="btn">{p ? 'Enregistrer' : 'Ajouter le persona'}</Envoyer></div>
  </>
);

export default async function Personas({ params }: PropsPage) {
  const projet = await projetDe(params);
  const personas = listerPersonas(projet.id);
  return (
    <>
      <Tete titre="Personas">Pour qui les prompts sont écrits. Ils aident l&apos;assistant à les proposer, ils ne sont pas envoyés aux moteurs pendant une mesure.</Tete>
      {personas.map((p) => (
        <Zone key={p.id} titre={p.nom}>
          <div style={{ maxWidth: 720 }}>
            <Formulaire action={enregistrerPersonaAction} className="pile"><Champs projet={projet.id} p={p} /></Formulaire>
            <Formulaire action={supprimerPersonaAction} confirmer={`Supprimer « ${p.nom} » ?`}><input type="hidden" name="projet" value={projet.id} /><input type="hidden" name="persona" value={p.id} /><Envoyer className="btn nu">Supprimer</Envoyer></Formulaire>
          </div>
        </Zone>
      ))}
      <Zone titre="Nouveau persona"><div style={{ maxWidth: 720 }}><Formulaire action={enregistrerPersonaAction} vider className="pile"><Champs projet={projet.id} /></Formulaire></div></Zone>
    </>
  );
}
