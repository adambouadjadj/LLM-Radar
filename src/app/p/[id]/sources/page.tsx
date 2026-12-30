import type { Metadata } from 'next';
import { adresse, lireJours, lireMoteur, lirePage } from '@/composants/adresse';
import { Compte, Filtres, Lien, Seg, Tete, Vide, Zone } from '@/composants/base';
import { intervalle, nb, pct, pluriel } from '@/composants/format';
import { projetDe, type PropsPage } from '@/composants/projet';
import { baseSources, chargerDetails, classerRequetes, classerSources, manques, presenceNeutre, type Details, type LigneSource } from '@/kpi/sources';
import { vue } from '@/kpi/vue';
import { CATALOGUE } from '@/moteurs/catalogue';

export const metadata: Metadata = { title: 'Sources' };
const PAR_PAGE = 100;
const MIN_BARRE = 10; // En dessous, une barre ferait passer le hasard pour une tendance.
const VUES = [['', 'Domaines'], ['pages', 'Pages'], ['recherches', 'Recherches']] as const;

// Qui est nommé quand la source est là. Le repère reporte la présence de la marque sur tous les prompts neutres.
function Parts({ s, repere, concurrents }: { s: LigneSource; repere: number; concurrents: boolean }) {
  if (s.neutres < MIN_BARRE) return <span className="pale">trop peu de réponses</span>;
  const aucune = s.neutres - s.vous - s.sansVous;
  return (
    <span className="part" style={{ '--ref': `${repere * 100}%` } as React.CSSProperties} role="img"
      aria-label={`Vous : ${s.vous}, ${concurrents ? `un concurrent sans vous : ${s.sansVous}, ` : ''}aucune marque suivie : ${aucune}. Repère : ${pct(repere)}`}>
      {[s.vous, s.sansVous, aucune].map((n, i) => n > 0 && <i key={i} className={`p${i + 1}`} style={{ width: `${(n / s.neutres) * 100}%` }} />)}
    </span>
  );
}

export default async function Sources({ params, searchParams }: PropsPage) {
  const projet = await projetDe(params);
  const sp = await searchParams;
  const v = vue(projet.id, lireJours(sp));
  const chemin = `${projet.chemin}/sources`;
  const reponses = `${projet.chemin}/reponses`;
  // Gemini est interrogé sans recherche web : il n'a aucune source à montrer.
  const moteurs = v.moteurs.map((x) => x.moteur).filter((x) => CATALOGUE[x].rechercheWeb);
  const moteur = moteurs.find((x) => x === lireMoteur(sp)) ?? moteurs[0];

  if (!moteur) return (
    <>
      <Tete titre="Sources">Les sites et les pages qui nourrissent les réponses.</Tete>
      {v.vide ? (
        <Vide titre="Aucune réponse pour l'instant"><p>Lancez une mesure avec OpenAI ou Perplexity : leurs sources apparaîtront ici.</p><Lien className="btn" href={`${projet.chemin}/moniteurs`}>Lancer une mesure</Lien></Vide>
      ) : (
        <Vide titre="Gemini ne donne pas de source"><p>Il est interrogé sans recherche web, car les conditions de Google interdisent d&apos;analyser ses réponses appuyées sur Search. Interrogez aussi OpenAI ou Perplexity pour remplir cet écran.</p><Lien className="btn" href={`${projet.chemin}/moniteurs`}>Lancer une mesure</Lien></Vide>
      )}
    </>
  );

  const choix = VUES.find(([x]) => x === sp.vue)?.[0] ?? '';
  const nom = CATALOGUE[moteur].nom;
  const base = baseSources(v.lignes.filter((x) => x.moteur === moteur), v.cible.id);
  // Les domaines sont déjà dans chaque réponse : seules les pages et les recherches demandent une lecture de plus.
  const details: Details = choix ? chargerDetails(base, { pages: choix === 'pages', requetes: choix === 'recherches' }) : new Map();
  const concurrents = v.marques.some((x) => !x.cible);
  const manque = choix !== 'recherches' && concurrents && sp.voir === 'manques';
  const etat = { jours: v.jours, moteur, vue: choix, voir: manque ? 'manques' : undefined };
  // Chaque lien reprend la base exacte du nombre : le compte ouvert est donc le même.
  const vers = (x: Record<string, string | number | undefined>) => adresse(reponses, { jours: v.jours, moteur, base: 'organique', web: 'oui', ...x });
  const nombre = (n: number, href: string, quoi: string) => <Compte n={n} href={href} quoi={quoi} />;

  const sources = choix === 'recherches' ? [] : classerSources(base, details, v.marques, v.cible.id, choix === 'pages' ? 'pages' : 'domaines');
  const requetes = choix === 'recherches' ? classerRequetes(base, details) : [];
  const lignes = manque ? manques(sources) : sources;
  const total = choix === 'recherches' ? requetes.length : lignes.length;
  const pages = Math.max(1, Math.ceil(total / PAR_PAGE));
  const page = Math.min(pages, lirePage(sp));
  const tranche = <T,>(l: T[]) => l.slice((page - 1) * PAR_PAGE, page * PAR_PAGE);
  const p = presenceNeutre(base, v.cible.id);
  const barres = lignes.some((s) => s.neutres >= MIN_BARRE);
  const textes = new Map(v.prompts.map((x) => [x.prompt.id, x.prompt.texte]));

  const suite = pages > 1 && (
    <p className="pages" style={{ paddingLeft: 0 }}>
      {page > 1 && <Lien href={adresse(chemin, { ...etat, page: page - 1 })}>Précédentes</Lien>}
      <span className="pale">Page {page} sur {pages}</span>
      {page < pages && <Lien href={adresse(chemin, { ...etat, page: page + 1 })}>Suivantes</Lien>}
    </p>
  );

  return (
    <>
      <Tete titre="Sources">
        {`${pluriel(base.length, 'réponse')} de ${nom} avec recherche web, hors prompts qui contiennent déjà votre nom.`}
      </Tete>
      <Filtres chemin={chemin} jours={v.jours} moteur={moteur} moteurs={moteurs} tous={false} params={{ vue: choix, voir: etat.voir }}>
        <Seg nom="Vue" valeur={choix} options={VUES} vers={(x) => adresse(chemin, { ...etat, vue: x, voir: x === 'recherches' ? undefined : etat.voir })} />
      </Filtres>
      {choix === 'recherches' ? (
        <Zone titre={`Ce que ${nom} cherche avant de répondre`} note="Recherches identiques regroupées, sans tenir compte des majuscules ni des espaces en trop.">
          {!requetes.length ? <p className="doux">Aucune recherche enregistrée sur la période.</p> : (
            <div className="scroll"><table style={{ minWidth: 640 }}>
              <thead><tr><th>Recherche</th><th className="num">Réponses</th><th>Prompts concernés</th></tr></thead>
              <tbody>{tranche(requetes).map((q) => {
                const lien = (x: (typeof q.prompts)[number]) => <li key={x.id}><Lien href={vers({ requete: q.requete, prompt: x.id })}>{textes.get(x.id)}</Lien> <span className="pale">{nb(x.reponses)}</span></li>;
                return (
                  <tr key={q.requete}><td>{q.requete}</td><td className="num">{nombre(q.reponses, vers({ requete: q.requete }), `recherche ${q.requete}`)}</td>
                    <td>{q.prompts.length === 1 ? <ul>{q.prompts.map(lien)}</ul> : <details><summary>{pluriel(q.prompts.length, 'prompt')}</summary><ul>{q.prompts.map(lien)}</ul></details>}</td></tr>
                );
              })}</tbody>
            </table></div>
          )}
          {suite}
        </Zone>
      ) : (
        <Zone titre={manque ? 'Là où vous manquez' : choix === 'pages' ? 'Pages citées et consultées' : 'Sites cités et consultés'}
          note={<>
            {p ? <>Repère : vous êtes nommé <Lien href={vers({ base: 'neutre', etat: 'citee' })}>{nb(p.oui)}</Lien> fois sur <Lien href={vers({ base: 'neutre' })}>{nb(p.n)}</Lien> aux prompts neutres, soit {pct(p.taux)}, {intervalle(p)}. Un prompt neutre ne nomme aucune marque suivie.{barres && ' Le trait vertical reporte ce taux : si votre part s\'arrête avant, vous êtes nommé moins souvent avec cette source. Un petit écart ne prouve rien.'}</> : 'Aucune réponse à un prompt neutre sur la période : les colonnes sur les marques restent vides.'}
            {manque && ' Sites tiers présents quand un concurrent est nommé sans vous, du plus fréquent au plus rare.'}
          </>}
          outils={concurrents && sources.length > 0 && <Seg nom="Afficher" valeur={etat.voir ?? ''} options={[['', 'Toutes'], ['manques', 'Là où vous manquez']]} vers={(x) => adresse(chemin, { ...etat, voir: x })} />}>
          {!lignes.length ? <p className="doux">{manque ? 'Aucun site tiers dans ce cas sur la période.' : `${nom} n'a renvoyé aucune source sur la période.`}</p> : (
            <>
            {barres && <div className="legende" style={{ marginBottom: 10 }}><span><i className="cle p1" />vous êtes nommé</span>{concurrents && <span><i className="cle p2" />un concurrent, pas vous</span>}<span><i className="cle p3" />aucune marque suivie</span></div>}
            <div className="scroll"><table className="sources">
              <thead><tr><th>Source</th><th className="num">Citée</th><th className="num">Consultée seulement</th>{barres && <th>Qui est nommé, prompts neutres</th>}<th className="num">Vous nommé</th>{concurrents && <th className="num">Concurrent sans vous</th>}</tr></thead>
              <tbody>{tranche(lignes).map((s) => {
                const ici = choix === 'pages' ? { url: s.cle } : { site: s.cle };
                const neutre = { ...ici, base: 'neutre' };
                return (
                  <tr key={s.cle} className={s.proprietaire?.cible ? 'moi' : undefined}>
                    <td className="source">
                      {choix === 'pages' ? <a href={s.cle} target="_blank" rel="noopener noreferrer">{s.titre || s.domaine}<small>{s.cle.replace(/^https?:\/\/(www\.)?/, '')}</small></a> : s.domaine}
                      {s.proprietaire && <span className="pale"> {s.proprietaire.cible ? '(vous)' : `(${s.proprietaire.nom})`}</span>}
                    </td>
                    <td className="num" data-nom="Citée">{nombre(s.citee, vers({ ...ici, usage: 'citee' }), `${s.cle} citée`)}</td>
                    <td className="num" data-nom="Consultée seulement">{nombre(s.consultee, vers({ ...ici, usage: 'consultee' }), `${s.cle} consultée sans être citée`)}</td>
                    {barres && <td className="barre">{p && <Parts s={s} repere={p.taux} concurrents={concurrents} />}</td>}
                    <td className="num" data-nom="Vous nommé">{s.neutres ? <>{nombre(s.vous, vers({ ...neutre, etat: 'citee' }), `vous nommé, avec ${s.cle}`)} sur {nombre(s.neutres, vers(neutre), `prompts neutres avec ${s.cle}`)}</> : '\u2013'}</td>
                    {concurrents && <td className="num" data-nom="Concurrent sans vous">{s.neutres ? nombre(s.sansVous, vers({ ...neutre, etat: 'sans-vous' }), `un concurrent nommé sans vous, avec ${s.cle}`) : '\u2013'}</td>}
                  </tr>
                );
              })}</tbody>
            </table></div>
            </>
          )}
          {suite}
          <div className="doux" style={{ marginTop: 18, maxWidth: '80ch', fontSize: 'var(--t-1)' }}>
            {concurrents ? <p>Une source présente quand un concurrent est nommé n&apos;est pas forcément la page qui parle de lui. Ouvrez-la pour vérifier.</p>
              : <p>Sans concurrent suivi, cet écran ne peut pas dire où vous manquez. <Lien href={`${projet.chemin}/concurrents#suivis`}>Ajouter un concurrent</Lien></p>}
            <p>Sources lues par l&apos;API. Celles affichées dans l&apos;application du moteur peuvent être très différentes.</p>
          </div>
        </Zone>
      )}
    </>
  );
}
