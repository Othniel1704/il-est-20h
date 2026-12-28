import { ErreurIA } from './ia/types.ts';

export type Panne = {
  cause: string;
  remede: string;
  /** Vrai si recommencer tout de suite ne sert à rien. */
  bloque: boolean;
  /** Secondes à attendre, si l'IA le dit. */
  attente?: number;
  brut: string;
};

const CHEZ = {
  claude: { nom: 'Claude', cle: 'ANTHROPIC_API_KEY', modele: 'MODELE_CLAUDE', console: 'platform.claude.com' },
  groq: { nom: 'Groq', cle: 'GROQ_API_KEY', modele: 'MODELE_GROQ', console: 'console.groq.com' },
};

/** Traduit l'erreur d'une IA en français, avec ce qu'il faut faire. La clé n'apparaît jamais. */
export function explique(e: unknown): Panne {
  const message = e instanceof Error ? e.message : String(e);
  const brut = message
    .replace(/(sk-ant-|gsk_)[\w-]+/g, '$1***')
    .replace(/org_\w+/g, 'org_***')
    .replace(/\s+/g, ' ')
    .slice(0, 300);
  const panne = (cause: string, remede: string, bloque = true, attente?: number): Panne => ({
    cause,
    remede,
    bloque,
    attente,
    brut,
  });
  if (!(e instanceof ErreurIA))
    return panne('Une erreur inattendue est survenue.', 'La ligne « Détail » permet de la corriger.');

  const { nom, cle, modele, console } = CHEZ[e.ia];
  const s = e.statut;
  if (s === undefined)
    return panne(
      `${nom} est injoignable depuis cet ordinateur.`,
      'Vérifier la connexion, le VPN, l’antivirus ou le réseau de l’école.',
    );
  if (s === 402 || /credit balance/i.test(message))
    return panne(
      `Le compte ${nom} n’a pas de crédit.`,
      e.ia === 'claude'
        ? 'En acheter sur platform.claude.com/settings/billing, ou utiliser une clé Groq, gratuite.'
        : `Regarder l’état du compte sur ${console}.`,
    );
  if (s === 401)
    return panne(
      `La clé ${nom} est refusée.`,
      `La recopier en entier dans .env.local, après ${cle}=, sur une seule ligne, ou en créer une nouvelle.`,
    );
  if (s === 403)
    return panne(`${nom} refuse l’accès.`, `Vérifier les droits de la clé sur ${console}, ou couper le VPN.`);
  if (s === 404)
    return panne('Le modèle demandé est introuvable.', `Vérifier la ligne ${modele} dans .env.local, ou la supprimer.`);
  if (s === 429)
    return panne(
      `La limite de ${nom} est atteinte.`,
      `Attendre, ou regarder les limites sur ${console}.`,
      false,
      e.attente,
    );
  if (s === 400 && /usage limit|spend/i.test(message))
    return panne('Le plafond de dépense choisi est atteint.', `Le relever sur ${console}.`);
  if (s === 400 && /json|generate/i.test(message) && e.ia === 'groq')
    return panne('Groq n’a pas réussi à respecter la forme demandée.', 'Réessayer cette note.', false);
  if (s === 400 || s === 413)
    return panne(
      `${nom} refuse la forme de la demande.`,
      'C’est un défaut du projet, pas du compte : la ligne « Détail » permet de le corriger.',
    );
  return panne(`${nom} a eu un incident.`, 'Réessayer dans quelques minutes.', false);
}
