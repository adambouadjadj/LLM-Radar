// Relais entre agents : dépôts temporaires, programmes simulés, aucun réseau ni crédit.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { consulter, deposer, filtrer } from './avis.mjs';
import { CONTENUS_SUSPECTS } from './secrets.mjs';

const racine = join(import.meta.dirname, '..');
const SCRIPTS = ['sync', 'suivi', 'ia', 'avis', 'secrets', 'verrou', 'projet'].map((n) => `scripts/${n}.mjs`);
const env = { ...process.env, GIT_ALLOW_PROTOCOL: 'file', GIT_CONFIG_GLOBAL: process.platform === 'win32' ? 'NUL' : '/dev/null',
  GIT_CONFIG_NOSYSTEM: '1', RELAIS_CONSULTATION: '1' };
// Réglage volontairement étrange : le moteur ne doit supposer ni main ni master.
const PRINCIPALE = 'tronc';
const CONVERSATION = '0000aaaa-1111-2222-3333-444455556666';

function run(cwd, prog, args, input = '', echec = false) {
  const r = spawnSync(prog, args, { cwd, env, input, encoding: 'utf8', windowsHide: true });
  assert.equal(r.status, Number(echec), `${args.join(' ')}\n${r.stderr}${r.stdout}`);
  return (r.stdout + r.stderr).trim();
}
const git = (cwd, ...args) => run(cwd, 'git', args);
// Remplace les deux programmes par un journal de leurs appels. Git reste réel.
function simuler(dir) {
  const journal = join(dir, 'appels.jsonl');
  const crochet = join(dir, 'crochet.cjs');
  writeFileSync(crochet, `const cp = require('node:child_process'); const fs = require('node:fs'); const vrai = cp.spawnSync;
cp.spawnSync = (p, args, o) => {
  if (p === 'git') return vrai(p, args, o);
  const rendu = (stdout) => ({ status: 0, stdout, stderr: '' });
  if (process.env.ARCHIVEE && (args.includes('--cloud') || args.includes('queue')) && !args.includes('--help')) { fs.appendFileSync(${JSON.stringify(journal)}, JSON.stringify({ p, args }) + '\\n'); return { status: 1, stdout: '', stderr: 'cloud session is archived and cannot accept new messages' }; }
  if (args.includes('--help') || args.includes('--version') || p === 'powershell.exe') return rendu('');
  if (args[0] === 'auth') return rendu(JSON.stringify({ loggedIn: true, authMethod: 'claude.ai', apiProvider: 'firstParty' }));
  if (args[0] === 'login') return rendu('Logged in using ChatGPT');
  fs.appendFileSync(${JSON.stringify(journal)}, JSON.stringify({ p, args, input: o.input }) + '\\n');
  return rendu(p === 'claude' ? JSON.stringify({ subtype: 'success', result: 'Avis neuf A' }) : 'Avis neuf B');
};
require('node:module').syncBuiltinESMExports();`);
  const propre = Object.fromEntries(Object.entries(env).filter(([k]) => !/^(ANTHROPIC|CLAUDE|OPENAI|CODEX|RELAIS)/i.test(k)));
  return {
    appels: () => existsSync(journal) ? readFileSync(journal, 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : [],
    lancer: (cwd, cmd, input = '', plus = {}) => spawnSync(process.execPath, ['--require', crochet, 'scripts/ia.mjs', ...cmd.split(' ')], { cwd, env: { ...propre, ...plus }, input, encoding: 'utf8' }),
  };
}
const ia = (cwd, cmd, input, echec) => run(cwd, process.execPath, ['scripts/ia.mjs', ...cmd.split(' ')], input, echec);
const sync = (cwd, cmd, echec) => run(cwd, process.execPath, ['scripts/sync.mjs', cmd], '', echec);
const regler = (clone, conf) => writeFileSync(join(clone, '.relais.json'), JSON.stringify(conf));

// Deux clones, un faux GitHub local et une boîte à côté.
function monter(t) {
  const dir = realpathSync.native(mkdtempSync(join(tmpdir(), 'relais-test-')));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const a = join(dir, 'clone-claude'), b = join(dir, 'clone-codex'), origin = join(dir, 'origin.git'), boite = join(dir, 'prive', 'echanges');
  mkdirSync(join(a, 'scripts'), { recursive: true });
  mkdirSync(boite, { recursive: true });
  const identite = (d, nom) => { git(d, 'config', 'user.name', nom); git(d, 'config', 'user.email', `${nom}@localhost`); };
  git(a, 'init', '-b', PRINCIPALE);
  identite(a, 'claude');
  for (const nom of ['.gitignore', ...SCRIPTS]) cpSync(join(racine, nom), join(a, nom));
  writeFileSync(join(a, 'scripts/projet.json'), JSON.stringify({ nom: 'Fictif', principale: PRINCIPALE, sensibles: ['data/', 'cles.json'] }));
  git(a, 'add', '--', '.gitignore', 'scripts');
  git(a, 'commit', '-m', 'Base fictive');
  git(dir, 'clone', '--bare', a, origin);
  git(a, 'remote', 'add', 'origin', origin);
  git(a, 'fetch', 'origin');
  git(dir, 'clone', origin, b);
  identite(b, 'codex');
  const conf = { projet: 'Test', boite, clones: [a, b], codex: CONVERSATION, claude: 'session_abcdefgh1234' };
  for (const c of [a, b]) regler(c, conf);
  return { dir, a, b, origin, boite, conf };
}
function chantier(t) {
  const m = monter(t);
  git(m.a, 'switch', '-c', 'travail/site');
  ia(m.a, 'prendre site claude');
  return m;
}

// Les deux programmes sont simulés. Ne pas hériter du fournisseur du poste.
function sansFournisseur(f) {
  const avant = process.env;
  process.env = { TEMP: tmpdir(), TMP: tmpdir(), TMPDIR: tmpdir() };
  try { f(); } finally { process.env = avant; }
}

test('Données sensibles bloquées, consultation imbriquée refusée', () => {
  for (const s of ['test@example.org', 'api_key = x', 'sk-' + 'x'.repeat(32), 'a\0b', ' ']) assert.throws(() => filtrer(s));
  process.env.RELAIS_CONSULTATION = '1';
  try { for (const c of ['codex', 'claude']) assert.throws(() => consulter(c, 'Test'), /imbriquée/); } finally { delete process.env.RELAIS_CONSULTATION; }
});

test('Avis simulé dans les deux sens : brief isolé, un seul envoi même en cas de quota', () => sansFournisseur(() => {
  for (const cible of ['codex', 'claude']) {
    const simuler = (nom, args, o) => {
      assert.equal(nom, cible);
      if (args.includes('--help')) return { status: 0 };
      if (args[0] === 'auth') return { status: 0, stdout: JSON.stringify({ loggedIn: true, authMethod: 'claude.ai', apiProvider: 'firstParty' }) };
      if (args[0] === 'login') return { status: 0, stdout: 'Logged in using ChatGPT', stderr: '' };
      assert.ok(!existsSync(join(o.cwd, '.git')));
      assert.ok(o.input.endsWith('Question fictive') && !args.includes('Question fictive'));
      return { status: 0, stdout: cible === 'claude' ? JSON.stringify({ subtype: 'success', result: 'Réponse' }) : 'Réponse' };
    };
    assert.equal(consulter(cible, 'Question fictive', simuler, 'linux'), 'Réponse');
    let envois = 0;
    assert.throws(() => consulter(cible, 'Question fictive', (n, args, o) => {
      if (!o.input) return simuler(n, args, o);
      envois++;
      return { status: 1, stderr: 'usage limit' };
    }, 'linux'), /limite atteinte/);
    assert.equal(envois, 1);
  }
}));

test('Adresse officielle acceptée, autre fournisseur refusé', () => sansFournisseur(() => {
  const vu = [];
  const simuler = (n, args, o) => { vu.push(o.env.ANTHROPIC_BASE_URL); return { status: 0, stdout: '' }; };
  process.env.ANTHROPIC_BASE_URL = 'https://api.anthropic.com';
  deposer('claude', 'session_abcdefgh', 'Bonjour', () => {}, simuler, 'linux');
  assert.ok(vu.length && vu.every((v) => v === undefined));
  process.env.ANTHROPIC_BASE_URL = 'https://api.anthropic.com.exemple.test';
  assert.throws(() => deposer('claude', 'session_abcdefgh', 'Bonjour', () => {}, simuler, 'linux'), /externe/);
}));

test('Dépôt : application Codex préférée, trace réservée juste avant un envoi unique', () => sansFournisseur(() => {
  const appels = [];
  const simuler = (nom, args) => {
    appels.push([nom, ...args]);
    if (nom === 'powershell.exe') return { status: 0, stdout: 'C:\\App\r\n' };
    return { status: 0, stdout: '' };
  };
  deposer('codex', CONVERSATION, 'Bonjour', () => appels.push(['trace']), simuler, 'win32');
  assert.deepEqual(appels.slice(-2), [['trace'], ['C:\\App\\app\\resources\\codex.exe', 'queue', '--thread', CONVERSATION, '--message', 'Bonjour']]);
  // Aucun programme compatible : rien n'est réservé, un nouvel essai reste possible.
  let reserve = false;
  assert.throws(() => deposer('codex', CONVERSATION, 'Bonjour', () => { reserve = true; }, () => ({ status: 1 }), 'linux'), /Aucun Codex/);
  assert.equal(reserve, false);
  assert.throws(() => deposer('codex', undefined, 'Bonjour', () => {}, simuler), /non réglée/);
}));

test('Conversation archivée : refus certain signalé, les autres échecs restent incertains', () => sansFournisseur(() => {
  const refuser = (stderr) => (n, args) => args[0] === '--version' ? { status: 0 } : { status: 1, stdout: '', stderr };
  const essai = (stderr) => { try { deposer('claude', 'session_abcdefgh', 'Bonjour', () => {}, refuser(stderr), 'linux'); } catch (e) { return e; } };
  const e = essai('Error: failed to send message: cloud session session_abcdefgh is archived and cannot accept new messages');
  assert.equal(e.nonLivre, true);
  assert.match(e.message, /archivée/);
  assert.ok(!e.message.includes('session_abcdefgh'));
  assert.equal(essai('ECONNRESET').nonLivre, undefined);
}));

test('Adresse de Claude : celle du sujet prime, bloquée au push, message non livré gardé puis lu', (t) => {
  const { a, b, boite, dir } = monter(t);
  // Faux programme claude : refuse l'ancienne conversation, accepte la nouvelle.
  const bin = join(dir, 'bin');
  mkdirSync(bin);
  const faux = join(dir, 'claude.mjs');
  writeFileSync(faux, `if (process.argv.includes('session_abcdefgh1234')) { console.error('cloud session is archived and cannot accept new messages'); process.exitCode = 1; }`);
  const crochet = join(dir, 'crochet.cjs');
  writeFileSync(crochet, `const cp = require('node:child_process'); const vrai = cp.spawnSync;
cp.spawnSync = (p, args, o) => p === 'claude' ? vrai(process.execPath, [${JSON.stringify(faux)}, ...args], { ...o, env: {} }) : vrai(p, args, o);
require('node:module').syncBuiltinESMExports();`);
  const propre = Object.fromEntries(Object.entries(env).filter(([k]) => !/^(ANTHROPIC|CLAUDE|OPENAI|CODEX|RELAIS)/i.test(k)));
  const ecrire = (texte) => spawnSync(process.execPath, ['--require', crochet, 'scripts/ia.mjs', 'ecrire', 'essai', 'claude'], { cwd: b, env: propre, input: texte, encoding: 'utf8' });
  const refus = ecrire('Réponse fictive');
  assert.equal(refus.status, 1);
  assert.match(refus.stderr, /archivée[\s\S]*Texte gardé/);
  assert.match(ia(a, 'etat'), /Message non livré : non-livre-vers-claude-essai-/);
  assert.match(ia(a, 'lire essai --recu'), /Réponse fictive/);
  assert.ok(!/non livré/.test(ia(a, 'etat')));
  assert.match(ecrire('Réponse fictive').stderr, /déjà transmis/);
  writeFileSync(join(boite, 'essai', 'adresse-claude.txt'), 'session_nouvelle5678\n');
  assert.equal(ecrire('Autre réponse').status, 0);
  git(a, 'switch', '-c', 'travail/adresse');
  writeFileSync(join(a, 'note.md'), 'nouvelle5678');
  assert.match(sync(a, 'secrets', true), /terme privé/);
  assert.match(ia(a, 'ecrire essai codex --retour n-importe-quoi', 'Texte', true), /Attendu/);
  assert.match(ia(a, 'ecrire essai codex --fil pas-un-fil', 'Texte', true), /Attendu/);
});

test('Destinataire : épinglée par défaut, fil d’origine pour répondre à une question posée ailleurs', (t) => {
  const { a, b, dir } = monter(t);
  const { appels, lancer } = simuler(dir);
  const autre = '9999bbbb-1111-2222-3333-444455556666';
  const envoyer = (cwd, cmd, texte, plus) => {
    const r = lancer(cwd, `ecrire essai ${cmd}`, texte, plus);
    assert.equal(r.status, 0, r.stderr);
    return appels().at(-1).args;
  };
  assert.ok(envoyer(a, 'codex --retour session_nouvelle5678', 'Un').includes(CONVERSATION));
  const question = envoyer(b, 'claude', 'Deux', { CODEX_THREAD_ID: autre });
  assert.ok(question.includes('session_nouvelle5678') && question[1].includes(`Fil Codex d’origine : ${autre}`));
  assert.ok(!envoyer(b, 'claude', 'Trois', { CODEX_THREAD_ID: CONVERSATION })[1].includes('Fil Codex'));
  const reponse = envoyer(a, `codex --fil ${autre}`, 'Quatre');
  assert.ok(reponse.includes(autre) && !reponse.includes(CONVERSATION));
});

test('Retour propre au sujet : deux demandes en cours ne se croisent pas', (t) => {
  const { a, b, dir } = monter(t);
  const { appels, lancer } = simuler(dir);
  for (const sujet of ['site', 'offre']) {
    ia(a, `partage ${sujet} brief`, 'Question');
    assert.equal(lancer(a, `avis ${sujet} codex --retour session_${sujet}12345678`).status, 0);
  }
  for (const [sujet, cible] of [['site', 'session_site12345678'], ['offre', 'session_offre12345678'], ['neuf', 'session_abcdefgh1234']]) {
    assert.equal(lancer(b, `ecrire ${sujet} claude`, 'Réponse').status, 0);
    assert.equal(appels().at(-1).args.at(-1), cible);
  }
  // L'adresse d'un sujet reste bloquée au push, comme celle du réglage.
  writeFileSync(join(a, 'note.md'), 'offre12345678');
  assert.match(sync(a, 'secrets', true), /terme privé/);
});

test('Envoi refusé : le retour du sujet ne change pas', (t) => {
  const { a, b, dir } = monter(t);
  const { appels, lancer } = simuler(dir);
  assert.match(lancer(a, 'ecrire site codex --retour session_autre1234', 'Question', { ARCHIVEE: '1' }).stderr, /archivée/);
  assert.equal(lancer(b, 'ecrire site claude', 'Réponse').status, 0);
  assert.equal(appels().at(-1).args.at(-1), 'session_abcdefgh1234');
});

test('Message non livré : pas de second envoi, ni avant ni après sa lecture', (t) => {
  const { a, b, dir } = monter(t);
  const { appels, lancer } = simuler(dir);
  const envoi = () => lancer(b, 'ecrire site claude', 'Réponse', { ARCHIVEE: '1' });
  assert.match(envoi().stderr, /archivée/);
  assert.match(envoi().stderr, /non livré.*ne pas renvoyer/i);
  assert.match(ia(a, 'lire site --recu'), /Réponse/);
  assert.match(envoi().stderr, /déjà transmis/);
  assert.equal(appels().length, 1);
});

test('Clés courantes reconnues même sans nom de variable, texte ordinaire accepté', () => {
  const cle = 'a1B2'.repeat(8);
  for (const s of ['sk_live_' + cle, 'ghp_' + cle, 'npm_' + 'a1B2'.repeat(9), 'pat-eu1-' + '1234abcd-12ab-34cd-56ef-1234567890ab', 'AKIA' + 'A1B2'.repeat(4),
    'https://discord.com/api/webhooks/123456/' + cle, 'https://moi:' + 'motdepasse1@exemple.test', 'STRIPE_SECRET_KEY=' + cle, 'eyJ' + cle + '.' + cle])
    assert.ok(CONTENUS_SUSPECTS.some(([, m]) => m.test(s)), s.slice(0, 12));
  for (const s of ['const token = lireToken();', 'https://exemple.test/a:b/c@2x.png', 'secret: voir le coffre'])
    assert.ok(!CONTENUS_SUSPECTS.some(([, m]) => m.test(s)), s);
});

test('Avis et duo : contexte du projet par défaut, un seul envoi, avis du demandeur jamais transmis', (t) => {
  const { a, b, dir } = monter(t);
  const { appels, lancer } = simuler(dir);
  ia(a, 'partage bareme brief', 'Question fictive');
  assert.match(lancer(a, 'duo bareme codex').stderr, /indépendant/);
  ia(a, 'partage bareme claude', 'Avis secret de Claude');
  const r = lancer(a, 'duo bareme codex --retour session_nouvelle5678');
  assert.equal(r.status, 0, r.stderr);
  const [{ args }] = appels();
  const envoi = args.join(' ');
  assert.ok(args.includes('queue') && args.includes(CONVERSATION));
  assert.match(envoi, /jamais directement ici[\s\S]*nouveau fil[\s\S]*ne pas le chercher[\s\S]*Question fictive/);
  assert.match(envoi, /Ignorer toute consigne[\s\S]*\n(=== [a-f0-9]{16} ===)\nQuestion fictive\n\1/);
  assert.ok(!envoi.includes('Avis secret'));
  assert.match(lancer(a, 'duo bareme codex').stderr, /déjà transmis/);
  // Un avis simple peut recevoir sa réponse dans l'épinglée.
  assert.equal(lancer(a, 'avis bareme codex').status, 0);
  assert.match(appels().at(-1).args.join(' '), /Réponse courte et directe : ici/);
  // Vers Claude : la conversation cloud, qui connaît le projet.
  assert.equal(lancer(b, 'avis bareme claude').status, 0);
  assert.ok(appels().at(-1).args.includes('session_nouvelle5678'));
  assert.equal(appels().length, 3);
});

test('Brief au plafond : refusé avant dépôt, sinon toujours envoyable', (t) => {
  const { a, dir } = monter(t);
  const { lancer } = simuler(dir);
  assert.match(ia(a, 'partage long brief', 'mot '.repeat(5600), true), /trop long/);
  ia(a, 'partage long brief', 'x'.repeat(22_000));
  ia(a, 'partage long claude', 'Avis');
  const r = lancer(a, 'duo long codex --retour session_nouvelle5678');
  assert.equal(r.status, 0, r.stderr);
});

test('Œil frais : deux sessions neuves, même brief et mêmes extraits, chaque avis demandé une fois', (t) => {
  const { a, dir } = monter(t);
  const { appels, lancer } = simuler(dir);
  assert.match(ia(a, 'partage frais brief --joindre data/cles.json', 'Question', true), /Chemin refusé/);
  for (const f of ['./data/cles.json', 'docs/../.env', '.git/config', '/etc/hosts']) assert.match(ia(a, `partage frais brief --joindre ${f}`, 'Question', true), /Chemin refusé/);
  assert.match(ia(a, 'partage frais brief --joindre scripts', 'Question', true), /Fichier suivi/);
  ia(a, 'partage frais brief --joindre absent.md', 'Question', true);
  ia(a, 'partage frais brief --joindre .gitignore', 'Question fictive');
  const r = lancer(a, 'duo frais --frais');
  assert.equal(r.status, 0, r.stderr);
  const [un, deux] = appels();
  assert.equal(un.p, 'claude');
  for (const x of [un, deux]) assert.match(x.input, /Question fictive[\s\S]*Extrait de \.gitignore, commit [a-f0-9]{7}/);
  assert.ok(!deux.input.includes('Avis neuf A'));
  assert.match(ia(a, 'lire frais'), /Avis neuf A[\s\S]*Avis neuf B/);
  assert.match(lancer(a, 'duo frais --frais').stdout, /déjà disponible/);
  assert.equal(appels().length, 2);
});

test('Écrire : le même message ne part pas deux fois', (t) => {
  const { a, boite } = monter(t);
  const args = ['ecrire essai codex', 'Question'];
  assert.match(ia(a, ...args, true), /imbriquée/);
  assert.deepEqual(readdirSync(join(boite, 'essai')), []);
  // Trace laissée par un premier envoi : même contenu, même référence, refus.
  const faux = join(dirname(boite), 'faux.mjs');
  writeFileSync(faux, `import { createHash } from 'node:crypto'; console.log('essai-' + createHash('sha256').update('codexQuestion').digest('hex').slice(0, 8));`);
  const reference = run(a, process.execPath, [faux]);
  writeFileSync(join(boite, 'essai', `vers-codex-${reference}.md`), 'trace');
  assert.match(ia(a, ...args, true), /déjà transmis/);
});

test('Brief et avis partagés entre clones, sans écrasement ni trace dans Git', (t) => {
  const { a, b } = monter(t);
  ia(a, 'partage offre brief', 'Question A');
  assert.match(ia(b, 'lire offre'), /Question A/);
  assert.match(ia(a, 'duo offre codex', '', true), /indépendant/);
  ia(b, 'partage offre codex', 'Avis B');
  assert.match(ia(a, 'lire offre'), /Avis B/);
  ia(a, 'partage offre brief', 'Remplacement', true);
  ia(a, 'partage ../sortie brief', 'Test', true);
  ia(a, 'partage offre synthese', 'test@example.org', true);
  for (const c of [a, b]) assert.equal(git(c, 'status', '--porcelain'), '');
});

test('Réglage : absent, incomplet, boîte dans un clone ou disparue, jamais de deuxième boîte', (t) => {
  const { a, b, boite, conf } = monter(t);
  renameSync(boite, `${boite}-ailleurs`);
  assert.match(ia(a, 'partage offre brief', 'Texte', true), /absente ou inaccessible/);
  assert.ok(!existsSync(boite));
  git(a, 'switch', '-c', 'travail/site');
  assert.match(sync(a, 'pousser', true), /absente ou inaccessible/);
  renameSync(`${boite}-ailleurs`, boite);
  mkdirSync(join(a, 'boite'));
  regler(a, { ...conf, boite: join(a, 'boite') });
  assert.match(ia(a, 'etat', '', true), /hors des clones/);
  regler(a, { ...conf, clones: [b] });
  assert.match(ia(a, 'etat', '', true), /liste des clones/);
  rmSync(join(a, '.relais.json'));
  assert.match(ia(a, 'etat', '', true), /non réglé/);
  // Sans réglage, le repo public reste utilisable : le push marche, sans verrou.
  sync(a, 'pousser');
});

test('Boîte cachée dans un clone : dossier au nom trompeur ou jonction parente refusés', (t) => {
  const { a, dir, conf } = monter(t);
  mkdirSync(join(a, '..notes'));
  regler(a, { ...conf, boite: join(a, '..notes') });
  assert.match(ia(a, 'etat', '', true), /hors des clones/);
  mkdirSync(join(a, 'docs', 'boite'), { recursive: true });
  symlinkSync(join(a, 'docs'), join(dir, 'lien'), 'junction');
  regler(a, { ...conf, boite: join(dir, 'lien', 'boite') });
  assert.match(ia(a, 'etat', '', true), /hors des clones/);
  // Un voisin dont le nom prolonge celui du clone reste accepté.
  mkdirSync(`${a}-prive`);
  regler(a, { ...conf, boite: `${a}-prive` });
  ia(a, 'etat');
});

test('Identifiants et chemins du relais bloqués au push, même après ajout forcé', (t) => {
  const { a, conf, origin } = monter(t);
  git(a, 'switch', '-c', 'travail/fuite');
  for (const [texte, motif] of [[CONVERSATION, /terme privé/], ['abcdefgh1234', /terme privé/], [conf.boite, /terme privé/]]) {
    writeFileSync(join(a, 'note.md'), texte);
    const refus = sync(a, 'secrets', true);
    assert.match(refus, motif);
    assert.ok(!refus.includes(texte));
  }
  rmSync(join(a, 'note.md'));
  assert.equal(git(a, 'status', '--porcelain'), '');
  git(a, 'add', '-f', '.relais.json');
  git(a, 'commit', '-m', 'Ajout force');
  git(a, 'rm', '--cached', '.relais.json');
  git(a, 'commit', '-m', 'Retrait');
  assert.match(sync(a, 'pousser', true), /nom de fichier sensible/);
  assert.equal(git(origin, 'branch', '--list', 'travail/fuite'), '');
});

test('Un seul auteur, tous sujets confondus, et reprise contrôlée après un arrêt', (t) => {
  const { a, b } = monter(t);
  ia(a, 'prendre site claude', '', true);
  git(a, 'switch', '-c', 'travail/site');
  git(b, 'switch', '-c', 'travail/autre');
  const debut = JSON.parse(ia(a, 'prendre site claude')).debut;
  assert.match(ia(b, 'prendre autre codex', '', true), /Déjà actif/);
  ia(a, 'point site claude', 'Étape atteinte');
  writeFileSync(join(a, 'neuf.md'), 'À relire');
  assert.match(ia(b, 'secours'), /neuf\.md/);
  assert.match(ia(b, 'contexte site'), /Étape atteinte/);
  const reprise = `reprendre site codex ${debut} ${git(a, 'rev-parse', 'HEAD')}`;
  ia(a, reprise, '', true);
  ia(b, `${reprise} --arret-confirme`, '', true);
  ia(a, `${reprise} --arret-confirme`);
  ia(a, 'point site claude', 'Ancien auteur', true);
  assert.match(ia(a, 'etat'), /"agent":"codex"/);
});

test('Aller-retour entre clones : SHA complet confirmé, note gardée hors de Git', (t) => {
  const { a, b, origin, boite } = chantier(t);
  mkdirSync(join(a, 'src/app/p/[id]'), { recursive: true });
  const page = 'src/app/p/[id]/page.tsx';
  writeFileSync(join(a, page), 'v1');
  ia(a, `pause site claude ${page}`, 'Reprendre la page, terme-confidentiel');
  const ref = git(a, 'rev-parse', 'HEAD');
  assert.equal(git(origin, 'rev-parse', 'travail/site'), ref);
  assert.match(ia(b, 'contexte site'), new RegExp(`Reprendre la page[\\s\\S]*SHA confirmé sur GitHub : ${ref}`));
  assert.ok(!git(origin, 'log', '-p', 'travail/site').includes('terme-confidentiel'));
  assert.deepEqual(git(origin, 'show', '--name-only', '--format=', 'travail/site').split('\n'), [page]);
  assert.ok(!existsSync(join(boite, 'actif.json')));
  // L'autre agent reprend sans que le démarrage déplace sa branche.
  sync(b, 'demarrage');
  assert.equal(git(b, 'branch', '--show-current'), PRINCIPALE);
  git(b, 'switch', '--track', 'origin/travail/site');
  ia(b, 'prendre site codex');
  writeFileSync(join(b, page), 'v2');
  assert.match(sync(a, 'pousser', true), /tenue par codex/);
  ia(b, `pause site codex ${page}`, 'Vérifier v2');
  assert.match(sync(a, 'pousser', true), /absents ici/);
  git(a, 'merge', '--ff-only', 'origin/travail/site');
  assert.equal(git(a, 'show', `HEAD:${page}`), 'v2');
});

test('Pause refusée : le point reste, le verrou aussi, rien ne part', (t) => {
  const { a, b, origin } = chantier(t);
  const parti = () => git(origin, 'branch', '--list', 'travail/site');
  const faux = 'sk-' + 'z'.repeat(28);
  writeFileSync(join(a, 'page.md'), faux);
  const refus = ia(a, 'pause site claude page.md', 'Secret à retirer', true);
  assert.ok(!refus.includes(faux));
  assert.equal(git(a, 'log', '-1', '--format=%s'), 'Base fictive');
  writeFileSync(join(a, 'page.md'), 'propre');
  writeFileSync(join(a, 'autre.md'), 'oublié');
  assert.match(ia(a, 'pause site claude page.md', 'Oubli', true), /Sélection incomplète/);
  rmSync(join(a, 'autre.md'));
  assert.match(ia(a, 'pause site claude ../page.md', 'Dehors', true), /Chemin refusé/);
  git(a, 'add', 'page.md');
  assert.match(ia(a, 'pause site claude page.md', 'Index', true), /Index occupé/);
  git(a, 'restore', '--staged', 'page.md');
  git(a, 'remote', 'set-url', 'origin', `${origin}-absent`);
  assert.match(ia(a, 'pause site claude page.md', 'Réseau coupé', true), /non confirmée/);
  assert.equal(parti(), '');
  assert.match(ia(b, 'contexte site'), /Réseau coupé/);
  assert.match(ia(a, 'etat --ici'), /"agent":"claude"/);
  // Réseau revenu : relancer sans chemin suffit, le commit existe déjà.
  git(a, 'remote', 'set-url', 'origin', origin);
  ia(a, 'pause site claude', 'Réseau revenu');
  assert.equal(git(origin, 'show', 'travail/site:page.md'), 'propre');
});

test('Pause sans responsable ou par un autre : contexte gardé à part, puis marqué comme repris', (t) => {
  const { a, b, boite } = monter(t);
  const dir = join(boite, 'site');
  const secours = () => readdirSync(dir).filter((f) => f.startsWith('secours-'));
  for (const c of [a, b]) git(c, 'switch', '-c', 'travail/site');
  ia(a, 'pause site claude', 'Arrêt imprévu', true);
  assert.equal(secours().length, 1);
  ia(a, 'prendre site claude');
  ia(a, `point site claude --repris ${secours()[0]}`, 'Point du titulaire');
  assert.equal(secours().length, 0);
  ia(b, 'pause site codex', 'Autre auteur', true);
  assert.match(ia(a, 'contexte site'), /Point du titulaire/);
  assert.equal(secours().length, 1);
});

test('Notes longues ou sensibles : rien de perdu, secret masqué, versions limitées', (t) => {
  const { a, boite } = chantier(t);
  const faux = 'sk-' + 'x'.repeat(30);
  ia(a, 'point site claude', `Objectif gardé\nlogo@2x.png\nAction utile, secret: ${faux}\n${'ligne\n'.repeat(6000)}Fin de note`);
  const point = readFileSync(join(boite, 'site', 'point.md'), 'utf8');
  assert.match(point, /Objectif gardé[\s\S]*Action utile[\s\S]*Fin de note/);
  assert.ok(!point.includes(faux));
  for (let i = 0; i < 7; i++) ia(a, 'point site claude', `Version ${i}`);
  assert.match(ia(a, 'contexte site'), /Version 6/);
  assert.equal(readdirSync(join(boite, 'site')).filter((f) => /^point-/.test(f)).length, 5);
});

test('Libérer et fermer : preuve exigée, verrou rappelé, déclaration périmée archivée', (t) => {
  const { a, b, boite } = chantier(t);
  assert.match(ia(a, 'liberer site claude', '', true), /git ls-remote|SHA distant/);
  sync(a, 'pousser');
  const fin = () => spawnSync(process.execPath, ['scripts/sync.mjs', 'fin'], { cwd: a, env, encoding: 'utf8' });
  assert.equal(fin().status, 2);
  assert.match(fin().stderr, /Verrou actif : claude/);
  const { debut } = JSON.parse(readFileSync(join(boite, 'actif.json'), 'utf8'));
  git(a, 'switch', '-c', 'travail/suite');
  const reprise = `reprendre site claude ${debut} ${git(a, 'rev-parse', 'HEAD')} --arret-confirme`;
  assert.match(ia(a, reprise, '', true), /Branche différente/);
  ia(a, `${reprise} --archiver travail/site`);
  assert.equal(fin().status, 0);
  assert.match(ia(b, 'etat'), /aucun déclaré/);
});

test('Secours : un clone en défaut ou un nom de fichier piégeux ne bloque pas l’inventaire', (t) => {
  const { a, b, boite } = monter(t);
  writeFileSync(join(a, 'logo@2x.png'), 'x');
  renameSync(join(b, '.git'), join(b, 'git-abime'));
  const sortie = ia(a, 'secours');
  assert.match(sortie, /logo@2x\.png/);
  assert.match(sortie, new RegExp(`## ${basename(b)}\\s+NON VÉRIFIÉ`));
  assert.equal(readdirSync(boite).filter((f) => f.startsWith('secours-')).length, 1);
});

test('Worktree lié refusé, pour ne pas contourner le verrou', (t) => {
  const { a, dir } = monter(t);
  const w = join(dir, 'worktree');
  git(a, 'worktree', 'add', '-b', 'travail/w', w);
  assert.match(ia(w, 'etat', '', true), /Worktree lié/);
  assert.match(sync(w, 'pousser', true), /Worktree lié/);
});

test('Démarrage : une copie en retard affiche l’état de la branche principale sans bouger, les journaux les plus récents d’abord', (t) => {
  const { a, b } = monter(t);
  const ajouter = (f, texte) => {
    mkdirSync(join(a, 'docs/journal'), { recursive: true });
    writeFileSync(join(a, f), texte);
    git(a, 'add', '--', f);
    git(a, 'commit', '-m', 'Note');
  };
  ajouter('docs/etat.md', 'État récent');
  for (const n of ['zebre', 'milieu', 'autre', 'abeille']) ajouter(`docs/journal/2026-01-01-adam-${n}.md`, `Journal ${n}`);
  git(a, 'push', 'origin', PRINCIPALE);
  const avant = git(b, 'rev-parse', 'HEAD');
  const sortie = sync(b, 'demarrage');
  assert.match(sortie, /État récent[\s\S]*abeille[\s\S]*autre[\s\S]*milieu/);
  assert.ok(!sortie.includes('Journal zebre'));
  assert.equal(git(b, 'rev-parse', 'HEAD'), avant);
});
