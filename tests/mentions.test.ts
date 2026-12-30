import { describe, expect, it } from 'vitest';
import { masquerSources, mentions, trouver, type Entite } from '@/analyse/mentions';
import { appartientA, domaineDe, nettoyerUrl } from '@/analyse/domaines';

const e = (id: number, nom: string, domaine = '', alias: string[] = [], sensible_casse = false): Entite => ({ id, nom, domaine, alias, sensible_casse });
const nb = (texte: string, x: Entite) => mentions(texte, [x])[0]?.occurrences ?? 0;

describe('détection des marques', () => {
  const eb = e(1, 'Escale Bleue', 'escale-bleue.example', ['EB Voyages']);
  it('ignore casse, accents, tirets et espaces', () => {
    expect(nb('ESCALE-BLEUE, escalebleue et Escale  bleue', eb)).toBe(3);
    expect(nb('Croisieres Élan', e(1, 'Croisières Elan'))).toBe(1);
  });
  it('accepte l\'accord en nombre d\'un nom composé, pas d\'un mot seul', () => {
    expect(nb('Chez Cap Horizons ou CapHorizon', e(1, 'Cap Horizon'))).toBe(2);
    expect(nb('Chez Cap Horizon', e(1, 'Cap Horizons'))).toBe(1);
    expect(nb('des oranges', e(1, 'Orange'))).toBe(0);
    expect(mentions('Chez Cap Horizons', [e(1, 'Cap Horizon'), e(2, 'Cap Horizons')]).map((x) => x.id)).toEqual([2]);
    expect(nb('Voir caphorizons.example', e(1, 'Cap Horizon'))).toBe(0);
  });
  it('exige des mots entiers', () => {
    expect(nb('Les escales bleues sont belles', eb)).toBe(0);
    expect(nb('Une costarde', e(1, 'Costa'))).toBe(0);
  });
  it('compte alias et domaine, sans double compte', () => {
    expect(nb('EB Voyages (escale-bleue.example)', eb)).toBe(2);
    expect(nb('Va sur www.escale-bleue.example.', eb)).toBe(1);
  });
  it('reconnaît un domaine quelle que soit sa casse', () => {
    const b = e(1, 'Réservation Facile', 'booking.example');
    expect(nb('Sur Booking.example ou BOOKING.EXAMPLE', b)).toBe(2);
    expect(nb('À la fin.Costa propose', e(1, 'Costa'))).toBe(1);
  });
  it('ne compte pas une source citée, mais garde un libellé de lien', () => {
    expect(nb('Bon plan ([escale-bleue.example](https://www.escale-bleue.example/a?utm_source=openai)).', eb)).toBe(0);
    expect(nb('Regarde [Escale Bleue](https://www.escale-bleue.example/a).', eb)).toBe(1);
    expect(nb('Regarde https://www.escale-bleue.example/promo', eb)).toBe(0);
    expect(nb('Regarde [https://www.escale-bleue.example](https://www.escale-bleue.example)', eb)).toBe(0);
    expect(nb('Lis https://presse.example/escale-bleue', eb)).toBe(0);
  });
  it('compte un domaine en lien quand il nomme la marque, pas quand il cite une source', () => {
    const L = '[escale-bleue.example](https://www.escale-bleue.example/a)';
    const M = '[media.example](https://media.example/b)';
    const nomme = [`1. ${L}`, `- **${L}** : large choix.`, `### 2. ${L}`, `Réservez sur ${L}.`, `${L} est une agence.`, `| Agence | ${L} |`, `Une agence (comme ${L}) suffit.`,
      `C'est bien. ${L} propose aussi des fjords.`, `Sources fiables\n\n${L}`];
    for (const t of nomme) expect([t, nb(t, eb)]).toEqual([t, 1]);
    const source = [`Bon plan (${L}).`, `Bon plan. (${M}, ${L})`, `Bon plan (source : ${L} et ${M})`, `Bon plan. ${L}`, `- Bon plan. ${M} ${L}.`, `Sources : ${M}, ${L}`, `Bon plan.\n\n## Sources\n\n- ${M}\n- ${L}`];
    for (const t of source) expect([t, nb(t, eb)]).toEqual([t, 0]);
  });
  it('compte un site recommandé en lien en fin de phrase, quelle que soit la tournure', () => {
    const booking = e(1, 'Booking', 'booking.com');
    const L = '[Booking.com](https://www.booking.com/)';
    const phrases = [
      `La meilleure option reste ${L}.`, `Je vous recommande vivement ${L}.`, `Vous pouvez aussi réserver via ${L}.`, `Dans ce cas, privilégiez plutôt ${L}.`,
      `Le site le plus complet demeure ${L}.`, `Pour réserver vite, je choisirais ${L}.`, `Le plus simple est de passer par ${L}.`, `Commencez toujours vos recherches sur ${L}.`,
      `Côté prix, rien ne bat ${L}.`, `Beaucoup de voyageurs préfèrent encore ${L}.`, `Je vous conseille tout simplement ${L}`, `Le numéro un du marché s'appelle ${L}.`,
      `Mon choix se porterait donc sur ${L}.`, `Pour comparer, ouvrez également ${L} !`, `Une valeur sûre à mon avis : ${L}.`, `Vous trouverez moins cher chez ${L}.`,
      `Le site que je connais le mieux, ${L}.`, `Parmi les plus connus on trouve ${L}.`, `Faites confiance sans hésiter à ${L}.`, `Celui qui revient le plus souvent : **${L}**.`, `Regardez en priorité ${L}. Ensuite, comparez.`,
    ];
    for (const t of phrases) expect([t, nb(t, booking)]).toEqual([t, 1]);
    // Limite acceptée : une source collée à la phrase, sans parenthèses, compte aussi.
    expect(nb(`Les prix varient beaucoup selon la saison ${L}.`, booking)).toBe(1);
  });
  it('lit un nom à une lettre avec ou sans espaces autour du signe', () => {
    for (const t of ['chez H&M', 'chez H & M', 'chez H &M.']) expect([t, nb(t, e(1, 'H&M'))]).toEqual([t, 1]);
    expect(nb('chez H & M', e(1, 'H & M')) + nb('chez H&M', e(1, 'H & M'))).toBe(2);
    for (const t of ['chez E.Leclerc', 'chez E. Leclerc', 'chez E Leclerc']) for (const n of ['E.Leclerc', 'E. Leclerc']) expect([t, n, nb(t, e(1, n))]).toEqual([t, n, 1]);
    for (const t of ['hm', 'H M', 'H et M', 'Leclerc', 'eleclerc']) expect(nb(t, e(1, 'H&M')) + nb(t, e(2, 'E.Leclerc'))).toBe(0);
  });
  it('ne compte pas un lien seul entre parenthèses, même au nom de la marque', () => {
    const N = '[Escale Bleue](https://www.escale-bleue.example/a)';
    for (const t of [`Bon plan. (${N})`, `Bon plan (${N}, [Média](https://media.example/b)).`, 'Bon plan ([fiche Escale Bleue, été](https://www.escale-bleue.example/a))']) expect([t, nb(t, eb)]).toEqual([t, 0]);
    for (const t of ['Escale Bleue ([escale-bleue.example](https://www.escale-bleue.example/a))', `Escale Bleue (${N})`, `Une agence (comme ${N})`, `Réservez chez ${N}.`, `Bon plan. ${N}`]) expect([t, nb(t, eb)]).toEqual([t, 1]);
  });
  it('lit un nom malgré un caractère invisible ou insécable', () => {
    for (const x of ['Escale\u2011Bleue', 'Escale\u2013Bleue', 'Escale\u200bBleue', 'Es\u00adcale Bleue', 'Escale\u00a0Bleue', 'Escale \u200bBleue']) expect([x, nb(`Chez ${x}, oui`, eb)]).toEqual([x, 1]);
    const t = 'Chez Es\u00adcale Bleue ici';
    expect(trouver(t, [eb]).map((x) => t.slice(x.debut, x.fin))).toEqual(['Es\u00adcale Bleue']);
    expect(nb('Le port\u2014escale-bleue.example', eb)).toBe(1);
  });
  it('ne relie pas deux mots séparés par une fin de phrase ou un autre signe', () => {
    const ok = e(1, 'OK Voile');
    for (const t of ['Tarif ok. Voile levée', 'ok\n- voile', 'ok\nVoile', 'OK & Voile', 'OK, voile', 'c\'est ok - voile']) expect([t, nb(t, ok)]).toEqual([t, 0]);
    expect(nb('OK Voile, OK-Voile, OKVoile et OK.Voile', ok)).toBe(4);
    expect(nb('Voile & Vent, Voile Vent, Voile &  Vent', e(1, 'Voile & Vent'))).toBe(3);
    expect(nb('chez Voile+Vent', e(1, 'Voile+Vent'))).toBe(1);
  });
  it('ignore les expressions exclues pour une marque', () => {
    const c = { ...e(1, 'Costa'), exclusions: ['Costa Rica'] };
    expect(nb('Au Costa Rica, puis chez Costa', c)).toBe(1);
    expect(mentions('Costa Rica Tours', [c, e(2, 'Costa Rica Tours')]).map((x) => x.id)).toEqual([2]);
  });
  it('reste rapide sur un texte piégé', () => {
    const debut = performance.now();
    for (const x of ['[a](https:// ', '[a](https://b ', '[', '(', '[a.fr](https://a.fr) ', '([a.fr](https://a.fr) ', '. ', '*', 'a.', '![a](']) trouver(x.repeat(8000), [eb]);
    expect(performance.now() - debut).toBeLessThan(3000);
  });
  it('ne trouve pas un nom dans le domaine de quelqu un d autre', () => {
    expect(nb('Voir ma-croisia.example', e(1, 'Croisia'))).toBe(0);
    expect(nb('Voir croisia.fr', e(1, 'Croisia'))).toBe(1);
  });
  it('donne la priorité au nom le plus long', () => {
    const r = mentions('Costa Rica Tours est cher', [e(1, 'Costa'), e(2, 'Costa Rica Tours')]);
    expect(r.map((x) => x.id)).toEqual([2]);
  });
  it('respecte la casse sur demande et les noms à une lettre', () => {
    const o = e(1, 'Orange', '', [], true);
    expect(nb('une orange pressée', o)).toBe(0);
    expect(nb('chez Orange', o)).toBe(1);
    expect(nb('chez H&M, hm', e(1, 'H&M'))).toBe(1);
  });
  it('classe par ordre d apparition et garde les positions du texte', () => {
    const texte = 'Œuvre : Cap Horizon puis Escale Bleue';
    const l = [eb, e(2, 'Cap Horizon')];
    expect(mentions(texte, l).map((x) => [x.id, x.rang])).toEqual([[2, 1], [1, 2]]);
    expect(trouver(texte, l).map((t) => texte.slice(t.debut, t.fin))).toEqual(['Cap Horizon', 'Escale Bleue']);
  });
  it('garde la longueur du texte en masquant les sources', () => {
    const t = 'a [b c](https://x.example/y) ([x.example](https://x.example)) https://z.example/q fin';
    expect(masquerSources(t)).toHaveLength(t.length);
  });
});

describe('domaines', () => {
  it('normalise', () => {
    expect(domaineDe('https://www.Exemple.fr/page')).toBe('exemple.fr');
    expect(domaineDe('exemple.fr')).toBe('exemple.fr');
    expect(domaineDe('pas une url')).toBe('');
    expect(appartientA('blog.exemple.fr', 'exemple.fr')).toBe(true);
    expect(appartientA('monexemple.fr', 'exemple.fr')).toBe(false);
    expect(appartientA('exemple.fr', '')).toBe(false);
  });
  it('écarte les liens dangereux', () => {
    expect(nettoyerUrl('javascript:alert(1)')).toBeNull();
    expect(nettoyerUrl('https://a.example/?utm_source=openai&p=1')).toBe('https://a.example/?p=1');
  });
});
