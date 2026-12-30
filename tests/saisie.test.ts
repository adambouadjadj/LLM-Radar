import { expect, it } from 'vitest';
import { lireSaisie } from '@/composants/saisie';

it('comprend des sites, des noms et les deux ensemble', () => {
  expect(lireSaisie('https://www.exemple.fr/accueil?x=1\nCap Large ; caplarge.example\nMarée Haute')).toEqual([
    { nom: '', domaine: 'exemple.fr' }, { nom: 'Cap Large', domaine: 'caplarge.example' }, { nom: 'Marée Haute', domaine: '' }]);
  expect(lireSaisie('a.fr, b.fr c.fr')).toEqual(['a.fr', 'b.fr', 'c.fr'].map((domaine) => ({ nom: '', domaine })));
  expect(lireSaisie('- Cap Large : caplarge.example')).toEqual([{ nom: 'Cap Large', domaine: 'caplarge.example' }]);
});
it('écarte les doublons et les lignes vides', () => {
  expect(lireSaisie('a.fr\n\nwww.a.fr\n  ')).toEqual([{ nom: '', domaine: 'a.fr' }]);
});
