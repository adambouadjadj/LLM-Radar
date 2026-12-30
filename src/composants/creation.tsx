'use client';
import { useActionState, useEffect, useRef, useState, useTransition, type ReactNode } from 'react';
import { creerProjetAction, lireSiteAction } from '@/actions';
import { domaineDe } from '@/analyse/domaines';
import type { Fiche } from '@/generation/assistant';
import { Zone } from './base';
import { Etapes, Suite } from './etapes';
import { ChampsFiche } from './fiche';
import { ChampsConcurrents } from './concurrents';
import { enListe, pluriel } from './format';
import { Envoyer } from './formulaire';

type Depart = Partial<Fiche> & { url: string };

// `children` : ce qui n'a de sens qu'avant de commencer, comme la démo.
export function Creation({ assistant, children }: { assistant: string | null; children: ReactNode }) {
  const [fiche, setFiche] = useState<Depart | null>(null);
  const [avis, setAvis] = useState('');
  const [erreur, setErreur] = useState('');
  const [adresse, setAdresse] = useState('');
  const [avecIA, setAvecIA] = useState(true);
  const [occupe, demarrer] = useTransition();

  const ouvrir = (f: Depart, texte = '') => { setErreur(''); setAvis(texte); setFiche(f); scrollTo(0, 0); };
  const lire = () => demarrer(async () => {
    const r = await lireSiteAction(adresse, avecIA && assistant !== null);
    if (r.fiche) ouvrir({ ...r.fiche, url: r.url ?? adresse }, r.avis);
    else setErreur(r.erreur ?? 'Lecture impossible.');
  });
  const aLaMain = () => ouvrir({ url: adresse });

  if (fiche) return <FicheMarque fiche={fiche} avis={avis} aide={avecIA ? assistant : null} retour={() => setFiche(null)} />;
  const pret = adresse.trim() !== '';
  return (
    <>
      <Etapes ici={0} />
      <form onSubmit={(e) => { e.preventDefault(); lire(); }}>
        <Zone>
          <div className="pile" style={{ maxWidth: 640 }}>
            <label className="champ">Adresse du site<small>On lit la page d&apos;accueil pour préremplir la fiche. Vous corrigez ensuite.</small>
              <input name="adresse" required maxLength={300} autoComplete="url" inputMode="url" placeholder="exemple.fr" value={adresse} onChange={(e) => { setAdresse(e.target.value); setErreur(''); }} style={{ minHeight: 52, fontSize: '1.25rem' }} /></label>
            {assistant ? <label className="choix"><input type="checkbox" checked={avecIA} onChange={(e) => setAvecIA(e.target.checked)} />Compléter avec {assistant} : offre, points forts, concurrents, persona. Un appel facturé sur votre clé.</label>
              : <p className="aide">Avec une clé API, un assistant remplit aussi l&apos;offre, les concurrents et un persona. <a href="/reglages?retour=nouveau">Ajouter une clé</a></p>}
            <div className="outils">
              {erreur ? <button className="btn" disabled={occupe}>Réessayer</button>
                : <button type="button" className="btn nu" disabled={occupe} onClick={aLaMain}>Remplir à la main</button>}
            </div>
          </div>
        </Zone>
        <Suite etape={1} alerte={!pret || Boolean(erreur)}
          bouton={erreur ? <button type="button" className="btn fort geant" disabled={occupe} onClick={aLaMain}>Continuer à la main</button>
            : <button className={`btn geant ${pret ? 'fort' : ''}`} disabled={occupe} aria-describedby="suite-etat">{occupe ? 'Lecture du site...' : 'Lire le site et continuer'}</button>}>
          {occupe ? `On lit la page d'accueil${avecIA && assistant ? `, puis ${assistant} complète la fiche` : ''}. L'étape 2 s'ouvre toute seule.`
            : erreur ? `${erreur} Vous pouvez continuer sans cette lecture : l'adresse est gardée, il reste la fiche à remplir.`
              : pret ? "Prêt. On lit la page, puis vous vérifiez la fiche." : "Il manque l'adresse de votre site."}
        </Suite>
      </form>
      {children}
    </>
  );
}

// Champs que la lecture du site peut remplir, et ce que chacun apporte quand il reste vide.
const CHAMPS = [
  ['nom', 'nom', ''], ['alias', 'autres écritures du nom', 'sans elles, des mentions peuvent être manquées'], ['offre', 'ce que vous vendez', 'sert à écrire vos questions'],
  ['description_courte', 'description courte', ''], ['description_longue', 'description détaillée', ''], ['points_forts', 'points forts', ''], ['persona_nom', 'client type', ''],
] as const;

const majuscule = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
// Ce que la page a donné, ce qui manque encore. Se met à jour pendant la saisie, chaque manque mène à son champ.
function Bilan({ site, aide, trouves, remplis, proposes, suivis }: { site: string; aide: string | null; trouves: string[]; remplis: string[]; proposes: number; suivis: number }) {
  const lus = [...CHAMPS.filter(([k]) => trouves.includes(k)).map(([, nom]) => nom), ...(proposes ? [pluriel(proposes, 'concurrent')] : [])];
  const vides = CHAMPS.filter(([k]) => !remplis.includes(k));
  const utiles = [...vides.filter(([k, , role]) => role || k === 'nom'), ...(suivis ? [] : [['concurrents', 'concurrents', 'sans eux, pas de part de voix'] as const])];
  const autres = vides.filter(([k, , role]) => !role && k !== 'nom');
  const aller = (k: string) => { const c = document.querySelector<HTMLElement>(k === 'concurrents' ? '.concurrents textarea' : `[name=${k}]`); c?.scrollIntoView({ block: 'center' }); c?.focus({ preventScroll: true }); };
  const lien = ([k, nom, role]: readonly [string, string, string]) => <li key={k}><button type="button" className="lien" onClick={() => aller(k)}>{majuscule(nom)}</button>{role && `, ${role}`}</li>;
  return (
    <div className="lu-site">
      {site && <div><h2>Trouvé sur {site}</h2><p>{lus.length ? <>{majuscule(enListe(lus))}. Relisez avant de continuer.</> : 'Rien d\'exploitable sur la page.'}</p>{aide && <p className="aide">{aide} a complété à partir de la page : ses propositions sont à vérifier.</p>}</div>}
      <div><h2>À compléter</h2>{utiles.length ? <ul>{utiles.map(lien)}</ul> : <p>L&apos;essentiel est rempli.</p>}</div>
      {autres.length > 0 && <div><h2>Facultatif</h2><ul>{autres.map(lien)}</ul></div>}
    </div>
  );
}

type Saisie = { nom: string; url: string; pays: string; alias: string };

function FicheMarque({ fiche, avis, aide, retour }: { fiche: Depart; avis: string; aide: string | null; retour: () => void }) {
  const [etat, envoyer] = useActionState(creerProjetAction, null);
  const trouves = CHAMPS.filter(([k]) => (k === 'persona_nom' ? fiche.persona?.nom : fiche[k]?.length)).map(([k]) => k);
  const [saisie, setSaisie] = useState<Saisie>({ nom: fiche.nom ?? '', url: fiche.url, pays: 'FR', alias: fiche.alias?.join('\n') ?? '' });
  const [remplis, setRemplis] = useState<string[]>(trouves);
  const [suivis, setSuivis] = useState(fiche.concurrents?.length ?? 0);
  const [vu, setVu] = useState<typeof etat>(null);
  const ref = useRef<HTMLFormElement>(null);
  // Le bouton de l'étape 1 a disparu : la lecture reprend au titre de l'étape 2, au clavier aussi.
  const titre = useRef<HTMLHeadingElement>(null);
  useEffect(() => titre.current?.focus({ preventScroll: true }), []);
  const erreur = etat !== vu ? etat?.erreur : undefined;
  const manque = [!saisie.nom.trim() && 'le nom', !saisie.url.trim() && 'le site', !/^[a-z]{2}$/i.test(saisie.pays) && 'le pays en deux lettres'].filter((x) => x !== false);
  return (
    <>
      <Etapes ici={1} />
      {/* React vide les champs après un envoi refusé : on l'en empêche. */}
      <form ref={ref} action={envoyer} onReset={(e) => e.preventDefault()} onInput={(e) => {
        const f = new FormData(e.currentTarget);
        const lu = (k: keyof Saisie) => String(f.get(k) ?? '');
        setSaisie({ nom: lu('nom'), url: lu('url'), pays: lu('pays'), alias: lu('alias') });
        setRemplis(CHAMPS.filter(([k]) => String(f.get(k) ?? '').trim()).map(([k]) => k));
        setVu(etat);
      }}>
        <Zone>
          {avis && <p role="status" className="message err" style={{ marginBottom: 16 }}>{avis}</p>}
          <Bilan site={fiche.nom === undefined ? '' : domaineDe(fiche.url)} aide={aide} trouves={trouves} remplis={remplis} proposes={fiche.concurrents?.length ?? 0} suivis={suivis} />
          <div className="duo">
            <div className="pile"><h2 ref={titre} tabIndex={-1}>Votre marque</h2><ChampsFiche v={fiche} guide /></div>
            <div className="pile">
              <div><h2>Concurrents à suivre</h2><p className="aide">Ils servent à calculer la part de voix et la position.</p></div>
              <ChampsConcurrents depart={fiche.concurrents} change={setSuivis} />
              <div><h2>Un client type</h2><p className="aide">Facultatif. Il aide à écrire des questions réalistes.</p></div>
              <div className="ligne-form">
                <label className="champ" style={{ flexGrow: 3 }}>Nom<input name="persona_nom" maxLength={100} defaultValue={fiche.persona?.nom} /></label>
                <label className="champ">Âge<input name="persona_age" maxLength={50} defaultValue={fiche.persona?.age} /></label>
              </div>
              <label className="champ">Profil<textarea name="persona_profil" maxLength={1000} defaultValue={fiche.persona?.profil} /></label>
              <label className="champ">Ce que cette personne cherche<textarea name="persona_objectifs" maxLength={1000} defaultValue={fiche.persona?.objectifs} /></label>
            </div>
          </div>
          <button type="button" className="btn nu" style={{ marginTop: 24 }} onClick={retour}>Changer de site</button>
        </Zone>
        <Suite etape={2} alerte={manque.length > 0 || Boolean(erreur)} bouton={<Envoyer className={`btn geant ${manque.length ? '' : 'fort'}`} attente="Enregistrement">Enregistrer et passer aux prompts</Envoyer>}>
          {erreur ?? (manque.length ? `Il manque ${enListe(manque)}.`
            : saisie.alias.trim() ? "Prêt. Relisez les écritures du nom : ce sont elles qu'on cherche dans les réponses."
              : <>Vous pouvez continuer, mais aucune autre écriture du nom n&apos;est saisie. <button type="button" className="lien" onClick={() => ref.current?.querySelector<HTMLElement>('[name=alias]')?.focus()}>En ajouter une</button></>)}
        </Suite>
      </form>
    </>
  );
}
