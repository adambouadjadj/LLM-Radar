'use server';
// Le volet du dashboard : une réponse à la fois, parmi celles d'un filtre. Aucune écriture.
import type { ReactNode } from 'react';
import { z } from 'zod';
import { lireProjet } from '@/base/donnees';
import { lireFiltre, lireJours } from '@/composants/adresse';
import { Fiche, verdict } from '@/composants/fiche-reponse';
import { ERREUR } from '@/composants/signes';
import { lireReponse } from '@/execution/lecture';
import { chercher } from '@/kpi/chercher';
import { vue } from '@/kpi/vue';

const BANDE = 90; // traits montrés autour de la réponse lue
const saisie = z.tuple([z.number().int().positive(), z.string().max(4000), z.number().int().min(0).max(1e7)]);

export type PageVolet = { total: number; i: number; id: number | null; bande: { i: number; rang: number }[]; fiche: ReactNode };

export async function lireVolet(projet: number, requete: string, indice: number): Promise<PageVolet> {
  const [id, texte, demande] = saisie.parse([projet, requete, indice]);
  if (!lireProjet(id)) throw new Error('Suivi introuvable.');
  const sp = Object.fromEntries(new URLSearchParams(texte));
  const v = vue(id, lireJours(sp));
  const l = chercher(v, lireFiltre(sp));
  const i = Math.max(0, Math.min(demande, l.length - 1));
  const lue = l[i];
  const detail = lue && lireReponse(id, lue.id);
  const de = Math.max(0, Math.min(i - BANDE / 2, l.length - BANDE));
  return {
    total: l.length, i, id: lue?.id ?? null,
    bande: l.slice(de, de + BANDE).map((x, k) => ({ i: de + k, rang: x.erreur ? ERREUR : x.rang ?? 0 })),
    fiche: detail ? <Fiche r={detail} v={v} verdict={verdict(lue)} chemin={`/p/${id}/reponses`} /> : null,
  };
}
