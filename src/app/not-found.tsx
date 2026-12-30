import Link from 'next/link';

export default function Introuvable() {
  return <main className="vide"><h1>Page introuvable</h1><p>Ce suivi ou cette page n&apos;existe pas, ou plus.</p><Link className="btn" href="/">Revenir au dashboard</Link></main>;
}
