// Réponses brutes compressées : elles font l'essentiel du poids de la base, et se compressent bien.
// Les lignes écrites avant restent en texte : la lecture accepte les deux.
import { deflateSync, inflateSync } from 'node:zlib';

export const serrer = (brut: string | null): Uint8Array | null => (brut === null ? null : deflateSync(brut));
export const deplier = (v: string | Uint8Array): string => (typeof v === 'string' ? v : inflateSync(v).toString('utf8'));
