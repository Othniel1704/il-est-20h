import Anthropic, { APIError } from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { CONSIGNE, encadre } from '../consigne.ts';
import { ReponseIA } from '../schema.ts';
import { ErreurIA, type IA } from './types.ts';

/* on lit la réponse nous-mêmes : si elle arrive coupée, le visiteur a un message clair */
const FORME = zodOutputFormat(ReponseIA).schema;

export const claude = (cle: string): IA => {
  const modele = process.env.MODELE_CLAUDE || 'claude-haiku-5-5';
  return {
    id: 'claude',
    nom: 'Claude',
    chez: 'Anthropic',
    modele,
    async *ecrit(note, signal) {
      try {
        const client = new Anthropic({ apiKey: cle, maxRetries: 1, timeout: 20_000 });
        const flux = client.messages.stream(
          {
            model: modele,
            max_tokens: 3000,
            system: CONSIGNE,
            messages: [{ role: 'user', content: encadre(note) }],
            output_config: { effort: 'low', format: { type: 'json_schema', schema: FORME } },
          },
          { signal },
        );
        for await (const e of flux)
          if (e.type === 'content_block_delta' && e.delta.type === 'text_delta') yield e.delta.text;
        const { usage, stop_reason } = await flux.finalMessage();
        return { entree: usage.input_tokens, sortie: usage.output_tokens, complet: stop_reason === 'end_turn' };
      } catch (e) {
        if (!(e instanceof APIError)) throw e;
        throw new ErreurIA('claude', e.message, e.status, Number(e.headers?.get('retry-after')) || undefined);
      }
    },
  };
};
