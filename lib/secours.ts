import type { ReponseIA } from './reponse.ts';

/**
 * Le plan B, montré seulement si aucune IA ne répond, et toujours annoncé comme préparé à l'avance.
 * Il correspond au deuxième exemple (« Un petit devis »).
 */
const vide = { quantite: 0, unite: '', prix_unitaire: 0 };

export const SECOURS: ReponseIA = {
  est_une_note: true,
  titre: 'Devis',
  sous_titre: 'M. Petit, peinture du salon',
  lignes: [
    { genre: 'prix', texte: 'Peinture des murs du salon', valeur: '', quantite: 42, unite: 'm²', prix_unitaire: 28 },
    { genre: 'prix', texte: 'Peinture du plafond', valeur: '', quantite: 20, unite: 'm²', prix_unitaire: 24 },
    { genre: 'prix', texte: 'Déplacement des meubles', valeur: '', quantite: 1, unite: 'forfait', prix_unitaire: 150 },
    { ...vide, genre: 'action', texte: 'Nombre de couches', valeur: '2' },
  ],
  tva: 10,
  doute: {
    question: 'Vous notez 2 couches, « peut-être 3 ». Vos prix sont pour combien de couches ?',
    ligne: 3,
    choix_1: { bouton: '2 couches', texte: 'Nombre de couches comprises', valeur: '2' },
    choix_2: { bouton: '3 couches', texte: 'Nombre de couches comprises', valeur: '3' },
  },
};
