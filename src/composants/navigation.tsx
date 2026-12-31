'use client';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { peutPartir } from './quitter';
import { ECRANS } from './ecrans';

export type MesureMenu = { statut: 'en_cours' | 'interrompu'; recues: number; total: number };

// Seule action du menu. Pendant une mesure, elle en montre l'avancement depuis tous les écrans.
function Mesurer({ href, mesure, fort }: { href: string; mesure?: MesureMenu; fort: boolean }) {
  if (!mesure) return <Link id="mesurer" className={fort ? 'btn fort' : 'btn'} href={href} prefetch={false}>Lancer une mesure</Link>;
  return (
    <Link id="mesurer" className="btn suivi" href={href} prefetch={false}>
      <b>{mesure.statut === 'en_cours' ? 'Mesure en cours' : 'À reprendre'}</b>
      <span>{mesure.recues} sur {mesure.total}</span>
      <progress max={mesure.total} value={mesure.recues} aria-hidden="true" />
    </Link>
  );
}

export function Navigation({ projet, projets, mesure, creation }: { projet?: number; projets: { id: number; nom: string; demo: boolean }[]; mesure?: MesureMenu; creation: boolean }) {
  const chemin = usePathname();
  const router = useRouter();
  const params = useSearchParams();
  const [ouvert, setOuvert] = useState(false);
  useEffect(() => setOuvert(false), [chemin]);
  // Période et moteur suivent d'un écran de lecture à l'autre.
  const garde = new URLSearchParams([...params].filter(([k]) => k === 'jours' || k === 'moteur')).toString();
  const lien = (href: string, nom: string, suite = '') => (
    <Link key={href} href={suite ? `${href}?${suite}` : href} prefetch={false} aria-current={chemin === href ? 'page' : undefined}>{nom}</Link>
  );
  const fin = projet ? `projet=${projet}` : '';
  return (
    <>
      <button type="button" id="menu" aria-expanded={ouvert} aria-controls="nav" onClick={() => setOuvert(!ouvert)}>Menu</button>
      <nav id="nav" aria-label="Écrans" className={ouvert ? 'ouvert' : undefined}>
        {projet && projets.length > 1 && (
          <select className="projets" aria-label="Marque suivie" value={projet} onChange={(e) => { const vers = `/p/${e.target.value}`; if (peutPartir(vers)) router.push(vers); }}>
            {projets.map((p) => <option key={p.id} value={p.id}>{p.nom}{p.demo ? ' (démo)' : ''}</option>)}
          </select>
        )}
        {projet && ECRANS.map(([titre, liens]) => (
          <div className="bloc" key={titre}><h2>{titre}</h2>{liens.map(([s, nom]) => lien(`/p/${projet}${s}`, nom, titre === 'Lire' ? garde : ''))}
            {titre === 'Mesurer' && <Mesurer href={`/p/${projet}/moniteurs#${mesure?.statut === 'interrompu' ? 'reprises' : 'mesure'}`} mesure={mesure} fort={!creation && !/\/moniteurs$|^\/nouveau$/.test(chemin)} />}</div>
        ))}
        <div className="bas">{lien('/nouveau', 'Nouveau suivi', fin)}{lien('/reglages', 'Réglages', fin)}</div>
      </nav>
    </>
  );
}
