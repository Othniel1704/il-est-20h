export const LONGUEUR_MIN = 12;
export const LONGUEUR_MAX = 600;

/** Nettoie la note reçue. Renvoie null si elle n'est pas exploitable. */
export function noteValide(brut: unknown): string | null {
  if (typeof brut !== 'string') return null;
  const note = brut.replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, ' ').trim();
  return note.length >= LONGUEUR_MIN && note.length <= LONGUEUR_MAX ? note : null;
}

/* ------------------------------------------------------------------ les chiffres inventés */

const EN_LETTRES: Record<string, number> = {
  un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10,
  onze: 11, douze: 12, quinze: 15, vingt: 20, trente: 30, cent: 100, mille: 1000, demi: 0.5, demie: 0.5,
  premier: 1, première: 1, deuxième: 2, second: 2, seconde: 2, troisième: 3, quatrième: 4, cinquième: 5,
  /* les langues qu'on entend sur les chantiers : portugais, espagnol, turc, italien */
  dois: 2, duas: 2, três: 3, quatro: 4, cinco: 5, seis: 6, segundo: 2, terceiro: 3,
  dos: 2, tres: 3, cuatro: 4, tercero: 3,
  iki: 2, üç: 3, dört: 4, beş: 5, altı: 6, ikinci: 2, üçüncü: 3, dördüncü: 4,
  due: 2, tre: 3, quattro: 4, cinque: 5, sei: 6, secondo: 2, terzo: 3,
}; // prettier-ignore

/** Tous les nombres d'un texte. « 4 860 € », « 12,50 » et « 8h30 » donnent 4860, 12.5, 8 et 30. */
export function nombresDe(texte: string): number[] {
  const t = texte.toLowerCase().replace(/[²³]/g, ' ');
  const chiffres = t.match(/\d{1,3}(?:[\s\u00a0\u202f.]\d{3})+(?!\d)(?:,\d+)?|\d+(?:[.,]\d+)?/g) ?? [];
  const lus = chiffres.map((c) => {
    const milliers = /^\d{1,3}(?:[\s\u00a0\u202f.]\d{3})+(?:,\d+)?$/.test(c);
    return Number((milliers ? c.replace(/[\s\u00a0\u202f.]/g, '') : c).replace(',', '.'));
  });
  const mots = (t.match(/\p{L}+/gu) ?? []).filter((m) => m in EN_LETTRES).map((m) => EN_LETTRES[m]);
  return [...lus, ...mots];
}

/** Dit si un nombre se trouve dans la note. 0 et 1 passent toujours. */
export function connaisseur(note: string) {
  const connus = new Set([0, 1, ...nombresDe(note)]);
  /* « 4 860 » peut aussi avoir été lu comme 4 puis 860 : on accepte les deux lectures */
  for (const m of note.match(/\d+/g) ?? []) connus.add(Number(m));
  return (n: number) => connus.has(n);
}

/** Les nombres écrits en chiffres dans une ligne ou une réponse. */
export const chiffresDe = (l: { texte: string; valeur: string }) =>
  nombresDe(`${l.texte} ${l.valeur}`.replace(/\p{L}+/gu, ' '));

/* ------------------------------------------------------------------ les abus */

/**
 * Compteur par visiteur, gardé en mémoire. Sur un hébergement sans serveur fixe, chaque instance a le sien :
 * c'est un ralentisseur, pas un mur. Le vrai plafond est le crédit prépayé du compte API, sans rechargement automatique.
 */
export function creeLimite({ max, fenetreMs }: { max: number; fenetreMs: number }) {
  const passages = new Map<string, number[]>();
  return (cle: string, maintenant = Date.now()) => {
    const recents = (passages.get(cle) ?? []).filter((t) => maintenant - t < fenetreMs);
    const accepte = recents.length < max;
    if (accepte) recents.push(maintenant);
    passages.set(cle, recents);
    if (passages.size > 5000)
      for (const [k, v] of passages) if (v.every((t) => maintenant - t >= fenetreMs)) passages.delete(k);
    return accepte;
  };
}
