'use client';
// Lire les réponses derrière un chiffre sans quitter le dashboard. Les liens gardent leur vraie adresse : Ctrl + clic ouvre l'écran entier.
import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import { lireVolet, type PageVolet } from '@/actions/volet';
import { nb } from './format';
import { Lien } from './base';
import { Picto } from './signes';

export function AvecVolet({ projet, children }: { projet: number; children: ReactNode }) {
  const reponses = `/p/${projet}/reponses`;
  const zone = useRef<HTMLDivElement>(null);
  const dialogue = useRef<HTMLDialogElement>(null);
  const suivante = useRef<HTMLButtonElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const bande = useRef<HTMLDivElement>(null);
  const [requete, setRequete] = useState('');
  const [p, setP] = useState<PageVolet | null>(null);
  const [erreur, setErreur] = useState(false);
  // Ce qui est demandé, et ce qui se charge : flèche maintenue, seule la dernière demande compte.
  const veut = useRef<{ requete: string; i: number } | null>(null);
  const occupe = useRef(false);

  const charger = async (requete: string, i: number) => {
    veut.current = { requete, i };
    if (occupe.current) return;
    occupe.current = true;
    try {
      while (veut.current) {
        const v: { requete: string; i: number } = veut.current;
        const r = await lireVolet(projet, v.requete, v.i);
        if (veut.current === v) { veut.current = null; setP(r); setErreur(false); page.current?.scrollTo(0, 0); }
      }
    } catch { veut.current = null; setErreur(true); }
    occupe.current = false;
  };
  const aller = (i: number) => { if (p && i >= 0 && i < p.total) void charger(requete, i); };
  const pas = (d: number) => aller((veut.current?.i ?? p?.i ?? 0) + d);

  const ouvrir = (e: MouseEvent) => {
    if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || !(e.target instanceof Element)) return;
    const a = e.target.closest('a[href],[data-href]');
    const href = a?.getAttribute('href') ?? a?.getAttribute('data-href');
    if (!href?.startsWith(`${reponses}?`)) return;
    e.preventDefault();
    e.stopPropagation();
    const q = href.slice(reponses.length + 1);
    setRequete(q);
    setP(null);
    setErreur(false);
    dialogue.current?.showModal();
    suivante.current?.focus();
    void charger(q, 0);
  };
  const fermer = () => { veut.current = null; dialogue.current?.close(); };
  const touche = (e: KeyboardEvent) => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (d && !e.ctrlKey && !e.altKey && !e.metaKey) { e.preventDefault(); pas(d); }
  };
  useEffect(() => {
    const la = bande.current?.querySelector<HTMLElement>('.la');
    if (la && bande.current) bande.current.scrollLeft = la.offsetLeft - bande.current.offsetLeft - bande.current.clientWidth / 2;
  }, [p]);

  // Une mesure survolée s'éclaire partout où elle apparaît.
  const eclairer = (e: PointerEvent) => {
    const jour = e.target instanceof Element ? e.target.closest('[data-jour]')?.getAttribute('data-jour') : null;
    for (const x of zone.current?.querySelectorAll('.allume') ?? []) if (x.getAttribute('data-jour') !== jour) x.classList.remove('allume');
    if (jour) for (const x of zone.current?.querySelectorAll(`[data-jour="${jour}"]`) ?? []) x.classList.add('allume');
  };

  const [debut, fin] = [!p || p.i === 0, !p || p.i >= p.total - 1];
  return (
    <>
      <div ref={zone} onClickCapture={ouvrir} onPointerOver={eclairer} onPointerLeave={eclairer}>{children}</div>
      <dialog id="volet" ref={dialogue} aria-label="Lire les réponses" onKeyDown={touche} onClick={(e) => { if (e.target === dialogue.current) fermer(); }}>
        <header>
          <b className="num" aria-live="polite">{!p ? 'Lecture' : p.total ? `Réponse ${nb(p.i + 1)} sur ${nb(p.total)}` : 'Aucune réponse'}</b>
          <button className="btn" type="button" aria-disabled={debut} onClick={() => pas(-1)}>Précédente</button>
          <button className="btn" type="button" aria-disabled={fin} ref={suivante} onClick={() => pas(1)}>Suivante</button>
          <Lien href={`${reponses}?${requete}${p?.id ? `&r=${p.id}` : ''}`}>Ouvrir dans Réponses</Lien>
          <button className="btn" type="button" onClick={fermer}>Fermer</button>
        </header>
        {p && p.total > 1 && <div className="bande" aria-hidden="true" ref={bande}>{p.bande.map((x) => <span key={x.i} className={x.i === p.i ? 'la' : undefined} onClick={() => aller(x.i)}><Picto rang={x.rang} /></span>)}</div>}
        <div className="page" tabIndex={0} role="region" aria-label="Texte de la réponse" ref={page}>
          {erreur ? <p className="etat err" role="alert">Réponse impossible à lire. Vérifiez que l&apos;application tourne, puis réessayez.</p>
            : p && (p.fiche ?? <p className="doux">Aucune réponse avec ces filtres.</p>)}
        </div>
      </dialog>
    </>
  );
}
