// Structure commune : menu à gauche, contenu à droite, bandeaux d'état au-dessus.
import Link from 'next/link';
import type { ReactNode } from 'react';
import { lireProjet, listerMarques, listerProjets, listerPrompts } from '@/base/donnees';
import { aDesReponses, finNonVue, listerEchecs, mesureActive, mesureQuelquePart } from '@/execution/lecture';
import { resumerEchecs } from '@/moteurs/causes';
import type { Moteur } from '@/base/types';
import { listerAlertes, partieEnRetard, type Alerte } from '@/execution/alertes';
import { CATALOGUE } from '@/moteurs/catalogue';
import { Alertes, AuRetour, type AlerteLue } from './alertes';
import { FinDeMesure } from './annonce';
import { Lien } from './base';
import { ECRANS } from './ecrans';
import { dateHeure, nb, pluriel } from './format';
import { Rafraichir, Recherche, type Destination } from './interactif';
import { Navigation } from './navigation';
import { Logo } from './signes';

export const retard = (prevue: string, partie: string) => `Prévue le ${dateHeure(prevue)}, partie le ${dateHeure(partie)} : l'application était fermée ou l'ordinateur en veille à l'heure prévue.`;

const retirable = (id: Moteur) => ({ id, nom: CATALOGUE[id].nom });

// Chaque alerte dit ce qui s'est passé, pourquoi, et où aller le régler. Rien ne se relance d'ici : le coût est montré avant, sur Moniteurs.
function lire(a: Alerte, ouvert?: number): AlerteLue {
  const chemin = `/p/${a.projet}`;
  const pour = a.projet === ouvert ? '' : ` pour ${a.nom}`;
  const ailleurs = a.projet !== ouvert;
  const reglages = `/reglages?projet=${a.projet}`;
  const moniteurs = `${chemin}/moniteurs`;
  if (a.genre === 'manquee') {
    const { encore } = a;
    return {
      cle: `manquee ${a.moniteur.id}`, ailleurs, titre: `La mesure prévue le ${dateHeure(a.prevue)}${pour} n'est pas partie.`,
      retirer: encore?.moteurs?.map(retirable), projet: a.projet,
      lignes: encore ? [encore.message, `Sinon, le passage du ${dateHeure(a.moniteur.prochain_le)} ne partira pas non plus.`]
        : [`Cause : ${a.raison.replace(/(?<=\.) .*$/, '')}`, `C'est corrigé. Lancez la mesure maintenant, ou attendez le passage du ${dateHeure(a.moniteur.prochain_le)}.`],
      gestes: [encore?.genre === 'cle' ? { nom: 'Ajouter la clé', href: reglages } : encore ? { nom: encore.genre === 'prompts' ? 'Choisir des prompts' : 'Réduire les prompts', href: `${chemin}/prompts` }
        : { nom: 'Lancer la mesure', href: `${moniteurs}#lancer` }],
    };
  }
  const m = a.mesure;
  const recues = m.valides ? `${pluriel(m.valides, 'réponse')} ${m.valides > 1 ? 'reçues sont gardées' : 'reçue est gardée'}.` : "Aucune réponse n'a été reçue.";
  const tard = partieEnRetard(m) ? [retard(m.prevu_le!, m.cree_le)] : [];
  if (a.genre === 'interrompue') return {
    projet: a.projet,    cle: `interrompue ${m.id}`, ailleurs, sauf: moniteurs, titre: `La mesure du ${dateHeure(m.cree_le)}${pour} s'est arrêtée en route.`,
    lignes: [`L'application s'est fermée pendant la mesure. ${recues} Il reste ${pluriel(m.restantes, 'appel')} à faire.`, ...tard],
    gestes: [{ nom: 'Reprendre ou abandonner', href: `${moniteurs}#interruption-${m.id}` }],
  };
  const cles = a.causes.filter((c) => c.geste === 'reglages');
  const comptes = a.causes.filter((c) => c.geste === 'compte');
  return {
    cle: `echec ${m.id}`, ailleurs, sauf: moniteurs, titre: m.valides ? `La mesure du ${dateHeure(m.cree_le)}${pour} est incomplète.` : `La mesure du ${dateHeure(m.cree_le)}${pour} a échoué.`,
    retirer: a.causes.map((c) => retirable(c.moteur)), projet: a.projet,
    lignes: [...a.causes.map((c) => `${c.quoi} ${c.faire}`), recues, ...tard],
    // Ce qui bloque d'abord : relancer avant de l'avoir réglé échouerait encore.
    gestes: [...(cles.length ? [{ nom: 'Ouvrir les réglages', href: reglages }] : []),
      ...comptes.map((c) => ({ nom: `Ouvrir le compte ${CATALOGUE[c.moteur].nom}`, href: new URL(CATALOGUE[c.moteur].urlCle).origin })),
      { nom: m.erreurs > 1 ? `Relancer les ${nb(m.erreurs)} échecs` : "Relancer l'échec", href: `${moniteurs}#mesure` }],
  };
}

export function Cadre({ projet, children }: { projet?: number; children: ReactNode }) {
  const p = projet ? lireProjet(projet) : undefined;
  const active = p && mesureActive(p.id);
  const alertes = listerAlertes(p?.id);
  // Une mesure en alerte n'a pas besoin d'une deuxième annonce.
  const derniere = finNonVue(p?.id);
  const fin = alertes.some((a) => a.genre === 'echec' && a.mesure.id === derniere?.id) ? undefined : derniere;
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
        {mesureQuelquePart() ? <Rafraichir /> : <AuRetour />}
        <Alertes alertes={alertes.map((a) => lire(a, p?.id))} />
        {fin && (
          <FinDeMesure key={`${fin.id} ${fin.termine_le}`} a={{
            lancement: fin.id, termine: fin.termine_le!, chemin: `/p/${fin.projet_id}`, projet: fin.projet_id === p?.id ? null : lireProjet(fin.projet_id)!.nom,
            arretee: fin.statut === 'annule', valides: fin.valides, erreurs: fin.erreurs, echecs: fin.erreurs ? resumerEchecs(listerEchecs(fin.id)) : [],
            retard: partieEnRetard(fin) ? retard(fin.prevu_le!, fin.cree_le) : null,
          }} />
        )}
        {active?.statut === 'en_cours' && (
          <div className="bandeau etroit"><b>Mesure en cours</b><progress max={active.total} value={active.recues} aria-label="Avancement de la mesure" />
            <span>{nb(active.recues)} sur {nb(active.total)}</span><Lien href={`${base}/moniteurs#mesure`}>Suivre</Lien></div>
        )}
        {children}
      </main>
    </div>
  );
}
