// Configuration locale du relais et verrou commun aux clones de ce PC.
// .relais.json n'est jamais publié : sans lui, le relais est simplement inactif.
import { spawnSync } from 'node:child_process';
import { lstatSync, readFileSync, readdirSync, realpathSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';

// Sous Windows, récupérer la casse du disque quelle que soit celle reçue par le terminal.
export const racine = realpathSync.native(join(import.meta.dirname, '..'));
export const FICHIER_CONFIG = '.relais.json';

const erreur = (message) => { throw Error(message); };
const stat = (chemin) => lstatSync(chemin, { throwIfNoEntry: false });
export const lire = (f) => {
  if (!lstatSync(f).isFile() || lstatSync(f).size > 100_000) erreur('Fichier invalide.');
  return readFileSync(f, 'utf8').trim();
};
export function git(cwd, ...args) {
  const r = spawnSync('git', ['--no-optional-locks', '--literal-pathspecs', ...args], {
    cwd, windowsHide: true, encoding: 'utf8', timeout: 15_000, env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
  });
  if (r.status !== 0) erreur(`Échec git ${args[0]} dans ${basename(cwd)}. Examiner sur place.`);
  return r.stdout.trimEnd();
}

// Dossier du clone principal si `dir` est un worktree lié, sinon rien.
function clonePrincipal(dir) {
  if (!stat(join(dir, '.git'))?.isFile()) return;
  const [propre, commun] = git(dir, 'rev-parse', '--git-dir', '--git-common-dir').split(/\r?\n/);
  return resolve(dir, propre) === resolve(dir, commun) ? undefined : dirname(resolve(dir, commun));
}

// Emplacement réel, jonctions et liens parents compris. Un dossier absent garde son chemin écrit.
const reel = (chemin) => stat(chemin) ? realpathSync.native(chemin) : resolve(chemin);
// `..notes` est un sous-dossier ordinaire : seul le segment `..` exact, ou un autre volume, est dehors.
function dehors(chemin, dossier) {
  const r = relative(reel(dossier), reel(chemin));
  return r === '..' || r.startsWith(`..${sep}`) || isAbsolute(r);
}

// Rien si le relais n'est pas réglé ici. Une erreur si le réglage existe mais ne tient pas.
export function configuration(ici = racine) {
  const principal = clonePrincipal(ici);
  if (principal && stat(join(principal, FICHIER_CONFIG))) erreur('Worktree lié : utiliser le clone principal pour le relais et le push.');
  const fichier = join(ici, FICHIER_CONFIG);
  if (!stat(fichier)) return;
  let conf;
  try { conf = JSON.parse(lire(fichier).replace(/^\uFEFF/, '')); } catch { erreur(`${FICHIER_CONFIG} illisible. Voir docs/relais.md.`); }
  const { boite, clones } = conf;
  if (typeof boite !== 'string' || !isAbsolute(boite) || !Array.isArray(clones) || !clones.length || clones.some((c) => typeof c !== 'string' || !isAbsolute(c)))
    erreur(`${FICHIER_CONFIG} incomplet : chemins complets attendus pour boite et clones.`);
  const noms = clones.map((c) => basename(c).toLowerCase());
  if (new Set(noms).size !== noms.length) erreur(`${FICHIER_CONFIG} : deux clones portent le même nom.`);
  if (!clones.some((c) => stat(c) && realpathSync.native(c) === ici)) erreur(`Ce dossier n'est pas dans la liste des clones de ${FICHIER_CONFIG}.`);
  // Le repo est public : la boîte ne doit se trouver dans aucun clone.
  if (clones.some((c) => !dehors(boite, c))) erreur('La boîte doit être hors des clones.');
  return conf;
}

// Jamais de création : une boîte absente ou refusée ne doit pas en faire naître une deuxième.
export function ouvrirBoite(conf) {
  if (!stat(conf.boite)?.isDirectory()) erreur('Boîte commune absente ou inaccessible. Ne pas en créer une autre, vérifier le dossier.');
  return conf.boite;
}

// Le contrôle d'un push ou d'une fin de session ne crée rien.
export function responsable(ici = racine) {
  const conf = configuration(ici);
  if (!conf) return;
  const fichier = join(ouvrirBoite(conf), 'actif.json');
  if (!stat(fichier)) return;
  try {
    const actif = JSON.parse(lire(fichier));
    if (['clone', 'agent', 'branche', 'sujet'].every((k) => typeof actif[k] === 'string' && actif[k])) return actif;
  } catch { /* Ne jamais afficher le contenu brut d'un verrou endommagé. */ }
  erreur('Verrou local illisible. Vérifier actif.json dans la boîte commune.');
}

// Claude donne son adresse à chaque message. Elle vaut pour ce sujet seulement : le retour d'un
// chantier ne redirige jamais les réponses d'un autre. Sans elle, celle de .relais.json.
export const ADRESSE = /^(session|cse)_[A-Za-z0-9]{8,}$/;
const NOM_ADRESSE = 'adresse-claude.txt';
export const fichierAdresse = (conf, sujet) => join(conf.boite, sujet, NOM_ADRESSE);
function adresseLue(fichier) {
  const adresse = lire(fichier);
  return ADRESSE.test(adresse) ? adresse : erreur(`${NOM_ADRESSE} illisible dans la boîte commune.`);
}
export const adresseClaude = (conf, sujet) => stat(fichierAdresse(conf, sujet)) ? adresseLue(fichierAdresse(conf, sujet)) : conf.claude;
// Toutes les adresses connues, dont celle qu'une ancienne version gardait à la racine de la boîte.
const adresses = (conf) => [conf.boite, ...readdirSync(ouvrirBoite(conf), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => join(conf.boite, d.name))]
  .map((d) => join(d, NOM_ADRESSE)).filter(stat).map(adresseLue);

// Identifiants et chemins du relais, à bloquer avant tout push.
export function valeursPrivees(ici = racine) {
  const conf = configuration(ici);
  if (!conf) return [];
  const ids = [conf.codex, conf.claude, ...adresses(conf)].filter((v) => typeof v === 'string' && v).map((v) => v.replace(/^[a-z]+_/, ''));
  const chemins = [conf.boite, ...conf.clones].flatMap((c) => [c, c.replaceAll('\\', '/'), c.replaceAll('\\', '\\\\')]);
  return [...ids, ...chemins].map((v) => v.toLowerCase());
}
