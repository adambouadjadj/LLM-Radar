import type { Metadata } from 'next';
import { enregistrerConcurrentAction, supprimerConcurrentAction } from '@/actions';
import type { Marque } from '@/base/types';
import { adresse, lireEntier, lireJours, lireMoteur } from '@/composants/adresse';
import { Filtres, Lien, Seg, Tete, Zone } from '@/composants/base';
import { dec, nb, pct, pluriel } from '@/composants/format';
import { Envoyer, Formulaire } from '@/composants/formulaire';
import { FaceAuxAutres, type MesureMarque } from '@/composants/graphiques';
import { projetDe, type PropsPage } from '@/composants/projet';
import { Intervalle } from '@/composants/signes';
import { neutres, organiques, presence } from '@/kpi/calcul';
import { vue } from '@/kpi/vue';
import { CATALOGUE } from '@/moteurs/catalogue';

export const metadata: Metadata = { title: 'Concurrents' };

const Champs = ({ projet, m }: { projet: number; m?: Marque }) => (
  <>
    <input type="hidden" name="projet" value={projet} />{m && <input type="hidden" name="marque" value={m.id} />}
    <div className="ligne-form">
      <label className="champ">Nom<input name="nom" required maxLength={100} defaultValue={m?.nom} /></label>
      <label className="champ">Site<input name="domaine" maxLength={300} defaultValue={m?.domaine} placeholder="exemple.fr" /></label>
      <label className="champ">Autres écritures<small>Une par ligne.</small><textarea name="alias" rows={2} style={{ minHeight: 60 }} defaultValue={m?.alias.join('\n')} /></label>
      <label className="choix"><input type="checkbox" name="sensible_casse" defaultChecked={m?.sensible_casse} />Respecter les majuscules</label>
      <Envoyer className="btn">{m ? 'Enregistrer' : 'Ajouter'}</Envoyer>
    </div>
  </>
);

const MESURES: [MesureMarque, string][] = [['presence', 'Présence'], ['part', 'Part de voix'], ['position', 'Position']];

export default async function Concurrents({ params, searchParams }: PropsPage) {
  const projet = await projetDe(params);
  const sp = await searchParams;
  const v = vue(projet.id, lireJours(sp));
  const m = v.moteurs.find((x) => x.moteur === lireMoteur(sp)) ?? v.moteurs[0];
  const reponses = `${projet.chemin}/reponses`;
  const concurrents = v.marques.filter((x) => !x.cible);
  const filtre = { jours: v.jours, moteur: m?.moteur, base: 'neutre' };

  const mesure = MESURES.find(([x]) => x === sp.mesure) ?? MESURES[0]!;
  // Par défaut, face au concurrent le plus cité.
  const contre = concurrents.find((c) => c.id === lireEntier(sp, 'contre'))?.id ?? m?.marques.find((x) => !x.marque.cible)?.marque_id;
  const ici = (x: Record<string, string | number | undefined>) => adresse(`${projet.chemin}/concurrents`, { jours: v.jours, moteur: m?.moteur, mesure: mesure[0], contre, ...x });
  const temps = m?.parJour;

  // Prompts neutres où un concurrent est plus souvent cité que la marque suivie.
  const trous = !m ? [] : v.prompts.flatMap(({ prompt, lignes }) => {
    const l = neutres(organiques(lignes.filter((x) => x.moteur === m.moteur)));
    const moi = presence(l, v.cible.id);
    const tete = concurrents.map((c) => ({ c, p: presence(l, c.id) })).filter((x) => x.p).sort((a, b) => b.p!.taux - a.p!.taux)[0];
    return moi && tete && tete.p!.taux > moi.taux ? [{ prompt, moi, tete: tete.c, sa: tete.p! }] : [];
  }).sort((a, b) => (b.sa.taux - b.moi.taux) - (a.sa.taux - a.moi.taux)).slice(0, 8);

  return (
    <>
      <Tete titre="Concurrents" outils={<a className="btn" href="#suivis">Gérer les concurrents</a>}>
        {m ? `Ce que ${CATALOGUE[m.moteur].nom} répond quand on ne lui souffle aucune des marques suivies.` : 'Les marques comparées à la vôtre dans chaque réponse.'}
      </Tete>
      {m && (
        <>
          <Filtres chemin={`${projet.chemin}/concurrents`} jours={v.jours} moteur={m.moteur} moteurs={v.moteurs.map((x) => x.moteur)} tous={false} params={{ mesure: typeof sp.mesure === 'string' ? sp.mesure : undefined, contre: lireEntier(sp, 'contre') }} />
          <Zone titre="Classement" note={`${pluriel(m.neutres, 'réponse')} à des prompts qui ne nomment aucune marque suivie. La présence y diffère donc de celle du dashboard.`}>
            <div className="scroll"><table style={{ minWidth: 720 }}>
              <thead><tr><th>Marque</th><th className="num">Présence</th><th>Intervalle à 95 %, de 0 à 100</th><th className="num">Part de voix</th><th className="num">Position</th><th className="num">Devant vous</th></tr></thead>
              <tbody>{m.marques.map((x) => (
                <tr key={x.marque_id} className={x.marque.cible ? 'moi' : undefined}>
                  <td>{x.marque.nom}{x.marque.cible && ' (vous)'}</td>
                  <td className="num">{x.presence ? <Lien href={adresse(reponses, { ...filtre, etat: 'citee', marque: x.marque_id })}>{pct(x.presence.taux)}</Lien> : '\u2013'}</td>
                  <td><Intervalle t={x.presence} moi={x.marque.cible} l={240} /></td>
                  <td className="num">{x.part === null ? '\u2013' : pct(x.part)}</td>
                  <td className="num">{x.position === null ? '\u2013' : dec(x.position)}</td>
                  <td className="num">{x.marque.cible ? '' : x.duel.n ? `${nb(x.duel.devant)} fois sur ${nb(x.duel.n)}` : 'jamais ensemble'}</td>
                </tr>
              ))}</tbody>
            </table></div>
          </Zone>
          {temps && temps.points.length > 0 && concurrents.length > 0 && (
            <Zone titre="Évolution face aux autres" note={[
              'Chaque point porte sur un seul jour : regardez la tendance, pas un saut isolé.',
              `Calculé sur ${pluriel(temps.prompts, 'prompt')}, à poids égal.`,
              temps.points.some((p) => p.prompts < temps.prompts) && 'Un prompt sans réponse un jour y prend sa moyenne des autres jours : le compte est dans les valeurs.',
              temps.ecartes > 0 && `${pluriel(temps.ecartes, 'jour')} ${temps.ecartes > 1 ? 'écartés' : 'écarté'} : trop peu de ces prompts, ou un autre modèle.`,
            ].filter(Boolean).join(' ')}>
              <div className="outils" style={{ marginBottom: 14 }}>
                <Seg nom="Mesure" valeur={mesure[0]} options={MESURES} vers={(x) => ici({ mesure: x })} />
                <Seg nom="Comparer à" valeur={String(contre)} options={concurrents.map((c) => [String(c.id), c.nom])} vers={(x) => ici({ contre: x })} />
              </div>
              <FaceAuxAutres points={temps.points} prompts={temps.prompts} marques={v.marques.map((x) => ({ id: x.id, nom: x.nom, cible: Boolean(x.cible) }))} mesure={mesure[0]} nom={mesure[1]} contre={contre} />
            </Zone>
          )}
          {trous.length > 0 && (
            <Zone titre="Là où un concurrent vous devance" note="Prompts où une marque suivie est plus souvent citée que vous, du plus grand écart au plus petit. Sur peu de réponses, l'écart peut venir du hasard.">
              <div className="scroll"><table style={{ minWidth: 640 }}>
                <thead><tr><th>Prompt</th><th>En tête</th><th className="num">Sa présence</th><th className="num">La vôtre</th><th className="num">Réponses sans vous</th></tr></thead>
                <tbody>{trous.map((t) => (
                  <tr key={t.prompt.id}><td>{t.prompt.texte}</td><td>{t.tete.nom}</td><td className="num">{pct(t.sa.taux)}</td><td className="num"><b>{pct(t.moi.taux)}</b></td>
                    <td className="num"><Lien href={adresse(reponses, { ...filtre, prompt: t.prompt.id, etat: 'absente' })}>{t.moi.n - t.moi.oui} sur {t.moi.n}</Lien></td></tr>
                ))}</tbody>
              </table></div>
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
          <h3 style={{ margin: '24px 0 12px' }}>Ajouter un concurrent</h3>
          <Formulaire action={enregistrerConcurrentAction} vider><Champs projet={projet.id} /></Formulaire>
        </Zone>
      </div>
    </>
  );
}
