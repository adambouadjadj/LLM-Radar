import type { Metadata } from 'next';
import { appartientA } from '@/analyse/domaines';
import { trouver } from '@/analyse/mentions';
import { NOM_TYPE, type TypePrompt } from '@/base/types';
import { adresse, lireEntier, lireFiltre, lireJours, lirePage } from '@/composants/adresse';
import { Lien, Seg, Tete, Vide, Filtres } from '@/composants/base';
import { dateHeure, dec, dollars, enListe, jourCourt, nb, pluriel, rang, typo } from '@/composants/format';
import { projetDe, type PropsPage } from '@/composants/projet';
import { ChoixPrompt, Liste } from '@/composants/reponses';
import { Croix, ERREUR, Picto } from '@/composants/signes';
import { Texte } from '@/composants/texte';
import { lireReponse, type ReponseLue } from '@/execution/lecture';
import { filtrer } from '@/kpi/filtre';
import { chargerDetails } from '@/kpi/sources';
import { vue, type Vue } from '@/kpi/vue';
import { CATALOGUE } from '@/moteurs/catalogue';

export const metadata: Metadata = { title: 'Réponses' };
const PAR_PAGE = 100;
const USAGE = { citee: 'citée en source', consultee: 'consultée sans être citée', '': 'citée ou consultée' };
const court = (t: string) => (t.length > 80 ? `${t.slice(0, 79)}…` : t);
const verdict = (r: { erreur: boolean; rang: number | null; citees: number }) => (r.erreur ? 'Erreur' : r.rang ? `Citée, ${rang(r.rang)} sur ${r.citees}` : 'Absente');

export default async function Reponses({ params, searchParams }: PropsPage) {
  const projet = await projetDe(params);
  const sp = await searchParams;
  const f = lireFiltre(sp);
  const v = vue(projet.id, lireJours(sp));
  const chemin = `${projet.chemin}/reponses`;
  const trouvees = filtrer(v.lignes, v.erreurs, v.cible.id, f, f.url || f.requete ? chargerDetails(v.lignes.filter((x) => !f.moteur || x.moteur === f.moteur), { pages: Boolean(f.url), requetes: Boolean(f.requete) }) : undefined);
  const choisie = trouvees.findIndex((x) => x.id === lireEntier(sp, 'r'));
  const pages = Math.max(1, Math.ceil(trouvees.length / PAR_PAGE));
  const page = Math.min(pages, sp.page ? lirePage(sp) : Math.floor(Math.max(0, choisie) / PAR_PAGE) + 1);
  const montrees = trouvees.slice((page - 1) * PAR_PAGE, page * PAR_PAGE);
  const lue = montrees.find((x) => x.id === trouvees[choisie]?.id) ?? montrees[0];
  const detail = lue && lireReponse(projet.id, lue.id);

  const etat = { jours: v.jours, ...f };
  const textes = new Map(v.prompts.map((p) => [p.prompt.id, typo(p.prompt.texte)]));
  const autre = f.marque && f.marque !== v.cible.id ? v.marques.find((m) => m.id === f.marque)?.nom : undefined;
  // Filtres venus d'un chiffre cliqué ailleurs : dits en clair, retirables d'un clic.
  const plus = [
    f.etat === 'valide' && 'Hors appels en erreur',
    f.base === 'organique' && 'Hors prompts qui nomment votre marque', f.base === 'neutre' && 'Prompts qui ne nomment aucune marque suivie',
    f.etat === 'ensemble' ? `Vous et ${autre} nommés` : f.etat === 'devant-vous' ? `${autre} nommé avant vous` : autre && `Marque : ${autre}`, f.modele && `Modèle : ${court(f.modele)}`, f.type && `Type : ${NOM_TYPE[f.type].toLowerCase()}`, f.lancement && 'Une seule mesure', f.jour && `Le ${jourCourt(f.jour)}`,
    f.etat === 'sans-vous' && 'Un concurrent nommé, pas vous', f.web && 'Avec recherche web',
    f.site && `Source ${USAGE[f.usage ?? '']} : ${f.site}`, f.url && `Page ${USAGE[f.usage ?? '']} : ${court(f.url)}`, f.requete && `Recherche : ${court(f.requete)}`,
    f.rang && `Apparition : ${f.rang === 4 ? '4e ou après' : rang(f.rang)}`,
  ].filter(Boolean).join(', ');
  const base = new URLSearchParams(Object.entries(etat).filter(([k, x]) => x !== undefined && k !== 'prompt').map(([k, x]) => [k, String(x)])).toString();

  return (
    <>
      <Tete titre="Réponses" outils={<span className="pale clavier">Flèches haut et bas pour passer de l&apos;une à l&apos;autre</span>}>
        {pluriel(trouvees.length, 'réponse')}. Le texte est celui renvoyé par le moteur, enregistré avant toute analyse.
      </Tete>
      <Filtres chemin={chemin} jours={v.jours} moteur={f.moteur} moteurs={v.moteurs.map((m) => m.moteur)} params={{ ...f, moteur: undefined }}>
        <Seg nom="Résultat" valeur={f.etat ?? ''} options={[['', 'Toutes'], ['citee', 'Citée'], ['absente', 'Absente'], ['erreur', 'Erreur']]} vers={(x) => adresse(chemin, { ...etat, etat: x })} />
        <ChoixPrompt prompts={v.prompts.map(({ prompt }) => ({ id: prompt.id, texte: prompt.texte }))} valeur={f.prompt} base={base} />
        {plus && <Lien className="btn nu" replace href={adresse(chemin, { jours: v.jours, moteur: f.moteur, etat: autre || !['citee', 'absente', 'erreur'].includes(f.etat ?? '') ? undefined : f.etat, prompt: f.prompt })}>{plus}. Retirer</Lien>}
      </Filtres>
      {!detail || !lue ? (
        <Vide titre={v.vide ? "Aucune réponse pour l'instant" : 'Aucune réponse avec ces filtres'}>
          <p>{v.vide ? 'Lancez une mesure : chaque réponse reçue apparaîtra ici.' : 'Élargissez la période, le résultat ou le moteur.'}</p>
          {v.vide ? <Lien className="btn" href={`${projet.chemin}/moniteurs`}>Lancer une mesure</Lien> : <Lien className="btn" href={adresse(chemin, { jours: 365 })}>Retirer les filtres</Lien>}
        </Vide>
      ) : (
        <div className="lecteur">
          <Liste key={page}>
            {montrees.map((x) => (
              <Lien key={x.id} data-rep={x.id} replace scroll={false} href={adresse(chemin, { ...etat, page: page > 1 ? page : undefined, r: x.id })} aria-current={x.id === lue.id ? 'true' : undefined}>
                <Picto rang={x.erreur ? ERREUR : x.rang ?? 0} /><span className="q">{textes.get(x.prompt_id)}</span><span className="pale num">{jourCourt(x.jour)}</span>
                <small>{CATALOGUE[x.moteur].nom}, essai {x.repetition}. {verdict(x)}</small>
              </Lien>
            ))}
            {pages > 1 && (
              <p className="pages">
                {page > 1 && <Lien href={adresse(chemin, { ...etat, page: page - 1 })}>Plus récentes</Lien>}
                <span className="pale">Page {page} sur {pages}</span>
                {page < pages && <Lien href={adresse(chemin, { ...etat, page: page + 1 })}>Plus anciennes</Lien>}
              </p>
            )}
          </Liste>
          <Fiche r={detail} v={v} verdict={verdict(lue)} chemin={chemin} />
        </div>
      )}
    </>
  );
}

function Fiche({ r, v, verdict: resultat, chemin }: { r: ReponseLue; v: Vue; verdict: string; chemin: string }) {
  const m = CATALOGUE[r.moteur];
  const ordre = r.texte ? [...new Set(trouver(r.texte, v.marques).map((t) => t.id))] : [];
  // Une marque nommée dans la question revient presque toujours dans la réponse : sa place n'y prouve rien.
  const soufflees = new Set(trouver(r.prompt, v.marques).map((t) => t.id));
  const citees = r.sources.filter((s) => s.citee);
  const consultees = r.sources.filter((s) => !s.citee);
  const source = (s: ReponseLue['sources'][number], i: number) => (
    <li key={s.id} className={appartientA(s.domaine, v.cible.domaine) ? 'moi' : undefined}><b>{s.numero ?? i + 1}</b>
      <a href={s.url} target="_blank" rel="noopener noreferrer">{s.domaine}{s.titre && s.titre !== s.domaine && <small className="pale" style={{ display: 'block', fontWeight: 400 }}>{s.titre}</small>}</a></li>
  );
  return (
    <article className="fiche">
      <p className="doux" style={{ marginBottom: 6 }}>Prompt {NOM_TYPE[r.type as TypePrompt].toLowerCase()}, envoyé tel quel</p>
      <h2>{typo(r.prompt)}</h2>
      <dl className="meta">
        <div><dt>Résultat</dt><dd>{resultat}</dd></div>
        <div><dt>Moteur</dt><dd>{m.nom}</dd></div>
        <div><dt>Modèle</dt><dd className="code">{r.modele}</dd></div>
        <div><dt>Recherche web</dt><dd>{r.statut === 'erreur' ? 'inconnue' : r.recherche_web ? 'oui' : 'non'}</dd></div>
        <div><dt>Reçue</dt><dd>{dateHeure(r.recu_le)}</dd></div>
        <div><dt>Essai</dt><dd>{r.repetition}</dd></div>
        {r.duree_ms !== null && <div><dt>Durée</dt><dd>{dec(r.duree_ms / 1000)} s</dd></div>}
        {r.cout !== null && <div><dt>Coût</dt><dd>{dollars(r.cout)}</dd></div>}
      </dl>
      {r.statut === 'erreur' ? (
        <><p className="etat err" style={{ fontSize: '1rem', whiteSpace: 'normal' }}><Croix />{r.erreur}</p>
          <p className="doux" style={{ margin: '10px 0 16px', maxWidth: '60ch' }}>Cette réponse ne compte pas comme une absence, elle est exclue des taux.</p></>
      ) : (
        <div className="corps">
          <Texte texte={r.texte ?? ''} marques={v.marques} cible={v.cible.id} sources={citees} />
          <div className="pile">
            <div><h3>Ordre d&apos;apparition</h3>{ordre.length ? <ol className="ordre">{ordre.map((id, i) => <li key={id} className={id === v.cible.id ? 'moi' : undefined}><b>{i + 1}</b><span>{v.marques.find((x) => x.id === id)!.nom}{soufflees.has(id) && <small>nommée dans la question</small>}</span></li>)}</ol> : <p className="doux">Aucune marque suivie dans cette réponse.</p>}
              <p className="aide">Seules vos marques suivies sont classées. Une marque nommée pour être déconseillée compte aussi. {soufflees.size > 0 && `Cette question nomme ${enListe(v.marques.filter((x) => soufflees.has(x.id)).map((x) => x.nom))} : elle ne compte ni dans la position moyenne, ni dans la part de voix. `}<Lien href={`${chemin.replace(/reponses$/, 'concurrents')}#suivis`}>Suivre une autre marque</Lien></p></div>
            <div><h3>Sources citées</h3>{citees.length ? <ol className="ordre">{citees.map(source)}</ol> : <p className="doux">{m.rechercheWeb ? 'Aucune source citée dans cette réponse.' : 'Ce moteur est interrogé sans recherche web.'}</p>}
            {consultees.length > 0 && <details><summary>{nb(consultees.length)} {consultees.length > 1 ? 'pages consultées' : 'page consultée'} sans être citée{consultees.length > 1 && 's'}</summary><ol className="ordre">{consultees.map(source)}</ol></details>}</div>
            {r.requetes.length > 0 && <div><h3>Recherches faites par le moteur</h3><ul className="ordre">{r.requetes.map((q, i) => <li key={i}>{q}</li>)}</ul></div>}
          </div>
        </div>
      )}
      <p style={{ marginTop: 24 }}><Lien href={adresse(chemin, { jours: v.jours, prompt: r.prompt_id, lancement: r.lancement_id })}>Toutes les réponses à ce prompt dans cette mesure</Lien></p>
    </article>
  );
}
