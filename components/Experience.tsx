'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { calme } from '../lib/courbes.ts';
import { enTexte, type Document } from '../lib/document.ts';
import type { Presentation } from '../lib/ia/types.ts';
import { heureApres, PAPIERS, RESTE, type IdPapier } from '../lib/papiers.ts';
import { PARAPHE, trace, type Trait } from '../lib/signature.ts';
import { DECROCHE, RECUL, TEXTE_FIN } from '../lib/rythme.ts';
import { son } from '../lib/son.ts';
import type { Scene } from '../scene/bureau.js';
import Feuille from './Feuille.tsx';
import Suite from './Suite.tsx';
import Votre from './Votre.tsx';

const N = PAPIERS.length;
const NOMBRES = ['', '', '', '', '', 'Cinq', 'Six'];

type Ouverture = { cle: number; id: IdPapier | 'votre' };

type Props = {
  ias: Presentation[];
  /** Vrai si le film de la maquette est dans public/film. */
  film: boolean;
};

/** Un film plus étroit pour les téléphones : la même image, recadrée. */
const FILM = (etroit: boolean) => {
  const s = etroit ? '-tel' : '';
  return {
    video: `/film/film${s}.mp4`,
    nuit: `/film/nuit${s}.webp`,
    jour: `/film/jour${s}.webp`,
    bruit: son.chantier,
  };
};

export default function Experience({ ias, film }: Props) {
  const cadre = useRef<HTMLElement>(null);
  const intro = useRef<HTMLDivElement>(null);
  const cadran = useRef<HTMLSpanElement>(null);
  const feuille = useRef<HTMLDivElement>(null);
  const scene = useRef<Scene | null>(null);
  const minuteurs = useRef(new Set<ReturnType<typeof setTimeout>>());

  const [signes, setSignes] = useState<IdPapier[]>([]);
  /* « bureau » : on signe. « part » : la caméra sort. « libre » : dehors, 17 h 30. */
  const [phase, setPhase] = useState<'bureau' | 'part' | 'libre'>('bureau');
  const [ouverture, setOuverture] = useState<Ouverture | null>(null);
  const [ouverte, setOuverte] = useState(false);
  const [visible, setVisible] = useState(false);
  const [auto, setAuto] = useState(false);
  /* le survol de nuit, au début : les consignes attendent que les papiers soient posés */
  const [survol, setSurvol] = useState(true);
  const [sansRelief, setSansRelief] = useState(false);
  const [filmVu, setFilmVu] = useState(false);
  const [pret, setPret] = useState(false);
  const [signature, setSignature] = useState<Trait[] | null>(null);
  const [envoye, setEnvoye] = useState<Document | null>(null);
  const [copie, setCopie] = useState('');
  const [sonore, setSonore] = useState(true);

  const reste = N - signes.length;
  /** Faux quand rien ne bouge à l'écran : le son n'attend pas une animation qui n'existe pas. */
  const anime = () => !calme() && scene.current !== null;

  const dans = useCallback((ms: number, f: () => void) => {
    const m = setTimeout(() => {
      minuteurs.current.delete(m);
      f();
    }, ms);
    minuteurs.current.add(m);
  }, []);

  const affiche = useCallback((k: number) => {
    const t = heureApres(k);
    if (!cadran.current || cadran.current.textContent === t) return;
    cadran.current.textContent = t;
    son.cran();
  }, []);

  /* --- ouvrir et reposer --- */

  const ouvre = (id: Ouverture['id']) => {
    if (ouverte || auto || (id !== 'votre' && signes.includes(id))) return;
    if (id === 'votre') scene.current?.lire(true);
    else scene.current?.decroche(id);
    if (id === 'votre') son.papier();
    else son.decolle();
    /* une note en cours d'écriture n'est pas perdue si on referme la feuille par erreur */
    setOuverture((o) => (id === 'votre' && o?.id === 'votre' && !envoye ? o : { cle: (o?.cle ?? 0) + 1, id }));
    setOuverte(true);
    dans(id === 'votre' || calme() || !scene.current ? 0 : DECROCHE * 840, () => {
      setVisible(true);
      feuille.current?.focus({ preventScroll: true });
    });
  };

  const cache = () => {
    minuteurs.current.forEach(clearTimeout);
    minuteurs.current.clear();
    setOuverte(false);
    setVisible(false);
  };

  const ferme = () => {
    if (!ouverte || !ouverture) return;
    if (ouverture.id === 'votre') scene.current?.lire(false);
    else scene.current?.raccroche(ouverture.id);
    son.papier();
    cache();
  };

  /* --- signer --- */

  const rentre = () => {
    setPhase('part');
    setAuto(false);
    scene.current?.sort();
    son.rentre(anime());
    dans(calme() || !scene.current ? 0 : TEXTE_FIN * 1000, () => setPhase('libre'));
  };

  const signe = (id: IdPapier, traits: Trait[] | null) => {
    cache();
    if (traits) setSignature(traits);
    scene.current?.envole(id, traits ?? signature ?? PARAPHE);
    const total = signes.includes(id) ? signes.length : signes.length + 1;
    son.part(total, anime());
    setSignes((s) => (s.includes(id) ? s : [...s, id]));
    if (total === N) dans(calme() || !scene.current ? 200 : (RECUL + 0.9) * 1000, rentre);
  };

  const signeLeReste = () => {
    const file = PAPIERS.map((p) => p.id).filter((id) => !signes.includes(id));
    setAuto(true);
    file.forEach((id, i) =>
      dans(calme() ? 0 : i * 600, () => {
        scene.current?.envole(id, signature ?? PARAPHE);
        son.part(signes.length + i + 1, anime(), 0.6);
        setSignes((s) => [...s, id]);
        if (i === file.length - 1) dans(calme() || !scene.current ? 200 : (RECUL + 0.9) * 1000, rentre);
      }),
    );
  };

  const signeLeMien = (traits: Trait[], doc: Document) => {
    cache();
    setSignature(traits);
    setEnvoye(doc);
    setCopie('');
    scrollTo({ top: 0, behavior: calme() ? 'auto' : 'smooth' });
    scene.current?.envoleLibre(doc.titre, traits);
    son.part(N, anime());
  };

  const recommence = () => {
    cache();
    setSignes([]);
    setAuto(false);
    setEnvoye(null);
    setPhase('bureau');
    scrollTo(0, 0);
    scene.current?.raz();
    son.recommence();
    affiche(0);
  };

  const copieDocument = async () => {
    try {
      await navigator.clipboard.writeText(enTexte(envoye!));
      setCopie('Document copié');
    } catch {
      setCopie('Copie impossible ici');
    }
    setTimeout(() => setCopie(''), 2200);
  };

  const versLaSuite = () => document.getElementById('plan')?.scrollIntoView({ behavior: calme() ? 'auto' : 'smooth' });

  /* --- la scène en 3D --- */

  /* la scène garde les fonctions du premier affichage : ce relais lui donne toujours les dernières */
  const relais = useRef({ ouvre, ferme });
  useEffect(() => {
    relais.current = { ouvre, ferme };
  });

  useEffect(() => {
    let parti = false;
    import('../scene/bureau.js')
      .then(({ creeScene }) => {
        son.fabrique();
        return creeScene({
          cadre: cadre.current!,
          intro: intro.current!,
          papiers: PAPIERS,
          touche: (id) => relais.current.ouvre(id as IdPapier),
          heure: affiche,
          ouverture: setSurvol,
          film: film ? FILM(innerWidth <= 860 && innerHeight > innerWidth) : undefined,
          trace,
        });
      })
      .then((s) => {
        if (parti) return s.detruit();
        scene.current = s;
        setFilmVu(s.film);
        setPret(true);
      })
      .catch((e) => {
        /* pas de 3D sur cet appareil : la même histoire, avec des boutons */
        console.warn('Affichage sans 3D', e);
        if (!parti) setSansRelief(true);
      });
    const clavier = (e: KeyboardEvent) => e.key === 'Escape' && relais.current.ferme();
    addEventListener('keydown', clavier);
    const m = minuteurs.current;
    return () => {
      parti = true;
      removeEventListener('keydown', clavier);
      m.forEach(clearTimeout);
      scene.current?.detruit();
      scene.current = null;
    };
  }, [affiche, film]);

  /* les navigateurs n'autorisent le son qu'après un geste : le premier contact l'éveille */
  useEffect(() => {
    setSonore(son.prepare(film ? '/son/chantier.mp3' : ''));
    const gestes = ['pointerup', 'touchend', 'click', 'keydown'];
    for (const g of gestes) addEventListener(g, son.eveille, true);
    return () => gestes.forEach((g) => removeEventListener(g, son.eveille, true));
  }, [film]);

  const regleSon = () => {
    son.regle(!sonore);
    setSonore(!sonore);
  };

  /* la hauteur du clavier du téléphone, pour que le bouton reste visible pendant qu'on écrit */
  useEffect(() => {
    const vue = window.visualViewport;
    if (!vue) return;
    const mesure = () => {
      const h = Math.round(innerHeight - vue.height - vue.offsetTop);
      const racine = document.documentElement;
      racine.style.setProperty('--clavier', `${h > 120 ? h : 0}px`);
      racine.toggleAttribute('data-clavier', h > 120);
    };
    vue.addEventListener('resize', mesure);
    return () => vue.removeEventListener('resize', mesure);
  }, []);

  useEffect(() => {
    if (sansRelief) affiche(signes.length);
  }, [sansRelief, signes.length, affiche]);

  const etat = [
    survol && !sansRelief && 'survol',
    (pret || sansRelief) && 'pret',
    phase !== 'bureau' && 'part',
    phase === 'libre' && 'libre',
    sansRelief && 'plat',
    filmVu && !sansRelief && 'film',
  ]
    .filter(Boolean)
    .join(' ');
  const papier = ouverture && PAPIERS.find((p) => p.id === ouverture.id);

  return (
    <div className={etat || undefined}>
      <section id="scene" ref={cadre} aria-label="Un bureau de chantier, le soir. Cinq papiers cachent la fenêtre.">
        {film && (
          /* la première image du film, affichée tout de suite : la 3D se prépare derrière elle */
          <picture id="attente">
            <source media="(max-width: 860px) and (orientation: portrait)" srcSet="/film/nuit-tel.webp" />
            <img src="/film/nuit.webp" alt="" fetchPriority="high" />
          </picture>
        )}
        <div id="intro" ref={intro}>
          <p id="marque">
            <b>AXEM IA</b> : ce que l&apos;IA change, en une minute
          </p>
          <h1>
            <i>Il est</i>
            <span id="heure" ref={cadran}>
              20 h
            </span>
          </h1>
          <p id="phrase">{RESTE[reste]}</p>
        </div>
        <div id="liste">
          {PAPIERS.filter((p) => !signes.includes(p.id)).map((p) => (
            <button key={p.id} data-k={p.id} onClick={() => ouvre(p.id)}>
              {p.nom}
            </button>
          ))}
        </div>
        <div id="hud">
          <p id="aide">{signes.length ? 'Au suivant.' : 'Touchez un papier.'}</p>
          {signes.length > 0 && reste > 0 && !auto && (
            <button className="nu" id="auto" onClick={signeLeReste}>
              Signer le reste pour moi
            </button>
          )}
        </div>
        <button
          id="son"
          aria-pressed={sonore}
          aria-label="Son"
          title={sonore ? 'Couper le son' : 'Activer le son'}
          onClick={regleSon}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" />
            {sonore ? <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" /> : <path d="m16 9.5 5 5m0-5-5 5" />}
          </svg>
        </button>
        <p className="lu" role="status" id="statut">
          Il est {heureApres(signes.length)}. {RESTE[reste]}
        </p>
        <div id="fin">
          <div>
            <h2>
              17 h 30.
              <br />
              <i>Rentrez.</i>
            </h2>
            <p>
              {envoye
                ? `${NOMBRES[N + 1]} papiers partis, dont le vôtre. Il a été préparé en direct.`
                : `${NOMBRES[N]} papiers partis, tous vérifiés et signés par vous.`}
            </p>
          </div>
          {phase === 'libre' && (
            <div className="act">
              {envoye ? (
                <>
                  <button id="suite" onClick={versLaSuite}>
                    Voir la suite
                  </button>
                  <button className="nu" onClick={copieDocument}>
                    {copie || 'Copier mon document'}
                  </button>
                </>
              ) : (
                <>
                  <button id="suite" onClick={() => (ias.length ? ouvre('votre') : versLaSuite())}>
                    Et chez vous ?
                  </button>
                  {ias.length > 0 && (
                    <button className="nu" onClick={versLaSuite}>
                      Voir la suite
                    </button>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </section>

      <div id="voile" className={visible ? 'on' : undefined} onClick={(e) => e.target === e.currentTarget && ferme()}>
        <div
          id="feuille"
          ref={feuille}
          role="dialog"
          aria-modal="true"
          aria-label={papier?.nom ?? 'Votre papier'}
          tabIndex={-1}
        >
          {papier && (
            <Feuille
              key={ouverture.cle}
              papier={papier}
              visible={visible}
              signature={signature}
              ferme={ferme}
              signee={(t) => signe(papier.id, t)}
            />
          )}
          {ouverture?.id === 'votre' && (
            <Votre key={ouverture.cle} ias={ias} signature={signature} ferme={ferme} signee={signeLeMien} />
          )}
        </div>
      </div>

      {phase === 'libre' && (
        <Suite
          ias={ias}
          film={film}
          premier={signes[0] ?? 'cr'}
          ecrire={() => ouvre('votre')}
          recommence={recommence}
        />
      )}
    </div>
  );
}
