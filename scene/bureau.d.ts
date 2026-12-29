import type { Papier } from '../lib/papiers.ts';
import type { Trait } from '../lib/signature.ts';

export type Film = {
  video: string;
  nuit: string;
  jour: string;
  /** Prévenu quand le film joue, avec la seconde de départ, et quand il s'arrête (null). */
  bruit?(depart: number | null): void;
};

export type Scene = {
  /** Vrai si la fenêtre montre le film, faux si c'est la maquette en 3D. */
  film: boolean;
  /** Décolle un papier de la vitre. */
  decroche(id: string): void;
  /** Repose le papier sans le signer. */
  raccroche(id: string): void;
  /** Plie le papier signé en avion et le fait partir. */
  envole(id: string, signature: Trait[]): void;
  /** Le papier du visiteur : il part dehors, au premier plan. */
  envoleLibre(titre: string, signature: Trait[]): void;
  /** La caméra passe par la fenêtre. `true` : sans attendre. */
  sort(vite?: boolean): void;
  raz(): void;
  /** Vrai pendant qu'une feuille est ouverte : la scène ralentit pour laisser la place à la lecture. */
  lire(ouvert: boolean): void;
  detruit(): void;
};

export function creeScene(options: {
  cadre: HTMLElement;
  intro: HTMLElement;
  papiers: Pick<Papier, 'id' | 'nom' | 'note'>[];
  touche(id: string): void;
  /** Reçoit le nombre de papiers signés, avec les décimales pendant que l'heure recule. */
  heure(signes: number): void;
  /** Vrai quand le survol de nuit commence, faux quand les papiers sont posés. */
  ouverture?(enCours: boolean): void;
  /** Un film pour la vue de la fenêtre. Sans lui, la maquette en 3D est utilisée. */
  film?: Film;
  trace(g: CanvasRenderingContext2D, traits: Trait[], x: number, y: number, largeur: number, epaisseur: number): void;
}): Promise<Scene>;
