'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type ReactNode } from 'react';
import type { JourMarques } from '@/kpi/calcul';
import type { Taux } from '@/kpi/stats';
import type { PointDuel } from '@/kpi/tableau';
import { adresse } from './adresse';
import { Lien, Seg } from './base';
import { dec, intervalle, jourCourt, jourLong, pct, tauxOuCompte } from './format';
import { ERREUR, Legende, Trait } from './signes';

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
              <g key={p.jour} className="pt" data-a-cote="" data-tip={[jourLong(p.jour), ...trie(p).map(({ m, v }) => `${m.nom} : ${dire(v)}`), ...(p.prompts < prompts ? [`${p.prompts} prompts sur ${prompts}`] : [])].join('|')}>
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
  taux: (Taux | null)[]; // une par colonne
};
export type MesureEcho = { id: number; jour: string };
// Une colonne de taux : un moteur, ou une marque quand un seul moteur est affiché. `filtre` retrouve ses réponses.
export type Colonne = { cle: string | number; nom: string; filtre: Record<string, string | number | undefined>; fort?: boolean };

// Beaucoup de prompts : quelques-uns par catégorie, le reste se déplie sur place et le focus reste sur le bouton.
function usePlis<T extends { categorie: string }>(lignes: T[]) {
  const [ouverts, setOuverts] = useState<string[]>([]);
  const cats = [...new Set(lignes.map((l) => l.categorie))];
  const limite = lignes.length > 20 ? (cats.length === 1 && !cats[0] ? 15 : 5) : Infinity;
  return cats.map((cat) => {
    const l = lignes.filter((x) => x.categorie === cat);
    const ouvert = ouverts.includes(cat);
    return {
      cat, lignes: ouvert ? l : l.slice(0, limite),
      bouton: l.length > limite && (
        <button type="button" className="plus" aria-expanded={ouvert} onClick={() => setOuverts(ouvert ? ouverts.filter((x) => x !== cat) : [...ouverts, cat])}>
          {ouvert ? 'Réduire' : l.length - limite === 1 ? 'Voir le dernier' : `Voir les ${l.length - limite} autres`}{cat && <span className="vh">, {cat.toLowerCase()}</span>}
        </button>
      ),
    };
  });
}

// Le même seuil que la feuille de style : la largeur du bloc ne suffit pas, le menu disparaît sous 940 px et lui rend sa place.
const ETROIT = '(max-width: 940px)';
const suivreEtroit = (f: () => void) => { const m = matchMedia(ETROIT); m.addEventListener('change', f); return () => m.removeEventListener('change', f); };

// Combien de mesures tiennent dans la largeur, et quelle place y prend un trait.
function disposer(W: number, mobile: boolean, lignes: LigneEcho[], mesures: number, moteurs: number, colonnes: number) {
  // Peu de mesures : la place va au texte des prompts.
  const peu = mesures < 5;
  const taux = colonnes * (mobile ? 58 : 78);
  const place = mobile ? W - taux - 4 : W - Math.max(220, (W - taux - 14) * (peu ? 2 / 3 : moteurs === 1 ? 5 / 11 : 1 / 3)) - taux - 14;
  const compte = Math.max(1, ...lignes.flatMap((l) => Object.values(l.cases).map((c) => c.length)));
  const separations = (moteurs - 1) * 5;
  const n = Math.max(1, Math.min(mesures, Math.floor(place / (compte * 4 + separations + 12))));
  const pas = Math.max(2, Math.min(9, (place / n - 8 - separations) / compte));
  // Une date sous chaque mesure, ou une sur deux, sur trois : elles ne se touchent jamais, même la dernière, calée à droite.
  return { n, peu, pas, dates: Math.ceil(60 / (place / n)), trait: Math.max(1.5, Math.min(5, pas - (pas > 4 ? 2 : 1))) };
}

type PropsEcho = { lignes: LigneEcho[]; mesures: MesureEcho[]; moteurs: { id: string; nom: string }[]; colonnes: Colonne[]; reponses: string; jours: number; moteur?: string };

// L'échogramme : une ligne par prompt, une case par mesure, un trait par réponse.
export function Echogramme({ lignes, mesures, moteurs, colonnes, reponses, jours, moteur }: PropsEcho) {
  const [ref, W] = useLargeur(1100);
  const mobile = useSyncExternalStore(suivreEtroit, () => matchMedia(ETROIT).matches, () => false);
  const [balaye, setBalaye] = useState(true);
  const [actif, setActif] = useState('0,0');
  useEffect(() => { const h = setTimeout(() => setBalaye(false), 1600); return () => clearTimeout(h); }, []);
  const { n, peu, pas, dates, trait } = disposer(W, mobile, lignes, mesures.length, moteurs.length, colonnes.length);
  const visibles = mesures.slice(-n);
  const groupes = usePlis(lignes);
  const montrees = groupes.flatMap((g) => g.lignes);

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
  // La case où entre la touche Tab doit exister : sinon, la première case remplie.
  const pleine = (cle: string) => { const [l, c] = cle.split(',').map(Number) as [number, number]; return Boolean(montrees[l]?.cases[visibles[c]?.id ?? -1]?.length); };
  const entree = pleine(actif) ? actif : montrees.flatMap((_, l) => visibles.map((_, c) => `${l},${c}`)).find(pleine);

  const rangee = (l: LigneEcho, i: number) => (
    <div className="lig" key={l.id}>
      <Lien className="nom" href={adresse(reponses, { jours, moteur, prompt: l.id })}>{l.texte}</Lien>
      <div className="runs">
        {visibles.map((m, c) => {
          const t = l.cases[m.id] ?? [];
          if (!t.length) return <span key={m.id} data-jour={m.jour} />;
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
            <Lien key={m.id} href={adresse(reponses, { jours, moteur, prompt: l.id, lancement: m.id })} data-cel={cle} data-jour={m.jour} tabIndex={cle === entree ? 0 : -1} onFocus={() => setActif(cle)}
              style={{ '--i': c } as React.CSSProperties} aria-label={`${l.texte}, ${jourLong(m.jour)}. ${detail.join(', ')}`} data-tip={`${jourLong(m.jour)}|${detail.join('|')}`}>
              <svg width={w.toFixed(1)} height="22" viewBox={`0 0 ${w.toFixed(1)} 22`} aria-hidden="true">{traits}</svg>
            </Lien>
          );
        })}
      </div>
      <div className="taux">
        {colonnes.map((m, k) => {
          const t = l.taux[k];
          if (!t) return <span key={m.cle} className="faible"><span aria-hidden="true">{'\u2013'}</span><span className="vh">{m.nom} : sans objet</span></span>;
          return <Lien key={m.cle} tabIndex={-1} className={`${t.taux < 0.15 ? 'faible' : ''} ${m.fort ? 'fort' : ''}`} href={adresse(reponses, { jours, ...m.filtre, prompt: l.id, base: 'organique', etat: t.oui ? 'citee' : 'valide' })}
            aria-label={`${tauxOuCompte(t)}, ${m.nom}, ${l.texte}`} data-tip={`${m.nom} : ${pct(t.taux)}|${intervalle(t)}|${t.oui} sur ${t.n} réponses sur la période`}>{tauxOuCompte(t)}</Lien>;
        })}
      </div>
    </div>
  );
  let i = 0;
  return (
    <div ref={ref} onKeyDown={touche}>
      {n < mesures.length && <p className="aide" style={{ marginBottom: 10 }}>{n > 1 ? `Les ${n} dernières mesures` : 'La dernière mesure'} sur {mesures.length}. Les taux portent sur toute la période.</p>}
      <div className={`echo ${balaye ? 'balaye' : ''} ${peu ? 'peu' : moteurs.length === 1 ? 'seul' : ''}`} style={{ '--r': n, '--m': colonnes.length } as React.CSSProperties}>
        <div className="cap p">Prompt</div>
        <div className="runs cap">{visibles.map((m, c) => <span key={m.id} data-jour={m.jour}>{(n - 1 - c) % dates === 0 && jourCourt(m.jour)}</span>)}</div>
        <div className="taux cap">{colonnes.map((m) => <span key={m.cle} title={m.nom}>{m.nom}</span>)}</div>
        {groupes.map((g) => (
          <div key={g.cat} style={{ display: 'contents' }}>
            {g.cat && <h3 className="cat">{g.cat}</h3>}
            {g.lignes.map((l) => rangee(l, i++))}
            {g.bouton}
          </div>
        ))}
      </div>
    </div>
  );
}

// Prompt par moteur : la case remplace les traits. Plus la marque est présente, plus la teinte est forte.
function Grille({ lignes, colonnes, reponses, jours }: Pick<PropsEcho, 'lignes' | 'colonnes' | 'reponses' | 'jours'>) {
  const groupes = usePlis(lignes);
  const large = colonnes.length + 1;
  return (
    <div className="cadre-grille"><table className={`matrice grille ${colonnes.length > 4 ? 'serree' : ''}`} style={{ '--m': colonnes.length } as React.CSSProperties}>
      <thead><tr><th scope="col">Prompt</th>{colonnes.map((m) => <th scope="col" key={m.cle} className="num">{m.nom}</th>)}</tr></thead>
      {groupes.map((g) => (
        <tbody key={g.cat}>
          {g.cat && <tr className="tcat"><th scope="rowgroup" colSpan={large}>{g.cat}</th></tr>}
          {g.lignes.map((l) => (
            <tr key={l.id}><th scope="row">{l.texte}</th>{colonnes.map((m, k) => {
              const t = l.taux[k];
              return (
                <td key={m.cle}>{t ? (
                  <Lien className="case num" href={adresse(reponses, { jours, ...m.filtre, prompt: l.id, base: 'organique', etat: 'valide' })} style={{ background: `color-mix(in oklab,var(--signal) ${Math.round(t.taux * 44)}%,var(--surface))` }}
                    aria-label={`${m.nom} ${tauxOuCompte(t)}, ${l.texte}`} data-tip={`${m.nom} : ${pct(t.taux)}|${intervalle(t)}|${t.oui} sur ${t.n} réponses`}><small>{m.nom}</small> {tauxOuCompte(t)}</Lien>
                ) : <span className="case pale num"><small>{m.nom}</small><span aria-hidden="true">{'\u2013'}</span><span className="vh">jamais mesuré</span></span>}</td>
              );
            })}</tr>
          ))}
          {g.bouton && <tr><td colSpan={large}>{g.bouton}</td></tr>}
        </tbody>
      ))}
    </table></div>
  );
}

// Bas de la vue d'ensemble : les taux, ou chaque réponse si au moins quatre mesures de tous les moteurs tiennent à l'écran.
export function Vues({ vue, vers, tri, ...echo }: PropsEcho & { vue?: 'taux' | 'reponses'; vers: Record<'taux' | 'reponses', string>; tri: ReactNode }) {
  const [ref, W] = useLargeur(0);
  const tient = W >= 800 && disposer(W, false, echo.lignes, echo.mesures.length, echo.moteurs.length, echo.colonnes.length).n >= Math.min(4, echo.mesures.length);
  // Largeur inconnue avant l'affichage : le choix écrit dans l'adresse est suivi, puis vérifié.
  const traits = W ? tient && (vue ? vue === 'reponses' : innerWidth >= 1800) : vue === 'reponses';
  return (
    <section className="zone">
      <div className="entete">
        <div><h2>{traits ? 'Chaque trait est une réponse' : 'Où l\u2019on vous cite, prompt par prompt'}</h2>
          <p>{traits ? `Dans chaque case, de gauche à droite : ${echo.moteurs.map((m) => m.nom).join(', ')}.` : 'Taux de présence de chaque moteur. Une case ouvre ses réponses.'}</p></div>
        <div className="outils">{tient && <Seg nom="Voir" valeur={traits ? 'reponses' : 'taux'} options={[['taux', 'Les taux'], ['reponses', 'Chaque réponse']]} vers={(x) => vers[x as 'taux']} />}{tri}</div>
      </div>
      <div ref={ref}>{traits ? <><Echogramme {...echo} /><div style={{ marginTop: 14 }}><Legende /></div></> : <Grille {...echo} />}</div>
    </section>
  );
}

const TRANSITION = 320; // ms
const mixer = (a: Taux, b: Taux, k: number): Taux => ({ ...b, taux: a.taux + (b.taux - a.taux) * k, bas: a.bas + (b.bas - a.bas) * k, haut: a.haut + (b.haut - a.haut) * k });

// Changer de moteur ou de concurrent déforme la courbe au lieu de la remplacer. Seulement si les deux ont les mêmes points.
function useMorphose(points: PointDuel[]): PointDuel[] {
  const [montre, setMontre] = useState(points);
  const dernier = useRef(points);
  useLayoutEffect(() => {
    const de = dernier.current;
    if (de === points) return;
    const poser = (x: PointDuel[]) => { dernier.current = x; setMontre(x); };
    const pareil = de.length === points.length && de.every((p, i) => Boolean(p.lui) === Boolean(points[i]!.lui));
    if (!pareil || matchMedia('(prefers-reduced-motion:reduce)').matches) return poser(points);
    setMontre(de);
    const t0 = performance.now();
    let h = requestAnimationFrame(function pas() {
      const u = Math.min(1, (performance.now() - t0) / TRANSITION);
      const k = 1 - (1 - u) ** 3;
      poser(u === 1 ? points : points.map((p, i) => ({ jour: p.jour, vous: mixer(de[i]!.vous, p.vous, k), lui: p.lui && mixer(de[i]!.lui!, p.lui, k) })));
      if (u < 1) h = requestAnimationFrame(pas);
    });
    return () => cancelAnimationFrame(h);
  }, [points]);
  return montre.length === points.length ? montre : points;
}

// Grande courbe : la marque et un seul concurrent, de 0 à 100. `vers` ouvre les réponses d'un jour.
export function CourbeDuel({ points, nom, rival, moteur, vers }: { points: PointDuel[]; nom: string; rival?: string; moteur: string; vers: string }) {
  const [ref, W] = useLargeur(760);
  const l = useMorphose(points);
  const large = W >= 560;
  const H = large ? 272 : 210;
  const [g, d, haut, bas] = [34, large ? 112 : 10, 10, 24];
  const t = (j: string) => Date.parse(`${j}T12:00:00Z`);
  const [t0, t1] = [t(points[0]!.jour), t(points.at(-1)!.jour)];
  const x = (i: number) => (t1 === t0 ? (large ? W - d : (g + W) / 2) : g + ((t(points[i]!.jour) - t0) / (t1 - t0)) * (W - g - d));
  const y = (v: number) => haut + (1 - v) * (H - haut - bas);
  const trace = (v: (p: PointDuel) => number | undefined) => l.flatMap((p, i) => { const q = v(p); return q === undefined ? [] : [`${x(i).toFixed(1)} ${y(q).toFixed(1)}`]; });
  const ligne = (v: (p: PointDuel) => number | undefined) => { const q = trace(v); return q.length > 1 ? `M${q.join('L')}` : ''; };
  const der = l.at(-1)!;
  // Les deux noms s'écartent au bout des lignes pour ne pas se toucher.
  const [yv, yr] = [y(der.vous.taux), y(der.lui?.taux ?? 0)];
  const ecart = der.lui ? Math.max(0, 17 - Math.abs(yv - yr)) / 2 : 0;
  const sens = yv <= yr ? -1 : 1;
  const cale = (v: number) => Math.min(H - bas + 4, Math.max(haut + 4, v + 4));
  const court = (n: string) => (n.length > 13 ? `${n.slice(0, 12)}\u2026` : n);
  // Une date tous les 70 px au moins, la première et la dernière toujours.
  const fin = points.length - 1;
  let libre = x(0) + 70;
  const datees = new Set([0, fin]);
  if (large) points.forEach((_, i) => { if (i && i < fin && x(i) >= libre && x(fin) - x(i) >= 70) { datees.add(i); libre = x(i) + 70; } });
  return (
    <div className="graphe" ref={ref}>
      <svg width={W} height={H} role="img" aria-label={`Présence de ${nom}${rival ? ` et de ${rival}` : ''} chez ${moteur}, par mesure. Les valeurs sont dans Analytics et Concurrents.`}>
        {[0, 0.25, 0.5, 0.75, 1].map((v) => <g key={v}><line x1={g} x2={W - d} y1={y(v)} y2={y(v)} stroke="var(--trait)" opacity={v % 0.5 ? 0.5 : 1} />{v % 0.5 === 0 && <text x={g - 10} y={y(v) + 4} textAnchor="end">{v * 100}</text>}</g>)}
        {points.map((p, i) => datees.has(i) && <text key={p.jour} x={x(i)} y={H - 4} textAnchor={fin && i === 0 ? 'start' : fin && i === fin && !large ? 'end' : 'middle'}>{jourCourt(p.jour)}</text>)}
        {fin ? <path d={`M${trace((p) => p.vous.haut).join('L')}L${trace((p) => p.vous.bas).reverse().join('L')}Z`} fill="var(--lavis)" />
          : <rect x={x(0) - 5} width="10" y={y(der.vous.haut)} height={Math.max(2, y(der.vous.bas) - y(der.vous.haut))} fill="var(--lavis)" />}
        {rival && <path d={ligne((p) => p.lui?.taux)} fill="none" stroke="var(--encre-2)" strokeWidth="1.5" strokeLinejoin="round" />}
        <path d={ligne((p) => p.vous.taux)} fill="none" stroke="var(--signal)" strokeWidth="2.5" strokeLinejoin="round" />
        {der.lui && <circle cx={x(fin)} cy={yr} r="3.5" fill="var(--encre-2)" stroke="var(--surface)" strokeWidth="2" />}
        <circle cx={x(fin)} cy={yv} r="5" fill="var(--signal)" stroke="var(--surface)" strokeWidth="2" />
        {large && <>{der.lui && rival && <text className="fin contre" x={x(fin) + 14} y={cale(yr - sens * ecart)}>{court(rival)}</text>}<text className="fin moi" x={x(fin) + 14} y={cale(yv + sens * ecart)}>{court(nom)}</text></>}
        {points.map((p, i) => {
          const a = i ? (x(i - 1) + x(i)) / 2 : g;
          const b = i < fin ? (x(i + 1) + x(i)) / 2 : W - d + 6;
          return (
            <g key={p.jour} className="pt" data-a-cote="" data-jour={p.jour} data-href={`${vers}&jour=${p.jour}${p.vous.oui ? '&etat=citee' : '&etat=valide'}`}
              data-tip={[jourLong(p.jour), `${nom} : ${pct(p.vous.taux)}, ${intervalle(p.vous)}, ${p.vous.oui} sur ${p.vous.n}`, ...(p.lui && rival ? [`${rival} : ${pct(p.lui.taux)}, ${p.lui.oui} sur ${p.lui.n}`] : []), 'Cliquez pour lire les réponses'].join('|')}>
              <line x1={x(i)} x2={x(i)} y1={haut} y2={H - bas} /><circle cx={x(i)} cy={y(p.vous.taux)} r="5" /><rect className="col" x={a} y="0" width={Math.max(1, b - a)} height={H} />
            </g>
          );
        })}
      </svg>
      {!fin && <p className="aide">La courbe commence à la deuxième mesure.</p>}
    </div>
  );
}
