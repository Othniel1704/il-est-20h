/**
 * Le son du site. Tout est fabriqué ici par le code (papier, stylo, avion, horloge, notes), sauf le bruit du
 * chantier, qui est celui du film.
 *
 * L'histoire tient en deux idées : l'horloge du bureau fait tic-tac tant qu'on travaille et se tait quand on rentre,
 * et chaque signature ajoute une note, jusqu'à la mélodie complète.
 */

import { PLI, RECUL, TEXTE_FIN } from './rythme.ts';

/** do, mi, sol, la, do : une note par papier signé. */
const NOTES = [261.63, 329.63, 392, 440, 523.25];

/** Les instruments, sans rien savoir de la page. Ils marchent aussi hors ligne, pour les essais. */
export function instruments(c: BaseAudioContext, sortie: AudioNode) {
  const hasard = (a = 1, b = 0) => b + Math.random() * (a - b);
  const memoire = (duree: number, f: (d: Float32Array) => void) => {
    const m = c.createBuffer(1, Math.ceil(duree * c.sampleRate), c.sampleRate);
    f(m.getChannelData(0));
    return m;
  };
  const souffle = memoire(2, (d) => d.forEach((_, i) => (d[i] = hasard(1, -1))));

  /* une petite pièce autour des sons */
  const piece = c.createConvolver();
  piece.buffer = memoire(1.7, (d) => {
    let bas = 0;
    d.forEach((_, i) => {
      bas += (hasard(1, -1) - bas) * 0.35;
      d[i] = bas * Math.exp((-i / d.length) * 6.5);
    });
  });
  const retour = c.createGain();
  retour.gain.value = 0.5;
  piece.connect(retour).connect(sortie);

  /** Un papier qu'on froisse : des dizaines de craquements minuscules sur un frottement doux. */
  const froisse = (duree: number, grains: number) =>
    memoire(duree, (d) => {
      let pression = 0;
      let vise = 0.5;
      d.forEach((_, i) => {
        if (i % 900 === 0) vise = hasard(1, 0.15);
        pression += (vise - pression) * 0.003;
        d[i] = hasard(1, -1) * 0.13 * pression * Math.sin((Math.PI * i) / d.length);
      });
      for (let n = 0; n < grains; n++) {
        const u = hasard();
        const debut = Math.floor(u * d.length * 0.92);
        const long = Math.floor(hasard(0.009, 0.0012) * c.sampleRate);
        const fort = 0.62 * hasard() ** 1.7 * Math.sin(Math.PI * Math.min(1, u * 1.15 + 0.08));
        for (let i = 0; i < long * 4 && debut + i < d.length; i++)
          d[debut + i]! += hasard(1, -1) * fort * Math.exp(-i / long);
      }
    });
  const papiers = [froisse(0.55, 95), froisse(0.5, 80), froisse(0.6, 110)];
  const plis = [froisse(0.2, 34), froisse(0.17, 28), froisse(0.22, 38)];

  const filtre = (type: BiquadFilterType, f: number, q = 0.7) => {
    const b = c.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    return b;
  };
  type Reglage = { chaine?: AudioNode[]; duree?: number; salle?: number; depuis?: number };
  const joue = (m: AudioBuffer, t: number, volume: number, { chaine = [], duree, salle, depuis = 0 }: Reglage = {}) => {
    const s = c.createBufferSource();
    const g = c.createGain();
    s.buffer = m;
    g.gain.value = volume;
    let bout: AudioNode = s;
    for (const n of [...chaine, g]) bout = bout.connect(n);
    g.connect(sortie);
    if (salle) {
      const v = c.createGain();
      v.gain.value = salle;
      g.connect(v).connect(piece);
    }
    s.start(t, depuis, duree);
    return { s, g };
  };

  const papier = (t: number, volume = 1) =>
    joue(papiers[Math.floor(hasard(3))]!, t, 0.5 * volume, {
      chaine: [filtre('highpass', 900), filtre('lowpass', 7500)],
      salle: 0.15,
    });

  const pli = (t: number, volume = 1) => {
    joue(plis[Math.floor(hasard(3))]!, t, 0.55 * volume, {
      chaine: [filtre('highpass', 700), filtre('lowpass', 6500)],
      salle: 0.15,
    });
    /* l'ongle qui marque le pli */
    const { g } = joue(souffle, t + 0.05, 0, { chaine: [filtre('bandpass', 1500, 1.2)], duree: 0.12 });
    g.gain.setValueAtTime(0.0001, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.16 * volume, t + 0.075);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
  };

  /** Le ruban adhésif qu'on décolle, puis la feuille. */
  const decolle = (t: number) => {
    const zip = memoire(0.17, (d) =>
      d.forEach((_, i) => {
        const u = i / d.length;
        d[i] = hasard(1, -1) * u * (1 - u) * 4 * (0.25 + 0.75 * (((i / c.sampleRate) * (70 + 60 * u)) % 1) ** 2);
      }),
    );
    joue(zip, t, 0.3, { chaine: [filtre('bandpass', 3200, 0.8)] });
    papier(t + 0.1);
  };

  /** L'avion qui part : le papier claque, puis l'air file. */
  const envol = (t: number, volume = 1) => {
    papier(t, 0.55 * volume);
    const f = filtre('bandpass', 380, 1.1);
    const { g } = joue(souffle, t, 0, { chaine: [f], duree: 1.5, salle: 0.3 });
    f.frequency.setValueAtTime(380, t);
    f.frequency.exponentialRampToValueAtTime(1700, t + 0.45);
    f.frequency.exponentialRampToValueAtTime(420, t + 1.4);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.85 * volume, t + 0.38);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
  };

  /** Une lame de métal pincée, comme une boîte à musique grave. */
  const note = (f: number, t: number, volume = 1) => {
    for (const [rang, part, duree] of [
      [1, 1, 2.6],
      [2, 0.32, 1.3],
      [3, 0.14, 0.7],
      [5.4, 0.05, 0.16],
    ] as const) {
      const o = c.createOscillator();
      const g = c.createGain();
      const salle = c.createGain();
      o.frequency.value = f * rang;
      salle.gain.value = 0.35;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.17 * part * volume, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
      o.connect(g).connect(sortie);
      g.connect(salle).connect(piece);
      o.start(t);
      o.stop(t + duree + 0.05);
    }
  };

  /** Un coup sec sur la table : le tampon quand c'est signé, plus léger pour un simple choix. */
  const tampon = (t: number, volume = 1) => {
    for (const [de, vers, part, duree] of [
      [210, 95, 0.55, 0.16],
      [760, 520, 0.22, 0.06],
    ] as const) {
      const o = c.createOscillator();
      const g = c.createGain();
      o.frequency.setValueAtTime(de, t);
      o.frequency.exponentialRampToValueAtTime(vers, t + duree);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(part * volume, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
      o.connect(g).connect(sortie);
      g.connect(piece);
      o.start(t);
      o.stop(t + duree + 0.02);
    }
    const { g } = joue(souffle, t, 0, { chaine: [filtre('lowpass', 1800)], duree: 0.06 });
    g.gain.setValueAtTime(0.3 * volume, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
  };

  let sens = 0;
  /** Un battement d'horloge. `cran` : l'aiguille qui recule, plus sec. */
  const tic = (t: number, volume = 1, cran = false) => {
    const aigu = (cran ? 3400 : 2300) * (sens++ % 2 ? 1 : 0.8);
    const { g } = joue(souffle, t, 0, { chaine: [filtre('bandpass', aigu, 5)], duree: 0.05, salle: cran ? 0 : 0.12 });
    g.gain.setValueAtTime((cran ? 2.4 : 1.9) * volume, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + (cran ? 0.018 : 0.034));
  };

  /** Le stylo : il ne s'entend que quand la main bouge. */
  const plume = (() => {
    const s = c.createBufferSource();
    const g = c.createGain();
    s.buffer = souffle;
    s.loop = true;
    g.gain.value = 0;
    s.connect(filtre('highpass', 1400))
      .connect(filtre('bandpass', 2900, 0.6))
      .connect(g)
      .connect(sortie);
    s.start();
    return (t: number, vitesse: number) => {
      g.gain.cancelScheduledValues(t);
      g.gain.setTargetAtTime(Math.min(1, vitesse) * hasard(0.36, 0.22), t, 0.015);
      g.gain.setTargetAtTime(0, t + 0.05, 0.03);
    };
  })();

  /** 17 h 30 : les cinq notes d'un coup, posées sur un accord. */
  const finale = (t: number) => {
    NOTES.forEach((f, i) => note(f, t + i * 0.13, 0.55));
    note(659.26, t + 0.78, 0.65);
    for (const f of [130.81, 196]) note(f, t + 0.78, 0.5);
  };

  return { papier, pli, decolle, envol, note, tampon, tic, plume, finale, joue };
}

let c: AudioContext | null = null;
let jeu: ReturnType<typeof instruments> | null = null;
let volume: GainNode | null = null;
let actif = true;
let geste = false;
let travail = true;
let fichier = '';
let chantier: AudioBuffer | null = null;
let enCours: ReturnType<ReturnType<typeof instruments>['joue']> | null = null;
let dernierCran = 0;

const CLE = 'il-est-20h-son';
const maintenant = () => c!.currentTime + 0.01;
/** Rien ne se prépare quand le son est coupé : le réactiver ne fait pas entendre ce qui est déjà passé. */
const pret = () => actif && geste && jeu !== null;

/** Ce que la page demande. Sans effet tant que le visiteur n'a rien touché : les navigateurs l'imposent. */
export const son = {
  /** Lit le dernier choix du visiteur. `adresse` : le bruit du chantier, s'il y a un film. */
  prepare(adresse: string): boolean {
    fichier = adresse;
    try {
      actif = localStorage.getItem(CLE) !== 'non';
    } catch {
      /* navigation privée stricte : le son reste activé */
    }
    return actif;
  },
  /** Prépare les sons sans rien jouer. Un quart de seconde sur un PC lent : à faire pendant le chargement. */
  fabrique() {
    if (!actif || c || typeof AudioContext === 'undefined') return;
    c = new AudioContext();
    volume = c.createGain();
    const borne = c.createDynamicsCompressor();
    borne.threshold.value = -14;
    borne.ratio.value = 6;
    volume.connect(borne).connect(c.destination);
    jeu = instruments(c, volume);
    setInterval(() => {
      const loin = document.hidden || scrollY > innerHeight * 0.6;
      if (pret() && travail && !loin && c!.state === 'running') jeu!.tic(maintenant(), 0.5);
    }, 1000);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) c!.suspend();
      else if (actif && geste) c!.resume();
    });
    if (fichier)
      fetch(fichier)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${r.status}`))))
        .then((b) => c!.decodeAudioData(b))
        .then((b) => (chantier = b))
        .catch(() => {
          /* sans le bruit du chantier, le reste suffit */
        });
  },
  /** À appeler pendant un geste du visiteur, sinon le navigateur refuse de jouer. */
  eveille() {
    if (!actif) return;
    son.fabrique();
    geste = true;
    if (c && c.state !== 'running') c.resume().catch(() => {});
  },
  regle(oui: boolean) {
    actif = oui;
    try {
      localStorage.setItem(CLE, oui ? 'oui' : 'non');
    } catch {
      /* le choix vaut alors pour cette visite */
    }
    if (oui) son.eveille();
    volume?.gain.setTargetAtTime(oui ? 1 : 0, c!.currentTime, 0.04);
  },
  decolle() {
    if (pret()) jeu!.decolle(maintenant());
  },
  papier() {
    if (pret()) jeu!.papier(maintenant(), 0.8);
  },
  plume(vitesse: number) {
    if (pret()) jeu!.plume(maintenant(), vitesse);
  },
  /** Le papier signé part. `rang` : le combien c'est. `anime` : faux si rien ne bouge à l'écran. */
  part(rang: number, anime: boolean, fort = 1) {
    if (!pret()) return;
    const t = maintenant();
    const f = NOTES[(rang - 1) % NOTES.length]!;
    jeu!.tampon(t, 0.7 * fort);
    if (!anime) return jeu!.note(f, t);
    for (const [i, d] of [0.08, 0.38, 0.66].entries()) jeu!.pli(t + d * PLI, (0.8 + i * 0.1) * fort);
    jeu!.envol(t + PLI, fort);
    jeu!.note(f, t + RECUL);
  },
  /** Une réponse choisie. */
  choix() {
    if (pret()) jeu!.tampon(maintenant(), 0.45);
  },
  /** L'aiguille recule d'un cran. */
  cran() {
    if (!pret() || c!.currentTime - dernierCran < 0.05) return;
    dernierCran = c!.currentTime;
    jeu!.tic(maintenant(), 0.3, true);
  },
  /** On sort du bureau : l'horloge se tait. */
  rentre(anime: boolean) {
    travail = false;
    if (!pret()) return;
    if (anime) jeu!.envol(maintenant() + 0.3, 0.7);
    jeu!.finale(maintenant() + (anime ? TEXTE_FIN - 0.2 : 0));
  },
  recommence() {
    travail = true;
  },
  /** Le film joue à partir de `depart` secondes, ou s'arrête (null). Le bruit suit l'image. */
  chantier(depart: number | null) {
    if (enCours) {
      const { s, g } = enCours;
      g.gain.setTargetAtTime(0, c!.currentTime, 0.12);
      s.stop(c!.currentTime + 0.8);
      enCours = null;
    }
    if (depart === null || !pret() || !chantier || depart >= chantier.duration - 0.1) return;
    enCours = jeu!.joue(chantier, maintenant(), 0, { depuis: depart });
    enCours.g.gain.setTargetAtTime(0.9, maintenant(), 0.05);
  },
};
