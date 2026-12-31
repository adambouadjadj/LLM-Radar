import type { Metadata } from 'next';
import { adresse, lireEntier, lireJours, lireMoteur, NOMS_PERIODE, PERIODES } from '@/composants/adresse';
import { Lien, Seg, Tete, Vide } from '@/composants/base';
import { Ensemble, Onglets, Phrase, UnMoteur, type Etat } from '@/composants/dashboard';
import { jourLong, pluriel } from '@/composants/format';
import { Etapes, Suite } from '@/composants/etapes';
import { projetDe, type PropsPage } from '@/composants/projet';
import { AvecVolet } from '@/composants/volet';
import { derniereMesure, mesureActive } from '@/execution/lecture';
import { jourLocal } from '@/kpi/lignes';
import { bornes, vue } from '@/kpi/vue';

export const metadata: Metadata = { title: 'Dashboard' };

export default async function Dashboard({ params, searchParams }: PropsPage) {
  const projet = await projetDe(params);
  const sp = await searchParams;
  const v = vue(projet.id, lireJours(sp));
  const lancer = <Lien className="btn fort etroit" href={`${projet.chemin}/moniteurs`}>Lancer une mesure</Lien>;
  const suivis = v.prompts.filter((p) => p.prompt.statut === 'actif').length;
  const active = v.vide && mesureActive(projet.id);
  const [etape, vers, bouton, dit] = active && active.statut === 'interrompu' ? [4, '/moniteurs#reprises', 'Voir la mesure', 'La première mesure a été interrompue. Vous pouvez la reprendre ou l’abandonner.'] as const
    : active ? [4, '/moniteurs', 'Suivre la mesure', 'La première mesure est lancée. Les chiffres arrivent ici dès la première réponse.'] as const
    : suivis ? [4, '/moniteurs', 'Passer à la première mesure', `${pluriel(suivis, 'prompt')} à interroger. Il reste à choisir les moteurs et à lancer.`] as const
      : [3, '/prompts', 'Choisir vos prompts', 'Il manque les questions que vos clients posent aux IA.'] as const;
  if (v.vide) return (
    <>
      <Tete titre={projet.nom} />
      <Etapes ici={etape - 1} chemin={projet.chemin} />
      <Vide titre="Aucune mesure pour l'instant">
        <p>Le dashboard se remplit dès la première réponse reçue.</p>
      </Vide>
      <Suite etape={etape} bouton={<Lien className="btn fort geant" href={`${projet.chemin}${vers}`}>{bouton}</Lien>}>{dit}</Suite>
    </>
  );

  const demande = lireMoteur(sp);
  const choisi = v.moteurs.length === 1 ? v.moteurs[0] : v.moteurs.find((m) => m.moteur === demande);
  const etat: Etat = {
    jours: v.jours, moteur: v.moteurs.length > 1 ? choisi?.moteur : undefined, contre: v.marques.find((m) => !m.cible && m.id === lireEntier(sp, 'contre'))?.id,
    tri: sp.tri === 'bas' ? 'bas' : undefined, vue: sp.vue === 'taux' || sp.vue === 'reponses' ? sp.vue : undefined,
  };
  const barre = (
    <div className="entree">
      <h1>{projet.nom}</h1>
      <Seg nom="Période" valeur={String(v.jours)} options={PERIODES.map((j) => [String(j), NOMS_PERIODE[j]!])} vers={(jours) => adresse(projet.chemin, { ...etat, jours })} />
      <div className="outils">{lancer}</div>
    </div>
  );
  if (!v.lignes.length && !v.erreurs.length) {
    const le = derniereMesure(projet.id);
    const jour = le && jourLocal(new Date(le));
    const plus = jour ? PERIODES.find((j) => j > v.jours && bornes(j).du <= jour) : undefined;
    return (
      <>{barre}
        <Vide titre={`Aucune réponse sur ces ${v.jours} jours`}>
          {jour && <p>Dernière mesure le {jourLong(jour)}.</p>}
          {plus && <Lien className="btn" href={adresse(projet.chemin, { ...etat, jours: plus })}>Voir sur {NOMS_PERIODE[plus]}</Lien>}
        </Vide></>
    );
  }
  if (v.lignes.length > 0 && v.moteurs.every((m) => !m.organiques) && v.erreurs.every((e) => e.type === 'marque')) return (
    <>{barre}
      <Vide titre="Présence impossible à mesurer">
        <p>Tous vos prompts contiennent votre nom : la présence ne se mesure pas.</p>
        <Lien className="btn" href={`${projet.chemin}/prompts`}>Ajouter des prompts sans votre nom</Lien>
      </Vide></>
  );
  const commun = { v, chemin: projet.chemin, etat };
  return (
    <AvecVolet projet={projet.id}>
      {barre}
      <Phrase v={v} moteur={choisi} />
      <Onglets {...commun} />
      {choisi ? <UnMoteur {...commun} m={choisi} /> : <Ensemble {...commun} />}
    </AvecVolet>
  );
}
