import { creeLimite, noteValide } from '../../../lib/garde-fous.ts';
import { iasDisponibles } from '../../../lib/ia/index.ts';
import { ErreurIA } from '../../../lib/ia/types.ts';
import { explique } from '../../../lib/pannes.ts';
import { redige } from '../../../lib/redige.ts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const parVisiteur = creeLimite({ max: 12, fenetreMs: 10 * 60_000 });
const parInstance = creeLimite({ max: 300, fenetreMs: 60 * 60_000 });

const non = (statut: number, raison: string) => Response.json({ t: 'non', raison }, { status: statut });

function visiteur(req: Request) {
  return (
    req.headers.get('x-nf-client-connection-ip') ??
    req.headers.get('x-forwarded-for')?.split(',')[0].trim() ??
    'inconnu'
  );
}

/** La route n'accepte que les demandes venant du site lui-même. */
function memeSite(req: Request) {
  const origine = req.headers.get('origin');
  const hote = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
  try {
    return !!origine && new URL(origine).host === hote;
  } catch {
    return false;
  }
}

export async function POST(req: Request) {
  if (!memeSite(req)) return non(403, 'origine');
  if (Number(req.headers.get('content-length') ?? 0) > 6000) return non(413, 'longueur');

  let corps: { note?: unknown };
  try {
    corps = await req.json();
  } catch {
    return non(400, 'longueur');
  }
  const note = noteValide(corps?.note);
  if (!note) return non(400, 'longueur');
  const ias = iasDisponibles();
  if (!ias.length) return non(503, 'pause');
  if (!parVisiteur(visiteur(req)) || !parInstance('tous')) return non(429, 'trop');

  const encodeur = new TextEncoder();
  const stop = new AbortController();
  req.signal.addEventListener('abort', () => stop.abort());

  const flux = new ReadableStream<Uint8Array>({
    async start(sortie) {
      const envoie = (e: object) => sortie.enqueue(encodeur.encode(JSON.stringify(e) + '\n'));
      try {
        /* le journal ne garde que des mesures, jamais la note du visiteur */
        const suivi = redige(note, {
          ias,
          signal: stop.signal,
          mesure: (m) => console.log('papier', JSON.stringify(m)),
          bascule: (e, ia) => console.warn('papier', ia.modele, explique(e).cause, 'IA suivante.'),
        });
        for await (const e of suivi) envoie(e);
      } catch (e) {
        if (!stop.signal.aborted) {
          const p = explique(e);
          console.error('papier', p.cause, p.brut);
          envoie({ t: 'non', raison: e instanceof ErreurIA && e.statut === 429 ? 'sature' : 'pause' });
        }
      }
      try {
        sortie.close();
      } catch {
        /* le visiteur est parti */
      }
    },
    cancel() {
      stop.abort();
    },
  });

  return new Response(flux, {
    headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store, no-transform' },
  });
}
