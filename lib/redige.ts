import type { Document } from './document.ts';
import { verifie, type Redigee } from './verifie.ts';
import { iasDisponibles } from './ia/index.ts';
import { ErreurIA, type Bilan, type IA } from './ia/types.ts';
import { litPartiel } from './json-partiel.ts';
import { enDocument } from './reponse.ts';
import { LigneIA, ReponseIA } from './schema.ts';

export type Evenement =
  | { t: 'ecrit'; doc: Document }
  | { t: 'fin'; reponse: Redigee; inventes: string[]; retires: string[]; secondes: number; ia: string }
  | { t: 'non'; raison: 'pas_une_note' | 'illisible' };

export type Mesure = { ia: string; ms: number; entree: number; sortie: number; complet: boolean };

type Options = {
  signal?: AbortSignal;
  mesure?(m: Mesure): void;
  /** Reçoit la réponse de l'IA avant toute vérification. Sert au banc d'essai. */
  brute?(r: ReponseIA): void;
  /** Appelé quand une IA échoue et qu'on passe à la suivante. */
  bascule?(e: unknown, ia: IA): void;
  ias?: IA[];
  /** Attente maximale, en secondes, quand la dernière IA demande de patienter. */
  patience?: number;
};

const pause = (s: number) => new Promise((r) => setTimeout(r, s * 1000));

/**
 * Fait rédiger une note et raconte ce qui se passe au fur et à mesure.
 * Si une IA est en panne, sans crédit ou saturée, la suivante prend le relais.
 * Utilisé par la route du site et par `npm run evaluer`, pour tester exactement ce que voit le visiteur.
 */
export async function* redige(note: string, options: Options = {}): AsyncGenerator<Evenement> {
  const { signal, bascule, ias = iasDisponibles(), patience = 8 } = options;
  let derniere: unknown = new Error('Aucune clé');
  for (const [i, ia] of ias.entries()) {
    try {
      const illisible = yield* avec(ia, note, options);
      if (!illisible) return;
      if (i === ias.length - 1) return yield { t: 'non', raison: 'illisible' };
      bascule?.(new ErreurIA(ia.id, 'réponse illisible', 502), ia);
    } catch (e) {
      if (signal?.aborted) throw e;
      derniere = e;
      if (i < ias.length - 1) bascule?.(e, ia);
    }
  }
  const attente = derniere instanceof ErreurIA && derniere.statut === 429 ? derniere.attente : undefined;
  if (attente && attente <= patience) {
    await pause(attente + 0.5);
    if (yield* avec(ias.at(-1)!, note, options)) yield { t: 'non', raison: 'illisible' };
    return;
  }
  throw derniere;
}

/** Renvoie vrai si la réponse est inutilisable : à l'IA suivante d'essayer. */
async function* avec(ia: IA, note: string, { signal, mesure, brute }: Options): AsyncGenerator<Evenement, boolean> {
  const debut = Date.now();
  const flux = ia.ecrit(note, signal);
  let texte = '';
  let vues = -1;
  let morceaux = 0;
  let bilan: Bilan;
  for (;;) {
    const { done, value } = await flux.next();
    if (done) {
      bilan = value;
      break;
    }
    texte += value;
    morceaux++;
    const p = litPartiel(texte) as Partial<ReponseIA> | undefined;
    if (!p?.titre || p.sous_titre === undefined) continue;
    /* on n'affiche que les lignes entières */
    const lignes = (p.lignes ?? []).filter((l) => LigneIA.safeParse(l).success);
    if (lignes.length === vues) continue;
    vues = lignes.length;
    /* une réponse arrivée d'un seul coup est affichée par la page, ligne après ligne */
    if (morceaux === 1) continue;
    const doc = enDocument({ titre: p.titre, sous_titre: p.sous_titre, lignes, tva: 0 }, { totaux: false });
    yield { t: 'ecrit', doc };
  }
  const ms = Date.now() - debut;
  mesure?.({ ia: ia.modele, ms, ...bilan });
  if (!bilan.complet) return true;

  let brut: unknown;
  try {
    brut = JSON.parse(texte);
  } catch {
    return true;
  }
  const lu = ReponseIA.safeParse(brut);
  if (!lu.success) return true;
  brute?.(lu.data);
  if (!lu.data.est_une_note) {
    yield { t: 'non', raison: 'pas_une_note' };
    return false;
  }
  const ok = verifie(note, lu.data);
  if (!ok) return true;
  yield { t: 'fin', ...ok, secondes: Math.round(ms / 100) / 10, ia: ia.nom };
  return false;
}
