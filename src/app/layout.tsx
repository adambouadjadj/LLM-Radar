import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Bulle } from '@/composants/interactif';
import './globals.css';

// Tout vient de la base locale : rien ne doit être figé au moment du build.
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: { default: 'LLM Radar', template: '%s, LLM Radar' }, robots: { index: false } };

// Posé avant l'affichage, pour que le thème choisi n'arrive pas après coup.
const THEME = "try{var t=localStorage.getItem('radar-theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}";

export default function Racine({ children }: { children: ReactNode }) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: THEME }} /></head>
      <body><a className="saut" href="#contenu">Aller au contenu</a>{children}<Bulle /></body>
    </html>
  );
}
