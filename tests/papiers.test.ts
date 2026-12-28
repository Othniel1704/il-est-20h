import assert from 'node:assert/strict';
import { test } from 'node:test';
import { heureApres, PAPIERS } from '../lib/papiers.ts';

const papier = (id: string) => PAPIERS.find((p) => p.id === id)!;
const total = (id: string, choix: 0 | 1) => papier(id).doc(choix).lignes.at(-1)!.valeur!.replace(/\s/g, ' ');

test('devis : la TVA suit la réponse du dirigeant', () => {
  assert.equal(total('devis', 0), '4 448,40 €');
  assert.equal(total('devis', 1), '4 852,80 €');
});

test('situation : avancement, déjà facturé et retenue de garantie', () => {
  assert.equal(total('situation', 0), '27 360 €');
  assert.equal(total('situation', 1), '25 080 €');
});

test('chaque réponse change bien le document', () => {
  for (const p of PAPIERS) assert.notDeepEqual(p.doc(0), p.doc(1), p.nom);
});

test('le passage concerné par le doute est toujours surligné', () => {
  for (const p of PAPIERS) for (const c of [0, 1] as const) assert.match(JSON.stringify(p.doc(c)), /==.+?==/, p.nom);
});

test('cinq signatures ramènent l’horloge de 20 h à 17 h 30', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(heureApres), ['20 h', '19 h 30', '19 h', '18 h 30', '18 h', '17 h 30']);
});
