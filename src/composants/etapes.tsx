const ETAPES = ['Votre site', 'Votre marque', 'Vos prompts', 'Première mesure'];
export const Etapes = ({ ici }: { ici: number }) => (
  <ol className="etapes" aria-label="Étapes de création">
    {ETAPES.map((t, i) => <li key={t} className={i < ici ? 'fait' : undefined} aria-current={i === ici ? 'step' : undefined}>{i + 1}. {t}</li>)}
  </ol>
);
