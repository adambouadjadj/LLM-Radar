// Rendu d'une réponse : Markdown lisible, marques toujours surlignées, aucun HTML du moteur exécuté.
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { expect, it } from 'vitest';
import { Texte } from '@/composants/texte';

const marques = [{ id: 1, nom: 'Escale Bleue', alias: [], domaine: '', sensible_casse: false }];
const rendu = (texte: string) => renderToStaticMarkup(createElement(Texte, { texte, marques: marques as never, cible: 1 }));

it('rend un tableau, avec ses marques, ses liens et son gras', () => {
  const h = rendu('Voici :\n| Où | Pourquoi |\n|---|:---:|\n| **Escale Bleue** | À bord du *Mistral*. ([a.example](https://a.example/x)) |\n\nFin.');
  expect(h).toContain('<p>Voici\u00a0:</p>');
  expect(h).toContain('<th>Où</th><th>Pourquoi</th>');
  expect(h).toContain('<strong><mark class="moi">Escale Bleue</mark></strong>');
  expect(h).toContain('<em>Mistral</em>');
  expect(h).toContain('href="https://a.example/x"');
  expect(h).not.toMatch(/\|/);
  expect(h).toContain('<p>Fin.</p>');
});
it('rend les listes, titres et filets', () => {
  const h = rendu('## Avis\n- Un\n  - Deux\n\n- Trois\n---\n1. Premier\n   suite');
  expect(h).toContain('<p class="titre">Avis</p>');
  expect(h.match(/<ul>/g)).toHaveLength(2);
  expect(h).toContain('--niveau:1');
  expect(h).toContain('<hr/>');
  expect(h).toContain('<span>1.</span><div>Premier\n   suite</div>');
});
it('laisse le reste tel quel', () => {
  expect(rendu('2 * 3 * 4 | 5 et 7*8*9')).toContain('2 * 3 * 4 | 5 et 7*8*9');
  expect(rendu('<script>x</script>')).toContain('&lt;script&gt;');
  expect(rendu('Vérifiez.\ue200cite\ue202turn1\ue201')).toBe('<div class="brut"><p>Vérifiez.</p></div>');
});
it('reste rapide sur un texte piégé', () => {
  const t = performance.now();
  for (const x of ['|'.repeat(20000) + '\n' + '|-'.repeat(10000), '- '.repeat(20000), '*a '.repeat(10000), '\ue200'.repeat(20000), ' '.repeat(20000) + 'x']) rendu(x);
  expect(performance.now() - t).toBeLessThan(3000);
});
