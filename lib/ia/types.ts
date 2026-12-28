export type IdIA = 'claude' | 'groq';

/** Ce que la page a le droit de savoir : jamais la clé. */
export type Presentation = { id: IdIA; nom: string; chez: string };

export type Bilan = { entree: number; sortie: number; /** Faux si la réponse a été coupée. */ complet: boolean };

export type IA = Presentation & {
  modele: string;
  /** Écrit la réponse, morceau par morceau si l'IA le permet, sinon d'un seul coup. */
  ecrit(note: string, signal?: AbortSignal): AsyncGenerator<string, Bilan>;
};

/** Une erreur d'une IA, sous la même forme pour toutes. */
export class ErreurIA extends Error {
  readonly ia: IdIA;
  readonly statut?: number;
  /** Secondes à attendre avant de réessayer, si l'IA le dit. */
  readonly attente?: number;
  constructor(ia: IdIA, message: string, statut?: number, attente?: number) {
    super(message);
    this.name = 'ErreurIA';
    this.ia = ia;
    this.statut = statut;
    this.attente = attente;
  }
}
