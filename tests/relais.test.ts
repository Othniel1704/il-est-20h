import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { iasDisponibles, presentations } from '../lib/ia/index.ts';
import { destinataire } from '../lib/ia/mots.ts';
import { ErreurIA, type IA } from '../lib/ia/types.ts';
import { explique } from '../lib/pannes.ts';
import { redige, type Evenement } from '../lib/redige.ts';
import { EXEMPLES } from '../lib/exemples.ts';
import { SECOURS } from '../lib/secours.ts';

const NOTE = EXEMPLES[1].note;
const BON = JSON.stringify(SECOURS);
const decoupe = (t: string, n: number) => t.match(new RegExp(`[\\s\\S]{1,${n}}`, 'g'))!;

function fausse(nom: string, joue: string[] | ErreurIA, complet = true): IA & { appels: number } {
  return {
    id: nom === 'Claude' ? 'claude' : 'groq',
    nom,
    chez: 'test',
    modele: nom,
    appels: 0,
    async *ecrit() {
      this.appels++;
      if (joue instanceof ErreurIA) throw joue;
      yield* joue;
      return { entree: 1, sortie: 1, complet };
    },
  };
}
const suit = async (ias: IA[]) => {
  const vus: Evenement[] = [];
  for await (const e of redige(NOTE, { ias, patience: 0 })) vus.push(e);
  return vus;
};

afterEach(() => {
  delete process.env.ANTHROPIC_API_KEY;
  delete process.env.GROQ_API_KEY;
});

test('sans crédit chez Claude, Groq prend le relais et signe de son nom', async () => {
  const a = fausse('Claude', new ErreurIA('claude', 'Your credit balance is too low', 400));
  const b = fausse('GPT-OSS', [BON]);
  const fin = (await suit([a, b])).at(-1)!;
  assert.ok(fin.t === 'fin' && fin.ia === 'GPT-OSS');
  assert.deepEqual([a.appels, b.appels], [1, 1]);
});

test('si la première IA répond, la seconde n’est jamais appelée', async () => {
  const b = fausse('GPT-OSS', [BON]);
  const vus = await suit([fausse('Claude', decoupe(BON, 20)), b]);
  assert.equal(b.appels, 0);
  assert.ok(vus.filter((e) => e.t === 'ecrit').length >= 4, 'les lignes arrivent au fil de l’eau');
});

test('quand tout échoue, l’erreur remonte', async () => {
  const e = new ErreurIA('groq', 'Rate limit reached', 429, 40);
  await assert.rejects(suit([fausse('GPT-OSS', e)]), /Rate limit/);
});

test('une réponse coupée ou illisible n’est jamais montrée comme un document', async () => {
  for (const ia of [fausse('GPT-OSS', [BON], false), fausse('GPT-OSS', ['{"titre":']), fausse('GPT-OSS', ['{}'])])
    assert.deepEqual((await suit([ia])).at(-1), { t: 'non', raison: 'illisible' });
});

test('l’ordre des IA dépend des clés, et la page ne reçoit jamais une clé', () => {
  assert.equal(iasDisponibles().length, 0);
  process.env.GROQ_API_KEY = ' "gsk_secret" ';
  assert.deepEqual(
    iasDisponibles().map((x) => x.modele),
    ['qwen/qwen3.8-27b', 'openai/gpt-oss-120b', 'openai/gpt-oss-20b'],
  );
  process.env.ANTHROPIC_API_KEY = 'sk-ant-secret';
  assert.equal(iasDisponibles()[0].id, 'claude');
  assert.deepEqual(
    presentations().map((x) => x.id),
    ['claude', 'groq', 'groq'],
  );
  assert.doesNotMatch(JSON.stringify([presentations(), iasDisponibles()]), /secret/);
});

test('la page dit à qui part vraiment la note du visiteur', () => {
  const [c, g] = [
    { id: 'claude', nom: 'Claude', chez: '' },
    { id: 'groq', nom: 'GPT-OSS', chez: '' },
  ] as const;
  assert.match(destinataire([c]), /^Claude, d’Anthropic$/);
  assert.doesNotMatch(destinataire([g]), /Claude/);
  assert.match(destinataire([c, g]), /Claude.*Groq/);
});

test('les messages d’erreur ne montrent jamais la clé', () => {
  const p = explique(new ErreurIA('groq', '401 Invalid API Key gsk_abc123DEF', 401));
  assert.match(p.cause, /Groq/);
  assert.doesNotMatch(p.brut, /abc123/);
});

test('une réponse illisible passe aussi à l’IA suivante', async () => {
  const fin = (await suit([fausse('Qwen', ['{"titre":']), fausse('GPT-OSS', [BON])])).at(-1)!;
  assert.ok(fin.t === 'fin' && fin.ia === 'GPT-OSS');
});
