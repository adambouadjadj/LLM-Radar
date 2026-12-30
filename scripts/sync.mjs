// Synchronisation du repo et garde-fous avant push. Sans dépendance.
//   demarrage : récupère la dernière version sans jamais écraser (--hook : sortie JSON pour Claude Code)
//   ligne     : barre d'état de Claude Code
//   fin       : rappel à la fermeture, muet si tout est sur GitHub
//   secrets   : cherche secrets et termes privés dans ce qui n'est pas encore sur GitHub
//   pousser   : pousse la branche travail/... en cours. Jamais master, jamais de force.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const RACINE = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PRINCIPALE = 'master';
const PREFIXE = 'travail/';
const DELAI_RESEAU = 20_000;
const MAX_CONTEXTE = 9_500;
const MAX_TAILLE = 5_000_000;

const NOMS_SUSPECTS = [
  /(^|\/)\.env(\.(?!example$)[^/]+)?$/i,
  /^data\//i,
  /(^|\/)(cles|\.termes-prives)(\.json)?$/i,
  /\.(pem|key|p12|pfx|sqlite3?|db)$/i,
];
const CONTENUS_SUSPECTS = [
  ['clé privée', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['jeton GitHub', /\b(gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})/],
  ['clé OpenAI ou Anthropic', /\bsk-[A-Za-z0-9_-]{20,}/],
  ['clé Perplexity', /\bpplx-[A-Za-z0-9]{20,}/],
  ['clé Google', /\bAIza[A-Za-z0-9_-]{30,}/],
  ['jeton JWT', /\beyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/],
  ['clé, jeton ou mot de passe', /(api[_-]?key|secret|token|passw(or)?d|mot_de_passe)["']?\s*[:=]\s*["']?(?=[A-Za-z_\-/+]*\d)[A-Za-z0-9_\-/+]{20,}/i],
];

function git(args, options = {}) {
  const r = spawnSync('git', ['-c', 'core.quotePath=false', ...args], {
    cwd: RACINE,
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never', LC_ALL: 'C' },
    ...options,
  });
  return { ok: r.status === 0, sortie: (r.stdout ?? '').trimEnd(), erreur: (r.stderr ?? '').trim() || r.error?.message || '' };
}
const lignes = (t) => (t ? t.split('\n') : []);
const existe = (ref) => git(['rev-parse', '--verify', '--quiet', ref]).ok;
function exiger(r, quoi) {
  if (!r.ok) throw new Error(`${quoi} a échoué : ${r.erreur}`);
  return r.sortie;
}

function etat() {
  const modifs = lignes(exiger(git(['status', '--porcelain']), 'git status'));
  const nonPousses = lignes(git(['for-each-ref', '--format=%(refname:short)', 'refs/heads']).sortie)
    .map((nom) => ({ nom, n: Number(git(['rev-list', '--count', `refs/heads/${nom}`, '--not', '--remotes=origin']).sortie) }))
    .filter((b) => b.n > 0);
  const enCours = ['MERGE_HEAD', 'CHERRY_PICK_HEAD', 'rebase-merge', 'rebase-apply']
    .some((f) => existsSync(resolve(RACINE, git(['rev-parse', '--git-path', f]).sortie)));
  return {
    branche: git(['symbolic-ref', '--short', '--quiet', 'HEAD']).sortie,
    modifs,
    nonPousses,
    conflit: enCours || modifs.some((l) => /^(U.|.U|AA|DD) /.test(l)),
  };
}

function resteAFaire(e) {
  const reste = [];
  if (e.conflit) reste.push('fusion ou conflit en cours');
  if (e.modifs.length) reste.push(`${e.modifs.length} fichier(s) non commité(s)`);
  for (const b of e.nonPousses) reste.push(`${b.n} commit(s) non poussé(s) sur ${b.nom}`);
  return reste;
}

const recupere = () => git(['fetch', '--prune', '--quiet', 'origin'], { timeout: DELAI_RESEAU });

function synchroniser(alertes, infos) {
  const fetch = recupere();
  if (!fetch.ok) alertes.push(`GitHub injoignable, la version de ce PC est peut-être ancienne (${fetch.erreur.split('\n')[0] || 'délai dépassé'}).`);
  const e = etat();
  const distante = `refs/remotes/origin/${e.branche}`;
  if (e.conflit) alertes.push("Fusion ou conflit en cours. Rien n'a été récupéré.");
  else if (!e.branche) alertes.push("Aucune branche active. Rien n'a été récupéré.");
  else if (existe(distante)) {
    const [avance, retard] = git(['rev-list', '--left-right', '--count', `HEAD...${distante}`]).sortie.split(/\s+/).map(Number);
    if (retard && avance) alertes.push(`${e.branche} a divergé (${avance} commit(s) ici, ${retard} sur GitHub). Rien n'a été fusionné.`);
    else if (retard && e.modifs.length) alertes.push(`${e.branche} a ${retard} commit(s) de retard, non récupérés à cause des modifications locales.`);
    // Du code qui se lance tout seul (hooks, scripts) n'est jamais récupéré sans relecture.
    else if (retard && git(['diff', '--name-only', 'HEAD', distante, '--', 'scripts', '.claude', 'AGENTS.md', 'CLAUDE.md', 'package.json']).sortie) {
      alertes.push(`${e.branche} a ${retard} commit(s) de retard qui touchent scripts ou réglages. À relire puis récupérer : git merge --ff-only origin/${e.branche}`);
    } else if (retard) {
      const r = git(['merge', '--ff-only', '--quiet', distante]);
      if (r.ok) infos.push(`${e.branche} mise à jour (${retard} commit(s)).`);
      else alertes.push(`${e.branche} n'a pas pu être mise à jour : ${r.erreur}`);
    }
  }
  const autres = lignes(git(['for-each-ref', '--sort=-committerdate', `--no-merged=refs/remotes/origin/${PRINCIPALE}`,
    '--format=%(refname:lstrip=3) (%(committerdate:short))', 'refs/remotes/origin']).sortie)
    .filter((l) => !l.startsWith('HEAD') && !l.startsWith(`${e.branche} `));
  if (autres.length) infos.push(`Autres branches en cours sur GitHub : ${autres.join(', ')}.`);
  const reste = resteAFaire(etat());
  if (reste.length) alertes.push(`Travail présent seulement sur ce PC : ${reste.join(', ')}.`);
  if (existsSync(join(RACINE, 'package.json')) && !existsSync(join(RACINE, 'node_modules'))) infos.push('Dépendances non installées : lancer npm ci.');
  return e.branche;
}

function demarrage() {
  const alertes = [];
  const infos = [];
  let branche = '';
  try {
    branche = synchroniser(alertes, infos);
  } catch (err) {
    alertes.push(`Synchronisation interrompue : ${err.message}`);
  }
  const resume = [
    `Branche : ${branche || 'aucune'}. ${alertes.length ? 'À voir avant de travailler :' : 'Ce PC est à jour.'}`,
    ...alertes.map((a) => `! ${a}`),
    ...infos.map((i) => `- ${i}`),
  ].join('\n');
  const suivi = spawnSync(process.execPath, [join(RACINE, 'scripts', 'suivi.mjs'), 'reprise'], { cwd: RACINE, encoding: 'utf8' });
  let contexte = `# Synchronisation\n${resume}\n${alertes.length ? "\nCommence ta première réponse par ces alertes. N'annule et n'écrase rien sans accord.\n" : ''}\n${suivi.stdout || suivi.stderr}`;
  if (contexte.length > MAX_CONTEXTE) contexte = `${contexte.slice(0, MAX_CONTEXTE)}\n[Coupé : lancer node scripts/suivi.mjs reprise pour la suite]`;
  if (process.argv.includes('--hook')) {
    console.log(JSON.stringify({ systemMessage: resume, hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: contexte } }));
  } else console.log(contexte);
}

function ligne() {
  const e = etat();
  const reste = resteAFaire(e);
  console.log(`llm-radar | ${e.branche || 'aucune branche'} | ${reste.length ? reste.join(', ') : 'tout est sur GitHub'}`);
}

function fin() {
  const reste = resteAFaire(etat());
  if (!reste.length) return;
  console.error(`LLM Radar, travail présent seulement sur ce PC : ${reste.join(', ')}. Relancer claude puis /fin-session.`);
  process.exitCode = 2;
}

// Termes propres au poste : le fichier n'est jamais commité, seul son effet est public.
function termesPrives() {
  const f = join(RACINE, '.termes-prives');
  return existsSync(f) ? readFileSync(f, 'utf8').split(/\r?\n/).map((t) => t.trim().toLowerCase()).filter(Boolean) : [];
}

// N'affiche jamais la valeur trouvée, seulement le fichier et le type.
function chercherSecrets(sha, branche) {
  const trouves = new Set();
  const prives = termesPrives();
  const nom = (f) => { if (NOMS_SUSPECTS.some((m) => m.test(f))) trouves.add(`${f} : nom de fichier sensible`); };
  const texte = (f, brut) => {
    // Sans octets nuls : un fichier UTF-16 (fréquent sous Windows) échapperait sinon aux motifs.
    const t = brut.replaceAll('\0', '');
    for (const [type, motif] of CONTENUS_SUSPECTS) if (motif.test(t)) trouves.add(`${f} : ${type}`);
    const bas = t.toLowerCase();
    if (prives.some((p) => bas.includes(p))) trouves.add(`${f} : terme privé de ce poste`);
  };
  const patch = (contenu) => {
    let fichier = '?';
    for (const l of contenu.split('\n')) {
      if (l.startsWith('+++ b/')) { fichier = l.slice(6); texte('nom de fichier', fichier); }
      else if (l.startsWith('+')) texte(fichier, l.slice(1));
    }
  };
  texte('nom de branche', branche);
  const plage = [sha, '--not', '--remotes=origin'];
  const options = ['--no-color', '--no-ext-diff', '--no-textconv', '--text', '-U0'];
  patch(exiger(git(['log', '-p', '-m', ...options, '--format=', ...plage]), 'Lecture des commits'));
  lignes(exiger(git(['log', '-m', '--name-only', '--diff-filter=d', '--format=', ...plage]), 'Lecture des commits')).forEach(nom);
  texte('message de commit', exiger(git(['log', '--format=%B', ...plage]), 'Lecture des messages'));
  patch(exiger(git(['diff', 'HEAD', ...options]), 'Lecture des modifications'));
  lignes(exiger(git(['diff', 'HEAD', '--name-only', '--diff-filter=d']), 'Lecture des modifications')).forEach(nom);
  for (const f of lignes(exiger(git(['ls-files', '--others', '--exclude-standard']), 'Lecture des nouveaux fichiers'))) {
    nom(f);
    const chemin = join(RACINE, f);
    if (statSync(chemin).size > MAX_TAILLE) trouves.add(`${f} : fichier de plus de 5 Mo, à vérifier à la main`);
    else texte(f, `${f}\n${readFileSync(chemin, 'utf8')}`);
  }
  return [...trouves];
}

function refuser(message) {
  console.error(`Refusé : ${message}`);
  process.exitCode = 1;
}

function secrets() {
  const trouves = chercherSecrets('HEAD', etat().branche);
  if (trouves.length) refuser(`ne pas commiter ni pousser.\n${trouves.map((t) => `- ${t}`).join('\n')}`);
  else console.log('Aucun secret ni terme privé détecté.');
}

function pousser() {
  const e = etat();
  if (e.conflit) return refuser('fusion ou conflit en cours.');
  if (!e.branche.startsWith(PREFIXE)) return refuser(`seules les branches ${PREFIXE}... sont poussées ici (branche actuelle : ${e.branche || 'aucune'}).`);
  const fetch = recupere();
  if (!fetch.ok) return refuser(`GitHub injoignable, le travail commité reste sur ce PC. ${fetch.erreur}`);
  // Le commit contrôlé est exactement celui qui part, même si la branche bouge entre-temps.
  const sha = exiger(git(['rev-parse', 'HEAD']), 'Lecture du commit');
  const trouves = chercherSecrets(sha, e.branche);
  if (trouves.length) return refuser(`rien n'est parti.\n${trouves.map((t) => `- ${t}`).join('\n')}`);
  const distante = `refs/remotes/origin/${e.branche}`;
  if (existe(distante) && !git(['merge-base', '--is-ancestor', distante, sha]).ok) return refuser(`${e.branche} contient sur GitHub des commits absents ici. Les récupérer d'abord.`);
  const ref = `refs/heads/${e.branche}`;
  const r = git(['push', '--no-follow-tags', '--set-upstream', 'origin', `${sha}:${ref}`], { timeout: 120_000 });
  if (!r.ok) return refuser(`le push a échoué. ${r.erreur}`);
  console.log(`${e.branche} est sur GitHub (${sha.slice(0, 7)}).`);
  const reste = resteAFaire(etat());
  if (reste.length) console.log(`Encore seulement sur ce PC : ${reste.join(', ')}.`);
}

const commandes = { demarrage, ligne, fin, secrets, pousser };
const commande = commandes[process.argv[2]];
if (!commande) {
  console.error(`Usage : node scripts/sync.mjs <${Object.keys(commandes).join('|')}>`);
  process.exitCode = 1;
} else {
  try {
    commande();
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
  }
}
