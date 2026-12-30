import { redirect } from 'next/navigation';
import { listerProjets } from '@/base/donnees';

// Le projet de l'utilisateur passe avant la démo. Sans projet : création.
export default function Accueil() {
  const [p] = listerProjets();
  redirect(p ? `/p/${p.id}` : '/nouveau');
}
