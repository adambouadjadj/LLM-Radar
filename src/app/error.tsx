'use client';
export default function Erreur({ retry }: { error: Error; retry: () => void }) {
  return (
    <main className="vide" role="alert"><h1>Cette page n&apos;a pas pu s&apos;afficher</h1>
      <p>Vos données sont toujours sur cette machine. Si le problème revient, le détail est dans le terminal qui fait tourner l&apos;application.</p>
      <button type="button" className="btn" onClick={retry}>Réessayer</button></main>
  );
}
