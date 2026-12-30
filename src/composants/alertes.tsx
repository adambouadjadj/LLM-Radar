'use client';
// Alertes sur les mesures, en haut de tous les écrans. L'écran Moniteurs du projet montre déjà le détail de sa mesure.
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { retirerMoteurAction } from '@/actions';
import { Envoyer, Formulaire } from './formulaire';
import { Croix } from './signes';

export type AlerteLue = { cle: string; titre: string; lignes: string[]; gestes: { nom: string; href: string }[]; ailleurs: boolean; projet: number; retirer?: { id: string; nom: string }[]; sauf?: string };

const Raisons = ({ lignes }: { lignes: string[] }) => <>{lignes.map((l) => <p key={l} className="doux">{l}</p>)}</>;

// Celles d'un autre suivi tiennent sur une ligne, à déplier : le dashboard ouvert reste en vue.
export function Alertes({ alertes }: { alertes: AlerteLue[] }) {
  const page = usePathname();
  const vues = alertes.filter((a) => a.sauf !== page);
  if (!vues.length) return null;
  return (
    <section className="alertes" aria-label="Mesures à régler">
      {vues.map((a) => (
        <div key={a.cle} className="annonce souci" role="alert">
          {a.ailleurs ? <details><summary><b>{a.titre}</b></summary><Raisons lignes={a.lignes} /></details>
            : <div><p className="titre"><Croix /><b>{a.titre}</b></p><Raisons lignes={a.lignes} /></div>}
          <div className="outils">{a.gestes.map((g, i) => (g.href.startsWith('https:')
            ? <a key={g.nom} className={i ? 'btn' : 'btn fort'} href={g.href} target="_blank" rel="noreferrer">{g.nom}</a>
            : <Link key={g.nom} className={i ? 'btn' : 'btn fort'} href={g.href} prefetch={false}>{g.nom}</Link>))}
            {a.retirer?.map((m) => (
              <Formulaire key={m.id} action={retirerMoteurAction} confirmer={`Ne plus interroger ${m.nom} dans les mesures programmées de ce suivi ? Ses réponses déjà reçues sont gardées. Une mesure programmée qui n'a que lui sera mise en pause.`}>
                <input type="hidden" name="projet" value={a.projet} /><input type="hidden" name="moteur" value={m.id} /><Envoyer className="btn nu">{`Ne plus utiliser ${m.nom}`}</Envoyer>
              </Formulaire>
            ))}</div>
        </div>
      ))}
    </section>
  );
}

// Une page restée ouverte dans un onglet se met à jour quand on y revient : un passage a pu échouer entre-temps.
export function AuRetour() {
  const router = useRouter();
  useEffect(() => {
    const f = () => { if (!document.hidden) router.refresh(); };
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  }, [router]);
  return null;
}
