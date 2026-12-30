'use client';
import { useActionState, useEffect, useRef, type ReactNode } from 'react';
import { useFormStatus } from 'react-dom';

export type Etat = { ok?: string; erreur?: string } | null;
export type Action = (etat: Etat, donnees: FormData) => Promise<Etat>;

export function Formulaire({ action, children, className, vider = false, confirmer }: {
  action: Action; children: ReactNode; className?: string; vider?: boolean; confirmer?: string;
}) {
  const [etat, envoyer] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  const permis = useRef(false);
  useEffect(() => {
    if (!vider || !etat?.ok) return;
    permis.current = true;
    ref.current?.reset();
    permis.current = false;
  }, [etat, vider]);
  return (
    <form
      ref={ref} className={className} action={envoyer}
      // React vide les champs après chaque envoi, même quand la saisie est refusée : on l'en empêche.
      onReset={(e) => { if (!permis.current) e.preventDefault(); }}
      onSubmit={(e) => { if (confirmer && !window.confirm(confirmer)) e.preventDefault(); }}
    >
      {children}
      <Message etat={etat} />
    </form>
  );
}

export const Message = ({ etat }: { etat: Etat }) => (
  <p role="status" className={`message ${etat?.erreur ? 'err' : ''}`} style={{ flexBasis: '100%' }}>{etat?.erreur ?? etat?.ok}</p>
);

export function Envoyer({ children, attente = 'En cours', className = 'btn fort', disabled, ...reste }: {
  children: ReactNode; attente?: string; className?: string; disabled?: boolean; name?: string; value?: string; 'aria-label'?: string;
}) {
  const { pending } = useFormStatus();
  return <button type="submit" className={className} disabled={pending || disabled} {...reste}>{pending && !reste['aria-label'] ? `${attente}...` : children}</button>;
}
