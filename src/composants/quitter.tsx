'use client';
// Enregistrements visibles et sortie protégée : « Enregistré » reste affiché jusqu'à la frappe suivante,
// et quitter l'écran avec un texte non enregistré demande confirmation, quel que soit le chemin pris.
import { useEffect, useState } from 'react';
import type { Action, Etat } from './formulaire';

const SIGNAL = 'radar:enregistre';
const QUESTION = 'Des changements ne sont pas enregistrés sur cet écran. Quitter sans les enregistrer ?';

// Annoncé depuis l'envoi lui-même : un prompt modifié change de ligne, et un message posé sur l'ancienne partirait avec elle.
export const annoncer = (action: Action): Action => async (etat: Etat, donnees: FormData) => {
  const suite = await action(etat, donnees);
  window.dispatchEvent(new CustomEvent(SIGNAL, { detail: suite?.ok ?? '' }));
  return suite?.erreur ? suite : null;
};

// Seuls les écrans qui posent <Garde> sont surveillés. Un champ compte s'il diffère de ce que le serveur connaît.
let gardes = 0;
const net = (t: string) => t.replace(/\s+/g, ' ').trim();
const enAttente = () => gardes > 0 && (!!document.querySelector('#contenu [data-non-enregistre]')
  || [...document.querySelectorAll<HTMLTextAreaElement>('#contenu textarea')].some((c) => net(c.value) !== net(c.defaultValue)));

export function peutPartir(vers: string): boolean {
  if (new URL(vers, location.href).pathname === location.pathname || !enAttente()) return true;
  if (!window.confirm(QUESTION)) return false;
  // Accepté une fois : le navigateur ne doit pas reposer la question.
  gardes = 0;
  return true;
}

type Voyage = Event & { navigationType: string; destination: { url: string } };

export function Garde() {
  const [message, setMessage] = useState('');
  useEffect(() => {
    gardes = 1;
    const dire = (e: Event) => setMessage((e as CustomEvent<string>).detail);
    const effacer = () => setMessage('');
    // Avant React, sinon le lien de Next est déjà parti.
    const clic = (e: MouseEvent) => {
      const a = (e.target as Element).closest?.('a');
      if (!a?.href || a.target === '_blank' || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      if (new URL(a.href).origin === location.origin && !peutPartir(a.href)) { e.preventDefault(); e.stopPropagation(); }
    };
    const fermeture = (e: BeforeUnloadEvent) => { if (enAttente()) e.preventDefault(); };
    // Bouton Précédent : seule l'API Navigation permet de l'arrêter. Sans elle, le retour se fait sans question.
    const voyage = (e: Event) => { const v = e as Voyage; if (v.navigationType === 'traverse' && v.cancelable && !peutPartir(v.destination.url)) v.preventDefault(); };
    const historique = (window as unknown as { navigation?: EventTarget }).navigation;
    window.addEventListener(SIGNAL, dire);
    document.addEventListener('input', effacer);
    window.addEventListener('click', clic, true);
    window.addEventListener('beforeunload', fermeture);
    historique?.addEventListener('navigate', voyage);
    return () => {
      gardes = 0;
      window.removeEventListener(SIGNAL, dire);
      document.removeEventListener('input', effacer);
      window.removeEventListener('click', clic, true);
      window.removeEventListener('beforeunload', fermeture);
      historique?.removeEventListener('navigate', voyage);
    };
  }, []);
  return <div className="enregistre" role="status">{message && <p><b>Enregistré.</b> {message}</p>}</div>;
}
