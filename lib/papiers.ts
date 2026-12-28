import { centimes, euros, type Document, type Ligne } from './document.ts';

export type IdPapier = 'cr' | 'devis' | 'relance' | 'situation' | 'reserves';

export type Papier = {
  id: IdPapier;
  nom: string;
  /** Ce que le patron a griffonné. */
  note: string;
  /** Le doute que Claude signale, et les deux réponses possibles. */
  question: string;
  choix: [string, string];
  parDefaut: 0 | 1;
  /** Le document préparé, selon la réponse. ==texte== surligne le passage concerné par le doute. */
  doc: (choix: 0 | 1) => Document;
  /** Le plan proposé au dirigeant, sous la scène. */
  il: string;
  ia: string;
  vous: string;
  mesure: string;
};

const compteRendu: Papier = {
  id: 'cr',
  nom: 'Compte rendu',
  note: 'placo 1er étage fini. élec jeudi, non vendredi ? manque 2 portes coupe-feu, Karim appelle. réunion mardi 8 h',
  question: 'Vous avez noté jeudi, puis vendredi. Quel jour vient l’électricien ?',
  choix: ['Jeudi', 'Vendredi'],
  parDefaut: 1,
  doc: (c) => ({
    titre: 'Compte rendu de chantier',
    sousTitre: 'Résidence Les Tilleuls',
    lignes: [
      { texte: 'Avancement', style: 'titre' },
      { texte: 'Cloisons du 1er étage', valeur: 'Terminées' },
      { texte: 'À faire', style: 'titre' },
      { texte: 'Relancer pour les 2 portes coupe-feu', valeur: 'Karim' },
      { texte: 'Passage de l’électricien', valeur: `==${['jeudi', 'vendredi'][c]}==` },
      { texte: 'Prochaine réunion', valeur: 'mardi, 8 h', style: 'total' },
    ],
  }),
  il: 'Un modèle de compte rendu et une note vocale dictée en sortant du chantier.',
  ia: 'Range la note par lot, sort les décisions et la liste des actions, avec un nom en face de chacune.',
  vous: 'La relecture, et ce que vous dites au maître d’ouvrage.',
  mesure: 'Le délai entre la réunion et l’envoi du compte rendu.',
};

const POSTES_DEVIS: [string, number][] = [
  ['Dépose et évacuation', 480],
  ['Faïence, 18 m² à 62 €', 18 * 62],
  ['Carrelage au sol, 6 m² à 68 €', 6 * 68],
  ['Receveur 120 × 80 et paroi', 1150],
  ['Plomberie', 890],
];

const devis: Papier = {
  id: 'devis',
  nom: 'Devis',
  note: 'Mme Lefort, salle de bain 6 m². tout déposer, carrelage sol, faïence 18 m², receveur 120 x 80 + paroi, plomberie',
  question: 'TVA à 10 % : le logement a bien plus de deux ans ?',
  choix: ['Oui, 10 %', 'Non, 20 %'],
  parDefaut: 0,
  doc: (c) => {
    const ht = POSTES_DEVIS.reduce((s, [, prix]) => s + prix, 0);
    const taux = [10, 20][c];
    const tva = centimes((ht * taux) / 100);
    return {
      titre: 'Devis',
      sousTitre: 'Mme Lefort, salle de bain. Prix tirés de vos anciens devis.',
      lignes: [
        ...POSTES_DEVIS.map(([texte, prix]): Ligne => ({ texte, valeur: euros(prix) })),
        { texte: 'Total HT', valeur: euros(ht), style: 'total' },
        { texte: `==TVA ${taux} %==`, valeur: euros(tva) },
        { texte: 'Total TTC', valeur: euros(centimes(ht + tva)), style: 'gros' },
      ],
    };
  },
  il: 'Vos dix derniers devis et votre liste de prix.',
  ia: 'Part de votre note de visite, retrouve vos prix et monte une première version complète.',
  vous: 'Le prix, la marge et la signature.',
  mesure: 'Le délai entre la visite et l’envoi du devis.',
};

const relance: Papier = {
  id: 'relance',
  nom: 'Relance',
  note: 'facture 118, Mme Morel, 4 860 €. devait payer le 30 août. déjà relancée 1 fois !!',
  question: 'C’est la deuxième relance, mais Mme Morel est cliente depuis 2019. Quel ton ?',
  choix: ['Cordial', 'Ferme'],
  parDefaut: 0,
  doc: (c) => {
    const corps = [
      [
        '==Sauf erreur de ma part, la facture n° 118, de 4 860 € TTC, prévue le 30 août, reste à régler.==',
        'Pouvez-vous me dire quand part le virement ? Si c’est déjà fait, ne tenez pas compte de ce message.',
      ],
      [
        '==La facture n° 118, de 4 860 € TTC, devait être réglée le 30 août. C’est ma deuxième relance.==',
        'Merci de faire partir le virement d’ici vendredi, ou de m’appeler aujourd’hui pour fixer une date.',
      ],
    ][c];
    return {
      titre: 'Relance',
      sousTitre: 'À : Mme Morel. Objet : facture n° 118',
      lignes: ['Bonjour Madame Morel,', ...corps, 'Bonne journée,'].map((texte): Ligne => ({ texte, style: 'para' })),
    };
  },
  il: 'La liste de vos factures ouvertes et deux ou trois mails qui vous ressemblent.',
  ia: 'Repère les retards et rédige un mail par client, avec le bon historique.',
  vous: 'Le choix de relancer ou non, et le ton avec vos clients fidèles.',
  mesure: 'Le délai moyen de paiement et le nombre de relances parties à temps.',
};

const DEJA_FACTURE = 41600;

const situation: Papier = {
  id: 'situation',
  nom: 'Situation',
  note: 'situation n° 3, les Tilleuls. maçonnerie finie, cloisons 75 %, plomberie 60 % ?',
  question: 'Plomberie : 60 % dans votre note, 50 % dans le dernier compte rendu. Lequel est juste ?',
  choix: ['60 %', '50 %'],
  parDefaut: 0,
  doc: (c) => {
    const lots: [string, number, number][] = [
      ['Maçonnerie', 38000, 100],
      ['Cloisons', 24000, 75],
      ['Plomberie', 24000, [60, 50][c]],
    ];
    const realise = lots.reduce((s, [, marche, pct]) => s + (marche * pct) / 100, 0);
    const mois = realise - DEJA_FACTURE;
    return {
      titre: 'Situation de travaux n° 3',
      sousTitre: 'Résidence Les Tilleuls. Montants HT.',
      lignes: [
        ...lots.map(([nom, marche, pct], i): Ligne => ({
          texte: `${nom}, ${i === 2 ? `==${pct} %==` : `${pct} %`} de ${euros(marche)}`,
          valeur: euros((marche * pct) / 100),
        })),
        { texte: 'Travaux réalisés', valeur: euros(realise), style: 'total' },
        { texte: 'Situations 1 et 2', valeur: euros(-DEJA_FACTURE) },
        { texte: 'Retenue de garantie, 5 %', valeur: euros(-mois * 0.05) },
        { texte: 'À facturer', valeur: euros(mois * 0.95), style: 'gros' },
      ],
    };
  },
  il: 'Le marché, les situations déjà envoyées et l’avancement du mois.',
  ia: 'Calcule l’avancement par lot, déduit ce qui est déjà facturé et signale les écarts.',
  vous: 'L’avancement réel, celui que vous avez vu sur place.',
  mesure: 'La date d’envoi de la situation, chaque mois.',
};

const reserves: Papier = {
  id: 'reserves',
  nom: 'Réserves',
  note: 'pavillon Martin : plinthe chambre 2, porte entrée frotte, prise cuisine HS, joint douche',
  question: 'Le joint de douche : vous l’envoyez à qui ?',
  choix: ['Carreleur', 'Plombier'],
  parDefaut: 0,
  doc: (c) => ({
    titre: 'Levée des réserves',
    sousTitre: 'Pavillon Martin. Trois messages prêts, un par artisan.',
    lignes: [
      { texte: 'Chambre 2, plinthe à refaire', valeur: 'Menuisier' },
      { texte: 'Entrée, porte qui frotte', valeur: 'Menuisier' },
      { texte: 'Cuisine, prise hors service', valeur: 'Électricien' },
      { texte: 'Salle de bain, joint de douche', valeur: `==${['Carreleur', 'Plombier'][c]}==` },
      { texte: 'Réserves ouvertes', valeur: '4', style: 'total' },
    ],
  }),
  il: 'Vos photos, vos notes de visite et la liste des artisans.',
  ia: 'Trie les réserves par corps d’état et prépare un message pour chaque artisan.',
  vous: 'La visite de contrôle et la levée finale.',
  mesure: 'Le nombre de jours entre la réception et la dernière réserve levée.',
};

export const PAPIERS: Papier[] = [compteRendu, devis, relance, situation, reserves];

export const RESTE = [
  '',
  'Plus qu’un papier.',
  'Encore deux papiers.',
  'Encore trois papiers.',
  'Encore quatre papiers.',
  'Le chantier est fini. Pas vous.',
];

/** Chaque papier signé rend une demi-heure : 20 h, 19 h 30, 19 h, 18 h 30, 18 h, 17 h 30. */
export function heureApres(signes: number) {
  const minutes = Math.round(20 * 60 - signes * 30);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`;
}
