'use client';
import { useState, useTransition } from 'react';
import { creerProjetAction, lireSiteAction } from '@/actions';
import type { Fiche } from '@/generation/assistant';
import { Zone } from './base';
import { Etapes } from './etapes';
import { ChampsFiche } from './fiche';
import { Envoyer, Formulaire } from './formulaire';

export function Creation({ assistant }: { assistant: string | null }) {
  const [fiche, setFiche] = useState<Partial<Fiche> & { url: string } | null>(null);
  const [message, setMessage] = useState<{ texte: string; erreur: boolean } | null>(null);
  const [adresse, setAdresse] = useState('');
  const [avecIA, setAvecIA] = useState(true);
  const [occupe, demarrer] = useTransition();

  const lire = () => demarrer(async () => {
    const r = await lireSiteAction(adresse, avecIA && assistant !== null);
    if (r.fiche) { setFiche({ ...r.fiche, url: r.url ?? adresse }); setMessage(r.avis ? { texte: r.avis, erreur: true } : null); }
    else setMessage({ texte: r.erreur ?? 'Lecture impossible.', erreur: true });
  });

  if (!fiche) return (
    <>
      <Etapes ici={0} />
      <Zone>
        <form className="pile" style={{ maxWidth: 640 }} onSubmit={(e) => { e.preventDefault(); lire(); }}>
          <label className="champ">Adresse du site<small>On lit la page d&apos;accueil pour préremplir la fiche. Vous corrigez ensuite.</small>
            <input name="adresse" required maxLength={300} autoComplete="url" inputMode="url" placeholder="exemple.fr" value={adresse} onChange={(e) => setAdresse(e.target.value)} style={{ minHeight: 52, fontSize: '1.25rem' }} /></label>
          {assistant ? <label className="choix"><input type="checkbox" checked={avecIA} onChange={(e) => setAvecIA(e.target.checked)} />Compléter avec {assistant} : offre, points forts, concurrents, persona. Un appel facturé sur votre clé.</label>
            : <p className="aide">Avec une clé API, un assistant remplit aussi l&apos;offre, les concurrents et un persona. <a href="/reglages">Ajouter une clé</a></p>}
          <div className="outils">
            <button className={message?.erreur ? 'btn' : 'btn fort'} disabled={occupe}>{occupe ? 'Lecture...' : 'Lire le site'}</button>
            <button type="button" className={message?.erreur ? 'btn fort' : 'btn nu'} disabled={occupe} onClick={() => { setMessage(null); setFiche({ url: adresse }); }}>{message?.erreur ? 'Continuer à la main' : 'Remplir à la main'}</button>
          </div>
          <p role="status" className={`message ${message?.erreur ? 'err' : ''}`}>{message?.texte}</p>
          {message?.erreur && <p>Vous pouvez continuer sans cette lecture : l&apos;adresse est gardée, il reste la fiche à remplir. Le suivi marchera pareil.</p>}
        </form>
      </Zone>
    </>
  );
  return (
    <>
      <Etapes ici={1} />
      <Zone>
        <Formulaire action={creerProjetAction}>
          {message && <p role="status" className="message err" style={{ marginBottom: 16 }}>{message.texte}</p>}
          <div className="duo">
            <div className="pile"><h2>Votre marque</h2><ChampsFiche v={fiche} /></div>
            <div className="pile">
              <div><h2>Concurrents à suivre</h2><p className="aide">Ils servent à calculer la part de voix et la position.</p></div>
              <label className="champ">Un par ligne<small>Nom, puis un point-virgule et le site si vous le connaissez : Exemple ; exemple.fr</small>
                <textarea name="concurrents" style={{ minHeight: 130 }} defaultValue={fiche.concurrents?.map((c) => (c.domaine ? `${c.nom} ; ${c.domaine}` : c.nom)).join('\n')} /></label>
              <div><h2>Un client type</h2><p className="aide">Facultatif. Il aide à écrire des questions réalistes.</p></div>
              <div className="ligne-form">
                <label className="champ" style={{ flexGrow: 3 }}>Nom<input name="persona_nom" maxLength={100} defaultValue={fiche.persona?.nom} /></label>
                <label className="champ">Âge<input name="persona_age" maxLength={50} defaultValue={fiche.persona?.age} /></label>
              </div>
              <label className="champ">Profil<textarea name="persona_profil" maxLength={1000} defaultValue={fiche.persona?.profil} /></label>
              <label className="champ">Ce que cette personne cherche<textarea name="persona_objectifs" maxLength={1000} defaultValue={fiche.persona?.objectifs} /></label>
            </div>
          </div>
          <div className="outils" style={{ marginTop: 24 }}>
            <button type="button" className="btn" onClick={() => setFiche(null)}>Changer de site</button>
            <Envoyer>Continuer vers les prompts</Envoyer>
          </div>
        </Formulaire>
      </Zone>
    </>
  );
}
