// Structure commune : menu à gauche, contenu à droite, bandeaux d'état au-dessus.
import Link from 'next/link';
import type { ReactNode } from 'react';
import { lireProjet, listerMarques, listerProjets, listerPrompts } from '@/base/donnees';
import { aDesReponses, finNonVue, listerEchecs, mesureActive, mesureQuelquePart } from '@/execution/lecture';
import { resumerEchecs } from '@/moteurs/causes';
import { FinDeMesure } from './annonce';
import { Lien } from './base';
import { ECRANS } from './ecrans';
import { nb } from './format';
import { Rafraichir, Recherche, type Destination } from './interactif';
import { Navigation } from './navigation';
import { Logo } from './signes';

export function Cadre({ projet, children }: { projet?: number; children: ReactNode }) {
  const p = projet ? lireProjet(projet) : undefined;
  const active = p && mesureActive(p.id);
  const fin = finNonVue(p?.id);
  const base = p && `/p/${p.id}`;
  const destinations: Destination[] = p ? [
    ...ECRANS.flatMap(([, l]) => l.map(([s, nom]) => ({ nom, genre: 'Écran', href: `${base}${s}` }))),
    { nom: 'Réglages', genre: 'Écran', href: `/reglages?projet=${p.id}` },
    { nom: 'Nouveau suivi', genre: 'Écran', href: `/nouveau?projet=${p.id}` },
    ...listerPrompts(p.id).map((x) => ({ nom: x.texte, genre: 'Prompt', href: `${base}/reponses?prompt=${x.id}` })),
    ...listerMarques(p.id).filter((m) => !m.cible).map((m) => ({ nom: m.nom, genre: 'Concurrent', href: `${base}/concurrents` })),
  ] : [];
  return (
    <div id="app">
      <header id="rail">
        <Link className="logo" href={base || '/'} aria-label="LLM Radar, accueil"><Logo /><span>LLM Radar</span></Link>
        {p && <Recherche destinations={destinations} />}
        <Navigation projet={p?.id} projets={listerProjets().map(({ id, nom, demo }) => ({ id, nom, demo }))}
          creation={Boolean(p) && !aDesReponses(p!.id)} mesure={active && { statut: active.statut as 'en_cours' | 'interrompu', recues: active.recues, total: active.total }} />
      </header>
      <main id="contenu" tabIndex={-1}>
        {p?.demo && <div className="bandeau" role="note"><span><b>Démo.</b> Marques, sites et réponses inventés.</span><Lien href="/nouveau">Suivre ma marque</Lien></div>}
        {mesureQuelquePart() && <Rafraichir />}
        {fin && (
          <FinDeMesure key={`${fin.id} ${fin.termine_le}`} a={{
            lancement: fin.id, termine: fin.termine_le!, chemin: `/p/${fin.projet_id}`, projet: fin.projet_id === p?.id ? null : lireProjet(fin.projet_id)!.nom,
            arretee: fin.statut === 'annule', valides: fin.valides, erreurs: fin.erreurs, echecs: fin.erreurs ? resumerEchecs(listerEchecs(fin.id)) : [],
          }} />
        )}
        {active?.statut === 'en_cours' && (
          <div className="bandeau etroit"><b>Mesure en cours</b><progress max={active.total} value={active.recues} aria-label="Avancement de la mesure" />
            <span>{nb(active.recues)} sur {nb(active.total)}</span><Lien href={`${base}/moniteurs#mesure`}>Suivre</Lien></div>
        )}
        {active?.statut === 'interrompu' && (
          <div className="bandeau"><span><b>Mesure interrompue.</b> {nb(active.total - active.recues)} réponses restent à demander.</span><Lien href={`${base}/moniteurs#mesure`}>Reprendre ou arrêter</Lien></div>
        )}
        {children}
      </main>
    </div>
  );
}
