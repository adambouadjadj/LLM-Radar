'use client';
import { useActionState, useEffect, useRef, useState } from 'react';
import { actionPrompt, corrigerDatesAction, enregistrerPromptAction } from '@/actions';
import type { Prompt } from '@/base/types';
import { Envoyer, Formulaire, Message } from './formulaire';
import { annoncer } from './quitter';
import { Croix } from './signes';

const suivre = annoncer(actionPrompt);
const enregistrer = annoncer(enregistrerPromptAction);
const corriger = annoncer(corrigerDatesAction);

export function SuiviPrompt({ projet, prompt }: { projet: number; prompt: Prompt }) {
  const [etat, envoyer] = useActionState(suivre, null);
  const actif = prompt.statut === 'actif';
  return (
    <form action={envoyer}>
      <input type="hidden" name="projet" value={projet} /><input type="hidden" name="prompt" value={prompt.id} />
      <input type="hidden" name="quoi" value={actif ? 'pause' : 'actif'} />
      <input key={prompt.statut} type="checkbox" defaultChecked={actif} aria-label={`Suivre : ${prompt.texte}`} onChange={(e) => e.currentTarget.form!.requestSubmit()} />
      {etat?.erreur && <Message etat={etat} />}
    </form>
  );
}

// Un clic dans le texte suffit pour le modifier. Entrée ou « Enregistrer » valide, Échap annule.
export type Perime = { vise: string; propose: string | null };
export function TextePrompt({ projet, prompt, perime }: { projet: number; prompt: Prompt; perime?: Perime }) {
  const [etat, envoyer] = useActionState(enregistrer, null);
  const [change, setChange] = useState(false);
  const [corrige, setCorrige] = useState(false);
  const champ = useRef<HTMLTextAreaElement>(null);
  // Le bouton reste tant que le nouveau texte n'est pas revenu du serveur : un refus ne le fait pas disparaître.
  useEffect(() => { setChange(false); setCorrige(false); }, [prompt.texte]);
  return (
    <form action={envoyer} onReset={(e) => e.preventDefault()}>
      <input type="hidden" name="projet" value={projet} /><input type="hidden" name="prompt" value={prompt.id} /><input type="hidden" name="type" value={prompt.type} />
      <div className="rangee">
        <textarea ref={champ} name="texte" className="nue" rows={1} defaultValue={prompt.texte} aria-label="Texte du prompt" maxLength={1000} required
          onChange={(e) => setChange(e.target.value.trim() !== prompt.texte)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') { champ.current!.value = prompt.texte; setChange(false); setCorrige(false); }
            if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.form!.requestSubmit(); }
          }} />
        {change && <Envoyer className="btn">Enregistrer</Envoyer>}
      </div>
      {perime && <p className="perime"><Croix /><span role="status">{corrige ? "Date avancée, pas encore enregistrée. Relisez, puis enregistrez. Les réponses déjà reçues restent avec l'ancienne question."
        : `Vise « ${perime.vise} », passé ou presque fini. Le moteur risque de répondre surtout que c'est trop tard.`}</span>
        {!corrige && perime.propose && <button type="button" className="btn nu" aria-label={`Proposer une date à venir : ${prompt.texte}`} onClick={() => {
          champ.current!.value = perime.propose!;
          champ.current!.focus();
          setChange(true);
          setCorrige(true);
        }}>Proposer une date à venir</button>}</p>}
      <Message etat={etat} />
    </form>
  );
}

// Toutes les dates passées d'un coup : chaque texte reste modifiable, rien n'est enregistré avant la validation.
export function CorrigerDates({ projet, prompts }: { projet: number; prompts: { id: number; texte: string; propose: string }[] }) {
  const [ouvert, setOuvert] = useState(false);
  if (!ouvert) return <button type="button" className="btn fort" onClick={() => setOuvert(true)}>Proposer {prompts.length} corrections</button>;
  return (
    <Formulaire action={corriger} className="pile corrections">
      {/* Ouvertes et pas encore enregistrées : quitter l'écran le rappelle, même sans rien avoir retapé. */}
      <span data-non-enregistre hidden />
      <input type="hidden" name="projet" value={projet} />
      <ul>{prompts.map((p) => (
        <li key={p.id}>
          <input type="checkbox" name="prompts" value={p.id} defaultChecked aria-label={`Corriger : ${p.texte}`} />
          <div><p className="aide">{p.texte}</p><textarea name={`texte-${p.id}`} rows={1} defaultValue={p.propose} maxLength={1000} aria-label={`Version corrigée de : ${p.texte}`} /></div>
        </li>
      ))}</ul>
      <div className="outils"><Envoyer>Enregistrer les corrections cochées</Envoyer><button type="button" className="btn nu" onClick={() => setOuvert(false)}>Annuler</button></div>
    </Formulaire>
  );
}

export function RetirerPrompt({ projet, prompt }: { projet: number; prompt: Prompt }) {
  const [etat, envoyer] = useActionState(suivre, null);
  return (
    <form action={envoyer} onSubmit={(e) => { if (!window.confirm('Retirer ce prompt du suivi ? Ses réponses déjà reçues sont gardées.')) e.preventDefault(); }}>
      <input type="hidden" name="projet" value={projet} /><input type="hidden" name="prompt" value={prompt.id} /><input type="hidden" name="quoi" value="retirer" />
      <button className="icone" aria-label={`Retirer : ${prompt.texte}`} data-tip="Retirer">{'\u00d7'}</button>
      {etat?.erreur && <Message etat={etat} />}
    </form>
  );
}
