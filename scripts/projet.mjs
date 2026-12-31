// Réglages du projet, écrits par le kit dans projet.json. Le reste du moteur est identique partout.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const { nom, principale, sensibles } = JSON.parse(readFileSync(join(import.meta.dirname, 'projet.json'), 'utf8'));
const textes = (v) => Array.isArray(v) && v.every((s) => typeof s === 'string' && s);
if (![nom, principale].every((v) => typeof v === 'string' && v) || !textes(sensibles)) throw Error('scripts/projet.json incomplet : nom, principale et sensibles attendus.');
export const NOM = nom;
export const PRINCIPALE = principale;
// `data/` : tout un dossier à la racine. `cles.json` : ce nom de fichier, où qu'il soit.
const litteral = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const SENSIBLES = sensibles.map((s) => s.endsWith('/') ? RegExp(`^${litteral(s)}`, 'i') : RegExp(`(^|/)${litteral(s)}$`, 'i'));
