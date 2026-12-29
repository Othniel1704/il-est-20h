import type { Presentation } from './types.ts';

/** À qui part la note du visiteur. Ailleurs, la page dit « l'IA » : ici, elle doit le vrai nom. */
export function destinataire(ias: Presentation[]) {
  if (ias[0]?.id !== 'claude') return `Groq, qui fait tourner ${ias.map((ia) => ia.nom).join(' et ') || 'l’IA'}`;
  return ias.some((ia) => ia.id === 'groq') ? 'Claude, ou à Groq en secours' : 'Claude, d’Anthropic';
}
