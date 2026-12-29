'use client';

import { useEffect, useRef, useState } from 'react';
import { calme } from '../lib/courbes.ts';
import type { Papier } from '../lib/papiers.ts';
import type { Trait } from '../lib/signature.ts';
import { LIGNE, NOTE } from '../lib/rythme.ts';
import { son } from '../lib/son.ts';
import Etapes from './Etapes.tsx';
import Page from './Page.tsx';
import Signature from './Signature.tsx';

type Props = {
  papier: Papier;
  /** Vrai dès que la feuille est à l'écran, faux quand le visiteur la repose. */
  visible: boolean;
  signature: Trait[] | null;
  ferme(): void;
  signee(traits: Trait[]): void;
};

/** L'un des cinq papiers préparés : la note, le document, le doute, la signature. */
export default function Feuille({ papier, visible, signature, ferme, signee }: Props) {
  const [etape, setEtape] = useState<0 | 1 | 2>(0);
  const [grande, setGrande] = useState(true);
  const [ecrit, setEcrit] = useState(false);
  const [choix, setChoix] = useState<0 | 1>(papier.parDefaut);
  const [repondu, setRepondu] = useState(false);
  const minuteurs = useRef<ReturnType<typeof setTimeout>[]>([]);
  const corps = useRef<HTMLDivElement>(null);

  const dans = (ms: number, f: () => void) => minuteurs.current.push(setTimeout(f, calme() ? 0 : ms));

  useEffect(() => {
    if (!visible) return;
    const lignes = papier.doc(papier.parDefaut).lignes.length;
    const debut = NOTE * 1000 + 200;
    dans(NOTE * 1000, () => setGrande(false));
    dans(debut, () => setEcrit(true));
    dans(debut + lignes * LIGNE * 1000 + 350, () => setEtape(1));
    return () => minuteurs.current.forEach(clearTimeout);
  }, [visible, papier]);

  const repond = (c: 0 | 1) => {
    setChoix(c);
    son.choix();
    corps.current?.querySelector('mark')?.scrollIntoView({ block: 'nearest' });
    dans(60, () => setRepondu(true));
    dans(360, () => setEtape(2));
  };

  return (
    <>
      <Etapes active={etape} ferme={ferme} />
      <div id="note" className={grande ? 'grand' : undefined}>
        {papier.note}
      </div>
      <div ref={corps} style={{ display: 'contents' }}>
        <Page doc={ecrit ? papier.doc(choix) : null} vu={repondu} anime={etape === 0 ? 'decale' : undefined} />
      </div>
      <div id="bas">
        {etape === 0 && <div id="prep">Claude met votre note au propre</div>}
        {etape === 1 && (
          <div id="doute">
            <p>
              <b>Un doute.</b> {papier.question}
            </p>
            <div id="choix">
              {papier.choix.map((c, i) => (
                <button key={c} disabled={repondu} onClick={() => repond(i as 0 | 1)}>
                  {c}
                </button>
              ))}
            </div>
          </div>
        )}
        {etape === 2 && <Signature deja={signature} mention="Exemple fictif" signee={signee} />}
      </div>
    </>
  );
}
