/**
 * Lit un JSON encore en train d'arriver : on referme ce qui est ouvert, puis on lit.
 * C'est ce qui permet d'afficher les lignes du document au fur et à mesure.
 */
export function litPartiel(texte: string): unknown {
  const pile: string[] = [];
  let chaine = false;
  let echappe = false;
  /* dernière position où le texte peut être coupé proprement, avec la pile à ce moment-là */
  let coupe = 0;
  let pileCoupe: string[] = [];
  for (let i = 0; i < texte.length; i++) {
    const c = texte[i];
    if (chaine) {
      if (echappe) echappe = false;
      else if (c === '\\') echappe = true;
      else if (c === '"') chaine = false;
      continue;
    }
    if (c === '"') chaine = true;
    else if (c === '{' || c === '[') {
      pile.push(c === '{' ? '}' : ']');
      coupe = i + 1;
      pileCoupe = [...pile];
    } else if (c === '}' || c === ']') {
      pile.pop();
      coupe = i + 1;
      pileCoupe = [...pile];
    } else if (c === ',') {
      coupe = i;
      pileCoupe = [...pile];
    }
  }
  if (!coupe) return undefined;
  try {
    return JSON.parse(texte.slice(0, coupe) + pileCoupe.reverse().join(''));
  } catch {
    return undefined;
  }
}
