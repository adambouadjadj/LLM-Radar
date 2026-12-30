'use client';
// Ajout de concurrents par leur site : la page est lue pour préremplir le nom et ses autres écritures, puis on corrige.
import { useActionState, useRef, useState, useTransition } from 'react';
import { ajouterConcurrentsAction, lireConcurrentsAction } from '@/actions';
import { domaineDe } from '@/analyse/domaines';
import { pluriel } from './format';
import { Envoyer, Message } from './formulaire';
import { lireSaisie, MAX_CONCURRENTS, type Concurrent } from './saisie';

type Rangee = Concurrent & { cle: number; ecritures: string; note: string; alerte?: boolean; lecture?: boolean };
const enRangee = (c: Partial<Concurrent>, cle: number, note = ''): Rangee => ({ nom: '', domaine: '', alias: [], sensible_casse: false, ...c, cle, ecritures: c.alias?.join(', ') ?? '', note });

export function ChampsConcurrents({ depart = [], deja = [], change }: { depart?: { nom: string; domaine: string }[]; deja?: string[]; change?: (n: number) => void }) {
  const [rangees, setRangees] = useState<Rangee[]>(() => depart.map((c, i) => enRangee(c, i, "Proposé par l'assistant, à vérifier.")));
  const [saisie, setSaisie] = useState('');
  const [avis, setAvis] = useState('');
  const [, demarrer] = useTransition();
  const suivante = useRef(depart.length);
  const champ = useRef<HTMLTextAreaElement>(null);
  const enCours = rangees.filter((r) => r.lecture).length;

  const poser = (l: Rangee[]) => { setRangees(l); change?.(l.length); };
  const modifier = (cle: number, x: Partial<Rangee>) => setRangees((l) => l.map((r) => (r.cle === cle ? { ...r, ...x } : r)));
  const ajouter = () => {
    const lus = lireSaisie(saisie);
    if (!lus.length) return;
    const connus = new Set([...deja, ...rangees.flatMap((r) => [domaineDe(r.domaine), r.nom.toLowerCase()])].filter(Boolean));
    const neufs = lus.filter((x) => !connus.has(x.domaine || x.nom.toLowerCase())).slice(0, Math.max(0, MAX_CONCURRENTS - rangees.length));
    const ecartes = lus.length - neufs.length;
    const l = neufs.map((x) => ({ ...enRangee(x, suivante.current++, x.domaine ? '' : 'Sans site, ses pages citées en source ne lui seront pas rattachées.'), lecture: Boolean(x.domaine) }));
    poser([...rangees, ...l]);
    setSaisie('');
    setAvis(ecartes ? `${pluriel(ecartes, 'concurrent')} déjà dans la liste, ou au-delà de ${MAX_CONCURRENTS}.` : '');
    champ.current?.focus();
    const aLire = l.filter((r) => r.lecture);
    if (aLire.length) demarrer(async () => {
      const recus = await lireConcurrentsAction(aLire.map((r) => r.domaine)).catch(() => []);
      setRangees((actuelles) => actuelles.map((r) => {
        const i = aLire.findIndex((x) => x.cle === r.cle);
        if (i < 0) return r;
        const lu = recus[i];
        const note = [lu ? lu.note : 'Page non lue.', r.nom ? '' : lu?.lue ? 'Lu sur le site, à vérifier.' : "Le nom vient de l'adresse, vérifiez-le."].filter(Boolean).join(' ');
        // Ce qui a été tapé pendant la lecture gagne sur ce que dit la page.
        return { ...r, lecture: false, nom: r.nom || lu?.nom || r.domaine.split('.')[0]!, ecritures: r.ecritures || (lu?.alias.join(', ') ?? ''), note, alerte: !lu?.lue };
      }));
    });
  };
  const envoi = rangees.map(({ nom, domaine, ecritures, sensible_casse }) => ({ nom: nom.trim() || domaine.split('.')[0], domaine, alias: ecritures.split(/[,\n]/).map((x) => x.trim()).filter(Boolean), sensible_casse }));

  return (
    <div className="pile concurrents">
      <input type="hidden" name="concurrents" value={JSON.stringify(envoi)} />
      <div className="ligne-form">
        <label className="champ" style={{ flexGrow: 3 }}>Leurs sites<small>Collez-en un ou plusieurs, un par ligne. On lit la page d&apos;accueil pour trouver le nom, sans frais. Sans site, tapez le nom.</small>
          <textarea ref={champ} value={saisie} rows={2} style={{ minHeight: 64 }} placeholder={'exemple.fr\nautre-exemple.com'} autoCapitalize="none" spellCheck={false} onChange={(e) => setSaisie(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); ajouter(); } }} /></label>
        <button type="button" className="btn" disabled={!saisie.trim()} onClick={ajouter}>Ajouter à la liste</button>
      </div>
      <p className="aide" role="status">{enCours ? `Lecture de ${pluriel(enCours, 'site')}...` : avis}</p>
      {rangees.length > 0 && <ul>{rangees.map((r) => {
        const qui = r.nom || r.domaine || 'ce concurrent';
        return (
          <li key={r.cle}>
            <label className="champ">Nom<input value={r.nom} maxLength={100} required={!r.lecture} placeholder={r.lecture ? 'Lecture du site...' : undefined} onChange={(e) => modifier(r.cle, { nom: e.target.value })} /></label>
            <label className="champ">Site<input value={r.domaine} maxLength={300} inputMode="url" onChange={(e) => modifier(r.cle, { domaine: e.target.value })} /></label>
            <label className="champ">Autres écritures, séparées par une virgule<input value={r.ecritures} maxLength={1000} onChange={(e) => modifier(r.cle, { ecritures: e.target.value })} /></label>
            <button type="button" className="icone" aria-label={`Enlever ${qui}`} data-tip="Enlever" onClick={() => { poser(rangees.filter((x) => x.cle !== r.cle)); champ.current?.focus(); }}>{'\u00d7'}</button>
            {r.note && <p className={r.alerte ? 'note alerte' : 'note'}>{r.note}</p>}
          </li>
        );
      })}</ul>}
    </div>
  );
}

export function AjoutConcurrents({ projet, deja }: { projet: number; deja: string[] }) {
  const [tour, setTour] = useState(0);
  const [n, setN] = useState(0);
  const [etat, envoyer] = useActionState(async (avant: Parameters<typeof ajouterConcurrentsAction>[0], f: FormData) => {
    const r = await ajouterConcurrentsAction(avant, f);
    if (r?.ok) { setTour((t) => t + 1); setN(0); }
    return r;
  }, null);
  return (
    <form action={envoyer} onReset={(e) => e.preventDefault()}>
      <input type="hidden" name="projet" value={projet} />
      <ChampsConcurrents key={tour} deja={deja} change={setN} />
      {n > 0 && <div style={{ marginTop: 14 }}><Envoyer className="btn fort" attente="Enregistrement">{n > 1 ? `Suivre ces ${n} concurrents` : 'Suivre ce concurrent'}</Envoyer></div>}
      <Message etat={etat} />
    </form>
  );
}
