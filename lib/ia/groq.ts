import { z } from 'zod';
import { CONSIGNE, encadre } from '../consigne.ts';
import { ReponseIA } from '../schema.ts';
import { ErreurIA, type IA } from './types.ts';

const { $schema: _, ...FORME } = z.toJSONSchema(ReponseIA) as Record<string, unknown>;

/** Groq impose la forme, mais le modèle comprend mieux si on la lui décrit aussi. */
const FORMAT = `

LA RÉPONSE
Un objet JSON : est_une_note, titre, sous_titre, lignes, tva, doute.
- Chaque ligne a : genre, texte, valeur, quantite, unite, prix_unitaire. Ce qui ne s'applique pas vaut "" ou 0.
- tva : le taux écrit dans la note, sinon 0.
- doute : question, ligne (sa position dans lignes, en comptant à partir de 0), choix_1 et choix_2. Chaque choix a : bouton (1 à 4 mots), texte et valeur (la ligne réécrite avec cette réponse).`;

/**
 * Des modèles ouverts (GPT-OSS d'OpenAI, Qwen d'Alibaba) que Groq fait tourner gratuitement, dans une limite
 * par minute et par jour, propre à chaque modèle.
 * La limite compte la longueur demandée : on demande donc court. La réponse arrive d'un seul coup.
 */
export const groq = (cle: string, modele: string): IA => ({
  id: 'groq',
  nom: modele.startsWith('qwen/') ? 'Qwen' : 'GPT-OSS',
  chez: 'Groq',
  modele,
  async *ecrit(note, signal) {
    const base = process.env.GROQ_BASE_URL || 'https://api.groq.com';
    const delai = AbortSignal.timeout(15_000);
    let r: Response;
    try {
      r = await fetch(`${base}/openai/v1/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cle}` },
        body: JSON.stringify({
          model: modele,
          /* Qwen n'a droit qu'à 1 000 jetons écrits par minute : au-delà, Groq refuse la demande d'avance */
          max_completion_tokens: modele.startsWith('qwen/') ? 1000 : 2200,
          ...(modele.startsWith('qwen/')
            ? { reasoning_effort: 'low', reasoning_format: 'hidden' }
            : { reasoning_effort: 'medium', include_reasoning: false }),
          temperature: 0.2,
          messages: [
            { role: 'system', content: CONSIGNE + FORMAT },
            { role: 'user', content: encadre(note) },
          ],
          response_format: { type: 'json_schema', json_schema: { name: 'document', strict: true, schema: FORME } },
        }),
        signal: signal ? AbortSignal.any([signal, delai]) : delai,
      });
    } catch (e) {
      if (signal?.aborted) throw e;
      throw new ErreurIA('groq', e instanceof Error ? `${e.message} ${e.cause ?? ''}` : String(e));
    }
    const corps = await r.json().catch(() => null);
    if (!r.ok) {
      const attente = Number(r.headers.get('retry-after')) || undefined;
      throw new ErreurIA('groq', `${r.status} ${corps?.error?.message ?? r.statusText}`, r.status, attente);
    }
    const choix = corps?.choices?.[0];
    if (typeof choix?.message?.content !== 'string') throw new ErreurIA('groq', 'réponse vide', 502);
    yield choix.message.content;
    return {
      entree: corps.usage?.prompt_tokens ?? 0,
      sortie: corps.usage?.completion_tokens ?? 0,
      complet: choix.finish_reason === 'stop',
    };
  },
});
