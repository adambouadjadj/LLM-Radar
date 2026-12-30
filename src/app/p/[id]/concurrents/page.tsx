import type { Metadata } from 'next';
import { enregistrerConcurrentAction, supprimerConcurrentAction } from '@/actions';
import type { Marque } from '@/base/types';
import { adresse, lireEntier, lireJours, lireMoteur } from '@/composants/adresse';
import { Compte, Evolution, Filtres, Lien, Seg, Tete, Zone } from '@/composants/base';
import { AjoutConcurrents } from '@/composants/concurrents';
import { dec, enListe, MIN_COMPARER, nb, NOMS_CAS, pct, pluriel, REGLE, typo } from '@/composants/format';
import { Envoyer, Formulaire } from '@/composants/formulaire';
import { bareme, CaseNote, sourceLisible } from '@/composants/notation';
import { FaceAuxAutres, type MesureMarque } from '@/composants/graphiques';
import { projetDe, type PropsPage } from '@/composants/projet';
import { Intervalle } from '@/composants/signes';
import { CAS } from '@/kpi/calcul';
import { croiser } from '@/kpi/ecarts';
import { vue } from '@/kpi/vue';
import { CATALOGUE } from '@/moteurs/catalogue';

export const metadata: Metadata = { title: 'Concurrents' };

const Champs = ({ projet, m }: { projet: number; m: Marque }) => (
  <>
    <input type="hidden" name="projet" value={projet} /><input type="hidden" name="marque" value={m.id} />
    <div className="ligne-form">
      <label className="champ">Nom<input name="nom" required maxLength={100} defaultValue={m.nom} /></label>
      <label className="champ">Site<input name="domaine" maxLength={300} defaultValue={m.domaine} placeholder="exemple.fr" /></label>
      <label className="champ">Autres écritures<small>Une par ligne.</small><textarea name="alias" rows={2} style={{ minHeight: 60 }} defaultValue={m.alias.join('\n')} /></label>
      <label className="champ">Expressions à ignorer<small>Une par ligne. Costa Rica pour Costa.</small><textarea name="exclusions" rows={2} style={{ minHeight: 60 }} defaultValue={m.exclusions.join('\n')} /></label>
      <label className="choix"><input type="checkbox" name="sensible_casse" defaultChecked={m.sensible_casse} />Respecter les majuscules</label>
      <Envoyer className="btn">Enregistrer</Envoyer>
    </div>
  </>
);

const MAX_PROMPTS = 25;
const MIN_NET = 6; // En dessous, même un écart total n'est jamais net : le test demande au moins 6 contre 0.
const MESURES: [MesureMarque, string][] = [['presence', 'Présence'], ['part', 'Part de voix'], ['position', 'Position']];

export default async function Concurrents({ params, searchParams }: PropsPage) {
  const projet = await projetDe(params);
  const sp = await searchParams;
  const v = vue(projet.id, lireJours(sp));
  const m = v.moteurs.find((x) => x.moteur === lireMoteur(sp)) ?? v.moteurs[0];
  const reponses = `${projet.chemin}/reponses`;
  const concurrents = v.marques.filter((x) => !x.cible);
  const filtre = { jours: v.jours, moteur: m?.moteur, base: 'organique' };

  const mesure = MESURES.find(([x]) => x === sp.mesure) ?? MESURES[0]!;
  // Par défaut, face au concurrent le plus cité.
  const contre = concurrents.find((c) => c.id === lireEntier(sp, 'contre'))?.id ?? m?.marques.find((x) => !x.marque.cible)?.marque_id;
  const ici = (x: Record<string, string | number | undefined>) => adresse(`${projet.chemin}/concurrents`, { jours: v.jours, moteur: m?.moteur, mesure: mesure[0], contre, ...x });
  const temps = m?.parJour;

  const croise = m && concurrents.length ? croiser(v.prompts, m.moteur, v.marques.map((x) => x.id), v.cible.id) : [];
  const tout = sp.prompts === 'tous' || croise.length <= MAX_PROMPTS;
  const noms = new Map(v.marques.map((x) => [x.id, x.nom]));

  return (
    <>
      <Tete titre="Concurrents" outils={<a className="btn" href="#suivis">Gérer les concurrents</a>}>
        {m ? `Ce que ${CATALOGUE[m.moteur].nom} répond sur votre marque et sur celles que vous suivez.` : 'Les marques comparées à la vôtre dans chaque réponse.'}
      </Tete>
      {m && (
        <>
          <Filtres chemin={`${projet.chemin}/concurrents`} jours={v.jours} moteur={m.moteur} moteurs={v.moteurs.map((x) => x.moteur)} tous={false} params={{ mesure: typeof sp.mesure === 'string' ? sp.mesure : undefined, contre: lireEntier(sp, 'contre') }} />
          <Zone titre="Classement" note={`${REGLE} Note sur 100 : la place d'une marque quand elle est nommée, sur ses propres réponses. Barème : ${bareme()}. Elle ne dit pas qui est le plus présent.`}>
            <div className="scroll" role="group" aria-label="Classement des marques" tabIndex={0}><table className="classement" style={{ minWidth: 860 }}>
              <thead><tr><th>Marque</th><th className="num">Présence</th><th className="num">Note</th><th>Intervalle à 95 %</th><th className="num">Part de voix</th><th className="num">Position</th><th className="num">Devant vous</th></tr></thead>
              <tbody>{m.marques.map((x) => (
                <tr key={x.marque_id} className={x.marque.cible ? 'moi' : undefined}>
                  <td>{x.marque.nom}{x.marque.cible && ' (vous)'}</td>
                  <td className="num">{x.presence ? <Lien href={adresse(reponses, { ...filtre, etat: 'citee', marque: x.marque_id })}>{pct(x.presence.taux)}</Lien> : '\u2013'}</td>
                  <td className="num">{x.presence ? <CaseNote x={x} reponses={reponses} ici={{ jours: v.jours, moteur: m.moteur }} /> : '\u2013'}</td>
                  <td><Intervalle t={x.presence} moi={x.marque.cible} l={200} /></td>
                  <td className="num">{x.part === null ? '\u2013' : pct(x.part)}</td>
                  <td className="num">{x.position === null ? '\u2013' : dec(x.position)}</td>
                  <td className="num">{x.marque.cible ? '' : x.duel.n ? <><Compte n={x.duel.devant} href={adresse(reponses, { ...filtre, etat: 'devant-vous', marque: x.marque_id })} quoi={`${x.marque.nom} nommée avant vous`} /> fois sur <Compte n={x.duel.n} href={adresse(reponses, { ...filtre, etat: 'ensemble', marque: x.marque_id })} quoi={`${x.marque.nom} et vous nommés ensemble`} /></> : 'jamais ensemble'}</td>
                </tr>
              ))}</tbody>
            </table></div>
          </Zone>
          {m.presence && (!CATALOGUE[m.moteur].rechercheWeb ? (
            <Zone titre="Nommé, source, ou les deux"><p className="doux">Source : sans objet, {CATALOGUE[m.moteur].nom} est interrogé sans recherche web. La présence et la note disent déjà tout.</p></Zone>
          ) : (
            <Zone titre="Nommé, source, ou les deux" note={['Réponses avec recherche web, aux questions qui ne nomment pas la marque. Pour chaque marque, une réponse tombe dans un seul cas.',
              v.marques.some((x) => !x.domaine) && "Ajoutez le site d'une marque pour voir s'il sert de source."].filter(Boolean).join(' ')}>
              <div className="scroll" role="group" aria-label="Nommé, source, ou les deux, par marque" tabIndex={0}><table className="classement egal" style={{ minWidth: 640 }}>
                <thead><tr><th>Marque</th>{CAS.map((c) => <th key={c} className="num">{NOMS_CAS[c]}</th>)}</tr></thead>
                <tbody>{m.marques.map((x) => (
                  <tr key={x.marque_id} className={x.marque.cible ? 'moi' : undefined}><td>{x.marque.nom}{x.marque.cible && ' (vous)'}</td>
                    {CAS.map((cas) => <td key={cas} className="num">{!sourceLisible(m, x) ? <span className="pale">sans objet</span>
                      : <><Compte n={x.source.cas[cas]} href={adresse(reponses, { ...filtre, cas, marque: x.marque_id })} quoi={`${x.marque.nom}, ${NOMS_CAS[cas].toLowerCase()}`} />{x.source.n >= MIN_COMPARER && <small className="sous">{pct(x.source.cas[cas] / x.source.n)}</small>}</>}</td>)}
                  </tr>
                ))}</tbody>
              </table></div>
            </Zone>
          ))}
          {temps && temps.points.length > 0 && concurrents.length > 0 && (
            <Zone titre="Évolution face aux autres" note={[
              'Chaque point porte sur un seul jour : regardez la tendance, pas un saut isolé.',
              `Calculé sur ${pluriel(temps.prompts, 'prompt')}, à poids égal, chaque marque sur ceux qui ne la nomment pas.`,
              temps.points.some((p) => p.prompts < temps.prompts) && 'Un prompt sans réponse un jour y prend sa moyenne des autres jours : le compte est dans les valeurs.',
              temps.ecartes > 0 && `${pluriel(temps.ecartes, 'jour')} ${temps.ecartes > 1 ? 'écartés' : 'écarté'} : trop peu de ces prompts, ou un autre modèle.`,
            ].filter(Boolean).join(' ')}>
              <div className="outils large" style={{ marginBottom: 14 }}>
                <Seg nom="Mesure" valeur={mesure[0]} options={MESURES} vers={(x) => ici({ mesure: x })} />
                <Seg nom="Comparer à" valeur={String(contre)} options={concurrents.map((c) => [String(c.id), c.nom])} vers={(x) => ici({ contre: x })} />
              </div>
              <FaceAuxAutres points={temps.points} prompts={temps.prompts} marques={v.marques.map((x) => ({ id: x.id, nom: x.nom, cible: Boolean(x.cible) }))} mesure={mesure[0]} nom={mesure[1]} contre={contre} />
            </Zone>
          )}
          {croise.length > 0 && (
            <Zone titre="Qui est cité, prompt par prompt" note={<>Chez {CATALOGUE[m.moteur].nom}. En haut, les prompts où un concurrent vous devance le plus. L&apos;écart se lit face au concurrent le plus cité. Une marque nommée dans la question n&apos;y est pas jugée. Un prompt qui vous nomme est placé en bas, sans écart. Un écart net peut encore venir du hasard : si les marques se valent, 3 à 5 % des prompts avec 3 concurrents, 6 à 7 % avec 6.</>}>
              <div className="scroll"><table className="matrice croise" style={{ minWidth: 470 + v.marques.length * 104, maxWidth: 900 + v.marques.length * 190 }}>
                <thead><tr><th>Prompt</th>{v.marques.map((x) => <th key={x.id} className="num">{x.nom}{x.cible ? ' (vous)' : ''}</th>)}<th className="num">Écart</th><th className="num">Concurrent sans vous</th></tr></thead>
                <tbody>{(tout ? croise : croise.slice(0, MAX_PROMPTS)).map((c) => {
                  const ici = { jours: v.jours, moteur: m.moteur, prompt: c.prompt.id };
                  return (
                    <tr key={c.prompt.id}>
                      <th scope="row">{typo(c.prompt.texte)}{c.nommees.length > 0 && <small>Ce prompt nomme {enListe(c.nommees.map((id) => noms.get(id)!))}</small>}</th>
                      {c.cases.map((x) => {
                        const nom = noms.get(x.marque_id)!;
                        return (
                          <td key={x.marque_id} data-nom={nom}><div className="case num" style={x.soufflee ? undefined : { background: `color-mix(in oklab, var(--${x.marque_id === v.cible.id ? 'signal' : 'neutre'}) ${Math.round((x.oui / x.n) * 44)}%, var(--surface))` }}>
                            <b>{pct(x.oui / x.n)}</b>
                            <small><Compte n={x.oui} href={adresse(reponses, { ...ici, marque: x.marque_id, etat: 'citee' })} quoi={`${nom} nommée, ${c.prompt.texte}`} /> sur <Compte n={x.n} href={adresse(reponses, { ...ici, etat: 'valide' })} quoi={c.prompt.texte} /></small>
                            {x.soufflee && <small>dans le prompt</small>}
                          </div></td>
                        );
                      })}
                      <td className="num ecart" data-nom="Écart">{c.ecart ? c.ecart.face.length ? <><Evolution e={c.ecart} peu={c.cases[0]!.n < MIN_NET} /><small className="sous">face à {enListe(c.ecart.face.map((id) => noms.get(id)!))}</small></> : <small>aucun concurrent cité</small> : '\u2013'}</td>
                      <td className="num sans" data-nom="Concurrent sans vous">{c.sansVous === null ? '\u2013' : <><Compte n={c.sansVous} href={adresse(reponses, { ...ici, etat: 'sans-vous' })} quoi={`un concurrent nommé sans vous, ${c.prompt.texte}`} /> sur <Compte n={c.cases[0]!.n} href={adresse(reponses, { ...ici, etat: 'valide' })} quoi={c.prompt.texte} /></>}</td>
                    </tr>
                  );
                })}</tbody>
              </table></div>
              {!tout && <p style={{ marginTop: 14 }}><Lien className="btn" scroll={false} href={ici({ prompts: 'tous' })}>Afficher les {nb(croise.length)} prompts</Lien></p>}
            </Zone>
          )}
        </>
      )}
      <div id="suivis">
        <Zone titre="Concurrents suivis" note="Changer un nom ou un site recalcule tout l'historique, sans nouvel appel aux moteurs.">
          {!concurrents.length && <p className="doux" style={{ marginBottom: 16 }}>Aucun concurrent. Sans eux, la part de voix et la position ne disent rien.</p>}
          <ul className="pile" style={{ gap: 0 }}>
            {concurrents.map((c) => (
              <li key={c.id} style={{ borderBottom: '1px solid var(--trait)', padding: '6px 0' }}>
                <details><summary>{c.nom}</summary>
                  <Formulaire action={enregistrerConcurrentAction}><Champs projet={projet.id} m={c} /></Formulaire>
                  <Formulaire action={supprimerConcurrentAction} confirmer={`Ne plus suivre ${c.nom} ? Les parts de voix seront recalculées sans cette marque.`}>
                    <input type="hidden" name="projet" value={projet.id} /><input type="hidden" name="marque" value={c.id} /><Envoyer className="btn nu">Ne plus suivre {c.nom}</Envoyer>
                  </Formulaire>
                </details>
              </li>
            ))}
          </ul>
          <h3 style={{ margin: '24px 0 12px' }}>Ajouter des concurrents</h3>
          <AjoutConcurrents projet={projet.id} deja={v.marques.flatMap((x) => [x.domaine, x.nom.toLowerCase()]).filter(Boolean)} />
        </Zone>
      </div>
    </>
  );
}
