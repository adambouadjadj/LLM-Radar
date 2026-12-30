// Une réponse lue en entier : son texte, l'ordre des marques, ses sources. Sert à l'écran Réponses et au volet du dashboard.
import { appartientA } from '@/analyse/domaines';
import { trouver } from '@/analyse/mentions';
import { NOM_TYPE, type TypePrompt } from '@/base/types';
import type { ReponseLue } from '@/execution/lecture';
import type { Vue } from '@/kpi/vue';
import { CATALOGUE } from '@/moteurs/catalogue';
import { adresse } from './adresse';
import { Lien } from './base';
import { dateHeure, dec, dollars, enListe, nb, rang, typo } from './format';
import { Croix } from './signes';
import { Texte } from './texte';

export const verdict = (r: { erreur: boolean; rang: number | null; citees: number }) => (r.erreur ? 'Erreur' : r.rang ? `Citée, ${rang(r.rang)} sur ${r.citees}` : 'Absente');

export function Fiche({ r, v, verdict: resultat, chemin }: { r: ReponseLue; v: Vue; verdict: string; chemin: string }) {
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
            <div><h3>Ordre d&apos;apparition</h3>{ordre.length ? <ol className="ordre">{ordre.map((id) => <li key={id} className={id === v.cible.id ? 'moi' : undefined}><b>{soufflees.has(id) ? '\u2013' : ordre.filter((x) => !soufflees.has(x)).indexOf(id) + 1}</b><span>{v.marques.find((x) => x.id === id)!.nom}{soufflees.has(id) && <small>nommée dans la question</small>}</span></li>)}</ol> : <p className="doux">Aucune marque suivie dans cette réponse.</p>}
              <p className="aide">Seules vos marques suivies sont classées. Une marque nommée pour être déconseillée compte aussi. {soufflees.size > 0 && `Cette question nomme ${enListe(v.marques.filter((x) => soufflees.has(x.id)).map((x) => x.nom))} : la réponse ne compte pas pour ${soufflees.size > 1 ? 'ces marques' : 'cette marque'}, mais elle compte pour les autres. `}<Lien href={`${chemin.replace(/reponses$/, 'concurrents')}#suivis`}>Suivre une autre marque</Lien></p></div>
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
