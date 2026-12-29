'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { calme, cl } from '../lib/courbes.ts';
import { longueur, PARAPHE, trace, type Trait } from '../lib/signature.ts';
import { son } from '../lib/son.ts';

type Props = {
  /** La signature déjà donnée sur un papier précédent. */
  deja: Trait[] | null;
  mention: string;
  signee(traits: Trait[]): void;
};

export default function Signature({ deja, mention, signee }: Props) {
  const toile = useRef<HTMLCanvasElement>(null);
  const traits = useRef<Trait[]>([]);
  const trait = useRef<Trait | null>(null);
  const attente = useRef<ReturnType<typeof setTimeout>>(undefined);
  const image = useRef(0);
  const [plein, setPlein] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [souris, setSouris] = useState(false);

  const nettoie = useCallback(() => {
    const c = toile.current!;
    const d = Math.min(2, devicePixelRatio || 1);
    c.width = c.clientWidth * d;
    c.height = c.clientHeight * d;
    const g = c.getContext('2d')!;
    g.setTransform(d, 0, 0, d, 0, 0);
    return { g, l: c.clientWidth };
  }, []);

  useEffect(() => {
    setSouris(matchMedia('(pointer:fine)').matches);
    return () => {
      clearTimeout(attente.current);
      cancelAnimationFrame(image.current);
    };
  }, []);

  const position = (e: { clientX: number; clientY: number }): [number, number] => {
    const r = toile.current!.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.width];
  };

  const commence = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (enCours) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    clearTimeout(attente.current);
    trait.current = [position(e)];
    traits.current.push(trait.current);
    setPlein(true);
  };

  const continue_ = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!trait.current) return;
    const [x, y] = trait.current.at(-1)!;
    const points = e.nativeEvent.getCoalescedEvents?.() ?? [];
    for (const p of points.length ? points : [e.nativeEvent]) trait.current.push(position(p));
    const { g, l } = nettoie();
    trace(g, traits.current, 0, 0, l, 3.2);
    const [u, v] = trait.current.at(-1)!;
    son.plume(Math.hypot(u - x, v - y) * 40);
  };

  const termine = () => {
    if (!trait.current) return;
    trait.current = null;
    if (longueur(traits.current) > 0.25) {
      attente.current = setTimeout(() => signee(traits.current), 850);
    } else {
      traits.current = [];
      nettoie();
      setPlein(false);
    }
  };

  const signePourMoi = () => {
    const s = deja ?? PARAPHE;
    const debut = performance.now();
    const duree = calme() ? 1 : 750;
    clearTimeout(attente.current);
    setEnCours(true);
    setPlein(true);
    const dessine = () => {
      const part = cl((performance.now() - debut) / duree);
      const { g, l } = nettoie();
      trace(g, s, 0, 0, l, 3.2, part);
      if (!calme() && part < 0.95) son.plume(0.7);
      if (part < 1) image.current = requestAnimationFrame(dessine);
      else attente.current = setTimeout(() => signee(s), calme() ? 0 : 260);
    };
    dessine();
  };

  return (
    <div id="signe">
      <div id="pad" className={plein ? 'plein' : undefined}>
        <canvas
          ref={toile}
          aria-label="Zone de signature"
          onPointerDown={commence}
          onPointerMove={continue_}
          onPointerUp={termine}
          onPointerCancel={termine}
        />
        <span>Signez ici, avec {souris ? 'la souris' : 'le doigt'}</span>
      </div>
      <nav>
        <span>{mention}</span>
        <button className="nu" id="paraphe" disabled={enCours} onClick={signePourMoi}>
          {deja ? 'Même signature' : 'Signer pour moi'}
        </button>
      </nav>
    </div>
  );
}
