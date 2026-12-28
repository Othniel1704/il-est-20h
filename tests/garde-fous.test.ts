import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EXEMPLES } from '../lib/exemples.ts';
import { creeLimite, nombresDe, noteValide } from '../lib/garde-fous.ts';
import { hesite } from '../lib/hesitation.ts';
import { litPartiel } from '../lib/json-partiel.ts';
import { A_CHIFFRER, enDocument, lisMontant, tranche } from '../lib/reponse.ts';
import type { LigneIA, ReponseIA } from '../lib/schema.ts';
import { SECOURS } from '../lib/secours.ts';
import { accorde, verifie } from '../lib/verifie.ts';

const NOTE = EXEMPLES[1].note;
const net = (s?: string) => s?.replace(/\s/g, ' ');
const action = (texte: string, valeur = ''): LigneIA => ({
  genre: 'action',
  texte,
  valeur,
  quantite: 0,
  unite: '',
  prix_unitaire: 0,
});
const poste = (texte: string, prix_unitaire = 0, quantite = 1, unite = 'forfait'): LigneIA => ({
  genre: 'prix',
  texte,
  valeur: '',
  quantite,
  unite,
  prix_unitaire,
});
const RIEN = { bouton: '', texte: '', valeur: '' };
const ia = (titre: string, lignes: LigneIA[], doute: Partial<ReponseIA['doute']> = {}): ReponseIA => ({
  est_une_note: true, titre, sous_titre: '', lignes, tva: 0,
  doute: { question: '', ligne: 0, choix_1: RIEN, choix_2: RIEN, ...doute },
}); // prettier-ignore

test('le code fait les totaux, pas l’IA', () => {
  const l = enDocument(SECOURS).lignes;
  assert.deepEqual(
    l.slice(-3).map((x) => net(x.valeur)),
    ['1 806 €', '180,60 €', '1 986,60 €'],
  );
});

test('un prix absent reste à chiffrer et bloque le total, jusqu’à ce que le visiteur l’écrive', () => {
  const v = verifie(NOTE, {
    ...SECOURS,
    lignes: SECOURS.lignes.map((l, i) => (i === 2 ? { ...l, prix_unitaire: 0 } : l)),
  })!.reponse;
  assert.equal(enDocument(v).lignes[2].valeur, A_CHIFFRER);
  assert.equal(enDocument(v).lignes.at(-1)!.valeur, A_CHIFFRER);
  const complete = enDocument({ ...v, lignes: v.lignes.map((l, i) => (i === 2 ? { ...l, montant: 150 } : l)) });
  assert.equal(net(complete.lignes.at(-1)!.valeur), '1 986,60 €');
});

test('les nombres sont lus à la française, en chiffres et en lettres', () => {
  assert.deepEqual(nombresDe('4 860 €, 12,50 €, 6 m² et 8h30'), [4860, 12.5, 6, 8, 30]);
  assert.deepEqual(nombresDe('trois sacs, deuxième étage'), [3, 2]);
  assert.deepEqual(nombresDe('ikinci kat'), [2]);
});

test('l’hésitation est repérée dans la note, sans IA', () => {
  const vu = (n: string) => {
    const h = hesite(n);
    return h && [h.extrait, h.a, h.b];
  };
  assert.deepEqual(vu(EXEMPLES[0].note), ['lundi ou mardi', 'lundi', 'mardi']);
  assert.deepEqual(vu(NOTE), ['2 couches, peut être 3', '2', '3']);
  assert.deepEqual(vu('livraison placo mercredi 7 h, non jeudi. prevoir 3 gars'), [
    'mercredi 7 h, non jeudi',
    'mercredi',
    'jeudi',
  ]);
  assert.deepEqual(vu('rdv le 4 ou le 5 chez Roux'), ['4 ou le 5', '4', '5']);
  assert.deepEqual(vu('2 ou 3 carreaux à changer'), ['2 ou 3 carreaux', '2', '3']);
  assert.deepEqual(vu('porte 1450, pose ??, motorisation 380'), ['pose ??', undefined, undefined]);
  for (const n of ['appeler couvreur gouttiere', 'acompte non reçu', 'porte livrée, non posée', 'où est le camion'])
    assert.equal(hesite(n), null, n);
});

test('« lundi ou mardi » : les deux réponses sont écrites par le code, même si l’IA s’est trompée de question', () => {
  const r = verifie(
    EXEMPLES[0].note,
    ia('Bon', [action('Passer chez M. Durand', 'lundi ou mardi'), action('Prévoir une pompe')], {
      question: 'Quelle pompe ?',
      ligne: 1,
    }),
  )!.reponse;
  assert.ok(r.doute.sorte === 'choix' && r.doute.ligne === 0 && r.doute.question.includes('lundi ou mardi'));
  assert.deepEqual(
    r.doute.choix.map((c) => c.bouton),
    ['Lundi', 'Mardi'],
  );
  assert.equal(enDocument(tranche(r, 1)).lignes[0].valeur, 'mardi');
});

test('« mercredi, non jeudi » : l’IA a tranché trop vite, le code rend le choix', () => {
  const note = 'livraison placo mercredi 7 h, non jeudi. prevoir 3 gars';
  const r = verifie(
    note,
    ia('Planning', [action('Livraison du placo', 'mercredi 7 h'), action('Prévoir 3 gars', '3')]),
  )!.reponse;
  assert.equal(tranche(r, 1).lignes[0].valeur, 'jeudi 7 h');
  assert.equal(r.lignes[1].valeur, '', 'la valeur ne répète pas le texte');
});

test('la réponse garde l’heure, et retrouve la ligne même si l’IA a oublié les jours', () => {
  const note = 'livraison placo mercredi 7 h, non jeudi. prevoir 3 gars';
  const r = verifie(note, ia('Planning', [action('Livraison placo', 'mercredi 7 h, non jeudi')]))!.reponse;
  assert.deepEqual([tranche(r, 0).lignes[0].valeur, tranche(r, 1).lignes[0].valeur], ['mercredi 7 h', 'jeudi 7 h']);
  const s = verifie(
    EXEMPLES[0].note,
    ia('Bon', [action('Prévoir une pompe'), action('Passer sur le chantier')]),
  )!.reponse;
  assert.deepEqual(tranche(s, 0).lignes[1], action('Passer sur le chantier', 'lundi'));
});

test('des prix manquants deviennent le doute, et « à demander » les marque tous', () => {
  const r = verifie(
    'devis mme Roux : depose, evacuation',
    ia('Devis', [poste('Dépose'), poste('Évacuation')]),
  )!.reponse;
  assert.ok(r.doute.sorte === 'prix' && r.doute.question.includes('2 prix'));
  assert.deepEqual(
    enDocument(tranche(r, 1)).lignes.map((l) => l.valeur),
    ['à demander', 'à demander', A_CHIFFRER],
  );
});

test('hors devis, du matériel n’attend pas de prix', () => {
  const r = verifie(
    'faltan 6 sacos de yeso',
    ia('Bon d’intervention', [poste('Plâtre à commander', 0, 6, 'sac')]),
  )!.reponse;
  assert.deepEqual([r.lignes[0].genre, r.lignes[0].valeur, r.doute.sorte], ['action', '6 sacs', 'aucun']);
});

test('sans hésitation ni prix manquant, un faux doute de l’IA est écarté', () => {
  const ok = { bouton: 'OK', texte: 'Aucun doute', valeur: '' };
  const r = verifie(
    'appeler couvreur gouttiere',
    ia('Liste', [action('Appeler le couvreur')], { question: 'Aucun point ?', choix_1: ok, choix_2: ok }),
  )!;
  assert.equal(r.reponse.doute.sorte, 'aucun');
});

test('un prix inventé est retiré, une quantité inventée est signalée', () => {
  const lignes = SECOURS.lignes.map((l, i) =>
    i === 2 ? { ...l, prix_unitaire: 199 } : i === 1 ? { ...l, quantite: 21 } : l,
  );
  const v = verifie(NOTE, { ...SECOURS, lignes })!;
  assert.deepEqual([v.retires, v.inventes], [['199'], ['21']]);
  assert.equal(enDocument(v.reponse).lignes[2].valeur, A_CHIFFRER);
});

test('une réponse au doute avec un chiffre inventé n’est jamais proposée', () => {
  const v = verifie('rappeler Lopez pour la pose', ia('Mail', [action('Rappeler Lopez')], {
    question: 'Quel prix pour la pose ?', choix_1: { bouton: '200 €', texte: 'Pose', valeur: '200 €' }, choix_2: { bouton: 'Offerte', texte: 'Pose', valeur: 'offerte' },
  }))!; // prettier-ignore
  assert.doesNotMatch(JSON.stringify(v.reponse), /200/);
  assert.deepEqual(v.retires, ['200']);
});

test('une réponse bancale est réparée ou refusée', () => {
  const r = verifie(NOTE, { ...SECOURS, tva: 900, titre: '**Devis** — salon' })!.reponse;
  assert.deepEqual([r.titre, r.tva], ['Devis, salon', 0]);
  assert.equal(verifie(NOTE, { ...SECOURS, lignes: [] }), null);
});

test('les unités s’accordent, pas les abréviations', () => {
  assert.deepEqual(
    [accorde('fenêtre', 3), accorde('m²', 3), accorde('kg', 3), accorde('sac', 1), accorde('marches', 3)],
    ['fenêtres', 'm²', 'kg', 'sac', 'marches'],
  );
});

test('les montants saisis à la main', () => {
  assert.equal(lisMontant('1 250,50 €'), 1250.5);
  assert.equal(lisMontant('à voir'), null);
  assert.equal(lisMontant('-5'), null);
});

test('la note est bornée et nettoyée', () => {
  assert.equal(noteValide('ok'), null);
  assert.equal(noteValide('x'.repeat(601)), null);
  assert.equal(noteValide({ a: 1 }), null);
  assert.equal(noteValide('fuite cave\u0000 chez Durand'), 'fuite cave  chez Durand');
});

test('un JSON coupé n’importe où ne casse jamais la lecture', () => {
  const complet = JSON.stringify(SECOURS);
  let lignes = 0;
  for (let i = 1; i <= complet.length; i++) {
    const p = litPartiel(complet.slice(0, i)) as typeof SECOURS | undefined;
    const n = p?.lignes?.length ?? 0;
    assert.ok(n >= lignes, `recul à ${i}`);
    lignes = n;
  }
  assert.deepEqual(litPartiel(complet), SECOURS);
});

test('la limite par visiteur', () => {
  const passe = creeLimite({ max: 2, fenetreMs: 1000 });
  assert.deepEqual(
    [passe('a', 0), passe('a', 1), passe('a', 2), passe('b', 2), passe('a', 1500)],
    [true, true, false, true, true],
  );
});
