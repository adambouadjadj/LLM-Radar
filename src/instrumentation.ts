// Au démarrage du serveur : remet en ordre les lancements coupés et active les relances planifiées.
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { demarrerPlanificateur } = await import('./execution/planificateur');
  demarrerPlanificateur();
}
