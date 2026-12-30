import type { Metadata } from 'next';
import type { Mesure } from '@/kpi/vue';
import { NOM_TYPE } from '@/base/types';
import { adresse, lireJours, lireMoteur } from '@/composants/adresse';
import { Barres, Compte, Evolution, Filtres, Lien, Seg, Tete, Vide, Zone } from '@/composants/base';
import { comparer, dec, intervalle, MIN_COMPARER, nb, pct, phraseRang, pluriel, typo } from '@/composants/format';
import { Courbe, Echogramme, type LigneEcho } from '@/composants/graphiques';
import { Etapes, Suite } from '@/composants/etapes';
import { projetDe, type PropsPage } from '@/composants/projet';
import { Croix, ERREUR, Legende } from '@/composants/signes';
import { mesureActive } from '@/execution/lecture';
import { nonSoufflee, rangDe } from '@/kpi/calcul';
import { vue, type Vue } from '@/kpi/vue';
import { CATALOGUE } from '@/moteurs/catalogue';

export const metadata: Metadata = { title: 'Dashboard' };

function Releve({ m, v, chemin, seul }: { m: Mesure; v: Vue; chemin: string; seul: boolean }) {
  const { nom, rechercheWeb } = CATALOGUE[m.moteur];
  const reponses = `${chemin}/reponses`;
  const base = { jours: v.jours, moteur: m.moteur };
  const p = m.presence;
  return (
    <article className="releve">
      <header><h2>{nom}</h2><span>{rechercheWeb ? 'avec recherche web' : 'sans recherche web'}</span></header>
      {!p ? <p className="doux" style={{ marginTop: 10 }}>Aucune réponse valide sur la période.</p> : (
        <>
          <div className="lecture">
            <Lien className="grand" href={adresse(reponses, { ...base, base: 'organique', etat: 'citee' })} aria-label={`${pct(p.taux)} de présence chez ${nom}, voir les réponses`}>{pct(p.taux).split(/(?<=de) /).map((x, i, t) => (i < t.length - 1 ? <small key={x}>{x}</small> : x))}</Lien>
            <div>{intervalle(p)}<br /><Compte n={p.oui} href={adresse(reponses, { ...base, base: 'organique', etat: 'citee' })} quoi={`${v.cible.nom} nommée par ${nom}`} /> sur <Lien href={adresse(reponses, { ...base, base: 'organique' })} aria-label={`Les ${pluriel(p.n, 'réponse')} de ${nom}`}>{pluriel(p.n, 'réponse')}</Lien>
              {m.classement && <><br /><Lien href={adresse(`${chemin}/concurrents`, base)}>{m.neutres < MIN_COMPARER ? `Trop peu de réponses pour un rang (${nb(m.neutres)} aux prompts sans marque)` : phraseRang(m.classement, (id) => v.marques.find((x) => x.id === id)!.nom)}</Lien></>}</div>
          </div>
          <Courbe points={m.serie} du={v.bornes.du} au={v.bornes.au} h={seul ? 180 : 96} titre={`Présence de ${v.cible.nom} chez ${nom}`} vers={adresse(reponses, { ...base, base: 'organique' })} />
          <dl className="mesures">
            <div><dt>Évolution</dt><dd><Evolution e={m.evolution} /></dd></div>
            <div><dt>Part de voix</dt><dd>{part(m, v.cible.id)}</dd></div>
            <div><dt>Position</dt><dd>{m.position === null ? '\u2013' : dec(m.position)}</dd></div>
            <div><dt>Site cité</dt><dd>{m.siteCite ? pct(m.siteCite.taux) : <small>sans objet</small>}</dd></div>
          </dl>
        </>
      )}
      {m.erreurs > 0 && <p style={{ marginTop: 8 }}><Lien className="etat err" href={adresse(reponses, { ...base, etat: 'erreur' })}><Croix />{pluriel(m.erreurs, 'appel')} en erreur, hors calcul</Lien></p>}
      {m.sansRecherche > 0 && <p className="aide" style={{ marginTop: 8 }}>{pluriel(m.sansRecherche, 'réponse')} sans recherche web malgré la demande.</p>}
    </article>
  );
}
const part = (m: Mesure, cible: number) => { const x = m.marques.find((p) => p.marque_id === cible)?.part; return x === null || x === undefined ? '\u2013' : pct(x); };

// Prépare l'échogramme : pour chaque prompt et chaque mesure, un trait par réponse, erreurs comprises.
function preparer(v: Vue, moteurs: Mesure[], parTaux: boolean) {
  const rangMoteur = new Map(moteurs.map((m, i) => [m.moteur, i]));
  const lignes: LigneEcho[] = [];
  const mesures = new Map<number, string>();
  for (const { prompt, lignes: l, presence } of v.prompts) {
    if (prompt.type === 'marque') continue;
    const traits = [
      ...nonSoufflee(l, v.cible.id).map((x) => ({ ...x, rang: rangDe(x, v.cible.id) ?? 0 })),
      ...v.erreurs.filter((e) => e.prompt_id === prompt.id).map((x) => ({ ...x, rang: ERREUR })),
    ].filter((x) => rangMoteur.has(x.moteur)).sort((a, b) => rangMoteur.get(a.moteur)! - rangMoteur.get(b.moteur)! || a.repetition - b.repetition);
    if (!traits.length) continue;
    const cases: LigneEcho['cases'] = {};
    for (const x of traits) {
      (cases[x.lancement_id] ??= []).push([rangMoteur.get(x.moteur)!, x.rang]);
      if (!mesures.has(x.lancement_id)) mesures.set(x.lancement_id, x.jour);
    }
    lignes.push({ id: prompt.id, texte: typo(prompt.texte), categorie: parTaux ? '' : NOM_TYPE[prompt.type], cases, taux: moteurs.map((m) => presence(m.moteur)) });
  }
  // Moyenne des moteurs affichés, uniquement pour ordonner les lignes : ce nombre n'est jamais montré.
  const moyenne = (l: LigneEcho) => { const t = l.taux.filter((x) => x !== null); return t.length ? t.reduce((a, x) => a + x.taux, 0) / t.length : 1; };
  if (parTaux) lignes.sort((a, b) => moyenne(a) - moyenne(b));
  return { lignes, mesures: [...mesures].map(([id, jour]) => ({ id, jour })).sort((a, b) => a.id - b.id).slice(-60) };
}

export default async function Dashboard({ params, searchParams }: PropsPage) {
  const projet = await projetDe(params);
  const sp = await searchParams;
  const v = vue(projet.id, lireJours(sp));
  const reponses = `${projet.chemin}/reponses`;
  const lancer = <Lien className="btn fort etroit" href={`${projet.chemin}/moniteurs`}>Lancer une mesure</Lien>;
  const suivis = v.prompts.filter((p) => p.prompt.statut === 'actif').length;
  const active = v.vide && mesureActive(projet.id);
  const [etape, vers, bouton, dit] = active ? [4, '/moniteurs', 'Suivre la mesure', 'La première mesure est lancée. Les chiffres arrivent ici dès la première réponse.'] as const
    : suivis ? [4, '/moniteurs', 'Passer à la première mesure', `${pluriel(suivis, 'prompt')} à interroger. Il reste à choisir les moteurs et à lancer.`] as const
      : [3, '/prompts', 'Choisir vos prompts', 'Il manque les questions que vos clients posent aux IA.'] as const;
  if (v.vide) return (
    <>
      <Tete titre={projet.nom} />
      <Etapes ici={etape - 1} chemin={projet.chemin} />
      <Vide titre="Aucune mesure pour l'instant">
        <p>Le dashboard se remplit dès la première réponse reçue.</p>
      </Vide>
      <Suite etape={etape} bouton={<Lien className="btn fort geant" href={`${projet.chemin}${vers}`}>{bouton}</Lien>}>{dit}</Suite>
    </>
  );

  const demande = lireMoteur(sp);
  const moteur = v.moteurs.some((m) => m.moteur === demande) ? demande : undefined;
  const montres = v.moteurs.filter((m) => !moteur || m.moteur === moteur);
  const mesures = montres.filter((m) => m.presence).sort((a, b) => b.presence!.taux - a.presence!.taux);
  const nom = (m: Mesure) => CATALOGUE[m.moteur].nom;
  const tri = sp.tri === 'bas' ? 'bas' : '';
  const echo = preparer(v, montres, tri === 'bas');
  const premier = montres.find((m) => m.neutres > 0);
  const web = montres.filter((m) => m.domaines.length + m.consultes.length > 0);
  return (
    <>
      <Tete titre={projet.nom} outils={lancer}>
        {comparer(mesures.map((m) => ({ nom: nom(m), presence: m.presence! })))}{mesures.length > 0 && ' Hors prompts qui contiennent déjà votre nom.'}
      </Tete>
      <Filtres chemin={projet.chemin} jours={v.jours} moteur={moteur} moteurs={v.moteurs.map((m) => m.moteur)} params={{ tri }} />
      <h2 className="vh">Taux de présence par moteur</h2>
      <div className="cols" style={{ '--n': montres.length } as React.CSSProperties}>
        {montres.map((m) => <Releve key={m.moteur} m={m} v={v} chemin={projet.chemin} seul={montres.length === 1} />)}
      </div>
      <p className="aide note-taux">Être cité ne veut pas dire être recommandé : une réponse qui vous déconseille compte aussi.</p>
      {echo.lignes.length > 0 && (
        <div className="large">
          <div>
            <Zone titre="Chaque trait est une réponse" note={montres.length > 1 && `Dans chaque case, de gauche à droite : ${montres.map(nom).join(', ')}.`}
              outils={<Seg nom="Trier" valeur={tri} options={[['', 'Par catégorie'], ['bas', "Moins présente d'abord"]]} vers={(x) => adresse(projet.chemin, { jours: v.jours, moteur, tri: x })} />}>
              <Echogramme key={`${v.jours}${moteur}${tri}`} {...echo} moteurs={montres.map((m) => ({ id: m.moteur, nom: nom(m) }))} reponses={reponses} jours={v.jours} moteur={moteur} />
              <div style={{ marginTop: 14 }}><Legende /></div>
            </Zone>
          </div>
          <div className="cols" style={{ '--n': Number(Boolean(premier)) + Math.max(1, web.length) } as React.CSSProperties}>
            {premier && (
              <section>
                <div className="entete"><div><h2>Part de voix chez {nom(premier)}</h2>
                  <p>{v.marques.length > 1 ? `Parmi les ${v.marques.length} marques suivies, sur les prompts qui n'en nomment aucune.` : 'Ajoutez des concurrents pour comparer.'}{!moteur && v.moteurs.length > 1 && ' Filtrez par moteur pour voir les autres.'}</p></div></div>
                <Barres lignes={premier.marques.slice(0, 8).map((x) => ({
                  cle: x.marque_id, nom: x.marque.nom, valeur: x.part ?? 0, texte: x.part === null ? '\u2013' : pct(x.part), moi: x.marque.cible,
                  href: adresse(reponses, { jours: v.jours, moteur: premier.moteur, base: 'neutre', etat: 'citee', marque: x.marque_id }),
                }))} />
              </section>
            )}
            {web.map((m) => (
              <section key={m.moteur} className="paire">
                <div><div className="entete"><div><h2>Domaines cités par {nom(m)}</h2><p>{m.domaines.length ? 'Réponses qui citent le domaine en source.' : 'Aucune réponse ne cite de source sur la période.'} <Lien href={adresse(`${projet.chemin}/sources`, { jours: v.jours, moteur: m.moteur })} aria-label={`Toutes les sources de ${nom(m)}`}>Toutes les sources</Lien></p></div></div>
                {m.domaines.length > 0 && <Barres lignes={m.domaines.slice(0, 6).map((d) => ({
                  cle: d.domaine, nom: d.domaine, valeur: d.reponses, texte: String(d.reponses), moi: d.domaine === v.cible.domaine,
                  href: adresse(reponses, { jours: v.jours, moteur: m.moteur, base: 'organique', site: d.domaine, usage: 'citee' }),
                }))} />}</div>
                {m.consultes.length > 0 && (
                  <div>
                    <div className="entete"><div><h2>Sites consultés par {nom(m)}</h2>
                      <p>Réponses où sa recherche a renvoyé le site sans que le texte le cite. Ne compte pas dans « Site cité ».{m.consultes.length > 6 && ` 6 sites affichés sur ${nb(m.consultes.length)}.`}</p></div></div>
                    <Barres lignes={m.consultes.slice(0, 6).map((d) => ({
                      cle: d.domaine, nom: d.domaine, valeur: d.reponses, texte: String(d.reponses), moi: d.domaine === v.cible.domaine,
                      href: adresse(reponses, { jours: v.jours, moteur: m.moteur, base: 'organique', site: d.domaine, usage: 'consultee' }),
                    }))} />
                  </div>
                )}
              </section>
            ))}
            {!web.length && <section><h2>Domaines cités</h2><p className="doux" style={{ marginTop: 8 }}>{montres.every((m) => m.moteur === 'gemini') ? 'Gemini est interrogé sans recherche web, il ne renvoie donc aucune source.' : 'Aucune réponse ne cite de source sur la période.'}</p></section>}
          </div>
        </div>
      )}
    </>
  );
}
