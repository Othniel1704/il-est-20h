/** L'endroit où la note hésite. `a` et `b` : les deux possibilités, quand elles sont écrites. */
export type Hesitation = { extrait: string; a?: string; b?: string; nom?: string };

const JOUR = 'lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|demain|matin|midi|soir';
const ARTICLE = "(?:(?:le|la|les|un|une|à|a|chez|sa|son|ses|mon|ma|plut[oô]t|bien|peut[ -]?[êe]tre)\\s+|l['’])*";
const LIAISON = /^(chez|pour|avec|dans|sur|sous|avant|apr[eè]s|selon|mais|sans|vers|par|puis|car)$/i;
const MOT = '[\\p{L}\\d]+(?:[.,]\\d+)?';

const MOTIFS: { re: RegExp; lit(m: RegExpMatchArray): Hesitation }[] = [
  {
    /* « 2 couches, peut-être 3 » */
    re: /(\d+)\s*(\p{L}{3,})?[\s,]+(?:peut[ -]?[êe]tre|voire|ou plut[oô]t)\s+(\d+)/iu,
    lit: (m) => ({ extrait: m[0], a: m[1], b: m[3], nom: m[2] }),
  },
  {
    /* « lundi ou mardi », « le 4 ou le 5 », « 2 ou 3 carreaux » */
    re: new RegExp(`(?<![\\p{L}\\d])(${MOT})\\s+ou\\s+${ARTICLE}(${MOT})(?:\\s+(\\p{L}{3,}))?`, 'iu'),
    lit: (m) => {
      const nombres = /^\d/.test(m[1]) && /^\d/.test(m[2]);
      const nom = nombres && m[3] && !LIAISON.test(m[3]) ? m[3] : undefined;
      return { extrait: m[3] && !nom ? m[0].slice(0, -m[3].length) : m[0], a: m[1], b: m[2], nom };
    },
  },
  {
    /* « mercredi 7 h, non jeudi » */
    re: new RegExp(
      `(?<!\\p{L})(${JOUR})([^.;:?\\n]{0,14}),\\s*(?:euh\\s+)?non[\\s,]+(?:le\\s+)?(${JOUR})(?!\\p{L})`,
      'iu',
    ),
    lit: (m) => ({ extrait: m[0], a: m[1], b: m[3] }),
  },
  {
    /* « pose ?? », « couleur à voir » */
    re: /[^.,;:?\n]{3,70}?(?:\s*\?+|\s+(?:à|a) (?:voir|confirmer|v[ée]rifier|pr[ée]ciser)[^.,;:?\n]{0,30})/iu,
    lit: (m) => ({ extrait: m[0] }),
  },
];

/** Cherche, sans IA, la première hésitation écrite dans la note. */
export function hesite(note: string): Hesitation | null {
  for (const { re, lit } of MOTIFS) {
    const m = note.match(re);
    if (!m) continue;
    const h = lit(m);
    if (h.a && h.b && h.a.toLowerCase() === h.b.toLowerCase()) continue;
    return { ...h, extrait: h.extrait.trim() };
  }
  return null;
}
