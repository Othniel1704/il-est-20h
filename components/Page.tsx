import type { Document, Ligne } from '../lib/document.ts';

/** ==passage== est surligné. Le texte de l'IA est toujours affiché comme du texte, jamais comme du HTML. */
function Enrichi({ texte, vu }: { texte: string; vu: boolean }) {
  return texte.split('==').map((bout, i) =>
    i % 2 ? (
      <mark key={i} className={vu ? 'ok' : undefined}>
        {bout}
      </mark>
    ) : (
      bout
    ),
  );
}

const CLASSE = { total: 'l t', gros: 'l t gros', para: 'l p', titre: 'l' };

type Props = {
  doc: Document | null;
  /** Vrai une fois le doute levé : le surligneur change de couleur. */
  vu: boolean;
  /** « decale » : une ligne après l'autre. « direct » : chaque ligne dès qu'elle arrive. */
  anime?: 'decale' | 'direct';
  /** Les lignes sur lesquelles porte le doute, pour un document rédigé en direct. */
  surligne?: number[];
  corrige?(ligne: number, champ: 'texte' | 'valeur', saisi: string): void;
  children?: React.ReactNode;
};

export default function Page({ doc, vu, anime, surligne = [], corrige, children }: Props) {
  const champ = (l: Ligne, i: number, nom: 'texte' | 'valeur') => {
    const permis =
      l.saisie === 'tout' || (l.saisie === 'texte' ? nom === 'texte' : l.saisie === 'montant' && nom === 'valeur');
    if (!corrige || !permis) return {};
    return {
      contentEditable: true,
      suppressContentEditableWarning: true,
      role: 'textbox',
      'aria-label': 'Corriger',
      inputMode: l.saisie === 'montant' ? ('decimal' as const) : undefined,
      /* un montant se remplace en entier, on le sélectionne d'un coup */
      onFocus: (e: React.FocusEvent<HTMLElement>) => {
        if (l.saisie === 'montant') getSelection()?.selectAllChildren(e.currentTarget);
      },
      onBlur: (e: React.FocusEvent<HTMLElement>) => corrige(i, nom, e.currentTarget.textContent ?? ''),
      onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        e.currentTarget.blur();
      },
      onPaste: (e: React.ClipboardEvent<HTMLElement>) => {
        e.preventDefault();
        document.execCommand('insertText', false, e.clipboardData.getData('text/plain').replace(/\s+/g, ' '));
      },
    };
  };

  return (
    <div id="doc" className={corrige ? 'modifiable' : undefined}>
      {doc && <h3>{doc.titre}</h3>}
      {doc?.sousTitre && <small>{doc.sousTitre}</small>}
      {doc?.lignes.map((l, i) => {
        const marque = (t: string) => (surligne.includes(i) && t ? `==${t}==` : t);
        const retard = anime === 'decale' ? { '--i': i } : { '--i': 0 };
        return (
          <div
            /* un texte corrigé change la clé : React redessine la ligne au lieu de suivre le curseur */
            key={corrige ? `${i} ${l.texte} ${l.valeur}` : i}
            className={l.style ? CLASSE[l.style] : 'l'}
            style={{ ...retard, ...(anime ? {} : { animation: 'none' }) } as React.CSSProperties}
          >
            <span {...champ(l, i, 'texte')}>
              {l.style === 'titre' ? (
                <b>{l.texte}</b>
              ) : (
                <Enrichi texte={l.valeur ? l.texte : marque(l.texte)} vu={vu} />
              )}
            </span>
            {l.valeur && (
              <span {...champ(l, i, 'valeur')}>
                <Enrichi texte={marque(l.valeur)} vu={vu} />
              </span>
            )}
          </div>
        );
      })}
      {children}
    </div>
  );
}
