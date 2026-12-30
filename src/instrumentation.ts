// Au démarrage du serveur : recalcule les sources si leur lecture a changé, remet en ordre les lancements coupés et active les relances planifiées.
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { demarrerPlanificateur } = await import('./execution/planificateur');
  const { relireSources } = await import('./analyse/relire');
  try {
    relireSources();
  } catch (err) {
    console.error('Recalcul des sources', err instanceof Error ? err.message : '');
  }
  demarrerPlanificateur();
}
