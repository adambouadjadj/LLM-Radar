// Suivi de session : `reprise` affiche le contexte, `verifie` contrôle docs/.
// Lecture seule, sans dépendance.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PRINCIPALE } from './projet.mjs';

const RACINE = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DOCS = join(RACINE, 'docs');
const JOURNAL = join(DOCS, 'journal');
const NOM_JOURNAL = /^\d{4}-\d{2}-\d{2}-[a-z0-9]+(-[a-z0-9]+)+\.md$/;
const SECTIONS_JOURNAL = ['Fait', 'Décidé', 'Inconnues', 'Suite'];
const TYPES = ['fait', 'test', 'regle'];
const CERTITUDES = ['verifie', 'probable', 'hypothese'];
const MAX_ETAT = 80;
const SESSIONS_AFFICHEES = 3;

const normaliser = (t) => t.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
const lire = (f) => normaliser(readFileSync(f, 'utf8'));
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

function git(...args) {
  try {
    return execFileSync('git', ['-c', 'core.quotePath=false', ...args], {
      cwd: RACINE, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true, timeout: 5000,
    }).trimEnd();
  } catch {
    return null;
  }
}

// Où lire l'état et le journal, sans jamais déplacer HEAD. La branche principale de GitHub remplace une copie
// locale en retard, sauf hors ligne ou si cette branche a ses propres notes, plus récentes.
function choisirSource(reseau) {
  const local = (message) => ({ ref: null, message });
  const head = git('rev-parse', 'HEAD');
  const distante = git('rev-parse', '--verify', '--quiet', `refs/remotes/origin/${PRINCIPALE}`);
  if (!head || !distante) return local(`Contexte local, origin/${PRINCIPALE} introuvable.`);
  const cache = reseau === 'en-ligne' ? '' : ' (dernière version récupérée)';
  const shas = `HEAD local ${head.slice(0, 7)}, origin/${PRINCIPALE} ${distante.slice(0, 7)}${cache}.`;
  if (reseau === 'hors-ligne') return local(`${shas} Hors ligne : contexte local, peut-être ancien.`);
  const retard = git('rev-list', '--count', `${head}..${distante}`);
  if (retard === null) return local(`${shas} Contexte local, écart avec ${PRINCIPALE} non vérifié.`);
  if (retard === '0') return local(`${shas} Contexte local à jour.`);
  const base = git('merge-base', head, distante);
  const notes = ['--', 'docs/etat.md', 'docs/journal'];
  // Un échec de git (null) compte comme une modification : dans le doute, montrer le local.
  const intactes = base && git('diff', '--name-only', base, ...notes) === '' &&
    git('ls-files', '--others', '--exclude-standard', ...notes) === '';
  if (intactes) return { ref: distante, message: `${shas} Contexte local ancien (retard : ${retard}) : lecture depuis origin/${PRINCIPALE}, fichiers locaux inchangés.` };
  return local(`${shas} Contexte local affiché, car cette branche modifie l'état ou le journal. ${PRINCIPALE} a avancé (retard : ${retard}), à lire aussi : git show origin/${PRINCIPALE}:docs/etat.md`);
}

function reprise() {
  const { ref, message } = choisirSource(process.argv[3]);
  console.log(`# Source du contexte\n${message}\n`);
  const document = (chemin) => {
    if (!ref) return existsSync(join(RACINE, chemin)) ? lire(join(RACINE, chemin)) : null;
    const contenu = git('show', `${ref}:${chemin}`);
    return contenu === null ? null : normaliser(contenu);
  };
  console.log(document('docs/etat.md')?.trim() ?? 'docs/etat.md est absent.');
  const journal = ref
    ? (git('ls-tree', '--name-only', ref, 'docs/journal/') ?? '').split('\n').map((f) => f.slice('docs/journal/'.length))
    : entreesJournal();
  // Même jour : le dernier ajouté dans Git d'abord, avant lui une entrée pas encore commitée.
  const ajouts = (git('log', '--no-renames', '--diff-filter=A', '--format=', '--name-only', ref ?? 'HEAD', '--', 'docs/journal') ?? '').split('\n');
  const rang = (f) => ajouts.indexOf(`docs/journal/${f}`);
  const recentes = journal.filter((f) => NOM_JOURNAL.test(f))
    .sort((a, b) => b.slice(0, 10).localeCompare(a.slice(0, 10)) || rang(a) - rang(b) || b.localeCompare(a))
    .slice(0, SESSIONS_AFFICHEES);
  console.log(`\n# Dernières sessions (${recentes.length})`);
  for (const f of recentes) console.log(`\n--- docs/journal/${f}\n${sansEntete(document(`docs/journal/${f}`) ?? 'Illisible.')}`);
  const modifs = git('status', '--short');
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
