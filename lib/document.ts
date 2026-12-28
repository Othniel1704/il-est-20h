/** Un document affiché sur la feuille, qu'il soit préparé à l'avance ou rédigé en direct. */
export type Ligne = {
  texte: string;
  valeur?: string;
  /** total : ligne en gras avec un filet. gros : total final. para : phrase d'un courrier. titre : intertitre. */
  style?: 'total' | 'gros' | 'para' | 'titre';
  /** Ce que le visiteur peut corriger à la main sur cette ligne. */
  saisie?: 'tout' | 'texte' | 'montant';
};

export type Document = { titre: string; sousTitre: string; lignes: Ligne[] };

export const euros = (n: number) =>
  n.toLocaleString('fr-FR', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }) + ' €';

export const centimes = (n: number) => Math.round(n * 100) / 100;

/** Le document en texte simple, pour le presse-papiers. */
export const enTexte = (d: Document) =>
  [d.titre, d.sousTitre, '', ...d.lignes.map((l) => (l.valeur ? `${l.texte} : ${l.valeur}` : l.texte))]
    .join('\n')
    .replaceAll('==', '')
    .replace(/\n{3,}/g, '\n\n');
