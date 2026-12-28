/** Un trait : des points en fraction de la largeur du cadre, pour pouvoir le redessiner sur le papier en 3D. */
export type Trait = [number, number][];

const ENCRE = '#1D33A8';

/** Dessine la signature. `part` va de 0 à 1 pour la tracer progressivement. */
export function trace(
  g: CanvasRenderingContext2D,
  traits: Trait[],
  x: number,
  y: number,
  largeur: number,
  epaisseur: number,
  part = 1,
) {
  g.strokeStyle = g.fillStyle = ENCRE;
  g.lineCap = g.lineJoin = 'round';
  g.lineWidth = epaisseur;
  let reste = Math.ceil(traits.reduce((s, t) => s + t.length, 0) * part);
  for (const t of traits) {
    if (reste <= 0) break;
    const p = t.slice(0, reste);
    reste -= t.length;
    g.beginPath();
    g.moveTo(x + p[0][0] * largeur, y + p[0][1] * largeur);
    for (let i = 1; i < p.length - 1; i++) {
      const [ax, ay] = p[i];
      const [bx, by] = p[i + 1];
      g.quadraticCurveTo(
        x + ax * largeur,
        y + ay * largeur,
        x + ((ax + bx) / 2) * largeur,
        y + ((ay + by) / 2) * largeur,
      );
    }
    const [fx, fy] = p[p.length - 1];
    g.lineTo(x + fx * largeur + 0.01, y + fy * largeur);
    g.stroke();
  }
}

export const longueur = (traits: Trait[]) =>
  traits.reduce((s, t) => s + t.slice(1).reduce((l, [x, y], i) => l + Math.hypot(x - t[i][0], y - t[i][1]), 0), 0);

/** Le paraphe utilisé par « Signer pour moi ». */
export const PARAPHE: Trait[] = [
  Array.from({ length: 70 }, (_, i): [number, number] => {
    const t = i / 69;
    return [0.27 + t * 0.36 + 0.035 * Math.sin(t * 27), 0.155 + 0.075 * Math.cos(t * 27) * (1 - t * 0.72) - 0.03 * t];
  }),
  [
    [0.24, 0.235],
    [0.45, 0.215],
    [0.74, 0.2],
  ],
];
