import type { Metadata } from 'next';
import { NOM_TYPE } from '@/base/types';
import { adresse, lireEntier, lireFiltre, lireJours, lirePage } from '@/composants/adresse';
import { Lien, Seg, Tete, Vide, Filtres } from '@/composants/base';
import { Fiche, verdict } from '@/composants/fiche-reponse';
import { jourCourt, jourLong, NOMS_CAS, pluriel, rang, typo } from '@/composants/format';
import { projetDe, type PropsPage } from '@/composants/projet';
import { ChoixPrompt, Liste } from '@/composants/reponses';
import { ERREUR, Picto } from '@/composants/signes';
import { lireReponse } from '@/execution/lecture';
import { chercher } from '@/kpi/chercher';
import { vue, vueMesure } from '@/kpi/vue';
import { CATALOGUE } from '@/moteurs/catalogue';

export const metadata: Metadata = { title: 'Réponses' };
const PAR_PAGE = 100;
const USAGE = { citee: 'citée en source', consultee: 'consultée sans être citée', '': 'citée ou consultée' };
const court = (t: string) => (t.length > 80 ? `${t.slice(0, 79)}…` : t);

export default async function Reponses({ params, searchParams }: PropsPage) {
  const projet = await projetDe(params);
  const sp = await searchParams;
  const f = lireFiltre(sp);
  const v = f.lancement ? vueMesure(projet.id, f.lancement) : vue(projet.id, lireJours(sp));
  const chemin = `${projet.chemin}/reponses`;
  const trouvees = chercher(v, f);
  const choisie = trouvees.findIndex((x) => x.id === lireEntier(sp, 'r'));
  const pages = Math.max(1, Math.ceil(trouvees.length / PAR_PAGE));
  const page = Math.min(pages, sp.page ? lirePage(sp) : Math.floor(Math.max(0, choisie) / PAR_PAGE) + 1);
  const montrees = trouvees.slice((page - 1) * PAR_PAGE, page * PAR_PAGE);
  const lue = montrees.find((x) => x.id === trouvees[choisie]?.id) ?? montrees[0];
  const detail = lue && lireReponse(projet.id, lue.id);

  const etat = { jours: lireJours(sp), ...f };
  const textes = new Map(v.prompts.map((p) => [p.prompt.id, typo(p.prompt.texte)]));
  const autre = f.marque && f.marque !== v.cible.id ? v.marques.find((m) => m.id === f.marque)?.nom : undefined;
  // Filtres venus d'un chiffre cliqué ailleurs : dits en clair, retirables d'un clic.
  const plus = [
    f.etat === 'valide' && 'Hors appels en erreur',
    f.base === 'organique' && `Hors prompts qui nomment ${autre ?? 'votre marque'}`,
    f.etat === 'ensemble' ? `Vous et ${autre} nommés` : f.etat === 'devant-vous' ? `${autre} nommé avant vous` : autre && `Marque : ${autre}`, f.modele && `Modèle : ${court(f.modele)}`, f.type && `Type : ${NOM_TYPE[f.type].toLowerCase()}`, f.lancement && 'Une seule mesure', f.jour && `Le ${jourCourt(f.jour)}`,
    f.lancement && jourLong(v.bornes.au), f.etat === 'sans-vous' && 'Un concurrent nommé, pas vous', f.web && 'Avec recherche web',
    f.site && `Source ${USAGE[f.usage ?? '']} : ${f.site}`, f.url && `Page ${USAGE[f.usage ?? '']} : ${court(f.url)}`, f.requete && `Recherche : ${court(f.requete)}`,
    f.cas && `Cas : ${NOMS_CAS[f.cas].toLowerCase()}`, f.rang && `Apparition : ${f.rang === 4 ? '4e ou après' : rang(f.rang)}`,
  ].filter(Boolean).join(', ');
  const base = new URLSearchParams(Object.entries(etat).filter(([k, x]) => x !== undefined && k !== 'prompt').map(([k, x]) => [k, String(x)])).toString();

  return (
    <>
      <Tete titre="Réponses" outils={<span className="pale clavier">Flèches haut et bas pour passer de l&apos;une à l&apos;autre</span>}>
        {pluriel(trouvees.length, 'réponse')}. Le texte est celui renvoyé par le moteur, enregistré avant toute analyse.
      </Tete>
      <Filtres chemin={chemin} jours={etat.jours} moteur={f.moteur} moteurs={v.moteurs.map((m) => m.moteur)} params={{ ...f, moteur: undefined }}>
        <Seg nom="Résultat" valeur={f.etat ?? ''} options={[['', 'Toutes'], ['citee', 'Citée'], ['absente', 'Absente'], ['erreur', 'Erreur']]} vers={(x) => adresse(chemin, { ...etat, etat: x })} />
        <ChoixPrompt prompts={v.prompts.map(({ prompt }) => ({ id: prompt.id, texte: prompt.texte }))} valeur={f.prompt} base={base} />
        {plus && <Lien className="btn nu" replace href={adresse(chemin, { jours: etat.jours, moteur: f.moteur, etat: autre || !['citee', 'absente', 'erreur'].includes(f.etat ?? '') ? undefined : f.etat, prompt: f.prompt })}>{plus}. Retirer</Lien>}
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
