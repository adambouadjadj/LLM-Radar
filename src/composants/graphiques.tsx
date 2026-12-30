'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import type { JourMarques } from '@/kpi/calcul';
import type { Taux } from '@/kpi/stats';
import { adresse } from './adresse';
import { Lien } from './base';
import { dec, intervalle, jourCourt, jourLong, pct } from './format';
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
        {points.length === 1 && <rect x={x(der.jour) - 4} width="8" y={y(der.presence.haut)} height={Math.max(2, y(der.presence.bas) - y(der.presence.haut))} fill="var(--lavis)" />}
        <circle cx={x(der.jour)} cy={y(der.presence.taux)} r="4" fill="var(--signal)" stroke="var(--surface)" strokeWidth="2" />
        <text x={g} y={H - 4}>{jourCourt(points[0]!.jour)}</text>
        {points.length > 1 && <text x={W - d} y={H - 4} textAnchor="end">{jourCourt(au)}</text>}
        {points.map((p, i) => {
          const c = x(p.jour);
          const a = i ? (x(points[i - 1]!.jour) + c) / 2 : g;
          const b = i < points.length - 1 ? (x(points[i + 1]!.jour) + c) / 2 : W - d;
          return (
            <g key={p.jour} className="pt" onClick={() => router.push(`${vers}&jour=${p.jour}${p.presence.oui ? '&etat=citee' : ''}`)} data-tip={`${pct(p.presence.taux)}|${intervalle(p.presence)}|${p.presence.oui} sur ${p.presence.n} réponses, ${jourCourt(p.jour)}`}>
              <line x1={c} x2={c} y1={haut} y2={H - bas} /><circle cx={c} cy={y(p.presence.taux)} r="5" /><rect className="col" x={a} y="0" width={Math.max(1, b - a)} height={H} />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export type MesureMarque = 'presence' | 'part' | 'position';

// Toutes les marques sur une mesure : la vôtre en couleur, une autre en encre, le reste en retrait.
export function FaceAuxAutres({ points, prompts, marques, mesure, nom, contre }: {
  points: JourMarques[]; prompts: number; marques: { id: number; nom: string; cible: boolean }[]; mesure: MesureMarque; nom: string; contre?: number;
}) {
  const [ref, W] = useLargeur(900);
  const H = 260;
  const inverse = mesure === 'position';
  const val = (p: JourMarques, id: number) => p.marques[id]![mesure];
  const dire = (v: number | null) => (v === null ? 'aucune' : inverse ? dec(v) : pct(v));
  const poids = (m: { id: number; cible: boolean }) => (m.cible ? 2 : m.id === contre ? 1 : 0);
  const [g, d, haut, bas] = [38, W < 520 ? 122 : 150, 10, 22];
  const connus = points.flatMap((p) => marques.map((m) => val(p, m.id))).filter((v) => v !== null);
  const max = inverse ? Math.max(2, Math.ceil(Math.max(1, ...connus))) : Math.min(1, Math.ceil((Math.max(0, ...connus) + 0.02) * 10) / 10);
  const t = (j: string) => Date.parse(`${j}T12:00:00Z`);
  const [t0, t1] = [t(points[0]!.jour), t(points.at(-1)!.jour)];
  const droite = Math.max(g + 1, W - d);
  // Un seul jour : le point se place près des noms, sinon les traits qui les relient passent pour des courbes.
  const x = (j: string) => (t1 === t0 ? droite : g + ((t(j) - t0) / (t1 - t0)) * (droite - g));
  const y = (v: number) => haut + (inverse ? (v - 1) / (max - 1) : 1 - v / max) * (H - haut - bas);
  const trait = (m: { id: number; cible: boolean }) => (['var(--creux)', 'var(--encre)', 'var(--signal)'] as const)[poids(m)];
  const series = marques.map((m) => ({ m, pts: points.flatMap((p) => { const v = val(p, m.id); return v === null ? [] : [{ x: x(p.jour), y: y(v) }]; }) }))
    .filter((s) => s.pts.length).sort((a, b) => poids(a.m) - poids(b.m));
  // Noms au bout des lignes, écartés puis reliés par un trait pour ne jamais se chevaucher.
  const bouts = series.map((s) => ({ ...s, der: s.pts.at(-1)!, y: s.pts.at(-1)!.y })).sort((a, b) => a.y - b.y);
  const pas = Math.min(17, (H - bas) / Math.max(1, bouts.length));
  bouts.forEach((b, i) => { if (i) b.y = Math.max(b.y, bouts[i - 1]!.y + pas); });
  const trop = Math.max(0, (bouts.at(-1)?.y ?? 0) - (H - bas));
  bouts.forEach((b) => { b.y -= trop; });
  bouts.forEach((b, i) => { b.y = Math.max(b.y, haut + i * pas); });
  const reperes = inverse ? Array.from({ length: max }, (_, i) => i + 1) : [0, max / 2, max];
  const court = (n: string) => { const c = Math.floor((d - 24) / 7.6); return n.length > c ? `${n.slice(0, c - 1)}\u2026` : n; };
  const trie = (p: JourMarques) => marques.map((m) => ({ m, v: val(p, m.id) })).sort((a, b) => (a.v === null ? 1 : b.v === null ? -1 : inverse ? a.v - b.v : b.v - a.v));
  return (
    <>
      <div className="graphe face" ref={ref}>
        <svg width={W} height={H} role="img" aria-label={`${nom} de chaque marque, du ${jourCourt(points[0]!.jour)} au ${jourCourt(points.at(-1)!.jour)}. Les valeurs sont dans le tableau qui suit.`}>
          {reperes.map((v) => <g key={v}><line x1={g} x2={droite} y1={y(v)} y2={y(v)} stroke="var(--trait)" /><text x={g - 8} y={y(v) + 4} textAnchor="end">{inverse ? v : Math.round(v * 100)}</text></g>)}
          {series.map(({ m, pts }) => <path key={m.id} d={`M${pts.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L')}`} fill="none" stroke={trait(m)} strokeWidth={[1.5, 2, 2.5][poids(m)]} strokeLinejoin="round" />)}
          {bouts.map(({ m, der, y: fin }) => (
            <g key={m.id}><path d={`M${der.x + 5} ${der.y}L${droite + 14} ${fin}`} stroke="var(--trait)" fill="none" />
              <circle cx={der.x} cy={der.y} r="4" fill={trait(m)} stroke="var(--surface)" strokeWidth="2" />
              <text x={droite + 18} y={fin + 4} className={`fin ${['', 'contre', 'moi'][poids(m)]}`}>{court(m.nom)}</text></g>
          ))}
          {points.length > 1 && <text x={g} y={H - 4}>{jourCourt(points[0]!.jour)}</text>}
          <text x={droite} y={H - 4} textAnchor="end">{jourCourt(points.at(-1)!.jour)}</text>
          {points.map((p, i) => {
            const c = x(p.jour);
            const a = i ? (x(points[i - 1]!.jour) + c) / 2 : g - 6;
            const b = i < points.length - 1 ? (x(points[i + 1]!.jour) + c) / 2 : c + 10;
            return (
              <g key={p.jour} className="pt" data-tip={[jourLong(p.jour), ...trie(p).map(({ m, v }) => `${m.nom} : ${dire(v)}`), ...(p.prompts < prompts ? [`${p.prompts} prompts sur ${prompts}`] : [])].join('|')}>
                <line x1={c} x2={c} y1={haut} y2={H - bas} /><rect className="col" x={a} y="0" width={Math.max(1, b - a)} height={H} />
              </g>
            );
          })}
        </svg>
      </div>
      <details style={{ marginTop: 12 }}><summary>Voir les valeurs</summary>
        <div className="scroll"><table style={{ minWidth: 260 + marques.length * 110 }}>
          <thead><tr><th>Jour</th>{marques.map((m) => <th key={m.id} className="num">{m.nom}</th>)}<th className="num">Prompts</th></tr></thead>
          <tbody>{points.map((p) => <tr key={p.jour}><td>{jourLong(p.jour)}</td>{marques.map((m) => <td key={m.id} className="num">{dire(val(p, m.id))}</td>)}<td className="num">{p.prompts} sur {prompts}</td></tr>)}</tbody>
        </table></div>
      </details>
    </>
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
  // Peu de mesures : la place va au texte des prompts.
  const peu = mesures.length < 5;
  const colonne = mobile ? 58 : 78;
  const place = mobile ? W - moteurs.length * colonne - 4 : W - Math.max(220, (W - moteurs.length * colonne - 14) * (peu ? 2 / 3 : 1 / 3)) - moteurs.length * colonne - 14;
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
      <div className={`echo ${balaye ? 'balaye' : ''} ${peu ? 'peu' : ''}`} style={style}>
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
                  return <Lien key={m.id} tabIndex={-1} className={t.taux < 0.15 ? 'faible' : undefined} href={adresse(reponses, { jours, moteur: m.id, prompt: l.id, etat: t.oui ? 'citee' : 'valide' })}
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
