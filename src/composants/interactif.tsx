'use client';
// Pièces globales : infobulle, recherche rapide, thème, rafraîchissement pendant une mesure.
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { peutPartir } from './quitter';

// Tout élément portant data-tip="titre|ligne|ligne" a une infobulle, à la souris comme au clavier.
export function Bulle() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const b = ref.current!;
    const cacher = () => { b.hidden = true; };
    const montrer = (t: string, x: number, y: number) => {
      const [titre, ...reste] = t.split('|');
      b.replaceChildren();
      const g = document.createElement('b');
      g.textContent = titre ?? '';
      b.append(g, ...reste.map((s) => { const d = document.createElement('div'); d.textContent = s; return d; }));
      b.hidden = false;
      b.style.left = `${Math.max(8, Math.min(x, innerWidth - b.offsetWidth - 8))}px`;
      b.style.top = `${y + b.offsetHeight > innerHeight - 8 ? y - b.offsetHeight - 32 : y}px`;
    };
    const cible = (e: Event) => (e.target instanceof Element ? e.target.closest<HTMLElement>('[data-tip]') : null);
    const souris = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const t = cible(e);
      if (!t) return cacher();
      montrer(t.dataset.tip!, e.clientX + 14, e.clientY + 18);
      // Sur une courbe : à gauche du repère et au-dessus de l'axe, pour ne cacher ni la date, ni les noms, ni le bloc voisin.
      const repere = t.querySelector('line')?.getBoundingClientRect();
      if (!('aCote' in t.dataset) || !repere) return;
      const gauche = repere.left - b.offsetWidth - 12;
      b.style.left = `${gauche >= 8 ? gauche : Math.min(repere.left + 12, innerWidth - b.offsetWidth - 8)}px`;
      b.style.top = `${Math.max(8, Math.min(e.clientY - b.offsetHeight / 2, repere.bottom - b.offsetHeight - 6))}px`;
    };
    const focus = (e: FocusEvent) => {
      const t = cible(e);
      if (!t?.matches(':focus-visible')) return cacher();
      const r = t.getBoundingClientRect();
      montrer(t.dataset.tip!, r.left, r.bottom + 6);
    };
    const touche = (e: KeyboardEvent) => { if (e.key === 'Escape') cacher(); };
    document.addEventListener('pointermove', souris);
    document.addEventListener('focusin', focus);
    document.addEventListener('keydown', touche);
    document.addEventListener('click', cacher);
    addEventListener('scroll', cacher, { passive: true });
    return () => {
      document.removeEventListener('pointermove', souris);
      document.removeEventListener('focusin', focus);
      document.removeEventListener('keydown', touche);
      document.removeEventListener('click', cacher);
      removeEventListener('scroll', cacher);
    };
  }, []);
  return <div id="bulle" ref={ref} aria-hidden="true" hidden />;
}

export type Destination = { nom: string; genre: string; href: string };
const plier = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function Recherche({ destinations }: { destinations: Destination[] }) {
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);
  const [q, setQ] = useState('');
  const [vise, setVise] = useState(0);
  const trouves = destinations.filter((d) => plier(d.nom).includes(plier(q))).slice(0, 12);
  const ouvrir = () => { setQ(''); setVise(0); if (!ref.current?.open) ref.current?.showModal(); };
  const aller = (d?: Destination) => { if (d && peutPartir(d.href)) { ref.current?.close(); router.push(d.href); } };
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); ouvrir(); } };
    document.addEventListener('keydown', f);
    return () => document.removeEventListener('keydown', f);
  }, []);
  return (
    <>
      <button type="button" className="recherche" onClick={ouvrir}>Rechercher <kbd>Ctrl K</kbd></button>
      <dialog ref={ref} aria-label="Aller à" onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}>
        <input id="cherche" type="text" placeholder="Écran, prompt, concurrent" aria-label="Rechercher un écran, un prompt ou un concurrent" autoComplete="off"
          role="combobox" aria-expanded="true" aria-controls="trouve" aria-activedescendant={trouves[vise] ? `trouve-${vise}` : undefined}
          value={q} onChange={(e) => { setQ(e.target.value); setVise(0); }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { e.preventDefault(); aller(trouves[vise]); }
            if (/^Arrow(Up|Down)$/.test(e.key) && trouves.length) { e.preventDefault(); setVise((vise + (e.key === 'ArrowDown' ? 1 : -1) + trouves.length) % trouves.length); }
          }} />
        <ul id="trouve" role="listbox" aria-label="Résultats">
          {trouves.map((d, i) => (
            <li key={d.href + d.nom} id={`trouve-${i}`} role="option" aria-selected={i === vise} className={i === vise ? 'vise' : undefined}
              ref={(el) => { if (i === vise) el?.scrollIntoView({ block: 'nearest' }); }} onClick={() => aller(d)}>
              <span>{d.nom}</span><span className="pale">{d.genre}</span>
            </li>
          ))}
        </ul>
        {!trouves.length && <p className="pale" style={{ padding: 16 }}>Rien à ce nom.</p>}
      </dialog>
    </>
  );
}

const THEMES = [['', 'Comme le système'], ['light', 'Clair'], ['dark', 'Sombre']] as const;
export function Theme() {
  const [t, setT] = useState('');
  useEffect(() => setT(document.documentElement.dataset.theme ?? ''), []);
  const choisir = (v: string) => {
    setT(v);
    if (v) document.documentElement.dataset.theme = v; else delete document.documentElement.dataset.theme;
    try { if (v) localStorage.setItem('radar-theme', v); else localStorage.removeItem('radar-theme'); } catch { /* stockage refusé : le choix vaut pour cette page */ }
  };
  return (
    <fieldset className="outils"><legend className="vh">Thème</legend>
      {THEMES.map(([v, n]) => <label key={v} className="choix"><input type="radio" name="theme" checked={t === v} onChange={() => choisir(v)} />{n}</label>)}
    </fieldset>
  );
}

// Pendant une mesure, la page relit la base toutes les deux secondes, seulement si elle est visible.
export function Rafraichir() {
  const router = useRouter();
  useEffect(() => {
    const h = setInterval(() => { if (!document.hidden) router.refresh(); }, 2000);
    return () => clearInterval(h);
  }, [router]);
  return null;
}
