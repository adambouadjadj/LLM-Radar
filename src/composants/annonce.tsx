'use client';
// Fin de mesure, visible sur tous les écrans jusqu'à l'ouverture des résultats ou la fermeture du message.
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import { marquerVueAction } from '@/actions';
import { nb, pluriel } from './format';

export type Annonce = { lancement: number; termine: string; chemin: string; projet: string | null; arretee: boolean; valides: number; erreurs: number; echecs: { quoi: string; faire: string }[]; retard: string | null };

export function FinDeMesure({ a }: { a: Annonce }) {
  const page = usePathname();
  const [vue, setVue] = useState(false);
  const [ferme, setFerme] = useState(false);
  const [occupe, agir] = useTransition();
  const surResultats = page === a.chemin;
  const { lancement, termine } = a;

  // Résultats ouverts : le message reste lisible ici, puis disparaît à l'écran suivant.
  useEffect(() => {
    if (!surResultats) return;
    const noter = () => {
      if (document.hidden) return;
      document.removeEventListener('visibilitychange', noter);
      setVue(true);
      void marquerVueAction(lancement, termine, false);
    };
    document.addEventListener('visibilitychange', noter);
    noter();
    return () => document.removeEventListener('visibilitychange', noter);
  }, [surResultats, lancement, termine]);

  // L'écran Moniteurs montre déjà la mesure finie en détail.
  if (ferme || (vue && !surResultats) || page === `${a.chemin}/moniteurs`) return null;
  const fermer = () => { setFerme(true); agir(() => marquerVueAction(lancement, termine, true)); };
  return (
    <div className="annonce" role="status">
      <div>
        <p><b>{a.arretee ? 'Mesure arrêtée' : 'Mesure terminée'}{a.projet && ` pour ${a.projet}`}.</b> {a.valides ? `${pluriel(a.valides, 'réponse')} ${a.valides > 1 ? 'reçues' : 'reçue'}` : 'Aucune réponse reçue'}, {a.erreurs ? pluriel(a.erreurs, 'erreur') : 'aucune erreur'}.</p>
        {a.echecs.map((e) => <p key={e.quoi} className="doux">{e.quoi} {e.faire}</p>)}
        {a.retard && <p className="doux">{a.retard} Gardez-la ouverte pour des mesures régulières.</p>}
      </div>
      <div className="outils">
        {a.valides > 0 && !surResultats && <Link className="btn fort" href={a.chemin} prefetch={false}>Voir les résultats</Link>}
        {a.erreurs > 0 && <Link className="btn" href={`${a.chemin}/moniteurs#mesure`} prefetch={false}>{a.erreurs > 1 ? `Relancer les ${nb(a.erreurs)} échecs` : "Relancer l'échec"}</Link>}
        <button type="button" className="btn nu" disabled={occupe} onClick={fermer}>Fermer</button>
      </div>
    </div>
  );
}
