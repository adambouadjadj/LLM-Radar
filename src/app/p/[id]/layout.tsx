import type { ReactNode } from 'react';
import { Cadre } from '@/composants/cadre';
import { projetDe } from '@/composants/projet';

export default async function CadreProjet({ children, params }: { children: ReactNode; params: Promise<{ id: string }> }) {
  return <Cadre projet={(await projetDe(params)).id}>{children}</Cadre>;
}
