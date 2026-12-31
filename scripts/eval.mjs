// Le chargeur TypeScript de Vitest (Vite) résout aussi les imports du produit.
import { fileURLToPath } from 'node:url';
import { runnerImport } from 'vite';

const { module: { evaluer, rapport } } = await runnerImport('./evaluation/rapport.ts', {
  resolve: { alias: { '@': fileURLToPath(new URL('../src', import.meta.url)) } },
});
const json = process.argv.includes('--json');
try {
  const bilan = evaluer();
  console.log(json ? JSON.stringify(bilan, null, 2) : rapport(bilan));
  if (!bilan.controle.ok) process.exitCode = 1;
} catch (e) {
  const erreur = e instanceof Error ? e.message : String(e);
  if (json) console.log(JSON.stringify({ erreur, controle: { ok: false } }));
  else console.error(`Évaluation impossible : ${erreur}`);
  process.exitCode = 1;
}
