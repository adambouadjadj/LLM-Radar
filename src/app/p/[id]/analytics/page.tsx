import type { Metadata } from 'next';
import { NOM_TYPE } from '@/base/types';
import { adresse, lireJours, lireMoteur } from '@/composants/adresse';
import { Compte, Evolution, Filtres, Lien, Tete, Vide, Zone } from '@/composants/base';
import { bornesPct, jourLong, nb, pct, pluriel, typo } from '@/composants/format';
import { calendrier } from '@/composants/jours';
import { Courbe } from '@/composants/graphiques';
import { bareme, CaseNote, nomPlace } from '@/composants/notation';
import { projetDe, type PropsPage } from '@/composants/projet';
import { BAREME, MIN_PAR_PERIODE, pointsDe } from '@/kpi/calcul';
import { comparerPeriodes } from '@/kpi/ecarts';
import { vue } from '@/kpi/vue';
import { CATALOGUE } from '@/moteurs/catalogue';

export const metadata: Metadata = { title: 'Analytics' };

export default async function Analytics({ params, searchParams }: PropsPage) {
  const projet = await projetDe(params);
  const sp = await searchParams;
  const v = vue(projet.id, lireJours(sp));
  const moteur = v.moteurs.find((m) => m.moteur === lireMoteur(sp))?.moteur;
  const ms = v.moteurs.filter((m) => !moteur || m.moteur === moteur);
  const reponses = `${projet.chemin}/reponses`;
  const nom = (m: (typeof ms)[number]) => CATALOGUE[m.moteur].nom;
  const jours = calendrier(v.bornes.du, v.bornes.au).reverse();
  const parJour = ms.map((m) => ({
    moteur: m.moteur,
    taux: new Map(m.serie.map((s) => [s.jour, s.presence])),
    erreurs: new Set(v.erreurs.filter((l) => l.moteur === m.moteur).map((l) => l.jour)),
    reponses: new Set(v.lignes.filter((l) => l.moteur === m.moteur).map((l) => l.jour)),
  }));
  const garde = (l: typeof v.lignes) => l.filter((x) => ms.some((m) => m.moteur === x.moteur));
  const bouge = comparerPeriodes(garde(v.avant), garde(v.lignes), v.cible.id);
  const textes = new Map(v.prompts.map((p) => [p.prompt.id, typo(p.prompt.texte)]));
  const hasard = bouge.comparaisons < 20 ? "moins d'un" : `jusqu'à ${Math.ceil(bouge.comparaisons * 0.05)}`;
  const tete = <Tete titre="Analytics">La présence se lit moteur par moteur. Ils ne travaillent pas dans les mêmes conditions, les additionner n&apos;aurait pas de sens.</Tete>;
  if (v.vide) return <>{tete}<Vide titre="Rien à analyser pour l'instant"><p>Il faut au moins une mesure pour tracer une courbe, et deux pour voir une évolution.</p><Lien className="btn" href={`${projet.chemin}/moniteurs`}>Lancer une mesure</Lien></Vide></>;
  return (
    <>
      {tete}
      <Filtres chemin={`${projet.chemin}/analytics`} jours={v.jours} moteur={moteur} moteurs={v.moteurs.map((m) => m.moteur)} />
      <div className="cols" style={{ '--n': ms.length } as React.CSSProperties}>
        {ms.map((m) => (
          <section key={m.moteur}><div className="entete"><h2>{nom(m)}</h2><p>présence en %, intervalle à 95 %</p></div>
            <Courbe points={m.serie} du={v.bornes.du} au={v.bornes.au} h={220} titre={`Présence de ${v.cible.nom} chez ${nom(m)}`} vers={adresse(reponses, { jours: v.jours, moteur: m.moteur, base: 'organique' })} /></section>
        ))}
      </div>
      <Zone titre="Ce qui a bougé" note={!bouge.comparaisons && !bouge.tropPeu ? `Rien à comparer : aucun prompt n'a de réponse du même modèle sur ces ${v.jours} jours et sur les ${v.jours} d'avant.`
        : !bouge.comparaisons ? `Trop peu de réponses pour conclure sur ces ${v.jours} jours, comparés aux ${v.jours} d'avant. Il en faut au moins ${MIN_PAR_PERIODE} par prompt, par modèle et par période.`
        : !bouge.nets.length ? `Aucun écart net sur ${pluriel(bouge.comparaisons, 'comparaison')} avec les ${v.jours} jours d'avant. ${bouge.tropPeu ? `${pluriel(bouge.tropPeu, 'autre comparaison')} avec trop peu de réponses.` : ''}`
        : `Votre présence sur ${v.jours} jours, contre les ${v.jours} d'avant. ${pluriel(bouge.nets.length, 'écart net')} sur ${pluriel(bouge.comparaisons, 'comparaison')} d'un même prompt sur un même modèle, le reste tient dans la marge. ${bouge.tropPeu ? `${pluriel(bouge.tropPeu, 'autre')} sans assez de réponses. ` : ''}Le hasard seul en produit ${hasard} en moyenne si les réponses sont indépendantes, davantage si votre présence varie d'un jour à l'autre.`}>
        {bouge.nets.length > 0 && <div className="scroll" role="group" aria-label="Ce qui a bougé" tabIndex={0}><table className="sources">
          <thead><tr><th>Prompt</th><th className="num">Avant</th><th>De 0 à 100 %</th><th className="num">Maintenant</th><th className="num">Écart</th></tr></thead>
          <tbody>{bouge.nets.map((b) => {
            const ici = { jours: v.jours, moteur: b.moteur, modele: b.modele, prompt: b.prompt_id };
            const texte = textes.get(b.prompt_id)!;
            const x = (t: number) => `${t * 100}%`;
            return (
              <tr key={`${b.prompt_id}|${b.moteur}|${b.modele}`}>
                <td className="source">{texte}<small>{CATALOGUE[b.moteur].nom}, <span className="code">{b.modele}</span></small></td>
                <td className="num" data-nom="Avant">{pct(b.avant.taux)}<small className="sous">{nb(b.avant.oui)} sur {nb(b.avant.n)}</small></td>
                <td className="barre"><svg className="trajet" width="100%" height="16" aria-hidden="true">
                  <line x1="0" x2="100%" y1="8" y2="8" stroke="var(--trait)" /><line x1={x(b.avant.taux)} x2={x(b.apres.taux)} y1="8" y2="8" stroke="var(--signal)" strokeWidth="3" />
                  <circle cx={x(b.avant.taux)} cy="8" r="4" fill="var(--surface)" stroke="var(--encre-3)" strokeWidth="1.5" /><circle cx={x(b.apres.taux)} cy="8" r="5" fill="var(--signal)" stroke="var(--surface)" strokeWidth="2" />
                </svg></td>
                <td className="num" data-nom="Maintenant"><b>{pct(b.apres.taux)}</b><small className="sous"><Compte n={b.apres.oui} href={adresse(reponses, { ...ici, etat: 'citee' })} quoi={`vous nommé, ${texte}`} /> sur <Compte n={b.apres.n} href={adresse(reponses, { ...ici, etat: 'valide' })} quoi={texte} /></small></td>
                <td className="num" data-nom="Écart"><Evolution e={b.ecart} /></td>
              </tr>
            );
          })}</tbody>
        </table></div>}
      </Zone>
      <Zone titre="Par type de prompt" note="Plus la case est soutenue, plus la marque est présente.">
        <div className="scroll" role="group" aria-label="Présence par type de prompt" tabIndex={0}><table className="matrice" style={{ minWidth: 180 + ms.length * 170 }}>
          <thead><tr><th><span className="vh">Type</span></th>{ms.map((m) => <th key={m.moteur} scope="col">{nom(m)}</th>)}</tr></thead>
          <tbody>{(['info', 'transac', 'concurrent'] as const).map((type) => (
            <tr key={type}><th scope="row">{NOM_TYPE[type]}</th>{ms.map((m) => {
              const p = m.parType.find((x) => x.type === type)!.presence;
              return <td key={m.moteur}>{p ? <Lien className="case" href={adresse(reponses, { jours: v.jours, moteur: m.moteur, base: 'organique', type })}
                style={{ background: `color-mix(in oklab, var(--signal) ${Math.min(Math.round(p.taux * 78), 44)}%, var(--surface))` }}><b>{pct(p.taux)}</b><small>{bornesPct(p).join(' à ')}, {p.n} rép.</small></Lien> : <span className="case pale">aucune réponse</span>}</td>;
            })}</tr>
          ))}</tbody>
        </table></div>
      </Zone>
      <Zone titre="À quel rang la marque apparaît" note={`Nombre de réponses selon l'ordre d'apparition parmi les marques suivies, sur les questions qui ne vous nomment pas. La note en est la moyenne, quand vous êtes nommé. Barème : ${bareme()}.`}>
        <div className="scroll" role="group" aria-label="Rang de la marque" tabIndex={0}><table className="egal" style={{ minWidth: 760 }}>
          <thead><tr><th>Moteur</th>{[...BAREME.map((_, i) => [nomPlace(i), `${pointsDe(i + 1)} points`]), ['Absente'], ['Réponses'], ['Note']].map(([t, s]) => <th key={t} className="num">{t}{s && <small className="sous">{s}</small>}</th>)}</tr></thead>
          <tbody>{ms.map((m) => {
            const lien = (n: number, f: Record<string, string | number>) => <td className="num" key={JSON.stringify(f)}>{n ? <Lien href={adresse(reponses, { jours: v.jours, moteur: m.moteur, base: 'organique', ...f })}>{n}</Lien> : 0}</td>;
            return <tr key={m.moteur}><td><b>{nom(m)}</b></td>{m.rangs.places.map((n, i) => lien(n, { rang: i + 1 }))}{lien(m.rangs.absente, { etat: 'absente' })}{lien(m.presence?.n ?? 0, {})}<td className="num">{m.presence ? <CaseNote x={m.marques.find((x) => x.marque.cible)!} reponses={reponses} ici={{ jours: v.jours, moteur: m.moteur }} /> : '\u2013'}</td></tr>;
          })}</tbody>
        </table></div>
      </Zone>
      <Zone id="jours" titre="Valeurs par jour" note={typo("Chaque taux est suivi de son intervalle à 95 %. À 0 %, aucune des réponses retenues ne vous nomme. « Sans mesure » indique une journée sans données, même si rien n’était prévu.")}>
        <div className="scroll" role="group" aria-label="Valeurs par jour" tabIndex={0}><table>
          <thead><tr><th>Jour</th>{ms.map((m) => <th key={m.moteur} scope="col" className="num">{nom(m)}</th>)}</tr></thead>
          <tbody>{jours.map((j) => <tr key={j}><td>{jourLong(j)}</td>{parJour.map((m) => {
            const p = m.taux.get(j);
            return p ? <td key={m.moteur} className="num"><Lien href={adresse(reponses, { jours: v.jours, moteur: m.moteur, base: 'organique', jour: j, etat: 'valide' })}><b>{pct(p.taux)}</b></Lien><br /><small className="doux">{bornesPct(p).join(' à ')}</small></td>
              : <td key={m.moteur} className="num pale">{m.reponses.has(j) ? 'Hors base de calcul' : m.erreurs.has(j) ? 'En erreur' : 'Sans mesure'}</td>;
          })}</tr>)}</tbody>
        </table></div>
      </Zone>
      <Zone titre="Ce que ces chiffres ne disent pas">
        <ul className="doux" style={{ maxWidth: '80ch', display: 'grid', gap: 6 }}>
          <li>L&apos;intervalle vaut pour les prompts suivis, pas pour toutes les questions qu&apos;un client pourrait poser.</li>
          <li>Pour ces prompts, il est plutôt trop large que trop étroit. Répéter le resserre, mais n&apos;apprend rien sur les questions non suivies : pour cela, ajoutez des prompts variés.</li>
          <li>Une réponse d&apos;API n&apos;est pas la réponse exacte de l&apos;application grand public (ChatGPT, Perplexity, Gemini).</li>
          <li>Une marque que vous n&apos;avez pas saisie n&apos;est pas détectée.</li>
        </ul>
      </Zone>
    </>
  );
}
