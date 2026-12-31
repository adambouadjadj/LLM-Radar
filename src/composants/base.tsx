import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import type { Moteur } from '@/base/types';
import type { Ecart } from '@/kpi/stats';
import { CATALOGUE } from '@/moteurs/catalogue';
import { adresse, NOMS_PERIODE, PERIODES } from './adresse';
import { nb, pluriel } from './format';

// Sans préchargement : une page peut porter des centaines de liens vers des vues calculées.
export const Lien = (p: ComponentProps<typeof Link>) => <Link prefetch={false} {...p} />;

// Un nombre qui ouvre les réponses comptées. Zéro n'ouvre rien.
export const Compte = ({ n, href, quoi }: { n: number; href: string; quoi: string }) => (n ? <Lien href={href} aria-label={`${pluriel(n, 'réponse')} : ${quoi}`}>{nb(n)}</Lien> : <>0</>);

export const Tete = ({ titre, children, outils }: { titre: ReactNode; children?: ReactNode; outils?: ReactNode }) => (
  <div className="tete">
    <div><h1>{titre}</h1>{children && <p>{children}</p>}</div>
    {outils && <div className="outils">{outils}</div>}
  </div>
);

export const Zone = ({ id, titre, note, outils, children }: { id?: string; titre?: string; note?: ReactNode; outils?: ReactNode; children: ReactNode }) => (
  <section className="zone" id={id}>
    {titre && <div className="entete"><div><h2>{titre}</h2>{note && <p>{note}</p>}</div>{outils}</div>}
    {children}
  </section>
);

export const Vide = ({ titre, children }: { titre: string; children: ReactNode }) => <div className="vide"><h2>{titre}</h2>{children}</div>;

export const Seg = ({ nom, options, valeur, vers }: { nom: string; options: readonly (readonly [string, string])[]; valeur: string; vers: (v: string) => string }) => (
  <div className="seg" role="group" aria-label={nom}>
    <span aria-hidden="true">{nom}</span>
    {options.map(([v, t]) => <Lien key={v} href={vers(v)} scroll={false} replace aria-current={v === valeur ? 'true' : undefined}>{t}</Lien>)}
  </div>
);

export function Filtres({ chemin, jours, moteur, moteurs, tous = true, params = {}, children }: {
  chemin: string; jours: number; moteur?: Moteur; moteurs: Moteur[]; tous?: boolean; params?: Record<string, string | number | undefined>; children?: ReactNode;
}) {
  return (
    <div className="filtres">
      {!params.lancement && <Seg nom="Période" valeur={String(jours)} options={PERIODES.map((j) => [String(j), NOMS_PERIODE[j]!])} vers={(v) => adresse(chemin, { ...params, jours: v, moteur })} />}
      {moteurs.length > 1 && <Seg nom="Moteur" valeur={moteur ?? ''} options={[...(tous ? [['', 'Tous'] as [string, string]] : []), ...moteurs.map((m) => [m, CATALOGUE[m].nom] as [string, string])]}
        vers={(v) => adresse(chemin, { ...params, jours, moteur: v, modele: undefined })} />}
      {children}
    </div>
  );
}

// Un écart n'est dit net que si son intervalle à 95 % ne contient pas zéro. Ni vert ni rouge.
// `peu` : trop peu de réponses pour qu'un écart puisse être net, même total.
export function Evolution({ e, peu = false, precedente }: { e: (Pick<Ecart, 'points' | 'net'> & { tropPeu?: boolean; ecartes?: number }) | null; peu?: boolean; precedente?: boolean }) {
  if (!e || e.tropPeu) return <>{'\u2013'} <small className="sous">{e ? 'trop peu de réponses' : precedente ? 'rien de comparable' : 'aucune réponse avant'}</small></>;
  const p = Math.round(e.points * 100);
  return <>
    {p > 0 ? '+' : p < 0 ? '\u2212' : ''}{Math.abs(p)}&nbsp;pts <small className="sous">{peu ? 'trop peu de réponses' : e.net ? 'écart net' : 'dans la marge'}</small>
    {!!e.ecartes && <small className="sous autre">{pluriel(e.ecartes, 'couple écarté')}</small>}
  </>;
}

export const Barres = ({ lignes }: { lignes: { cle: string | number; nom: string; valeur: number; texte: string; moi?: boolean; href: string }[] }) => {
  const max = Math.max(...lignes.map((l) => l.valeur), Number.MIN_VALUE);
  return (
    <ol className="barres">
      {lignes.map((l) => (
        <li key={l.cle} className={l.moi ? 'moi' : undefined}>
          <Lien href={l.href}><span className="nom">{l.nom}</span><span className="piste">{l.valeur > 0 && <i style={{ width: `${(l.valeur / max) * 100}%` }} />}</span><span className="num">{l.texte}</span></Lien>
        </li>
      ))}
    </ol>
  );
};
