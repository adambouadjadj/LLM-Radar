'use client';
import { useActionState, useRef, useState } from 'react';
import { actionPrompt, enregistrerPromptAction } from '@/actions';
import type { Prompt } from '@/base/types';
import { Envoyer, Message } from './formulaire';

export function SuiviPrompt({ projet, prompt }: { projet: number; prompt: Prompt }) {
  const [etat, envoyer] = useActionState(actionPrompt, null);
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
export function TextePrompt({ projet, prompt }: { projet: number; prompt: Prompt }) {
  const [etat, envoyer] = useActionState(enregistrerPromptAction, null);
  const [change, setChange] = useState(false);
  const champ = useRef<HTMLTextAreaElement>(null);
  return (
    <form action={envoyer} onReset={(e) => e.preventDefault()} onSubmit={() => setChange(false)}>
      <input type="hidden" name="projet" value={projet} /><input type="hidden" name="prompt" value={prompt.id} /><input type="hidden" name="type" value={prompt.type} />
      <div className="rangee">
        <textarea ref={champ} name="texte" className="nue" rows={1} defaultValue={prompt.texte} aria-label="Texte du prompt" maxLength={1000} required
          onChange={(e) => setChange(e.target.value !== prompt.texte)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') { champ.current!.value = prompt.texte; setChange(false); }
            if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.form!.requestSubmit(); }
          }} />
        {change && <Envoyer className="btn">Enregistrer</Envoyer>}
      </div>
      <Message etat={etat} />
    </form>
  );
}

export function RetirerPrompt({ projet, prompt }: { projet: number; prompt: Prompt }) {
  const [etat, envoyer] = useActionState(actionPrompt, null);
  return (
    <form action={envoyer} onSubmit={(e) => { if (!window.confirm('Retirer ce prompt du suivi ? Ses réponses déjà reçues sont gardées.')) e.preventDefault(); }}>
      <input type="hidden" name="projet" value={projet} /><input type="hidden" name="prompt" value={prompt.id} /><input type="hidden" name="quoi" value="retirer" />
      <button className="icone" aria-label={`Retirer : ${prompt.texte}`} data-tip="Retirer">{'\u00d7'}</button>
      {etat?.erreur && <Message etat={etat} />}
    </form>
  );
}
