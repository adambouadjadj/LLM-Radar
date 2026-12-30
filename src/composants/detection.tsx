'use client';
import { useState } from 'react';
import { trouver, type Entite } from '@/analyse/mentions';
import { pluriel } from './format';
import { Texte } from './texte';

// Même détection que celle des réponses, exécutée dans la page.
export function TestDetection({ marques, cible }: { marques: Entite[]; cible: Entite }) {
  const autre = marques.find((m) => m.id !== cible.id);
  const [t, setT] = useState(`${autre ? `Regardez d'abord ${autre.nom}, puis` : 'Regardez'} ${cible.nom} si le budget est serré.`);
  const n = trouver(t, marques).filter((x) => x.id === cible.id).length;
  return (
    <div className="pile">
      <label className="champ">Tester la détection<small>Collez une réponse d&apos;IA pour vérifier ce qui est reconnu, avec la fiche enregistrée.</small>
        <textarea value={t} onChange={(e) => setT(e.target.value)} style={{ minHeight: 130 }} /></label>
      <Texte texte={t} marques={marques} cible={cible.id} />
      <p className="aide" role="status">{n ? `${cible.nom} : ${pluriel(n, 'mention')}.` : `${cible.nom} n'est pas reconnue dans ce texte.`}</p>
    </div>
  );
}
