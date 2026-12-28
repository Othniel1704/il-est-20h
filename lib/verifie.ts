import { chiffresDe, connaisseur } from './garde-fous.ts';
import { hesite, type Hesitation } from './hesitation.ts';
import type { LigneIA, ReponseIA } from './schema.ts';

export type Option = { bouton: string; texte: string; valeur: string };

export type Doute =
  /** Rien à trancher : le visiteur relit quand même. */
  | { sorte: 'aucun' }
  /** Deux réponses possibles. ligne vaut -1 quand la réponse s'ajoute à la fin. */
  | { sorte: 'choix'; question: string; ligne: number; choix: [Option, Option] }
  /** Des prix que la note ne donne pas. */
  | { sorte: 'prix'; question: string; lignes: number[] };

/** La réponse de l'IA, une fois vérifiée et remise d'aplomb par le code. */
export type Redigee = Omit<ReponseIA, 'doute' | 'est_une_note'> & { doute: Doute };

export type Verifiee = {
  reponse: Redigee;
  /** Chiffres absents de la note, encore visibles : la page demande de les vérifier. */
  inventes: string[];
  /** Prix et réponses inventés, retirés avant que le visiteur les voie. */
  retires: string[];
};

/** Les seuls documents où une ligne sans prix veut dire « à chiffrer ». */
const CHIFFRES = /devis|facture|situation|avoir|chiffrage|estimation|remboursement/i;

const net = (s: string, max: number) =>
  s
    .replace(/\s*[—–]\s*/g, ', ')
    .replace(/\u2011/g, '-')
    .replace(/\*\*|==|^#+\s*/g, '')
    .trim()
    .slice(0, max);

const plat = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const mots = (s: string): string[] => plat(s).match(/[\p{L}\d]+/gu) ?? [];
const possede = (s: string, mot: string) => mots(s).includes(plat(mot));
const enTete = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const echappe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** « 3 fenêtre » → « 3 fenêtres ». Les abréviations (m², h, kg) ne bougent pas. */
export const accorde = (unite: string, n: number) =>
  n >= 2 && /^\p{L}{3,}$/u.test(unite) && !/[sxz]$/i.test(unite) ? `${unite}s` : unite;

/** Écrit la réponse choisie à la place de l'hésitation : « lundi ou mardi » devient « mardi ». */
function remplace(texte: string, h: Hesitation, choisi: string): string | null {
  const mot = (m: string) => `(?<![\\p{L}\\d])${echappe(m)}(?![\\p{L}\\d])`;
  /* « mercredi 7 h, non jeudi » → « jeudi 7 h » : ce qui suit la première possibilité est gardé */
  const entre = new RegExp(
    `${mot(h.a!)}(.{0,20}?)[\\s,]*(?<!\\p{L})(?:ou|non|voire|peut[ -]?[êe]tre)(?!\\p{L}).{0,14}?${mot(h.b!)}`,
    'iu',
  );
  if (entre.test(texte)) return texte.replace(entre, (_, suite: string) => `${choisi}${suite.replace(/[\s,]+$/, '')}`);
  for (const m of [h.a!, h.b!]) {
    const seul = new RegExp(mot(m), 'iu');
    if (seul.test(texte)) return texte.replace(seul, choisi);
  }
  return null;
}

/** Le doute sur « A ou B ». L'IA formule la question, le code écrit les deux lignes possibles. */
function douteEntreDeux(
  note: string,
  h: Hesitation,
  lignes: LigneIA[],
  ia: ReponseIA['doute'],
  question: string,
): Doute {
  const { a, b, nom } = { a: h.a!, b: h.b!, nom: h.nom ? ` ${h.nom}` : '' };
  const nombres = /^\d/.test(a);
  /* les mots de la note juste avant l'hésitation : « passer lundi ou mardi » vise la ligne « Passer » */
  const autour = mots(
    note
      .slice(0, note.indexOf(h.extrait))
      .split(/[.,;:\n]/)
      .at(-1)!,
  ).filter((m) => m.length > 3);
  const libres = lignes.map((l, i) => ({
    i,
    t: `${l.texte} ${l.valeur}`,
    ok: l.genre === 'action' || l.genre === 'phrase',
  }));
  const cible =
    libres.find((x) => x.ok && possede(x.t, a) && possede(x.t, b)) ??
    (nombres
      ? libres.find((x) => x.ok && h.nom && plat(x.t).includes(plat(h.nom).slice(0, 5)))
      : libres.find((x) => x.ok && (possede(x.t, a) || possede(x.t, b)))) ??
    libres.find((x) => x.ok && autour.some((m) => possede(x.t, m)));

  const option = (choisi: string): Option => {
    const bouton = enTete(choisi) + (nombres ? nom : '');
    const l = cible && lignes[cible.i];
    if (!l) return { bouton, texte: nom ? `Nombre de${nom}` : 'À retenir', valeur: choisi };
    const valeur = remplace(l.valeur, h, choisi);
    if (valeur !== null) return { bouton, texte: l.texte, valeur };
    const texte = remplace(l.texte, h, choisi);
    if (texte !== null) return { bouton, texte, valeur: l.valeur };
    return { bouton, texte: l.texte, valeur: choisi };
  };

  const parle = (q: string) => possede(q, a) || possede(q, b);
  const jours = /jour|quand|date|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche/i;
  const garde =
    question.endsWith('?') &&
    (parle(question) || jours.test(question)) &&
    [ia.choix_1, ia.choix_2].some((o) => parle(`${o.bouton} ${o.valeur}`));
  return {
    sorte: 'choix',
    question: garde ? question : `Vous notez « ${h.extrait} ». Que retient-on ?`,
    ligne: cible?.i ?? -1,
    choix: [option(a), option(b)],
  };
}

function choisitDoute(note: string, lignes: LigneIA[], r: ReponseIA, indice: number, retires: string[]): Doute {
  const connu = connaisseur(note);
  const h = hesite(note);
  const question = net(r.doute.question, 220);

  /* 1. la note écrit elle-même deux possibilités */
  if (h?.a && h.b) return douteEntreDeux(note, h, lignes, r.doute, question);

  /* 2. il manque des prix */
  const sansPrix = lignes.flatMap((l, i) => (l.genre === 'prix' && !l.prix_unitaire ? [i] : []));
  if (sansPrix.length)
    return {
      sorte: 'prix',
      question:
        sansPrix.length === 1
          ? `Votre note ne donne pas ce prix : « ${lignes[sansPrix[0]].texte} ». Vous le connaissez ?`
          : `Votre note ne donne pas ${sansPrix.length} prix. Vous les connaissez ?`,
      lignes: sansPrix,
    };

  /* 3. le doute trouvé par l'IA, s'il tient debout */
  const option = (o: ReponseIA['doute']['choix_1']): Option => ({
    bouton: net(o.bouton, 32),
    texte: net(o.texte, 320),
    valeur: net(o.valeur, 60),
  });
  const [un, deux] = [option(r.doute.choix_1), option(r.doute.choix_2)];
  const possible = (i: number) => lignes[i]?.genre === 'action' || lignes[i]?.genre === 'phrase';
  let ligne = indice;
  if (!possible(ligne)) ligne = lignes.findIndex((l, i) => possible(i) && [un.texte, deux.texte].includes(l.texte));
  const faux = [un, deux].flatMap(chiffresDe).filter((n) => !connu(n));
  const serieux =
    question.endsWith('?') &&
    un.bouton &&
    deux.bouton &&
    plat(un.bouton) !== plat(deux.bouton) &&
    !/^(ok|aucun)/i.test(un.bouton);

  if (serieux && !faux.length && possible(ligne)) {
    const l = lignes[ligne];
    const range = (o: Option): Option => {
      if (l.genre === 'phrase') return { ...o, texte: o.texte.length > 25 ? o.texte : l.texte, valeur: '' };
      /* la réponse est dans « valeur » : la ligne garde son intitulé */
      return o.valeur ? { ...o, texte: l.texte } : { ...o, texte: o.texte || l.texte };
    };
    const choix: [Option, Option] = [range(un), range(deux)];
    if (choix[0].texte + choix[0].valeur !== choix[1].texte + choix[1].valeur)
      return { sorte: 'choix', question, ligne, choix };
  }
  if (faux.length) retires.push(...faux.map((n) => n.toLocaleString('fr-FR')));

  /* 4. la note a un « ? » ou un « à voir » que personne n'a repris */
  if (h) {
    const cles = mots(h.extrait).filter((m) => m.length > 3);
    const i = lignes.findIndex(
      (l, k) => possible(k) && l.genre === 'action' && cles.some((m) => mots(l.texte).includes(m)),
    );
    const texte = lignes[i]?.texte ?? enTete(h.extrait.replace(/\s*\?+$/, ''));
    return {
      sorte: 'choix',
      question: `Vous notez « ${h.extrait} ». Vous avez la réponse ?`,
      ligne: i,
      choix: [
        { bouton: 'Je complète', texte, valeur: 'à compléter' },
        { bouton: 'À demander', texte, valeur: 'à demander' },
      ],
    };
  }
  return { sorte: 'aucun' };
}

/**
 * Vérifie ce que la forme imposée ne garantit pas, et répare ce qui peut l'être :
 * - un prix absent de la note est effacé : la ligne redevient « à chiffrer » ;
 * - hors devis et facture, un besoin de matériel n'attend pas de prix ;
 * - le doute vient d'abord de la note elle-même, l'IA ne fait que le formuler.
 */
export function verifie(note: string, r: ReponseIA): Verifiee | null {
  const connu = connaisseur(note);
  const retires: string[] = [];
  const titre = net(r.titre, 60);
  const gardees = r.lignes.filter((l) => net(l.texte, 320)).slice(0, 14);
  if (!gardees.length || !titre) return null;
  const chiffre = CHIFFRES.test(titre) || gardees.some((l) => l.genre === 'prix' && l.prix_unitaire > 0);

  const lignes = gardees.map((l): LigneIA => {
    const texte = net(l.texte, 320);
    let valeur = net(l.valeur, 60);
    const quantite = Math.max(0, Number(l.quantite) || 0);
    const unite = accorde(net(l.unite, 16), quantite);
    const vide = { quantite: 0, unite: '', prix_unitaire: 0 };
    if (l.genre === 'prix' && chiffre) {
      let prix_unitaire = Math.max(0, Number(l.prix_unitaire) || 0);
      if (!connu(prix_unitaire)) {
        retires.push(prix_unitaire.toLocaleString('fr-FR'));
        prix_unitaire = 0;
      }
      return { genre: 'prix', texte, valeur: '', quantite, unite, prix_unitaire };
    }
    if (l.genre === 'prix') valeur ||= quantite ? `${quantite.toLocaleString('fr-FR')} ${unite}`.trim() : '';
    /* « Prévoir 3 gars : 3 » : la valeur répète le texte */
    if (valeur && plat(` ${texte} `).match(new RegExp(`(?<![\\p{L}\\d])${echappe(plat(valeur))}(?![\\p{L}\\d])`, 'u')))
      valeur = '';
    return { ...vide, genre: l.genre === 'prix' ? 'action' : l.genre, texte, valeur };
  });

  const indice = gardees.indexOf(r.lignes[Math.trunc(r.doute.ligne)]);
  const doute = choisitDoute(note, lignes, r, indice, retires);
  const reponse: Redigee = {
    titre,
    sous_titre: net(r.sous_titre, 120),
    tva: chiffre && r.tva > 0 && r.tva <= 30 ? r.tva : 0,
    lignes,
    doute,
  };
  const vus = [
    ...lignes.flatMap((l) => [...chiffresDe(l), l.quantite]),
    ...(doute.sorte === 'choix' ? doute.choix.flatMap(chiffresDe) : []),
    reponse.tva,
  ];
  const absents = (n: number[]) => [...new Set(n.filter((x) => !connu(x)).map((x) => x.toLocaleString('fr-FR')))];
  return { reponse, inventes: absents(vus), retires: [...new Set(retires)] };
}
