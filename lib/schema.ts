import { z } from 'zod';

/**
 * La forme imposée à la réponse de l'IA.
 *
 * Deux choix importants :
 * - l'IA ne calcule jamais. Elle donne des quantités et des prix, le code fait les totaux ;
 * - tous les champs sont obligatoires, avec 0 ou "" quand l'information manque. L'IA ne peut donc
 *   pas « oublier » un prix en silence.
 */
export const LigneIA = z.object({
  genre: z.enum(['titre', 'action', 'prix', 'phrase']).describe('La sorte de ligne.'),
  texte: z.string(),
  valeur: z.string().describe('Pour une action : qui, quand ou combien. Sinon vide.'),
  quantite: z.number().describe('Pour un prix : la quantité. 0 si elle manque.'),
  unite: z.string().describe('Pour un prix : m², h, sac, forfait. Sinon vide.'),
  prix_unitaire: z.number().describe('Pour un prix : le prix écrit dans la note. 0 si elle ne le donne pas.'),
});

export const OptionIA = z.object({
  bouton: z.string().describe('Réponse en 1 à 4 mots.'),
  texte: z.string().describe('La ligne concernée, réécrite avec cette réponse.'),
  valeur: z.string().describe('La valeur de cette ligne avec cette réponse, ou vide.'),
});

export const ReponseIA = z.object({
  est_une_note: z.boolean().describe('false si le texte n’est pas une note de travail.'),
  titre: z.string(),
  sous_titre: z.string(),
  lignes: z.array(LigneIA),
  tva: z.number().describe('Taux de TVA écrit dans la note, en %. 0 si elle n’en parle pas.'),
  doute: z.object({
    question: z.string(),
    ligne: z.number().describe('Index, à partir de 0, de la ligne concernée.'),
    choix_1: OptionIA,
    choix_2: OptionIA,
  }),
});

export type LigneIA = z.infer<typeof LigneIA>;
export type ReponseIA = z.infer<typeof ReponseIA>;
