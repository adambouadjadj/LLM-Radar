'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import type { Taux } from '@/kpi/stats';
import { adresse } from './adresse';
import { Lien } from './base';
import { intervalle, jourCourt, jourLong, pct } from './format';
import { ERREUR, Trait } from './signes';

function useLargeur(depart: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [l, setL] = useState(depart);
  useEffect(() => {
    const o = new ResizeObserver(([e]) => { if (e) setL(Math.floor(e.contentRect.width)); });
    if (ref.current) o.observe(ref.current);
    return () => o.disconnect();
  }, []);
  return [ref, l] as const;
}

export type PointCourbe = { jour: string; presence: Taux };

// Présence dans le temps, toujours de 0 à 100. La bande est l'intervalle à 95 %.
export function Courbe({ points, du, au, titre, h: H = 96, vers }: { points: PointCourbe[]; du: string; au: string; titre: string; h?: number; vers: string }) {
  const [ref, W] = useLargeur(360);
  const router = useRouter();
  const t = (j: string) => Date.parse(`${j}T12:00:00Z`);
  const [g, d, haut, bas] = [34, 8, 8, 20];
  // L'axe commence à la première mesure : une longue période vide n'écrase pas la courbe.
  const debut = Math.max(t(du), points[0] ? t(points[0].jour) : 0);
  const fin = points.length > 1 ? t(au) : debut + 1;
  const x = (j: string) => g + ((t(j) - debut) / Math.max(1, fin - debut)) * (W - g - d);
  const y = (v: number) => haut + (1 - v) * (H - haut - bas);
  const der = points.at(-1);
  if (!der) return <p className="pale" style={{ minHeight: H }}>Aucune réponse sur la période.</p>;
  const chemin = (l: PointCourbe[], v: (p: Taux) => number) => l.map((p) => `${x(p.jour).toFixed(1)} ${y(v(p.presence)).toFixed(1)}`).join('L');
  return (
    <div className="graphe" ref={ref}>
      <svg width={W} height={H} role="img" aria-label={`${titre}, de ${pct(points[0]!.presence.taux)} le ${jourCourt(points[0]!.jour)} à ${pct(der.presence.taux)} le ${jourCourt(der.jour)}`}>
        {[0, 0.5, 1].map((v) => <g key={v}><line x1={g} x2={W - d} y1={y(v)} y2={y(v)} stroke="var(--trait)" /><text x={g - 8} y={y(v) + 4} textAnchor="end">{v * 100}</text></g>)}
        <path d={`M${chemin(points, (p) => p.haut)}L${chemin(points.toReversed(), (p) => p.bas)}Z`} fill="var(--lavis)" />
        <path d={`M${chemin(points, (p) => p.taux)}`} fill="none" stroke="var(--signal)" strokeWidth="2" strokeLinejoin="round" />
        <circle cx={x(der.jour)} cy={y(der.presence.taux)} r="4" fill="var(--signal)" stroke="var(--surface)" strokeWidth="2" />
        <text x={g} y={H - 4}>{jourCourt(points[0]!.jour)}</text>
        {points.length > 1 && <text x={W - d} y={H - 4} textAnchor="end">{jourCourt(au)}</text>}
        {points.map((p, i) => {
          const c = x(p.jour);
          const a = i ? (x(points[i - 1]!.jour) + c) / 2 : g;
          const b = i < points.length - 1 ? (x(points[i + 1]!.jour) + c) / 2 : W - d;
          return (
            <g key={p.jour} className="pt" onClick={() => router.push(`${vers}&jour=${p.jour}`)} data-tip={`${pct(p.presence.taux)}|${intervalle(p.presence)}|${p.presence.oui} sur ${p.presence.n} réponses, ${jourCourt(p.jour)}`}>
              <line x1={c} x2={c} y1={haut} y2={H - bas} /><circle cx={c} cy={y(p.presence.taux)} r="5" /><rect className="col" x={a} y="0" width={Math.max(1, b - a)} height={H} />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export type LigneEcho = {
  id: number; texte: string; categorie: string;
  cases: Record<number, [moteur: number, rang: number][]>; // par lancement
  taux: (Taux | null)[]; // par moteur affiché
};

// L'échogramme : une ligne par prompt, une case par mesure, un trait par réponse.
export function Echogramme({ lignes, mesures, moteurs, reponses, jours, moteur }: {
  lignes: LigneEcho[]; mesures: { id: number; jour: string }[]; moteurs: { id: string; nom: string }[]; reponses: string; jours: number; moteur?: string;
}) {
  const [ref, W] = useLargeur(1100);
  const [balaye, setBalaye] = useState(true);
  const [actif, setActif] = useState('0,0');
  useEffect(() => { const h = setTimeout(() => setBalaye(false), 1600); return () => clearTimeout(h); }, []);

  const mobile = W < 800;
  const colonne = mobile ? 58 : 78;
  const place = mobile ? W - moteurs.length * colonne - 4 : W - Math.max(220, (W - moteurs.length * colonne - 14) / 3) - moteurs.length * colonne - 14;
  const compte = Math.max(1, ...lignes.flatMap((l) => Object.values(l.cases).map((c) => c.length)));
  const separations = (moteurs.length - 1) * 5;
  const n = Math.max(1, Math.min(mesures.length, Math.floor(place / (compte * 4 + separations + 12))));
  const visibles = mesures.slice(-n);
  const large = place / n;
  const pas = Math.max(2, Math.min(9, (large - 8 - separations) / compte));
  const trait = Math.max(1.5, Math.min(5, pas - (pas > 4 ? 2 : 1)));

  const touche = (e: KeyboardEvent) => {
    const d = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
    const cel = (e.target as HTMLElement).dataset?.cel;
    if (!d || !cel) return;
    e.preventDefault();
    const [l, c] = cel.split(',').map(Number) as [number, number];
    const cle = `${l + d[0]!},${c + d[1]!}`;
    const suivant = ref.current?.querySelector<HTMLElement>(`[data-cel="${cle}"]`);
    if (suivant) { setActif(cle); suivant.focus(); }
  };
  const [al, ac] = actif.split(',').map(Number) as [number, number];
  const entree = al < lignes.length && ac < n ? actif : '0,0';
  const style = { '--r': n, '--m': moteurs.length } as React.CSSProperties;
  return (
    <div ref={ref} onKeyDown={touche}>
      {n < mesures.length && <p className="aide" style={{ marginBottom: 10 }}>Les {n} dernières mesures sur {mesures.length}. Les taux portent sur toute la période.</p>}
      <div className={`echo ${balaye ? 'balaye' : ''}`} style={style}>
        <div className="cap p">Prompt</div>
        <div className="runs cap">{visibles.map((m) => <span key={m.id}>{jourCourt(m.jour)}</span>)}</div>
        <div className="taux cap">{moteurs.map((m) => <span key={m.id}>{m.nom}</span>)}</div>
        {lignes.map((l, i) => (
          <div key={l.id} style={{ display: 'contents' }}>
            {l.categorie && l.categorie !== lignes[i - 1]?.categorie && <h3 className="cat">{l.categorie}</h3>}
            <div className="lig">
              <Lien className="nom" href={adresse(reponses, { jours, moteur, prompt: l.id })}>{l.texte}</Lien>
              <div className="runs">
                {visibles.map((m, c) => {
                  const t = l.cases[m.id] ?? [];
                  if (!t.length) return <span key={m.id} />;
                  const detail = moteurs.map((x, k) => {
                    const r = t.filter(([q, v]) => q === k && v !== ERREUR);
                    const ko = t.filter(([q, v]) => q === k && v === ERREUR).length;
                    return `${x.nom} : ${r.filter(([, v]) => v > 0).length} sur ${r.length}${ko ? `, ${ko} en erreur` : ''}`;
                  });
                  let X = 0;
                  const traits = t.map(([q, v], k) => {
                    if (k && t[k - 1]![0] !== q) X += 5;
                    const e = <Trait key={k} rang={v} x={X} l={trait} />;
                    X += pas;
                    return e;
                  });
                  const w = Math.max(1, X - pas + trait);
                  const cle = `${i},${c}`;
                  return (
                    <Lien key={m.id} href={adresse(reponses, { jours, moteur, prompt: l.id, lancement: m.id })} data-cel={cle} tabIndex={cle === entree ? 0 : -1} onFocus={() => setActif(cle)}
                      style={{ '--i': c } as React.CSSProperties} aria-label={`${l.texte}, ${jourLong(m.jour)}. ${detail.join(', ')}`} data-tip={`${jourLong(m.jour)}|${detail.join('|')}`}>
                      <svg width={w.toFixed(1)} height="22" viewBox={`0 0 ${w.toFixed(1)} 22`} aria-hidden="true">{traits}</svg>
                    </Lien>
                  );
                })}
              </div>
              <div className="taux">
                {moteurs.map((m, k) => {
                  const t = l.taux[k];
                  if (!t) return <span key={m.id} className="faible" aria-label={`${m.nom} : aucune réponse`}>{'\u2013'}</span>;
                  return <Lien key={m.id} tabIndex={-1} className={t.taux < 0.15 ? 'faible' : undefined} href={adresse(reponses, { jours, moteur: m.id, prompt: l.id, etat: 'valide' })}
                    data-tip={`${m.nom} : ${pct(t.taux)}|${intervalle(t)}|${t.oui} sur ${t.n} réponses sur la période`}>{pct(t.taux)}</Lien>;
                })}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
