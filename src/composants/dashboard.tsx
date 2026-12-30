// Blocs du dashboard, d'après design/dashboard.md. Tout part des moteurs déjà interrogés : en ajouter un ne demande rien ici.
import type { ReactNode } from 'react';
import { NOM_TYPE } from '@/base/types';
import { ecartNet, neutres, nonSoufflee, organiques, presence, rangDe } from '@/kpi/calcul';
import type { Taux } from '@/kpi/stats';
import { duelParJour, partages, pistes } from '@/kpi/tableau';
import type { Mesure, Vue } from '@/kpi/vue';
import { CATALOGUE } from '@/moteurs/catalogue';
import { adresse } from './adresse';
import { Barres, Evolution, Lien, Seg } from './base';
import { bornesPct, dec, enListe, intervalle, MIN_COMPARER, nb, pct, phraseRang, pluriel, tauxOuCompte, typo } from './format';
import { CourbeDuel, Echogramme, Vues, type Colonne, type LigneEcho } from './graphiques';
import { phrase } from './phrase';
import { Croix, ERREUR, Legende } from './signes';

export type Etat = { jours: number; moteur?: Mesure['moteur']; contre?: number; tri?: 'bas'; vue?: 'taux' | 'reponses' };
type Props = { v: Vue; chemin: string; etat: Etat };
const nom = (m: Pick<Mesure, 'moteur'>) => CATALOGUE[m.moteur].nom;
const web = (m: Pick<Mesure, 'moteur'>) => CATALOGUE[m.moteur].rechercheWeb;
const assez = (m: Mesure) => m.presence !== null && m.presence.n >= MIN_COMPARER;
const parTaux = (a: Mesure, b: Mesure) => (b.presence?.taux ?? -1) - (a.presence?.taux ?? -1);
const tiret = <span className="pale">{'\u2013'}</span>;

// Ce qui tient la place du taux quand il n'y en a pas. Une erreur n'est jamais écrite « 0 % ».
const sansTaux = (m: Mesure) => (m.erreurs && !m.reponses ? <span className="etat err">en erreur</span> : <span className="pale">aucune réponse</span>);
const Bande = ({ t, moi = false }: { t: Taux; moi?: boolean }) => (
  <span className={`iv ${moi ? 'soi' : ''}`} aria-hidden="true"><i style={{ left: `${t.bas * 100}%`, width: `${(t.haut - t.bas) * 100}%` }} /><b style={{ left: `${t.taux * 100}%` }} /></span>
);

export function Phrase({ v, moteur }: { v: Vue; moteur?: Mesure }) {
  const ms = (moteur ? [moteur] : v.moteurs).filter((m) => m.presence);
  const rang = moteur?.classement?.oui && moteur.neutres >= MIN_COMPARER ? phraseRang(moteur.classement, (id) => v.marques.find((x) => x.id === id)!.nom) : '';
  const p = phrase(ms.map((m) => ({ nom: nom(m), presence: m.presence!, evolution: m.evolution })), v.jours, { seul: Boolean(moteur) || v.moteurs.length === 1, rang });
  return p.presence && <p className="phrase">{typo(p.presence)}{p.evolution && <> <span>{typo(p.evolution)}</span></>}</p>;
}

// Choisir un moteur filtre toute la page. Rien n'est à choisir quand il n'y en a qu'un.
export function Onglets({ v, chemin, etat }: Props) {
  if (v.moteurs.length < 2) return null;
  const vers = (moteur?: string) => ({ href: adresse(chemin, { ...etat, moteur }), replace: true, scroll: false, 'aria-current': (etat.moteur === moteur ? 'true' : undefined) as 'true' | undefined });
  return (
    <div className="onglets" role="group" aria-label="Filtrer la page par moteur" style={{ '--m': v.moteurs.length } as React.CSSProperties}>
      <Lien className="tout" {...vers()}><span className="on">Ensemble</span><span className="ox">{v.moteurs.length} moteurs</span></Lien>
      {v.moteurs.map((m) => (
        <Lien key={m.moteur} {...vers(m.moteur)} data-tip={[m.presence ? `${nom(m)} : ${pct(m.presence.taux)}` : nom(m), ...(m.presence ? [intervalle(m.presence), `${m.presence.oui} sur ${m.presence.n} réponses`] : []), web(m) ? 'avec recherche web' : 'sans recherche web'].join('|')}>
          <span className="on">{nom(m)}</span>
          <span className="ox">{m.presence ? <><b>{tauxOuCompte(m.presence)}</b>{assez(m) && <small>{bornesPct(m.presence).join(' à ').replaceAll('\u00a0%', '')}</small>}</> : sansTaux(m)}</span>
        </Lien>
      ))}
    </div>
  );
}

// Petite courbe d'une ligne du tableau. Toutes ont le même axe de temps, donc elles se comparent.
function Mini({ m, jours }: { m: Mesure; jours: [string, string] }) {
  const [t0, t1] = jours.map((j) => Date.parse(j)) as [number, number];
  const x = (j: string) => (t1 === t0 ? 80 : 4 + ((Date.parse(j) - t0) / (t1 - t0)) * 152);
  const y = (p: number) => 2 + (1 - p) * 30;
  const s = m.serie;
  if (!s.length) return null;
  const ligne = (q: (p: Taux) => number, l = s) => l.map((p) => `${x(p.jour).toFixed(1)} ${y(q(p.presence)).toFixed(1)}`).join('L');
  const der = s.at(-1)!;
  return (
    <svg className="mini" width="160" height="34" viewBox="0 0 160 34" aria-hidden="true">
      <rect x="3" y={y(0.5)} width="154" height="1" fill="var(--trait)" />
      {s.length > 1 && <><path d={`M${ligne((p) => p.haut)}L${ligne((p) => p.bas, s.toReversed())}Z`} fill="var(--lavis)" /><path d={`M${ligne((p) => p.taux)}`} fill="none" stroke="var(--signal)" strokeWidth="2" strokeLinejoin="round" /></>}
      <circle cx={x(der.jour)} cy={y(der.presence.taux)} r="2.5" fill="var(--signal)" />
    </svg>
  );
}

// Prépare les lignes de prompts : un taux par colonne, un trait par réponse, erreurs comprises.
function preparer(v: Vue, moteurs: Mesure[], tri: Etat['tri'], rival?: number) {
  const place = new Map(moteurs.map((m, i) => [m.moteur, i]));
  const lignes: LigneEcho[] = [];
  const mesures = new Map<number, string>();
  for (const { prompt, lignes: l, presence: chez } of v.prompts) {
    if (prompt.type === 'marque') continue;
    const traits = [
      ...nonSoufflee(l, v.cible.id).map((x) => ({ ...x, rang: rangDe(x, v.cible.id) ?? 0 })),
      ...v.erreurs.filter((e) => e.prompt_id === prompt.id).map((x) => ({ ...x, rang: ERREUR })),
    ].filter((x) => place.has(x.moteur)).sort((a, b) => place.get(a.moteur)! - place.get(b.moteur)! || a.repetition - b.repetition);
    if (!traits.length) continue;
    const cases: LigneEcho['cases'] = {};
    for (const x of traits) {
      (cases[x.lancement_id] ??= []).push([place.get(x.moteur)!, x.rang]);
      mesures.set(x.lancement_id, x.jour);
    }
    const taux = moteurs.map((m) => chez(m.moteur));
    if (rival !== undefined) taux.push(presence(l.filter((x) => place.has(x.moteur)), rival));
    lignes.push({ id: prompt.id, texte: typo(prompt.texte), categorie: tri ? '' : NOM_TYPE[prompt.type], cases, taux });
  }
  // Points faibles : par le meilleur taux obtenu chez un moteur. Ce nombre n'est jamais affiché.
  const meilleur = (l: LigneEcho) => Math.max(-1, ...l.taux.slice(0, moteurs.length).map((t) => t?.taux ?? -1));
  if (tri) lignes.sort((a, b) => (meilleur(a) < 0 ? 2 : meilleur(a)) - (meilleur(b) < 0 ? 2 : meilleur(b)));
  return { lignes, mesures: [...mesures].map(([id, jour]) => ({ id, jour })).sort((a, b) => a.id - b.id).slice(-60) };
}
const Trier = ({ chemin, etat }: Omit<Props, 'v'>) => (
  <Seg nom="Trier" valeur={etat.tri ?? ''} options={[['', 'Par catégorie'], ['bas', 'Vos points faibles']]} vers={(x) => adresse(chemin, { ...etat, tri: x })} />
);

function ARegarder({ v, chemin, moteurs, seul }: { v: Vue; chemin: string; moteurs: Mesure[]; seul: boolean }) {
  const p = pistes(v, moteurs.map((m) => m.moteur));
  const chez = (moteur: Mesure['moteur']) => (seul ? '' : ` chez ${CATALOGUE[moteur].nom}`);
  const texte = (id: number) => typo(v.prompts.find((x) => x.prompt.id === id)!.prompt.texte);
  const vers = (x: Record<string, string | number | undefined>) => adresse(`${chemin}/reponses`, { jours: v.jours, ...x });
  const l: { cle: string; titre: string; quoi: string; dit: string; href: string }[] = [];
  if (p.bouge) l.push({
    cle: 'bouge', titre: `Vous ${p.bouge.ecart.points > 0 ? 'progressez' : 'reculez'}${chez(p.bouge.moteur)}`, quoi: texte(p.bouge.prompt_id),
    dit: `De ${pct(p.bouge.avant.taux)} à ${pct(p.bouge.apres.taux)} face aux ${v.jours} jours d'avant.`,
    href: vers({ moteur: p.bouge.moteur, modele: p.bouge.modele, prompt: p.bouge.prompt_id, base: 'organique', etat: 'valide' }),
  });
  if (p.retard) {
    const { moteur, ligne } = p.retard;
    const compte = (id: number) => ligne.cases.find((c) => c.marque_id === id)!;
    const face = ligne.ecart!.face;
    const lui = compte(face[0]!);
    const taux = (c: { oui: number; n: number }) => (c.n < MIN_COMPARER ? `${c.oui} sur ${c.n}` : pct(c.oui / c.n));
    l.push({
      cle: 'retard', titre: `${enListe(face.map((id) => v.marques.find((m) => m.id === id)!.nom))} vous devance${face.length > 1 ? 'nt' : ''}${chez(moteur)}`, quoi: texte(ligne.prompt.id),
      dit: `${taux(lui)} contre ${taux(compte(v.cible.id))} pour vous.`, href: vers({ moteur, prompt: ligne.prompt.id, base: 'neutre', etat: 'valide' }),
    });
  }
  if (p.source) l.push({
    cle: 'source', titre: `Une source où vous manquez${chez(p.source.moteur)}`, quoi: p.source.ligne.domaine,
    dit: `Présente dans ${pluriel(p.source.ligne.sansVous, 'réponse')} qui nomment un concurrent sans vous.`,
    href: vers({ moteur: p.source.moteur, site: p.source.ligne.domaine, base: 'neutre', etat: 'sans-vous', web: 'oui' }),
  });
  const faux = Math.ceil(p.comparaisons * 0.05);
  return (
    <section className="pistes">
      <div className="entete"><h2>À regarder{seul && ` chez ${nom(moteurs[0]!)}`}</h2></div>
      {l.length ? <ol>{l.map((x) => <li key={x.cle}><Lien href={x.href}><b>{x.titre}</b><span>{x.quoi}</span><small>{x.dit}</small></Lien></li>)}</ol> : <p className="doux">Aucun écart net sur cette période.</p>}
      {(p.bouge || p.retard) && <p className="aide">Le plus grand écart net de chaque sorte. Sur {pluriel(p.comparaisons, 'comparaison')}, le hasard seul peut en faire paraître {faux > 1 ? `environ ${nb(faux)} nettes` : 'une nette'} : lisez les réponses avant d&apos;agir.</p>}
    </section>
  );
}

const toutes = (v: Vue, chemin: string, moteur: Mesure['moteur'] | undefined, quoi: string) => <Lien href={adresse(`${chemin}/sources`, { jours: v.jours, moteur })} aria-label={`Toutes les sources ${quoi}`}>Toutes les sources</Lien>;

function Domaines({ m, v, chemin }: { m: Mesure; v: Vue; chemin: string }) {
  const barres = (l: Mesure['domaines'], usage: string) => (
    <Barres lignes={l.slice(0, 6).map((d) => ({
      cle: d.domaine, nom: d.domaine, valeur: d.reponses, texte: nb(d.reponses), moi: d.domaine === v.cible.domaine,
      href: adresse(`${chemin}/reponses`, { jours: v.jours, moteur: m.moteur, base: 'organique', site: d.domaine, usage }),
    }))} />
  );
  return (
    <>
      <section>
        <div className="entete"><div><h2>Domaines cités par {nom(m)}</h2>{m.domaines.length > 0 && <p>Réponses qui citent le domaine en source.</p>}</div>{web(m) && toutes(v, chemin, m.moteur, `de ${nom(m)}`)}</div>
        {!web(m) ? <p className="doux">{nom(m)} est interrogé sans recherche web, il ne donne donc aucune source.</p>
          : m.domaines.length ? barres(m.domaines, 'citee') : <p className="doux">Aucune réponse ne cite de source sur la période.</p>}
      </section>
      {m.consultes.length > 0 && <section><div className="entete"><div><h2>Sites consultés par {nom(m)}</h2><p>Trouvés par sa recherche, sans être cités.{m.consultes.length > 6 && ` 6 affichés sur ${nb(m.consultes.length)}.`}</p></div></div>{barres(m.consultes, 'consultee')}</section>}
    </>
  );
}

function Partages({ v, chemin }: { v: Vue; chemin: string }) {
  const ms = v.moteurs.filter((m) => web(m) && m.presence);
  if (ms.length === 1) return <Domaines m={ms[0]!} v={v} chemin={chemin} />;
  const l = partages(ms).slice(0, 6);
  return (
    <section>
      <div className="entete"><div><h2>Domaines les plus partagés</h2><p>Nombre de moteurs qui les citent dans au moins une réponse sur dix.</p></div>{ms.length > 0 && toutes(v, chemin, undefined, 'par moteur')}</div>
      {l.length ? (
        <ol className="barres partages">{l.map((d) => (
          <li key={d.domaine} className={d.domaine === v.cible.domaine ? 'moi' : undefined}>
            <Lien href={adresse(`${chemin}/reponses`, { jours: v.jours, base: 'organique', site: d.domaine, usage: 'citee' })} data-tip={`${d.domaine}|${d.detail.map((x) => `${CATALOGUE[x.moteur].nom} : ${x.oui} sur ${x.n} réponses`).join('|')}`}>
              <span className="nom">{d.domaine}</span><span className="piste"><i style={{ width: `${(d.moteurs / ms.length) * 100}%` }} /></span><span className="num">{d.moteurs} sur {ms.length}</span></Lien>
          </li>
        ))}</ol>
      ) : <p className="doux">{ms.length ? 'Aucun domaine ne revient dans une réponse sur dix.' : 'Aucune source : les moteurs interrogés répondent sans recherche web.'}</p>}
    </section>
  );
}

const Conseil = () => <p className="aide">Être cité ne veut pas dire être recommandé : une réponse qui vous déconseille compte aussi. Hors prompts qui contiennent déjà votre nom.</p>;
const Deux = ({ gauche, droite }: { gauche: ReactNode; droite: ReactNode }) => <div className="appui"><div>{gauche}</div><aside aria-label="Pistes et sources">{droite}</aside></div>;

// Un moteur par ligne, donc autant de moteurs qu'on veut. Pas de ligne de total : leurs taux se comparent, ils ne s'additionnent pas.
export function Ensemble({ v, chemin, etat }: Props) {
  const ms = [...v.moteurs].sort(parTaux);
  const jours = ms.flatMap((m) => m.serie.map((s) => s.jour)).sort();
  const concurrents = v.marques.length > 1;
  const erreurs = ms.filter((m) => m.erreurs);
  const { lignes, mesures } = preparer(v, v.moteurs, etat.tri);
  const colonnes: Colonne[] = v.moteurs.map((m) => ({ cle: m.moteur, nom: nom(m), filtre: { moteur: m.moteur } }));
  return (
    <>
      <section className="zone">
        <div className="entete"><div><h2>Votre présence, moteur par moteur</h2><p>Même échelle de 0 à 100. Ces taux se comparent, ils ne s&apos;additionnent pas : chaque moteur a ses conditions. Choisissez une ligne pour filtrer toute la page.</p></div></div>
        <table className={`ens ${ms.length > 4 ? '' : 'haut'}`}>
          <thead><tr><th>Moteur</th><th className="num">Présence</th><th className="lint">Intervalle à 95 %</th><th className="l1">Dans le temps</th><th className="num">Évolution</th>{concurrents && <th className="l3">1er concurrent</th>}{concurrents && <th className="num l2">Part de voix</th>}<th className="num l2">Votre site cité</th></tr></thead>
          <tbody>{ms.map((m) => {
            const rival = m.marques.find((x) => !x.marque.cible && x.reponses);
            const moi = m.marques.find((x) => x.marque.cible);
            const net = rival && ecartNet(neutres(organiques(v.lignes.filter((x) => x.moteur === m.moteur))), v.cible.id, rival.marque_id);
            return (
              <tr key={m.moteur}>
                <td><Lien href={adresse(chemin, { ...etat, moteur: m.moteur })} replace scroll={false}>{nom(m)}</Lien><small>{web(m) ? 'avec recherche web' : 'sans recherche web'}</small></td>
                <td className="num">{m.presence ? <b className="tx">{tauxOuCompte(m.presence)}</b> : sansTaux(m)}</td>
                <td>{m.presence && <><Bande t={m.presence} moi /><small className="bornes">{bornesPct(m.presence).join(' à ')}</small></>}</td>
                <td className="l1">{jours.length > 0 && <Mini m={m} jours={[jours[0]!, jours.at(-1)!]} />}</td>
                <td className="num">{m.presence ? <Evolution e={m.evolution} peu={!assez(m)} /> : tiret}</td>
                {concurrents && <td className="l3">{rival?.presence ? <>{rival.marque.nom}, {tauxOuCompte(rival.presence)}<small>{m.neutres < MIN_COMPARER ? 'trop peu pour comparer' : !net ? 'proche de vous' : rival.reponses > (moi?.reponses ?? 0) ? 'devant vous' : 'derrière vous'}</small></> : tiret}</td>}
                {concurrents && <td className="num l2">{moi?.part === null || moi?.part === undefined ? tiret : pct(moi.part)}</td>}
                <td className="num l2">{!web(m) ? <span className="pale">sans objet</span> : m.siteCite ? tauxOuCompte(m.siteCite) : tiret}</td>
              </tr>
            );
          })}</tbody>
        </table>
        {erreurs.length > 0 && <p className="etat err erreurs"><Croix /><span>Appels en erreur, hors calcul : {erreurs.map((m, i) => <span key={m.moteur}>{i > 0 && ', '}<Lien href={adresse(`${chemin}/reponses`, { jours: v.jours, moteur: m.moteur, etat: 'erreur' })}>{nom(m)} {nb(m.erreurs)}</Lien></span>)}</span></p>}
        <Conseil />
        {concurrents && ms.some((m) => m.presence && m.presence.n !== m.neutres) && <p className="aide">1er concurrent et part de voix : sur les prompts qui ne nomment aucune marque, seul terrain égal pour comparer.</p>}
      </section>
      <Deux gauche={lignes.length > 0 && <Vues lignes={lignes} mesures={mesures} moteurs={v.moteurs.map((m) => ({ id: m.moteur, nom: nom(m) }))} colonnes={colonnes} reponses={`${chemin}/reponses`} jours={v.jours}
        vue={etat.vue} vers={{ taux: adresse(chemin, { ...etat, vue: 'taux' }), reponses: adresse(chemin, { ...etat, vue: 'reponses' }) }} tri={<Trier chemin={chemin} etat={etat} />} />}
        droite={<><ARegarder v={v} chemin={chemin} moteurs={v.moteurs} seul={false} /><Partages v={v} chemin={chemin} /></>} />
    </>
  );
}

// Un moteur choisi : toute la page ne parle que de lui.
export function UnMoteur({ v, chemin, etat, m }: Props & { m: Mesure }) {
  const reponses = `${chemin}/reponses`;
  const ici = { jours: v.jours, moteur: m.moteur };
  const autres = m.marques.filter((x) => !x.marque.cible);
  const rival = autres.find((x) => x.marque_id === etat.contre) ?? autres[0];
  const duel = duelParJour(v.lignes.filter((x) => x.moteur === m.moteur), v.cible.id, rival?.marque_id);
  // Huit marques au plus. La vôtre et celle que vous comparez y sont toujours.
  const tete = new Set(m.marques.slice(0, 8).map((x) => x.marque_id));
  const rangs = m.marques.filter((x) => tete.has(x.marque_id) || x.marque.cible || x === rival);
  const moi = m.marques.find((x) => x.marque.cible);
  const { lignes, mesures } = preparer(v, [m], etat.tri, rival?.marque_id);
  const colonnes: Colonne[] = [{ cle: v.cible.id, nom: v.cible.nom, filtre: ici, fort: true }, ...(rival ? [{ cle: rival.marque_id, nom: rival.marque.nom, filtre: { ...ici, marque: rival.marque_id } }] : [])];
  const p = m.presence;
  return (
    <>
      {p ? (
        <div className="foyer">
          <section>
            <div className="entete"><div><h2>Présence chez {nom(m)}, à chaque mesure</h2>{duel.neutre && m.neutres !== p.n && <p>Sur les {nb(m.neutres)} réponses aux prompts qui ne nomment aucune marque, pour comparer à terrain égal.</p>}</div>
              <div className="legende"><span><i className="tl soi" />{v.cible.nom}</span>{duel.neutre && rival && <span><i className="tl" />{rival.marque.nom}</span>}</div></div>
            <CourbeDuel points={duel.points} nom={v.cible.nom} rival={duel.neutre ? rival?.marque.nom : undefined} moteur={nom(m)} vers={adresse(reponses, { ...ici, base: duel.neutre ? 'neutre' : 'organique' })} />
          </section>
          <section>
            <div className="entete"><h2>Face aux autres</h2>{autres.length > 0 && m.neutres > 0 && <span className="colr"><span>Présence</span><span>Part de voix</span></span>}</div>
            {!autres.length ? <p className="doux">Ajoutez des concurrents pour comparer. <Lien href={`${chemin}/concurrents#suivis`}>Choisir des concurrents</Lien></p>
              : !m.neutres ? <p className="doux">Tous vos prompts nomment une marque suivie : aucun terrain égal pour comparer.</p> : (
              <>
                <ol className="rangs">{rangs.map((x) => {
                  const t = x.presence!;
                  const c = <><span className="nom">{x.marque.nom}</span><Bande t={t} moi={x.marque.cible} /><span className="num">{tauxOuCompte(t)}</span><span className="num doux">{x.part === null ? '\u2013' : pct(x.part)}</span></>;
                  const tip = `${x.marque.nom} : ${pct(t.taux)}|${intervalle(t)}|${t.oui} sur ${t.n} réponses`;
                  return <li key={x.marque_id}>{x.marque.cible ? <div className="moi" data-tip={tip}>{c}</div>
                    : <Lien href={adresse(chemin, { ...etat, contre: x.marque_id })} replace scroll={false} aria-current={x === rival ? 'true' : undefined} data-tip={tip}>{c}</Lien>}</li>;
                })}</ol>
                <p className="aide">Choisissez une marque pour la comparer sur la courbe et dans les prompts.{m.marques.length > rangs.length && <> <Lien href={adresse(`${chemin}/concurrents`, ici)}>Voir les {m.marques.length} marques</Lien></>}</p>
              </>
            )}
          </section>
        </div>
      ) : <p className="absent">{m.erreurs ? <>Tous les appels à {nom(m)} ont échoué sur la période : aucun taux à donner.</> : m.reponses ? <>Chez {nom(m)}, tous les prompts contiennent votre nom : la présence ne se mesure pas.</> : <>Aucune réponse de {nom(m)} sur ces {v.jours} jours.</>}</p>}
      <dl className="reste">
        <div><dt>Évolution</dt><dd>{p ? <Evolution e={m.evolution} peu={!assez(m)} /> : tiret}</dd></div>
        <div><dt>Réponses qui vous citent</dt><dd>{p ? <>{p.oui ? <Lien href={adresse(reponses, { ...ici, base: 'organique', etat: 'citee' })}>{nb(p.oui)}</Lien> : 0} <small>sur <Lien href={adresse(reponses, { ...ici, base: 'organique', etat: 'valide' })}>{nb(p.n)}</Lien></small></> : tiret}</dd></div>
        <div><dt>Position moyenne</dt><dd>{m.position === null ? tiret : <>{dec(m.position)} <small>quand vous êtes cité</small></>}</dd></div>
        <div><dt>Votre site en source</dt><dd>{!web(m) ? <><span className="pale">sans objet</span> <small>pas de recherche web</small></> : m.siteCite ? <>{tauxOuCompte(m.siteCite)} <small>{m.siteCite.n < MIN_COMPARER ? '' : 'des '}réponses</small></> : tiret}</dd></div>
        <div><dt>Appels en erreur</dt><dd>{m.erreurs ? <><Lien className="alerte" href={adresse(reponses, { ...ici, etat: 'erreur' })}>{nb(m.erreurs)}</Lien> <small>hors calcul</small></> : 0}</dd></div>
      </dl>
      <div className="notes"><Conseil />
        {p && moi?.presence && m.neutres !== p.n && <p className="aide">Position, part de voix et comparaison : sur les {nb(m.neutres)} réponses aux prompts qui ne nomment aucune marque. Votre présence y est de {tauxOuCompte(moi.presence)}, contre {tauxOuCompte(p)} sur l&apos;ensemble de vos prompts.</p>}
        {m.sansRecherche > 0 && <p className="aide">{pluriel(m.sansRecherche, 'réponse')} sans recherche web malgré la demande.</p>}</div>
      {(p || lignes.length > 0) && <Deux gauche={lignes.length > 0 && (
        <section className="zone">
          <div className="entete"><h2>Chez {nom(m)}, chaque trait est une réponse</h2><div className="outils"><Trier chemin={chemin} etat={etat} /></div></div>
          <Echogramme key={`${v.jours}${etat.tri ?? ''}`} lignes={lignes} mesures={mesures} moteurs={[{ id: m.moteur, nom: nom(m) }]} colonnes={colonnes} reponses={reponses} jours={v.jours} moteur={m.moteur} />
          <div style={{ marginTop: 14 }}><Legende /></div>
        </section>
      )} droite={<>{p && <ARegarder v={v} chemin={chemin} moteurs={[m]} seul />}<Domaines m={m} v={v} chemin={chemin} /></>} />}
    </>
  );
}
