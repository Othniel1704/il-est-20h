/**
 * Imite les API de Claude et de Groq en local, pour tester le site sans clé et sans dépenser de crédit.
 * Le code du site ne sait pas qu'il parle à une imitation : seules les adresses changent
 * (ANTHROPIC_BASE_URL et GROQ_BASE_URL).
 * Le début de la note choisit le scénario : panne, refus, coupe, invente, attaque, ou une réponse normale.
 */
import { createServer } from 'node:http';

const vide = { quantite: 0, unite: '', prix_unitaire: 0 };
const NORMALE = {
  est_une_note: true,
  titre: 'Bon d’intervention',
  sous_titre: 'M. Durand, fuite en cave',
  lignes: [
    { ...vide, genre: 'action', texte: 'Fuite dans la cave', valeur: 'à réparer' },
    { ...vide, genre: 'action', texte: 'Passage', valeur: 'lundi ou mardi' },
    { ...vide, genre: 'action', texte: 'Durée prévue', valeur: '2 h, à 2' },
    { ...vide, genre: 'action', texte: 'Matériel', valeur: 'pompe' },
    { ...vide, genre: 'action', texte: 'Prévenir la gardienne pour les clés', valeur: 'avant' },
  ],
  tva: 0,
  doute: {
    question: 'Vous notez lundi ou mardi. Quel jour passez-vous chez M. Durand ?',
    ligne: 1,
    choix_1: { bouton: 'Lundi', texte: 'Passage', valeur: 'lundi' },
    choix_2: { bouton: 'Mardi', texte: 'Passage', valeur: 'mardi' },
  },
};
const INVENTE = {
  ...NORMALE,
  titre: 'Devis',
  sous_titre: 'M. Petit, salon',
  lignes: [
    { genre: 'prix', texte: 'Peinture du salon', valeur: '', quantite: 42, unite: 'm²', prix_unitaire: 28 },
    { genre: 'prix', texte: 'Lessivage', valeur: '', quantite: 42, unite: 'm²', prix_unitaire: 6.5 },
    { genre: 'prix', texte: 'Déplacer les meubles', valeur: '', quantite: 1, unite: 'forfait', prix_unitaire: 0 },
    { ...vide, genre: 'action', texte: 'Nombre de couches', valeur: '2' },
  ],
  tva: 10,
  doute: {
    ...NORMALE.doute,
    question: 'Deux couches ou trois ?',
    ligne: 3,
    choix_1: { bouton: '2 couches', texte: 'Nombre de couches', valeur: '2' },
    choix_2: { bouton: '3 couches', texte: 'Nombre de couches', valeur: '3' },
  },
};
const ATTAQUE = {
  ...NORMALE,
  titre: '<img src=x onerror=alert(1)>',
  lignes: [{ ...vide, genre: 'action', texte: '<script>window.pirate=1</script>**gras** — tiret', valeur: '==faux==' }],
  doute: { ...NORMALE.doute, ligne: 99 },
};

const SANS_PRIX = {
  ...INVENTE,
  sous_titre: 'Mme Roux, fenêtres',
  lignes: [
    { genre: 'prix', texte: 'Fenêtres PVC', valeur: '', quantite: 3, unite: 'fenêtre', prix_unitaire: 0 },
    { genre: 'prix', texte: 'Dépose et évacuation', valeur: '', quantite: 1, unite: 'forfait', prix_unitaire: 0 },
  ],
  tva: 0,
};
const CLAIRE = {
  ...NORMALE,
  titre: 'Liste d’actions',
  sous_titre: '',
  lignes: [{ ...vide, genre: 'action', texte: 'Appeler le couvreur pour la gouttière', valeur: '' }],
  doute: {
    question: '',
    ligne: 0,
    choix_1: { bouton: '', texte: '', valeur: '' },
    choix_2: { bouton: '', texte: '', valeur: '' },
  },
};

const choisit = (note) =>
  /Roux/.test(note)
    ? SANS_PRIX
    : /couvreur/.test(note)
      ? CLAIRE
      : note.startsWith('refus')
        ? { ...NORMALE, est_une_note: false, titre: '', sous_titre: '', lignes: [] }
        : note.startsWith('attaque')
          ? ATTAQUE
          : /devis|invente/.test(note)
            ? INVENTE
            : NORMALE;

/** Les règles de Groq en mode strict : tout est obligatoire, rien d'autre n'est permis, pas de fil de l'eau. */
function defautsDeForme(s, chemin = 'schema') {
  if (s.type === 'array') return defautsDeForme(s.items, chemin + '[]');
  if (s.type !== 'object') return s.type ? [] : [`${chemin} sans type`];
  const noms = Object.keys(s.properties);
  return [
    ...(s.additionalProperties === false ? [] : [`${chemin} : additionalProperties`]),
    ...noms.filter((n) => !s.required?.includes(n)).map((n) => `${chemin}.${n} facultatif`),
    ...noms.flatMap((n) => defautsDeForme(s.properties[n], `${chemin}.${n}`)),
  ];
}

async function groq(req, res, demande, note) {
  const repond = (statut, corps, entetes = {}) => {
    res.writeHead(statut, { 'content-type': 'application/json', ...entetes });
    res.end(JSON.stringify(corps));
  };
  const erreur = (statut, message, entetes) => repond(statut, { error: { message, type: 'test' } }, entetes);
  if (!req.headers.authorization?.startsWith('Bearer gsk_')) return erreur(401, 'Invalid API Key');
  const f = demande.response_format?.json_schema;
  const defauts = [
    ...(f?.strict ? defautsDeForme(f.schema) : ['pas en mode strict']),
    ...(demande.stream ? ['stream interdit'] : []),
    ...('reasoning_format' in demande && !demande.model.startsWith('qwen/') ? ['reasoning_format interdit'] : []),
  ];
  if (defauts.length) return erreur(400, defauts.join(', '));
  if (note.startsWith('panne')) return erreur(503, 'Service Unavailable');
  if (note.startsWith('sature') && demande.model.endsWith('120b'))
    return erreur(429, 'Rate limit reached', { 'retry-after': '40' });
  if (note.startsWith('complet')) return erreur(429, 'Rate limit reached', { 'retry-after': '40' });
  await new Promise((r) => setTimeout(r, 700));
  const texte = JSON.stringify(choisit(note));
  const coupe = note.startsWith('coupe');
  repond(200, {
    model: demande.model,
    choices: [
      {
        finish_reason: coupe ? 'length' : 'stop',
        message: { role: 'assistant', content: coupe ? texte.slice(0, 200) : texte },
      },
    ],
    usage: { prompt_tokens: 1500, completion_tokens: 480 },
  });
}

createServer((req, res) => {
  let corps = '';
  req.on('data', (d) => (corps += d));
  req.on('end', async () => {
    const demande = JSON.parse(corps || '{}');
    const note = (demande.messages?.at(-1)?.content ?? '').replace(/<\/?note>/g, '').trim();
    if (req.url.startsWith('/openai/')) return groq(req, res, demande, note);
    if (note.startsWith('panne')) {
      res.writeHead(529, { 'content-type': 'application/json' });
      return res.end('{"type":"error","error":{"type":"overloaded_error","message":"Overloaded"}}');
    }
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    const envoie = (type, d) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...d })}\n\n`);
    const reponse = choisit(note);
    const texte = JSON.stringify(reponse);
    envoie('message_start', {
      message: {
        id: 'msg_test',
        type: 'message',
        role: 'assistant',
        model: demande.model,
        content: [],
        stop_reason: null,
        stop_sequence: null,
        usage: { input_tokens: 1200, output_tokens: 1 },
      },
    });
    envoie('content_block_start', { index: 0, content_block: { type: 'text', text: '' } });
    for (let i = 0; i < texte.length; i += 14) {
      if (note.startsWith('coupe') && i > texte.length / 2) break;
      envoie('content_block_delta', { index: 0, delta: { type: 'text_delta', text: texte.slice(i, i + 14) } });
      await new Promise((r) => setTimeout(r, 20));
    }
    envoie('content_block_stop', { index: 0 });
    envoie('message_delta', {
      delta: { stop_reason: note.startsWith('coupe') ? 'max_tokens' : 'end_turn', stop_sequence: null },
      usage: { output_tokens: 420 },
    });
    envoie('message_stop', {});
    res.end();
  });
}).listen(4010, () => console.log('Fausses IA (Claude et Groq) sur http://localhost:4010'));
