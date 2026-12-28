import { centimes, euros, type Document, type Ligne } from './document.ts';
import type { LigneIA, ReponseIA } from './schema.ts';
import type { Redigee } from './verifie.ts';

export type { LigneIA, ReponseIA };

export const A_CHIFFRER = 'à chiffrer';

const nombre = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 2 });

/** Une ligne de l'IA, avec le montant corrigé à la main par le visiteur s'il y en a un. */
export type LigneCorrigee = LigneIA & { montant?: number };

const montantDe = (l: LigneCorrigee) =>
  l.montant ?? (l.prix_unitaire > 0 ? centimes((l.quantite || 1) * l.prix_unitaire) : null);

function detailDe(l: LigneCorrigee) {
  const forfait = !l.unite || /^(forfait|ens|ensemble|u|unité)$/i.test(l.unite);
  if (l.quantite <= 0 || (forfait && l.quantite === 1)) return '';
  const prix = l.montant === undefined && l.prix_unitaire > 0 ? ` à ${euros(l.prix_unitaire)}` : '';
  /* « Fenêtres PVC, 3 » plutôt que « Fenêtres PVC, 3 fenêtres » */
  const repete = l.unite.length > 3 && l.texte.toLowerCase().includes(l.unite.toLowerCase().slice(0, -1));
  if (new RegExp(`(?<!\\d)${nombre(l.quantite)}(?!\\d)`).test(l.texte)) return prix && `, ${prix.trim()}`;
  return `, ${nombre(l.quantite)}${forfait || repete ? '' : ' ' + l.unite}${prix}`;
}

function ligneAffichee(l: LigneCorrigee): Ligne {
  if (l.genre === 'titre') return { texte: l.texte, style: 'titre' };
  if (l.genre === 'phrase') return { texte: l.texte, style: 'para', saisie: 'texte' };
  if (l.genre === 'action') return { texte: l.texte, valeur: l.valeur || undefined, saisie: 'tout' };
  const montant = montantDe(l);
  return {
    texte: l.texte + detailDe(l),
    valeur: montant === null ? l.valeur || A_CHIFFRER : euros(montant),
    saisie: 'montant',
  };
}

/** Met la réponse de l'IA en page et fait tous les calculs. */
export function enDocument(
  r: Pick<ReponseIA, 'titre' | 'sous_titre' | 'tva'> & { lignes: LigneCorrigee[] },
  { totaux = true } = {},
): Document {
  const lignes = r.lignes.map(ligneAffichee);
  if (!totaux) return { titre: r.titre, sousTitre: r.sous_titre, lignes };
  const montants = r.lignes.filter((l) => l.genre === 'prix').map(montantDe);
  if (montants.length && montants.every((m) => m !== null)) {
    const ht = centimes(montants.reduce((s: number, m) => s + m!, 0));
    if (r.tva > 0) {
      const tva = centimes((ht * r.tva) / 100);
      lignes.push(
        { texte: 'Total HT', valeur: euros(ht), style: 'total' },
        { texte: `TVA ${nombre(r.tva)} %`, valeur: euros(tva) },
        { texte: 'Total TTC', valeur: euros(centimes(ht + tva)), style: 'gros' },
      );
    } else if (montants.length > 1) lignes.push({ texte: 'Total', valeur: euros(ht), style: 'gros' });
  } else if (montants.length) lignes.push({ texte: 'Total', valeur: A_CHIFFRER, style: 'total' });
  return { titre: r.titre, sousTitre: r.sous_titre, lignes };
}

/** « 1 250,50 € » → 1250.5. Renvoie null si ce n'est pas un montant. */
export function lisMontant(saisie: string): number | null {
  const n = Number(saisie.replace(/[^\d,.-]/g, '').replace(',', '.'));
  return saisie.match(/\d/) && Number.isFinite(n) && n >= 0 && n < 1e8 ? centimes(n) : null;
}

/** Le document en cours de relecture, avec les corrections du visiteur. */
export type Corrigee = Omit<Redigee, 'lignes'> & { lignes: LigneCorrigee[] };

/** Applique la réponse du visiteur au doute : 0 pour la première, 1 pour la seconde. */
export function tranche(r: Corrigee, choix: 0 | 1): Corrigee {
  const d = r.doute;
  if (d.sorte === 'aucun') return r;
  if (d.sorte === 'prix') {
    const valeur = choix ? 'à demander' : '';
    return { ...r, lignes: r.lignes.map((l, i) => (d.lignes.includes(i) ? { ...l, valeur } : l)) };
  }
  const { texte, valeur } = d.choix[choix];
  if (d.ligne >= 0) return { ...r, lignes: r.lignes.map((l, i) => (i === d.ligne ? { ...l, texte, valeur } : l)) };
  /* le doute ne porte sur aucune ligne : la réponse est ajoutée à la fin */
  return { ...r, lignes: [...r.lignes, { genre: 'action', texte, valeur, quantite: 0, unite: '', prix_unitaire: 0 }] };
}
