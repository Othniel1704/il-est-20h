import { claude } from './claude.ts';
import { groq } from './groq.ts';
import type { IA, IdIA, Presentation } from './types.ts';

export const GPT_OSS = 'openai/gpt-oss-120b';
export const GPT_OSS_PETIT = 'openai/gpt-oss-20b';
export const QWEN = 'qwen/qwen3.8-27b';

const cle = (nom: string) => process.env[nom]?.trim().replace(/^["']|["']$/g, '') || '';

/**
 * Les IA utilisables, dans l'ordre d'essai. Il suffit d'une clé dans l'environnement.
 * Claude passe d'abord. Groq prend le relais, avec trois modèles qui ont chacun leur limite.
 */
export function iasDisponibles(seulement?: IdIA): IA[] {
  const ias: IA[] = [];
  const c = cle('ANTHROPIC_API_KEY');
  const g = cle('GROQ_API_KEY');
  if (c) ias.push(claude(c));
  if (g) {
    /* Qwen écrit le mieux, mais sa limite par minute est basse : GPT-OSS prend la suite dès qu'il est plein */
    const modeles = process.env.MODELE_GROQ?.split(',').map((m) => m.trim()) ?? [QWEN, GPT_OSS, GPT_OSS_PETIT];
    ias.push(...modeles.map((m) => groq(g, m)));
  }
  return seulement ? ias.filter((ia) => ia.id === seulement) : ias;
}

/** Pour la page : le nom des IA, une fois chacune. */
export function presentations(): Presentation[] {
  const vues = new Map(iasDisponibles().map(({ id, nom, chez }) => [nom, { id, nom, chez }]));
  return [...vues.values()];
}

/** Les modèles à départager dans le banc d'essai. */
export const aComparer = () => {
  const g = cle('GROQ_API_KEY');
  return g ? [groq(g, GPT_OSS), groq(g, QWEN)] : [];
};
