'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, type ReactNode } from 'react';

// Liste des réponses : flèches haut et bas pour passer de l'une à l'autre, partout sur la page.
export function Liste({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();
  useEffect(() => {
    const f = (e: globalThis.KeyboardEvent) => {
      if (!/^Arrow(Up|Down)$/.test(e.key) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target instanceof Element && e.target.closest('input,select,textarea,dialog')) return;
      const l = [...(ref.current?.querySelectorAll<HTMLAnchorElement>('a[data-rep]') ?? [])];
      // Le focus avance tout de suite, même si la page précédente finit de charger.
      const ici = l.indexOf(document.activeElement as HTMLAnchorElement);
      const i = ici >= 0 ? ici : l.findIndex((a) => a.hasAttribute('aria-current'));
      const n = l[i + (e.key === 'ArrowDown' ? 1 : -1)];
      if (!n) return;
      e.preventDefault();
      n.focus({ preventScroll: true });
      n.scrollIntoView({ block: 'nearest' });
      router.replace(n.getAttribute('href')!, { scroll: false });
    };
    document.addEventListener('keydown', f);
    return () => document.removeEventListener('keydown', f);
  }, [router]);
  return <div className="liste" role="group" aria-label="Liste des réponses" ref={ref}>{children}</div>;
}

export function ChoixPrompt({ prompts, valeur, base }: { prompts: { id: number; texte: string }[]; valeur?: number; base: string }) {
  const router = useRouter();
  return (
    <select aria-label="Prompt" className="choix-prompt" value={valeur ?? ''} onChange={(e) => {
      const q = new URLSearchParams(base);
      if (e.target.value) q.set('prompt', e.target.value);
      router.replace(`?${q}`, { scroll: false });
    }}>
      <option value="">Tous les prompts</option>
      {prompts.map((p) => <option key={p.id} value={p.id}>{p.texte}</option>)}
    </select>
  );
}
