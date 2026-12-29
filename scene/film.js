import { creeTextures } from './textures.js';

/** Où le film s'arrête, en secondes : 20 h, 19 h 30, 19 h, 18 h 30, 18 h, 17 h 30. Puis la fin de la boucle. */
const ARRETS = [0, 1.667, 3.333, 5, 6.667, 10.958];
const BOUCLE = 14.95;

/**
 * L'autre vue de la fenêtre : un petit film de maquette, de la nuit au jour.
 * Chaque signature le fait avancer d'une étape. À la fin, il boucle : la cheminée fume, les ouvriers saluent. Même contrat que creeMonde, pour que bureau.js ne voie pas
 * la différence. Rejette la promesse si le film est absent ou illisible : la maquette en 3D prend alors sa place.
 *
 * `film` : { video, nuit, jour } (adresses), `n` : le nombre de signatures.
 */
export async function creeFilm({ THREE, dehors, cam, J, ji, V, C, cl, mix, CALME, vue, film, n }) {
  const FOND = -34;
  /* l'image est décodée à part, sans figer la page. Vieux navigateur : la méthode ordinaire */
  const charge = (adresse) =>
    fetch(adresse)
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error('photo du film absente'))))
      .then((b) => createImageBitmap(b, { imageOrientation: 'flipY' }))
      .then((im) => {
        const t = new THREE.Texture(im);
        t.flipY = false;
        t.needsUpdate = true;
        return t;
      })
      .catch(() => new THREE.TextureLoader().loadAsync(adresse));
  const v = document.createElement('video');
  Object.assign(v, { src: film.video, muted: true, playsInline: true, preload: 'auto', crossOrigin: 'anonymous' });
  v.setAttribute('playsinline', '');
  const pret = new Promise((ok, non) => {
    v.addEventListener('loadeddata', ok, { once: true });
    v.addEventListener('error', () => non(new Error('film illisible')), { once: true });
    /* réseau lent : on n'attend pas, la photo de nuit tient la place du film */
    setTimeout(ok, 600);
  });
  let lit = false,
    refus = false;
  /* le bruit du chantier est joué à part : une vidéo muette a le droit de démarrer seule */
  if (film.bruit) {
    v.addEventListener('playing', () => film.bruit(v.currentTime));
    v.addEventListener('pause', () => film.bruit(null));
  }
  v.load();
  /* certains téléphones ne chargent le film et ne montrent sa première image qu'après une lecture */
  v.play().then(
    () => lit || v.pause(),
    (e) => (refus = e.name === 'NotAllowedError'),
  );
  const [nuit, jour] = await Promise.all([charge(film.nuit), charge(film.jour), pret]);
  const tv = new THREE.VideoTexture(v);
  for (const t of [nuit, jour, tv]) {
    t.colorSpace = t === tv ? THREE.NoColorSpace : THREE.SRGBColorSpace;
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = false;
  }

  const monde = new THREE.Group();
  dehors.add(monde);
  /* les photos font 3 films de haut, et 3 de large sur ordinateur */
  const large3 = nuit.image.width > nuit.image.height;
  const rapport = ((nuit.image.width / nuit.image.height) * 3) / (large3 ? 3 : 1);
  const uF = {
    v: { value: tv },
    n: { value: nuit },
    j: { value: jour },
    /* 0 : la photo de nuit, en attendant la première image du film */
    e: { value: 0 },
    /* part du jour, pour les bords */
    k: { value: 0 },
    /* largeur de l'écran, en films */
    l: { value: large3 ? 3 : 1 },
  };
  /* l'écran est trois fois plus haut que le film : sur un téléphone, l'atelier se prolonge, flou et sombre */
  const ecran = new THREE.Mesh(
    new THREE.PlaneGeometry(large3 ? 3 : 1, 3),
    new THREE.ShaderMaterial({
      uniforms: uF,
      depthWrite: false,
      fog: false,
      vertexShader: `varying vec2 u;uniform float l;void main(){u=vec2(uv.x*l-(l-1.)*.5,uv.y*3.-1.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      /* les photos contiennent déjà leurs bords prolongés (3 fois la hauteur du film). La vidéo, elle, doit être
         décodée ici : la carte graphique ne le fait pas pour les vidéos */
      fragmentShader: `precision highp float;varying vec2 u;uniform sampler2D v,n,j;uniform float e,k,l;
vec3 lin(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));}
void main(){vec2 q=vec2((u.x+(l-1.)*.5)/l,(u.y+1.)/3.);vec3 fixe=mix(texture2D(n,q).rgb,texture2D(j,q).rgb,k);
vec3 film=lin(texture2D(v,clamp(u,.002,.998)).rgb);float h=max(u.y-1.,-u.y);if(l>1.)h=max(h,max(u.x-1.,-u.x)*1.5);
gl_FragColor=vec4(mix(fixe,film,e*(1.-smoothstep(-.12,-.005,h)))*.35,1.);}`,
    }),
  );
  ecran.renderOrder = -9;
  monde.add(ecran);

  /* la lumière qui éclaire les avions et le bureau */
  const dirD = new THREE.DirectionalLight(0xffffff, 3),
    remp = new THREE.DirectionalLight(0xffffff, 0.6),
    hemD = new THREE.HemisphereLight(0xffffff, 0xc9a26e, 1.6);
  dehors.add(dirD, dirD.target, remp, remp.target, hemD);
  const CIEL = {
    haut: ['#0B1236', '#33284F', '#7A5344', '#B98352', '#E0B074', '#F2C98A'].map(C),
    bas: ['#1A2350', '#6E4256', '#B57548', '#DDA668', '#F0CB92', '#FBE0B4'].map(C),
  };
  /* poussière d'atelier dans le soleil */
  const NP = CALME ? 0 : 90,
    { hz, tuile, grain } = creeTextures(THREE),
    pp = new Float32Array(NP * 3),
    pg = new THREE.BufferGeometry();
  for (let i = 0; i < NP; i++) pp.set([(hz() - 0.5) * 26, (hz() - 0.5) * 15, -5 - hz() * 22], i * 3);
  pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  const mPous = new THREE.PointsMaterial({
    color: '#FFE2B0',
    size: 0.075,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const pous = new THREE.Points(pg, mPous);
  monde.add(pous);

  const cielOcc = new THREE.Scene(),
    uO = { s: { value: new THREE.Vector2(0.5, 0.5) }, c: { value: C(0) }, as: { value: 1 } };

  let vise = 0,
    bouclee = false;
  const temps = (k) => {
    const i = Math.min(n - 1, Math.floor(k));
    return mix(ARRETS[i], ARRETS[i + 1], cl(k - i));
  };
  const joue = () => {
    if (lit) return;
    lit = true;
    v.play().catch((e) => {
      lit = false;
      /* lecture refusée (mode économie d'énergie) : on ira directement à la bonne image */
      refus ||= e.name === 'NotAllowedError';
    });
  };
  /* un doigt posé sur l'écran suffit à lever ce refus */
  const debloque = () => {
    if (!refus) return;
    v.play().then(
      () => {
        refus = false;
        if (!lit) v.pause();
      },
      () => {},
    );
  };
  for (const g of ['click', 'touchend']) addEventListener(g, debloque);
  /** Fait avancer le film jusqu'à la bonne étape, sans jamais sauter d'image. */
  function avance(k) {
    const but = temps(cl(k, 0, n));
    if (but < vise - 0.2) {
      /* on recommence : retour à la nuit */
      v.pause();
      lit = bouclee = false;
      v.currentTime = 0;
      vise = 0;
      return;
    }
    vise = but;
    if (lit && v.paused) lit = false;
    /* la lecture d'essai du départ a pu déborder pendant le chargement : retour à la nuit */
    if (!but && v.currentTime > 0.05) {
      if (!v.seeking) v.currentTime = 0;
      return;
    }
    if (CALME || refus) {
      if (Math.abs(v.currentTime - but) > 0.05 && !v.seeking) v.currentTime = but;
      return;
    }
    if (k >= n && (bouclee || v.currentTime >= ARRETS[n] - 0.06)) {
      /* la maison est finie : la scène reste vivante */
      bouclee = true;
      if (v.currentTime >= BOUCLE || v.ended) v.currentTime = ARRETS[n];
      return joue();
    }
    if (v.currentTime < but - 0.05) joue();
    else if (lit) {
      v.pause();
      lit = false;
    }
  }

  function theatre(t, dt, k) {
    avance(vue.cible ?? k);
    const jr = ji(J.jour, k);
    /* film arrivé en retard : il rejoint directement l'étape en cours */
    if (v.readyState >= 2 && !uF.e.value && vise > 0.5) v.currentTime = vise;
    if (v.readyState >= 2) uF.e.value = Math.min(1, uF.e.value + dt * 4);
    uF.k.value = ji([0, 0.05, 0.25, 0.8, 1, 1], k);
    /* l'écran couvre toujours la fenêtre, puis tout l'écran une fois dehors */
    const F = Math.max(vue.fuite, vue.recul),
      f = Math.tan((35 * Math.PI) / 360),
      dedans = (vue.Wh * (vue.D - FOND)) / vue.D,
      large = (vue.Ww * (vue.D - FOND)) / vue.D,
      loin = 2 * f * (-3 - FOND),
      hIn = Math.max(dedans, large / rapport) * 1.12,
      ecranLarge = cam.aspect * loin,
      /* film large : il remplit l'écran. film étroit : toute la maison tient en largeur, l'atelier fait le reste */
      hOut = !large3 ? (ecranLarge * 1.04) / rapport : Math.max(loin, ecranLarge / rapport) * 1.05,
      h = mix(hIn, hOut, F);
    ecran.scale.set(h * rapport, h, 1);
    /* dehors, la maison laisse la place au texte : plus bas sur téléphone, plus à droite sur ordinateur */
    ecran.position.set(large3 ? ecranLarge * 0.17 * F : 0, large3 ? 0 : -loin * 0.1 * F, FOND);
    soleilM.set(vue.MOB ? 6 : 15, mix(2, 9, jr), FOND);
    const s = ji(J.sol, k);
    dirD.color.copy(s);
    dirD.intensity = mix(0.6, 4, jr);
    dirD.position.set(14, vue.cy + 9, 2);
    hemD.color.copy(ji(CIEL.bas, k));
    hemD.intensity = mix(0.7, 1.7, jr);
    remp.color.copy(s);
    remp.intensity = jr * 0.6;
    mPous.opacity = jr * 0.55;
    if (NP) {
      for (let i = 0; i < NP; i++) {
        pp[i * 3] += Math.sin(t * 0.3 + i) * dt * 0.06;
        pp[i * 3 + 1] += dt * (0.05 + (i % 5) * 0.014);
        if (pp[i * 3 + 1] > 8) pp[i * 3 + 1] = -8;
      }
      pg.attributes.position.needsUpdate = true;
    }
  }
  const soleilM = V(6, 4, FOND);
  return {
    monde,
    voute: ecran,
    theatre,
    POP: [],
    SERIES: [],
    cielOcc,
    uO,
    AN5: CIEL.bas,
    AN1: CIEL.haut,
    soleilM,
    dirD,
    remp,
    hz,
    tuile,
    grain,
    /* la photo a déjà sa profondeur de champ et sa lumière : ni flou ni rayons ajoutés */
    flou: 0,
    rayons: false,
    detruit() {
      for (const g of ['click', 'touchend']) removeEventListener(g, debloque);
      v.pause();
      v.removeAttribute('src');
      v.load();
    },
  };
}
