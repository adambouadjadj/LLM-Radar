// Suivi de session : `reprise` affiche le contexte, `verifie` contrôle docs/.
// Lecture seule, sans dépendance.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const RACINE = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DOCS = join(RACINE, 'docs');
const JOURNAL = join(DOCS, 'journal');
const NOM_JOURNAL = /^\d{4}-\d{2}-\d{2}-[a-z0-9]+(-[a-z0-9]+)+\.md$/;
const SECTIONS_JOURNAL = ['Fait', 'Décidé', 'Inconnues', 'Suite'];
const TYPES = ['fait', 'test', 'regle'];
const CERTITUDES = ['verifie', 'probable', 'hypothese'];
const MAX_ETAT = 80;
const SESSIONS_AFFICHEES = 3;

const lire = (f) => readFileSync(f, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
const nomCourt = (f) => relative(RACINE, f).replaceAll('\\', '/');
const sansCode = (t) => t.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '');

function fichiersMd(dossier) {
  return readdirSync(dossier, { withFileTypes: true }).flatMap((e) => {
    if (e.name.startsWith('.')) return [];
    const chemin = join(dossier, e.name);
    if (e.isDirectory()) return fichiersMd(chemin);
    return e.name.endsWith('.md') ? [chemin] : [];
  });
}

function entete(texte) {
  const bloc = texte.match(/^---\n([\s\S]*?)\n---\n/);
  if (!bloc) return {};
  const paires = bloc[1].split('\n').map((l) => l.match(/^(\w+):\s*(.*)$/)).filter(Boolean);
  return Object.fromEntries(paires.map((m) => [m[1], m[2].trim()]));
}

const sansEntete = (t) => t.replace(/^---\n[\s\S]*?\n---\n/, '').trim();

function dateValide(d) {
  const date = new Date(`${d}T00:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(d ?? '') && !Number.isNaN(+date) && date.toISOString().startsWith(d);
}

function entreesJournal() {
  if (!existsSync(JOURNAL)) return [];
  return readdirSync(JOURNAL).filter((f) => f.endsWith('.md') && f !== 'README.md').sort();
}

function modifications() {
  try {
    return execFileSync('git', ['status', '--short'], {
      cwd: RACINE, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
    }).trimEnd();
  } catch {
    return null;
  }
}

function reprise() {
  const etat = join(DOCS, 'etat.md');
  console.log(existsSync(etat) ? lire(etat).trim() : 'docs/etat.md est absent.');
  const recentes = entreesJournal().filter((f) => NOM_JOURNAL.test(f)).reverse().slice(0, SESSIONS_AFFICHEES);
  console.log(`\n# Dernières sessions (${recentes.length})`);
  for (const f of recentes) console.log(`\n--- docs/journal/${f}\n${sansEntete(lire(join(JOURNAL, f)))}`);
  const modifs = modifications();
  console.log('\n# Modifications non commitées');
  console.log(modifs === null ? 'État git indisponible.' : modifs || 'Aucune.');
}

function verifie() {
  const erreurs = [];
  const signale = (f, message) => erreurs.push(`${nomCourt(f)} : ${message}`);

  for (const f of ['README.md', 'etat.md', 'decisions.md', 'brief.md', 'journal/README.md', 'connaissances/README.md']) {
    if (!existsSync(join(DOCS, f))) signale(join(DOCS, f), 'fichier absent');
  }

  for (const f of fichiersMd(DOCS)) {
    const texte = sansCode(lire(f));
    for (const [, cible] of texte.matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^([a-z][a-z0-9+.-]*:|#)/i.test(cible)) continue;
      if (!existsSync(resolve(dirname(f), decodeURIComponent(cible.split('#')[0])))) signale(f, `lien cassé vers ${cible}`);
    }
    if (/\[\[(?!TODO\b)/.test(texte)) signale(f, 'lien entre doubles crochets, utiliser [texte](fichier.md)');
  }

  for (const nom of entreesJournal()) {
    const f = join(JOURNAL, nom);
    if (!NOM_JOURNAL.test(nom)) signale(f, 'nom attendu : AAAA-MM-JJ-prenom-sujet.md');
    const texte = lire(f);
    const { date, auteur, sujet } = entete(texte);
    if (!dateValide(date) || !nom.startsWith(date)) signale(f, 'date absente, invalide ou différente du nom de fichier');
    if (!auteur || !sujet) signale(f, 'auteur ou sujet absent');
    for (const s of SECTIONS_JOURNAL) if (!texte.includes(`\n## ${s}\n`)) signale(f, `section « ${s} » absente`);
  }

  const dossierNotes = join(DOCS, 'connaissances');
  const index = join(dossierNotes, 'README.md');
  if (existsSync(index)) {
    const texteIndex = lire(index);
    for (const f of fichiersMd(dossierNotes).filter((n) => n !== index)) {
      const e = entete(lire(f));
      if (!TYPES.includes(e.type)) signale(f, `type attendu : ${TYPES.join(', ')}`);
      if (!CERTITUDES.includes(e.certitude)) signale(f, `certitude attendue : ${CERTITUDES.join(', ')}`);
      if (!dateValide(e.verifie_le)) signale(f, 'verifie_le absent ou invalide');
      if (!e.source) signale(f, 'source absente');
      const lien = relative(dossierNotes, f).replaceAll('\\', '/');
      if (!texteIndex.includes(`](${lien})`)) signale(f, "absente de l'index");
    }
  }

  const etat = join(DOCS, 'etat.md');
  if (existsSync(etat) && lire(etat).split('\n').length > MAX_ETAT) signale(etat, `plus de ${MAX_ETAT} lignes, à alléger`);

  if (erreurs.length) {
    console.error(`${erreurs.length} problème(s) :\n${erreurs.map((e) => `- ${e}`).join('\n')}`);
    process.exitCode = 1;
  } else {
    console.log('Suivi OK.');
  }
}

const commandes = { reprise, verifie };
const commande = commandes[process.argv[2]];
if (commande) commande();
else {
  console.error('Usage : node scripts/suivi.mjs <reprise|verifie>');
  process.exitCode = 1;
}
