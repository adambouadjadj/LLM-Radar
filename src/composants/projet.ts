// Lit le projet demandé dans l'adresse, ou répond « introuvable ».
import { notFound } from 'next/navigation';
import { lireProjet } from '@/base/donnees';
import type { Params } from './adresse';

export type PropsPage = { params: Promise<{ id: string }>; searchParams: Promise<Params> };
export async function projetDe(params: Promise<{ id: string }>) {
  const id = Number((await params).id);
  const p = Number.isInteger(id) && id > 0 ? lireProjet(id) : undefined;
  if (!p) notFound();
  return { ...p, chemin: `/p/${p.id}` };
}
