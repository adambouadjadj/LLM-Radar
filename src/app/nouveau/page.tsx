import type { Metadata } from 'next';
import { creerDemoAction } from '@/actions';
import { lireProjet, listerProjets } from '@/base/donnees';
import { lireEntier, type Params } from '@/composants/adresse';
import { Lien, Tete, Zone } from '@/composants/base';
import { Cadre } from '@/composants/cadre';
import { Creation } from '@/composants/creation';
import { Envoyer } from '@/composants/formulaire';
import { assistantDisponible } from '@/generation/assistant';
import { CATALOGUE } from '@/moteurs/catalogue';

export const metadata: Metadata = { title: 'Nouveau suivi' };

export default async function Nouveau({ searchParams }: { searchParams: Promise<Params> }) {
  const projets = listerProjets();
  const projet = lireProjet(lireEntier(await searchParams, 'projet') ?? 0) ?? projets[0];
  const aide = assistantDisponible();
  const demo = projets.find((p) => p.demo);
  return (
    <Cadre projet={projet?.id}>
      <Tete titre="Nouveau suivi">Quatre étapes pour savoir si ChatGPT, Perplexity et Gemini parlent de votre marque. Tout reste sur cette machine.</Tete>
      <Creation assistant={aide && CATALOGUE[aide].nom}>
      <Zone titre="Voir l'outil avant de se lancer" note="Un suivi inventé de 60 jours : marques, sites et réponses fictifs. Aucune clé nécessaire.">
        {demo ? <Lien className="btn" href={`/p/${demo.id}`}>Ouvrir la démo</Lien> : <form action={creerDemoAction}><Envoyer className="btn" attente="Préparation">Ouvrir la démo</Envoyer></form>}
      </Zone>
      </Creation>
    </Cadre>
  );
}
