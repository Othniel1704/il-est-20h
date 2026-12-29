/** Le rythme de la visite, en secondes. La scène, les feuilles et le son s'y réfèrent tous. */

/** Le survol de nuit, puis l'écart entre deux papiers qui se collent à la vitre. */
export const OUVERTURE = 1.9;
export const POSE = 0.1;
/** Un papier vient de la vitre jusqu'au visiteur, ou y retourne. */
export const DECROCHE = 0.5;
/** Le pliage, puis le vol de l'avion. */
export const PLI = 1;
export const VOL = 2.4;
/** L'heure recule peu après le départ de l'avion. */
export const RECUL = PLI + 0.2;
/** La sortie par la fenêtre, et le moment où le texte de fin arrive. */
export const SORTIE = 3.6;
export const TEXTE_FIN = 2.6;
/** L'écran qui prépare le document : la note en grand, puis une ligne toutes les 75 ms. */
export const NOTE = 0.85;
export const LIGNE = 0.075;
