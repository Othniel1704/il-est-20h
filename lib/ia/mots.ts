import type { Presentation } from './types.ts';

/** Comment la page nomme l'IA branchée. Elle ne dit « Claude » que si c'est bien Claude. */
export function motsDe(ias: Presentation[]) {
  const claude = ias[0]?.id === 'claude';
  const relais = claude && ias.some((ia) => ia.id === 'groq');
  return {
    sujet: claude ? 'Claude' : 'L’IA',
    /** Le même, au milieu d'une phrase. */
    milieu: claude ? 'Claude' : 'l’IA',
    destinataire: relais
      ? 'Claude, ou à Groq en secours'
      : claude
        ? 'Claude, d’Anthropic'
        : `Groq, qui fait tourner ${ias.map((ia) => ia.nom).join(' et ') || 'l’IA'}`,
  };
}
