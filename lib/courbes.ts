export const cl = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const io = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** Vrai si le visiteur a demandé moins de mouvement dans les réglages de son appareil. */
export const calme = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion:reduce)').matches;
