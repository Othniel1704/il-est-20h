/**
 * La scène : le bureau de chantier, les cinq papiers, le pliage en avion et la sortie par la fenêtre.
 *
 * creeScene({ cadre, intro, papiers, touche, heure, trace }) renvoie les actions possibles :
 *   decroche(id), raccroche(id), envole(id, signature), envoleLibre(titre, signature), sort(), raz(), lire(bool), detruit()
 */
import * as THREE from 'three';
import { creeFilm } from './film.js';
import { cl, io, mix } from '../lib/courbes.ts';
import { DECROCHE, OUVERTURE, PLI, POSE, RECUL, SORTIE, VOL } from '../lib/rythme.ts';

export async function creeScene({ cadre, intro, papiers: donnees, touche, heure, trace, ouverture, film }) {
  const CALME = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const papiers = donnees.map((p) => ({ ...p }));
  /* les polices des papiers. Une police absente ou lente ne doit jamais empêcher la scène de s'afficher */
  await Promise.race([
    Promise.allSettled(
      ['700 40px "Instrument Sans Variable"', '600 40px "Caveat Variable"'].map((f) => document.fonts.load(f, 'Ré')),
    ),
    new Promise((r) => setTimeout(r, 1500)),
  ]);
  const boite = cadre,
    R = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  /* la relecture des erreurs oblige la page à attendre la carte graphique à chaque programme */
  R.debug.checkShaderErrors = false;
  R.shadowMap.enabled = true;
  R.shadowMap.type = film ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
  R.autoClear = false;
  R.outputColorSpace = THREE.LinearSRGBColorSpace;
  boite.prepend(R.domElement);
  R.domElement.setAttribute('aria-hidden', 'true');
  const V = (x, y, z) => new THREE.Vector3(x, y, z),
    C = (h) => new THREE.Color(h);
  const piece = new THREE.Scene(),
    dehors = new THREE.Scene(),
    cam = new THREE.PerspectiveCamera(35, 1, 0.05, 400),
    noir = new THREE.MeshBasicMaterial({ color: 0, side: THREE.DoubleSide });
  /* une colonne par demi-heure, de 20 h à 17 h 30 */
  const J = {
    sol: ['#8fa2ff', '#ff7f4c', '#ffa654', '#ffc684', '#ffdca4', '#ffd594'].map(C),
    jour: [0, 0.2, 0.45, 0.68, 0.9, 1],
    raie: [0.05, 0.42, 0.5, 0.45, 0.35, 0.3],
    sy: [-9, 3.4, 7, 10.2, 12.4, 11],
  };
  const ji = (a, k) => {
    const i = Math.min(4, k | 0),
      t = k - i;
    return a[0].isColor ? a[i].clone().lerp(a[i + 1], t) : mix(a[i], a[i + 1], t);
  };
  /* des matières simples : sur Windows, chaque matière réaliste figeait la page une demi-seconde au chargement */
  const st = (c, brille = 0) =>
    new THREE.MeshPhongMaterial({
      color: c,
      specular: new THREE.Color().setScalar(brille),
      shininess: brille ? 60 : 1,
    });
  const vue = { MOB: false, cy: 3, fuite: 0, recul: 0 };
  const outils = {
    THREE,
    dehors,
    cam,
    J,
    ji,
    V,
    C,
    cl,
    mix,
    CALME,
    vue,
  };
  /* la maquette en 3D, chargée seulement si le film manque : elle est plus lourde, et a besoin des reflets d'une pièce */
  const en3D = async () => {
    const [{ creeMonde }, { mergeGeometries, mergeVertices }, { RoundedBoxGeometry }, { RoomEnvironment }] =
      await Promise.all([
        import('./monde.js'),
        import('three/addons/utils/BufferGeometryUtils.js'),
        import('three/addons/geometries/RoundedBoxGeometry.js'),
        import('three/addons/environments/RoomEnvironment.js'),
      ]);
    dehors.environment = new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(), 0.04).texture;
    return creeMonde({ ...outils, RoundedBoxGeometry, mergeGeometries, mergeVertices });
  };
  const dehorsVu = film
    ? await creeFilm({ ...outils, film, n: papiers.length }).catch((e) => {
        console.warn('Maquette 3D à la place du film :', e.message);
        return en3D();
      })
    : await en3D();
  const {
    monde,
    voute: anneaux,
    theatre,
    POP,
    SERIES,
    cielOcc,
    uO,
    AN5,
    AN1,
    soleilM,
    dirD,
    remp,
    hz,
    tuile,
    grain,
    flou = 1,
    /* faux quand la vue n'a pas de rayons de soleil : on s'épargne alors les trois quarts du calcul */
    rayons = true,
    detruit: detruitVue,
  } = dehorsVu;
  /* le bureau, dedans */
  const hemi = new THREE.HemisphereLight(0x9fb2ff, 0x2a2433, 1);
  piece.add(hemi);
  const face = new THREE.DirectionalLight(0xffe2bd, 1);
  face.position.set(-3, 7, 11);
  face.castShadow = true;
  face.shadow.mapSize.setScalar(innerWidth < 861 ? 512 : 1024);
  face.shadow.radius = 7;
  face.shadow.bias = -0.0008;
  face.shadow.normalBias = 0.03;
  {
    const o = face.shadow.camera;
    o.left = o.bottom = -9;
    o.right = o.top = 9;
    o.near = 1;
    o.far = 30;
  }
  piece.add(face, face.target);
  const soleil = new THREE.DirectionalLight(0xffc27a, 0);
  soleil.castShadow = true;
  soleil.shadow.mapSize.setScalar(1024);
  /* son ombre n'est calculée que s'il brille : voir image() */
  soleil.shadow.autoUpdate = false;
  soleil.shadow.bias = -0.0005;
  soleil.shadow.normalBias = 0.02;
  {
    const o = soleil.shadow.camera;
    o.left = o.bottom = -11;
    o.right = o.top = 11;
    o.near = 0.5;
    o.far = 45;
  }
  piece.add(soleil, soleil.target);
  const ampoule = new THREE.PointLight(0xffa347, 0, 14, 1.6),
    chaud = new THREE.PointLight(0xffc27a, 0, 16, 1.5);
  piece.add(ampoule, chaud);
  /* la lumière qui rebondit dans la pièce : un aplat, bien plus rapide à préparer que de vrais reflets */
  const ambiance = new THREE.AmbientLight(0xffffff, 0);
  piece.add(ambiance);
  /* l'image est stockée en 8 bits, trois fois trop sombre, puis remontée à la fin (voir maquette) : la lampe garde ses
     hautes lumières. Le film fait la même division dans son propre programme */
  if (!rayons)
    THREE.ShaderChunk.opaque_fragment = THREE.ShaderChunk.opaque_fragment.replace(
      'vec4( outgoingLight,',
      'vec4( outgoingLight * 0.35,',
    );
  /* ombres douces : 9 lectures par point au lieu de 17. Les bords gardent le même étalement */
  if (!rayons)
    THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace(
      /shadow = \([^;]*?\) \* \( 1\.0 \/ 17\.0 \);/,
      `shadow = 0.0;
for (int i = 0; i < 9; i++)
  shadow += texture2DCompare(shadowMap, shadowCoord.xy + vec2(float(i % 3) - 1.0, float(i / 3) - 1.0) * 0.8 * dy1, shadowCoord.z);
shadow /= 9.0;`,
    );
  /* le film est un simple écran posé derrière la vitre : il se dessine avec le bureau, en un seul passage */
  if (!rayons) piece.add(monde);
  const tMur = tuile(
    512,
    512,
    (g, w, h) => {
      /* un grain d'enduit : quatre pixels de la même teinte, au hasard */
      const im = g.createImageData(w, h),
        d = new Uint32Array(im.data.buffer);
      for (let y = 0; y < h; y += 2)
        for (let x = 0; x < w; x += 2) {
          const v = 242 + (((hz() + hz() - 1) * 13) | 0),
            c = 0xff000000 | (v << 16) | (v << 8) | v,
            i = y * w + x;
          d[i] = d[i + 1] = d[i + w] = d[i + w + 1] = c;
        }
      g.putImageData(im, 0, 0);
    },
    14,
    20,
  );
  const tBur = tuile(
    1024,
    1024,
    (g, w, h) => {
      for (let i = 0; i < 4; i++) {
        g.fillStyle = ['#c98a55', '#bd7d49', '#d0935f', '#c2834f'][i];
        g.fillRect(0, (i * h) / 4, w, h / 4);
      }
      for (let i = 0; i < 2800; i++) {
        const y = hz() * h,
          x = hz() * w,
          l = 90 + hz() * 520;
        g.strokeStyle = hz() < 0.6 ? `rgba(92,48,20,${0.05 + hz() * 0.17})` : `rgba(255,220,170,${0.04 + hz() * 0.13})`;
        g.lineWidth = 0.6 + hz() * 2;
        g.beginPath();
        g.moveTo(x, y);
        g.bezierCurveTo(
          x + l * 0.3,
          y + (hz() - 0.5) * 8,
          x + l * 0.6,
          y + (hz() - 0.5) * 8,
          x + l,
          y + (hz() - 0.5) * 6,
        );
        g.stroke();
      }
      for (let i = 0; i < 4; i++) {
        g.fillStyle = 'rgba(60,28,10,.6)';
        g.fillRect(0, (i * h) / 4, w, 2.5);
      }
    },
    2.4,
    0.62,
  );

  const uV = { a: { value: C(0) }, b: { value: C(0) }, o: { value: 0 }, j: { value: 0 } };
  const salle = new THREE.Group(),
    feuilles = new THREE.Group(),
    vols = new THREE.Group();
  piece.add(salle, feuilles, vols);
  const mMur = new THREE.MeshPhongMaterial({ color: '#2A48DC', map: tMur, specular: 0, shininess: 1 }),
    mCadre = st('#FAF6EA'),
    mBois = new THREE.MeshPhongMaterial({ map: tBur, specular: 0x2a2a2a, shininess: 14 }),
    mLampe = st('#FFF3DC'),
    mVitre = new THREE.ShaderMaterial({
      uniforms: uV,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 v;uniform vec3 a,b;uniform float o,j;void main(){vec3 c=mix(a,b,v.y);float r=smoothstep(.12,.1,abs(v.x+v.y*.35-.75))+.6*smoothstep(.05,.04,abs(v.x+v.y*.35-.98));vec3 l=vec3(1.,.6,.25)*exp(-length((v-vec2(.45,.12))*vec2(1.,1.7))*7.)*(1.-j*.8);gl_FragColor=vec4((c*(.8+r*.6)+l*1.4)*(1.-o)*${rayons ? '1.' : '.35'},.26+r*.2+l.r*.4);}`,
    }),
    mAmp = new THREE.MeshBasicMaterial({ color: '#ffd9a0' }),
    mCasque = st('#FFB01F', 0.3),
    mSombre = st('#20242f', 0.05);
  const om = (gr, geo, m, x, y, z) => {
      const o = new THREE.Mesh(geo, m);
      o.position.set(x, y, z);
      o.castShadow = o.receiveShadow = true;
      gr.add(o);
      return o;
    },
    ob = (gr, w, h, d, x, y, z, m) => om(gr, new THREE.BoxGeometry(w, h, d), m, x, y, z);
  let aigH, aigM;
  function cadran() {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#FAF6EA';
    g.fillRect(0, 0, 256, 256);
    g.translate(128, 128);
    g.fillStyle = '#0B0D12';
    for (let i = 0; i < 12; i++) {
      g.save();
      g.rotate((i * Math.PI) / 6);
      g.fillRect(-(i % 3 ? 3 : 5), -112, i % 3 ? 6 : 10, i % 3 ? 16 : 26);
      g.restore();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  const tCadran = cadran();
  let W,
    H,
    MOB,
    Ww,
    Wh,
    D,
    pw,
    ph,
    cy,
    deca = [0, 0],
    rtA,
    rtB,
    qual = 1,
    /* vrai sur une machine lente : lissage réduit */
    sobre = false,
    bati = false;
  /* texture d'une feuille : griffonnée, puis propre et signée */
  /** Le papier de la vitre, ou le document signé (`signe`), où il ne manque plus que la signature. */
  function texFeuille(p, signe) {
    const c = document.createElement('canvas');
    c.width = 600;
    c.height = 848;
    /* dessiné par le processeur : sur certains PC, passer par la carte graphique prenait 300 ms par papier */
    const g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#FCF9F0';
    g.fillRect(0, 0, 600, 848);
    g.fillStyle = '#0B0D12';
    let s = 84;
    g.font = `700 ${s}px "Instrument Sans Variable",Arial`;
    s *= Math.min(1, 510 / g.measureText(p.nom).width);
    g.font = `700 ${s}px "Instrument Sans Variable",Arial`;
    g.textBaseline = 'alphabetic';
    g.fillText(p.nom, 44, 122);
    g.fillRect(44, 152, 512, 5);
    if (!signe) {
      g.strokeStyle = '#2349ff26';
      g.lineWidth = 2;
      for (let y = 250; y < 820; y += 78) {
        g.beginPath();
        g.moveTo(44, y);
        g.lineTo(556, y);
        g.stroke();
      }
      g.fillStyle = '#1D33A8';
      g.font = '600 74px "Caveat Variable",cursive';
      let l = '',
        y = 238;
      for (const m of p.note.split(' ')) {
        if (g.measureText(l + m).width > 515) {
          g.fillText(l, 46, y);
          y += 78;
          l = '';
        }
        l += m + ' ';
        if (y > 800) break;
      }
      if (y < 820) g.fillText(l, 46, y);
      if (p.id === 'devis' || p.id === 'situation') {
        g.strokeStyle = '#7a4a1e2e';
        g.lineWidth = 13;
        g.beginPath();
        g.arc(440, 700, 96, 0, 5.6);
        g.stroke();
      }
    } else {
      g.fillStyle = '#0b0d1238';
      [0.9, 0.7, 0.82, 0.55, 0.76, 0.62].forEach((w, i) => g.fillRect(44, 210 + i * 50, 512 * w, 15));
      g.fillStyle = '#0B0D12';
      g.fillRect(330, 520, 226, 20);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }
  /** Un avion prêt à partir, fabriqué d'avance : au moment de signer, il ne reste que la signature à poser. */
  function avion(nom) {
    const tx = texFeuille(nom, true),
      m = new THREE.Mesh(geoAvion(), mPapierRV(tx));
    m.castShadow = m.receiveShadow = true;
    m.visible = false;
    m.userData.signe = (sig) => {
      const g = tx.image.getContext('2d');
      g.putImageData(m.userData.vierge, 0, 540);
      trace(g, sig, 20, 560, 560, 11);
      tx.needsUpdate = true;
      plie(m.geometry, 0, 0, 0);
      m.visible = true;
      m.scale.setScalar(pw);
      vols.add(m);
      return m;
    };
    m.userData.vierge = tx.image.getContext('2d').getImageData(0, 540, 600, 308);
    return m;
  }
  const mRuban = new THREE.MeshPhongMaterial({ color: '#e9d9a0', specular: 0, transparent: true, opacity: 0.86 });
  function poseRuban(p) {
    const t = p.ru;
    t.visible = p.m.visible;
    t.material = mRuban;
    t.scale.setScalar(1);
    t.rotation.set(0, 0, p.rz + 0.05);
    t.position.copy(p.pos);
    t.position.z += 0.02;
  }
  const mPapier = (t) =>
    new THREE.MeshPhongMaterial({
      map: t,
      specular: 0,
      shininess: 1,
      side: THREE.DoubleSide,
      emissiveMap: t,
      emissive: 0x000000,
    });
  /* une feuille souple : u de gauche à droite, w du haut vers le bas */
  const NU = 10,
    NW = 16;
  function geoFeuille() {
    const g = new THREE.PlaneGeometry(1, 1.414, NU, NW);
    return g;
  }
  function souple(g, o) {
    const a = g.attributes.position.array,
      d = o.dec || 0,
      tr = o.tr || 0,
      on = o.on || 0,
      t = o.t || 0;
    let i = 0;
    for (let r = 0; r <= NW; r++) {
      const w = r / NW;
      for (let c = 0; c <= NU; c++, i += 3) {
        const u = c / NU - 0.5,
          co = Math.max(0, w + u - 1.12);
        a[i] = u;
        a[i + 1] = -w * 1.414 * (1 - Math.abs(tr) * 0.05 * w) + d * 0.02 * (1 - w);
        a[i + 2] =
          0.035 * w * w * w +
          co * co * 0.5 +
          d * 0.26 * Math.pow(1 - w, 2.4) * (1 + u * 0.7) +
          tr * w * w +
          on * w * (0.05 * Math.sin(t * 7 + u * 3 - w * 4) + 0.018 * Math.sin(t * 13 + u * 7 + w * 5));
      }
    }
    g.attributes.position.needsUpdate = true;
    g.computeVertexNormals();
  }
  /* l'avion : une grille fine, pliée comme en vrai. A : coins, B : milieu, W : ailes (de 0 à 1) */
  const h2 = 0.707,
    AU = 10,
    AW = 28;
  function geoAvion() {
    const pl = [],
      uv = [],
      ix = [];
    for (const s of [-1, 1]) {
      const b = pl.length / 3;
      for (let r = 0; r <= AW; r++)
        for (let c = 0; c <= AU; c++) {
          const x = (c / AU) * 0.5,
            y = h2 - (r / AW) * 1.414;
          pl.push(x * s, y, 0);
          uv.push(x * s + 0.5, y / 1.414 + 0.5);
        }
      for (let r = 0; r < AW; r++)
        for (let c = 0; c < AU; c++) {
          const i = b + r * (AU + 1) + c,
            q = [i, i + AU + 1, i + AU + 2, i, i + AU + 2, i + 1];
          ix.push(...(s > 0 ? q : q.reverse()));
        }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pl, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(ix);
    g.computeVertexNormals();
    g.userData.pl = Float32Array.from(pl);
    return g;
  }
  function plie(g, A, B, Wg) {
    const e = A + B * 10 + Wg * 100;
    if (g.userData.e === e) return;
    g.userData.e = e;
    const a = g.attributes.position.array,
      p = g.userData.pl,
      fa = A * 3.06,
      fb = B * 1.4,
      fw = Wg * 1.33,
      ca = Math.cos(fa),
      sa = Math.sin(fa);
    for (let i = 0; i < a.length; i += 3) {
      const s = i < a.length / 2 ? -1 : 1;
      let x = Math.abs(p[i]),
        y = p[i + 1],
        z = 0;
      const d = (x + y - h2) * 0.70711;
      if (d > 0) {
        const fx = x - d * 0.70711,
          fy = y - d * 0.70711;
        x = fx + d * ca * 0.70711;
        y = fy + d * ca * 0.70711;
        z = d * sa + 0.004 * A;
      }
      const xc = 0.015 + (0.13 * (h2 - y)) / 1.414,
        m = Math.min(x, xc),
        r = Math.max(0, x - xc),
        b2 = fb - fw;
      a[i] = s * (m * Math.cos(fb) + r * Math.cos(b2) - z * Math.sin(r ? b2 : fb));
      a[i + 1] = y;
      a[i + 2] = m * Math.sin(fb) + r * Math.sin(b2) + z * Math.cos(r ? b2 : fb) - 0.12 * B;
    }
    g.attributes.position.needsUpdate = true;
    g.computeVertexNormals();
  }
  /* le dos de la feuille est blanc */
  const mPapierRV = (t) => {
    const m = mPapier(t);
    m.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace(
        '#include <map_fragment>',
        '#include <map_fragment>\nif(!gl_FrontFacing)diffuseColor.rgb=vec3(.93,.9,.83);',
      );
    };
    return m;
  };

  /** Le lissage des bords. C'est lui qu'on réduit en premier sur une machine lente, avant la définition. */
  const lissage = () => (sobre || Math.min(devicePixelRatio || 1, 2) >= 2 ? 2 : 4);
  /** La définition de l'image, seule : elle peut baisser en route sans rien reconstruire. */
  function taille() {
    const dpr0 = Math.min(devicePixelRatio || 1, W <= 860 ? 2 : 1.6),
      dpr = dpr0 * qual;
    R.setPixelRatio(dpr);
    R.setSize(W, H, false);
    rtA ??= new THREE.WebGLRenderTarget(1, 1, {
      /* en 8 bits, l'image pèse deux fois moins lourd qu'en 16. La vue 3D garde ses hautes lumières, le film non */
      ...(rayons ? { type: THREE.HalfFloatType } : { colorSpace: THREE.SRGBColorSpace }),
      samples: lissage(),
    });
    if (rtA.samples !== lissage()) {
      rtA.dispose();
      rtA.samples = lissage();
    }
    rtA.setSize((W * dpr) | 0, (H * dpr) | 0);
    uP.a.value = rtA.texture;
    if (!rayons) return;
    rtB ??= new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
    rtB.setSize(((W * dpr) / 3) | 0, ((H * dpr) / 3) | 0);
    uP.b.value = rtB.texture;
  }
  function construit() {
    const w = boite.clientWidth,
      h = boite.clientHeight,
      mob = w <= 860;
    W = w;
    H = h;
    taille();
    uP.p.value.set(1 / W, 1 / H);
    const rect = mob
      ? { x: W * 0.07, w: W * 0.86, y: intro.offsetHeight + (H <= 720 ? 32 : 50) }
      : { x: W * 0.43, w: W * 0.5, y: H * 0.09 };
    rect.h = (mob ? H - (H <= 720 ? 150 : 196) : H * 0.75) - rect.y;
    if (!bati || mob !== MOB) {
      bati = true;
      MOB = vue.MOB = mob;
      Ww = mob ? 5 : 8;
      Wh = Ww * cl(rect.h / rect.w, 0.55, 1.5);
      cy = vue.cy = Wh / 2;
      meuble();
    }
    const px = Math.min(rect.w / Ww, rect.h / Wh),
      f = Math.tan(((35 / 2) * Math.PI) / 180);
    D = H / (2 * f * px);
    Object.assign(vue, { D, Ww, Wh });
    deca = [W / 2 - (rect.x + rect.w / 2), H / 2 - (rect.y + rect.h / 2)];
    cam.aspect = W / H;
    monde.position.y = cy;
    const o = dirD.shadow.camera,
      L = MOB ? 11 : 19;
    o.left = -L;
    o.right = L;
    o.top = 12;
    o.bottom = -12;
    o.near = 1;
    o.far = 60;
    o.updateProjectionMatrix();
    dirD.shadow.mapSize.setScalar(MOB ? 1536 : 2560);
    dirD.shadow.map?.dispose();
    dirD.shadow.map = null;
    dirD.target.position.set(MOB ? 0 : 1, cy - 2.5, -27);
    remp.position.set(-10, cy + 6, 8);
    remp.target.position.set(0, cy - 2, -28);
  }
  function meuble() {
    for (const g of [salle, feuilles]) g.clear();
    for (const p of papiers) {
      vols.remove(p.a?.m);
      p.a = null;
    }
    ob(salle, 40, 60, 0.5, -Ww / 2 - 20, 20, -0.1, mMur);
    ob(salle, 40, 60, 0.5, Ww / 2 + 20, 20, -0.1, mMur);
    ob(salle, Ww, 40, 0.5, 0, Wh + 20, -0.1, mMur);
    ob(salle, Ww, 10, 0.5, 0, -5, -0.1, mMur);
    const e = 0.2,
      v2 = 0.05;
    ob(salle, Ww + 2 * e, e, 0.78, 0, Wh + e / 2 - v2, -0.06, mCadre);
    ob(salle, Ww + 2 * e, e * 0.9, 1.05, 0, -e / 2 + v2, 0.07, mCadre);
    ob(salle, e, Wh, 0.78, -Ww / 2 - e / 2 + v2, Wh / 2, -0.06, mCadre);
    ob(salle, e, Wh, 0.78, Ww / 2 + e / 2 - v2, Wh / 2, -0.06, mCadre);
    const by = -0.95;
    ob(salle, 40, 0.22, 5.6, 0, by - 0.11, 3.1, mBois);
    /* lampe */ const lx = -Ww / 2 + (MOB ? 0.35 : 0.2),
      lz = 2;
    om(salle, new THREE.CylinderGeometry(0.42, 0.46, 0.1, 28), mSombre, lx, by + 0.05, lz);
    const br = om(salle, new THREE.CylinderGeometry(0.045, 0.045, 1.35, 10), mSombre, lx + 0.1, by + 0.72, lz);
    br.rotation.z = -0.16;
    const ab = om(salle, new THREE.CylinderGeometry(0.16, 0.5, 0.52, 28, 1, true), mLampe, lx + 0.36, by + 1.35, lz);
    ab.material.side = THREE.DoubleSide;
    ab.rotation.z = 0.32;
    om(salle, new THREE.SphereGeometry(0.15, 16, 12), mAmp, lx + 0.4, by + 1.2, lz).castShadow = false;
    ampoule.position.set(lx + 0.5, by + 0.95, lz + 0.25);
    /* casque */ const cq = new THREE.Group();
    cq.position.set(MOB ? 0.15 : -0.4, by, 2.1);
    cq.rotation.y = -0.55;
    cq.scale.setScalar(MOB ? 0.8 : 0.95);
    salle.add(cq);
    const co = om(cq, new THREE.SphereGeometry(0.62, 32, 18, 0, Math.PI * 2, 0, Math.PI / 2), mCasque, 0, 0.1, 0);
    co.scale.set(1, 0.92, 1.2);
    const bo = om(cq, new THREE.CylinderGeometry(0.68, 0.7, 0.07, 36), mCasque, 0, 0.1, 0.08);
    bo.scale.set(1, 1, 1.28);
    for (const [x, s] of [
      [0, 1],
      [-0.2, 0.95],
      [0.2, 0.95],
    ]) {
      const n = om(cq, new THREE.TorusGeometry(0.61, 0.045, 8, 30, Math.PI), mCasque, x, 0.1, 0);
      n.rotation.y = Math.PI / 2;
      n.scale.set(1.2 * s, 0.95 * s, 1);
    }
    /* réveil */ const re = new THREE.Group();
    re.position.set(Ww / 2 - (MOB ? 0.62 : 0.75), by + 0.56, 2);
    re.rotation.y = -0.12;
    salle.add(re);
    const cor = om(re, new THREE.CylinderGeometry(0.52, 0.52, 0.26, 40), mSombre, 0, 0, 0);
    cor.rotation.x = Math.PI / 2;
    const fa = om(
      re,
      new THREE.CircleGeometry(0.45, 40),
      new THREE.MeshPhongMaterial({
        map: tCadran,
        specular: 0,
        emissive: 0xffffff,
        emissiveMap: tCadran,
        emissiveIntensity: 0.18,
      }),
      0,
      0,
      0.135,
    );
    fa.castShadow = false;
    for (const s of [-1, 1]) {
      const j = om(re, new THREE.CylinderGeometry(0.045, 0.03, 0.2, 8), mSombre, s * 0.3, -0.5, 0);
      j.rotation.z = s * 0.4;
    }
    const aig = (l, e) => {
      const g = new THREE.BoxGeometry(e, l, 0.02);
      g.translate(0, l * 0.42, 0);
      const m = om(re, g, mSombre, 0, 0, 0.16);
      m.castShadow = false;
      return m;
    };
    aigH = aig(0.27, 0.055);
    aigM = aig(0.4, 0.035);
    /* tasse */ const ta = om(
      salle,
      new THREE.CylinderGeometry(0.2, 0.17, 0.4, 24),
      st('#2349FF', 0.12),
      MOB ? 1.02 : 1.3,
      by + 0.2,
      2.5,
    );
    const an = om(ta, new THREE.TorusGeometry(0.12, 0.03, 8, 20), ta.material, 0.22, 0, 0);
    an.castShadow = true;
    /* papiers sur la fenêtre */ pw = MOB ? Math.min(Ww * 0.5, Wh * 0.385) : Ww * 0.335;
    ph = pw * 1.414;
    const P = MOB
      ? [
          [-0.245, 0.235, 2],
          [0.25, 0.225, -2.2],
          [-0.25, -0.27, -2],
          [0.245, -0.275, 2.2],
          [0.01, -0.01, -1],
        ]
      : [
          [-0.325, 0.19, 1.8],
          [0, 0.215, -1.6],
          [0.33, 0.19, 2.2],
          [-0.17, -0.2, -2.4],
          [0.19, -0.21, 1.4],
        ];
    papiers.forEach((p, i) => {
      const [x, y, r] = P[i];
      /* devant le cadre (0,33) : sur un écran peu haut, le haut des papiers le recouvre */
      p.pos = V(x * Ww, cy + y * Wh + ph / 2, 0.4 + (MOB ? [0, 1, 3, 4, 2] : [0, 1, 2, 3, 4])[i] * 0.13);
      p.rz = (r * Math.PI) / 180;
      p.tx ??= texFeuille(p);
      p.av ??= avion(p);
      const m = new THREE.Mesh(geoFeuille(), mPapierRV(p.tx));
      m.scale.setScalar(pw);
      m.position.copy(p.pos);
      m.rotation.z = p.rz;
      m.castShadow = m.receiveShadow = true;
      m.userData.p = p;
      m.visible = !signes.includes(p);
      p.m = m;
      p.an = null;
      feuilles.add(m);
      for (const s of [1]) {
        const t = ob(feuilles, 0.2 * pw, 0.07 * pw, 0.004 * pw, 0, 0, 0, mRuban);
        t.castShadow = false;
        p.ru = t;
        poseRuban(p);
      }
    });
    /* le battant ouvert, avec son reflet */ {
      const b = new THREE.Group(),
        lb = Ww * 0.46,
        e2 = 0.13;
      b.position.set(Ww / 2 + 0.06, 0, 0.34);
      b.rotation.y = -(MOB ? 1.62 : 1.78);
      salle.add(b);
      for (const [w, h, x, y] of [
        [lb, e2, -lb / 2, e2 / 2],
        [lb, e2, -lb / 2, Wh - e2 / 2],
        [e2, Wh, -e2 / 2, Wh / 2],
        [e2, Wh, -lb + e2 / 2, Wh / 2],
      ])
        ob(b, w, h, 0.09, x, y, 0, mCadre);
      const v = new THREE.Mesh(new THREE.PlaneGeometry(lb - 2 * e2, Wh - 2 * e2), mVitre);
      v.position.set(-lb / 2, Wh / 2, 0);
      v.renderOrder = 5;
      b.add(v);
    }
  }
  /* image finale : rayons, vignette, grain */
  const post = new THREE.Scene(),
    ocam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const uP = {
    a: { value: null },
    b: { value: null },
    s: { value: new THREE.Vector2(0.5, 0.5) },
    f: { value: 1 },
    t: { value: 0 },
    e: { value: 0 },
    /* flou de maquette : 0 dans le bureau, 1 dehors */
    m: { value: 0 },
    p: { value: new THREE.Vector2() },
  };
  post.add(
    new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        uniforms: uP,
        defines: { ...(rayons && { RAYONS: '' }), ...(flou && { FLOU: '' }) },
        depthTest: false,
        vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
        fragmentShader: `precision highp float;varying vec2 v;uniform sampler2D a,b;uniform vec2 s,p;uniform float f,t,e,m;
float h(vec2 q){return fract(sin(dot(q,vec2(12.9898,78.233)))*43758.5453);}
#ifdef FLOU
vec3 maquette(){float z=m*(smoothstep(.17,.5,abs(v.y-.42)))*9.;if(z<.6)return texture2D(a,v).rgb;vec3 c=vec3(0.);float g=h(gl_FragCoord.xy)*6.28;
for(int i=0;i<14;i++){float q=sqrt((float(i)+.5)/14.),w=float(i)*2.39996+g;c+=min(texture2D(a,clamp(v+vec2(cos(w),sin(w))*q*z*p,.001,.999)).rgb,vec3(3.));}return c/14.;}
#else
vec3 maquette(){return texture2D(a,v).rgb/.35;}
#endif
void main(){vec3 c=maquette();
#ifdef RAYONS
vec2 d=(v-s)*.94/40.;float j=h(gl_FragCoord.xy+t);vec2 u=v-d*j;float w=1.;vec3 r=vec3(0.);
for(int i=0;i<40;i++){r+=texture2D(b,clamp(u,.001,.999)).rgb*w*step(0.,u.x)*step(u.x,1.)*step(0.,u.y)*step(u.y,1.);w*=.962;u-=d;}
c+=r/40.*f;c+=texture2D(b,v).rgb*.05*f;
#endif
c*=1.-(1.-e)*.45*smoothstep(.45,1.05,length(v-.5)*1.25);
float o=max(c.r,max(c.g,c.b));if(o>.9){float k=.9+.1*(1.-exp(-(o-.9)*3.));c*=k/o;c=mix(c,vec3(k),.12*smoothstep(1.,3.,o));}
c=mix(12.92*c,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));c+=(h(gl_FragCoord.xy+t*3.)-.5)*.016;gl_FragColor=vec4(c,1.);}`,
      }),
    ),
  );

  const maintenant = () => performance.now() / 1000;
  let images = 0,
    /* faux au repos : seuls les papiers frémissent sur la vitre */
    bouge = true;
  R.shadowMap.autoUpdate = rayons;
  let kv = 0,
    souris = [0, 0],
    par = [0, 0],
    surv = null,
    sortie = null,
    souffle = 0,
    fuite = 0,
    /* l'ouverture : la caméra survole le village endormi, puis recule jusque dans le bureau */
    debut = null,
    recul = 0;
  const devant = (p) => V(p ? p.pos.x * (MOB ? 0.12 : 0.2) : 0, cy + 0.1, D - (MOB ? 9.2 : 7.6));
  /* un vol différent pour chaque papier : décalages après la fenêtre, puis roulis */
  const VOLS = {
    cr: [
      [1, -1.3, -7],
      [-1.6, 0.5, -15],
      [2, 4.2, -29],
    ],
    devis: [
      [-2.6, -0.7, -8],
      [3.4, 1.2, -17],
      [-1, 4.8, -29],
    ],
    relance: [
      [2.4, -0.5, -7],
      [3.2, 1.9, -14],
      [-3, 5, -28],
    ],
    situation: [
      [0.4, -2.3, -8],
      [1.8, -1.5, -16],
      [4, 4.4, -29],
    ],
    reserves: [
      [1.9, 0.4, -6],
      [0.1, 1.3, -11],
      [2.8, 2.5, -17],
      [1, 5.2, -29],
    ],
  };
  const etp = (v, a, b) => io(cl((v - a) / (b - a)));
  const libres = [];
  let fini = false;
  const trouve = (id) => papiers.find((p) => p.id === id);
  const finitOuverture = () => {
    debut = null;
    recul = vue.recul = 0;
    for (const p of papiers)
      if (!signes.includes(p)) {
        p.an = null;
        p.arrive = true;
        p.m.visible = true;
        p.m.position.copy(p.pos);
        poseRuban(p);
      }
    ouverture?.(false);
  };
  const commence = () => {
    if (CALME) return finitOuverture();
    ouverture?.(true);
    debut = maintenant() + 0.25;
    recul = vue.recul = 1;
    for (const p of papiers) {
      p.an = null;
      p.arrive = false;
      p.m.visible = p.ru.visible = false;
    }
  };
  const actions = {
    /* faux si le film n'a pas pu être chargé */
    film: !!film && !flou,
    decroche(id) {
      if (debut !== null) finitOuverture();
      const p = trouve(id);
      lecture = true;
      luDepuis = maintenant();
      p.an = { t: maintenant(), sens: 1 };
    },
    raccroche(id) {
      const p = trouve(id);
      lecture = false;
      p.m.visible = true;
      p.an = { t: maintenant(), sens: -1 };
    },
    envole(id, sig) {
      const p = trouve(id);
      lecture = false;
      signes.push(p);
      p.m.visible = false;
      p.ru.visible = false;
      const parti = p.an?.sens === 1;
      p.an = null;
      const m = p.av.userData.signe(sig),
        s = devant(p),
        x = p.pos.x,
        y = p.pos.y - ph / 2,
        pts = [
          s,
          V(s.x, s.y + 0.12, s.z + 0.75),
          V(mix(s.x, x, 0.45), mix(cy, y, 0.5) - 0.35, mix(s.z, 0, 0.55)),
          V(x * 0.88, mix(cy, y, 0.86), 0.1),
          ...VOLS[p.id].map((q) => V(x * 0.8 + q[0], y * 0.6 + cy * 0.4 + q[1], q[2])),
        ];
      p.a = {
        m,
        s,
        de: parti ? null : p.pos.clone().add(V(0, -ph / 2, 0)),
        c: new THREE.CatmullRomCurve3(pts, false, 'centripetal'),
        t: maintenant(),
      };
    },
    sort(v) {
      sortie = maintenant() - (v || CALME ? 9 : 0);
    },
    raz() {
      sortie = null;
      kv = 0;
      signes.length = 0;
      for (const l of libres) vols.remove(l.m);
      libres.length = 0;
      for (const p of papiers) {
        vols.remove(p.a?.m);
        p.a = null;
        p.an = null;
        p.m.visible = true;
        p.m.position.copy(p.pos);
        poseRuban(p);
      }
      for (const p of POP) p.t = null;
      for (const S of SERIES) {
        S.fini = false;
        for (const p of S.l) p.t = null;
      }
      salle.visible = true;
      commence();
    },
    /* le papier du visiteur : il part du premier plan, une fois dehors */
    envoleLibre(nom, sig) {
      lecture = false;
      const m = avion({ nom, note: '' }).userData.signe(sig);
      m.castShadow = false;
      m.scale.setScalar(MOB ? 1.15 : 1.7);
      const s = V(MOB ? 0 : 1.4, cy + 0.35, -8.4);
      libres.push({
        m,
        s,
        t: maintenant(),
        c: new THREE.CatmullRomCurve3(
          [
            s,
            V(s.x, s.y + 0.1, s.z + 0.6),
            V(s.x + 0.9, cy + 0.1, -11),
            V(s.x - 1.4, cy + (MOB ? 0.7 : 1.4), -15),
            V(s.x + 1.6, cy + (MOB ? 1.4 : 2.6), -21),
          ],
          false,
          'centripetal',
        ),
      });
    },
    lire(v) {
      lecture = v;
      luDepuis = maintenant();
    },
    detruit() {
      fini = true;
      R.setAnimationLoop(null);
      observeur.disconnect();
      mesureur.disconnect();
      detruitVue?.();
      R.dispose();
      R.domElement.remove();
    },
  };
  /* pointeur */
  const ray = new THREE.Raycaster(),
    pt = new THREE.Vector2();
  function vise(e) {
    const r = R.domElement.getBoundingClientRect();
    pt.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
    souris = [pt.x, pt.y];
    ray.setFromCamera(pt, cam);
    const o = ray.intersectObjects(
      feuilles.children.filter((m) => m.visible && m.userData.p && !m.userData.p.an),
      false,
    )[0];
    return o?.object.userData.p;
  }
  let bas = null,
    lecture = false,
    luDepuis = 0;
  const signes = [];
  const E = R.domElement;
  E.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') {
      surv = vise(e);
      E.style.cursor = surv ? 'pointer' : 'default';
    }
  });
  E.addEventListener('pointerleave', () => {
    surv = null;
    souris = [0, 0];
  });
  E.addEventListener('pointerdown', (e) => (bas = [e.clientX, e.clientY]));
  E.addEventListener('pointerup', (e) => {
    if (debut !== null) finitOuverture();
    else if (bas && Math.hypot(e.clientX - bas[0], e.clientY - bas[1]) < 12) {
      const p = vise(e);
      if (p) touche(p.id);
    }
    bas = null;
    if (e.pointerType !== 'mouse') souris = [0, 0];
  });
  const vs = V(0, 0, 0),
    tg = V(0, 0, 0),
    X = V(0, 0, 0),
    Z = V(0, 0, 0),
    M4 = new THREE.Matrix4(),
    Q = new THREE.Quaternion(),
    Q2 = new THREE.Quaternion(),
    t2 = V(0, 0, 0),
    etpF = (f) => io(cl((f - 0.35) / 0.65));
  const Q0 = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.42, 0, 0));
  function oriente(m, dir, rou) {
    Z.set(0, 1, 0).addScaledVector(dir, -dir.y).normalize();
    X.copy(dir).cross(Z).normalize();
    M4.makeBasis(X, dir, Z);
    Q.setFromRotationMatrix(M4);
    m.quaternion.copy(Q);
    m.rotateY(rou);
  }
  /* sortie : départ lent, accélération, arrivée douce */
  const elan = (t) => {
    t = cl(t);
    t = Math.pow(t, 1.28);
    return t * t * t * (t * (t * 6 - 15) + 10);
  };
  function image(dt, t) {
    let cible = 0;
    for (const p of signes) if (!p.a || CALME || t - p.a.t > RECUL) cible++;
    if (cible === papiers.length && sortie === null && !CALME) cible = papiers.length - 0.55;
    kv += (cible - kv) * (1 - Math.exp(-dt * (CALME ? 99 : 2.8)));
    if (Math.abs(cible - kv) < 0.012) kv = cible;
    heure(kv);
    const k = kv,
      jr = ji(J.jour, k);
    souffle *= Math.exp(-dt * 1.6);
    vue.cible = cible;
    theatre(t, dt, k);
    const cS = ji(J.sol, k);
    uV.a.value.copy(ji(AN5, k));
    uV.b.value.copy(ji(AN1, k));
    uV.j.value = jr;
    const amb = mix(0.05, 0.5, jr);
    ambiance.intensity = amb * 3.96;
    /* le mur renvoyait aussi un peu de blanc et de violet : mesuré sur l'ancienne version, puis rendu d'un aplat */
    mMur.emissive.setRGB(mMur.color.r * (0.17 + 1.48 * amb), mMur.color.g * (0.05 + 0.49 * amb), 0);
    hemi.intensity = mix(0.5, 1.75, jr);
    hemi.color.set('#9aabff').lerp(C('#ffffff'), jr);
    face.intensity = mix(0.85, 1.3, jr);
    ampoule.intensity = mix(24, 1.4, jr);
    mLampe.emissive.set('#FF9A3D').multiplyScalar((1 - jr) * 0.42);
    mAmp.color.set('#ffd9a0').multiplyScalar(mix(2.4, 0.7, jr));
    /* le soleil entre par la fenêtre : plus il est haut, plus la tache recule sur le bureau */ const ele = cl(
      (ji(J.sy, k) - 3.4) / 12,
    );
    soleil.color.copy(cS);
    soleil.intensity = jr < 0.05 ? 0 : jr * 7.5;
    soleil.position.set(mix(5.2, 6.6, ele), cy + mix(1.2, 6.4, ele), -9);
    soleil.target.position.set(-1, mix(0.4, -0.6, ele), mix(1.2, 2.4, ele));
    chaud.position.set(Ww * 0.2, cy, 1.6);
    chaud.color.copy(cS);
    chaud.intensity = jr * (signes.length / papiers.length) * 7;
    const an = (kv * 30) / 60;
    aigH.rotation.z = ((-(20 - an) % 12) / 12) * Math.PI * 2;
    aigM.rotation.z = an * Math.PI * 2;
    for (const [i, p] of papiers.entries()) {
      const m = p.m,
        g = m.geometry,
        ru = p.ru;
      m.material.emissive.copy(cS).multiplyScalar(jr * 0.12);
      if (p.an) {
        let v = ((t - p.an.t) * 0.8) / DECROCHE;
        const s = p.an.sens;
        if (s < 0) v = 0.8 - v; /* le ruban lâche, le haut bascule, puis la feuille suit avec du retard */
        const dec = etp(v, 0.02, 0.26) * (1 - etp(v, 0.3, 0.72)),
          q = etp(v, 0.2, 0.8),
          de = p.pos,
          ar = devant(p).add(V(0, ph / 2, 0)),
          vit = Math.sin(cl((v - 0.2) / 0.6) * Math.PI);
        m.position.lerpVectors(de, ar, q);
        m.position.y -= Math.sin(q * Math.PI) * 0.22;
        m.rotation.set(-vit * 0.12, vit * (p.pos.x > 0 ? -0.1 : 0.1), p.rz * (1 - q));
        souple(g, { dec, tr: -vit * 0.34, on: 0.5 + vit * 1.2, t });
        if (s > 0) {
          const w = v - 0.04;
          ru.visible = w < 0.75;
          ru.rotation.set(-w * 5, w * 2.2, p.rz + w * 3);
          ru.position.set(p.pos.x + w * 0.25, p.pos.y + 0.05 - w * w * 7, p.pos.z + 0.05 + w * 0.8);
        } else if (v < 0.12) poseRuban(p);
        if (s > 0 ? v >= 0.8 : v <= 0) {
          if (s > 0) m.visible = false;
          else {
            p.an = null;
            m.position.copy(p.pos);
            poseRuban(p);
          }
        }
      } else if (m.visible) {
        const s = surv === p ? 1 : 0;
        p.h = (p.h || 0) + (s - (p.h || 0)) * (1 - Math.exp(-dt * 10));
        m.rotation.set(-p.h * 0.07, 0, p.rz);
        m.position.copy(p.pos);
        m.position.z += p.h * 0.1;
        ru.position.z = m.position.z + 0.02;
        if (!CALME || !p.fixe) {
          souple(g, {
            on: CALME ? 0 : 0.28 + souffle * 1.6,
            tr: souffle * 0.1 * (1 + Math.sin(t * 8 + i * 2)),
            t: t + i * 1.7,
          });
          p.fixe = true;
        }
      }
      const a = p.a;
      if (!a) continue;
      const v = t - a.t,
        o = a.m;
      o.material.emissive.copy(cS).multiplyScalar(jr * (0.2 + fuite * 0.3));
      if (CALME) {
        o.visible = sortie !== null && t - sortie > 1.2;
        if (!o.visible) continue;
      }
      if (sortie !== null && t - sortie > SORTIE / 2 && v > PLI + VOL) {
        /* vol plané dans le ciel de fin */ const s = t * 0.13 + i * 1.32,
          rx = MOB ? 1.5 : 4.2;
        o.visible = true;
        o.scale.setScalar(MOB ? 0.8 : 1);
        plie(o.geometry, 1, 1, 1);
        const f = (s) =>
          V(
            Math.sin(s) * rx + (MOB ? 0.35 : 4.6),
            cy + (MOB ? 2.05 : 2.1) + Math.sin(s * 2.1 + i) * (MOB ? 0.3 : 0.6) + (i - 2) * (MOB ? 0.24 : 0.42),
            -18 + Math.cos(s) * 3.4,
          );
        o.position.copy(f(s));
        tg.copy(f(s + 0.02))
          .sub(o.position)
          .normalize();
        oriente(o, tg, -Math.sin(s) * 0.5);
        continue;
      }
      /* pliage : les coins, le milieu, les ailes */
      plie(o.geometry, etp(v / PLI, 0.08, 0.35), etp(v / PLI, 0.39, 0.63), etp(v / PLI, 0.67, 0.91));
      if (v < PLI) {
        const q = a.de ? etp(v, -0.2, 0.3) : 1;
        o.position.copy(a.s);
        if (a.de && q < 1) o.position.lerpVectors(a.de, a.s, q);
        o.position.y += Math.sin(v * 4) * 0.03;
        o.quaternion.identity().slerp(Q0, etp(v, 0, 0.5));
        o.rotateY(Math.sin(etp(v / PLI, 0.37, 0.93) * Math.PI) * 0.55);
        continue;
      }
      const u = cl((v - PLI) / VOL),
        e = u < 0.14 ? 0.055 * io(u / 0.14) : 0.055 + 0.945 * Math.pow((u - 0.14) / 0.86, 1.55 - 0.35 * u);
      a.c.getPointAt(e, o.position);
      a.c.getTangentAt(Math.min(0.999, Math.max(0.09, e)), tg);
      a.c.getTangentAt(Math.min(1, Math.max(0.09, e) + 0.05), t2);
      const vir = cl((tg.z * t2.x - tg.x * t2.z) * 3.4, -0.85, 0.85);
      a.r = (a.r || 0) + (vir - (a.r || 0)) * (1 - Math.exp(-dt * 5));
      o.position.y += Math.sin(v * 3.1 + i) * 0.05 * u;
      oriente(o, tg, a.r + Math.sin(v * 2.3 + i) * 0.06);
      const pr = etp(v, PLI, PLI + 0.42);
      if (pr < 1) {
        Q2.copy(o.quaternion);
        o.quaternion.copy(Q0).slerp(Q2, pr);
      }
      if (o.position.z < 3.4 && o.position.z > -1.2) souffle = Math.max(souffle, 1);
      o.visible = u < 1;
    }
    for (const [n, a] of libres.entries()) {
      const v = t - a.t,
        o = a.m;
      plie(o.geometry, etp(v / PLI, 0.08, 0.35), etp(v / PLI, 0.39, 0.63), etp(v / PLI, 0.67, 0.91));
      o.material.emissive.copy(cS).multiplyScalar(0.4);
      if (v < PLI) {
        o.position.copy(a.s);
        o.position.y += Math.sin(v * 4) * 0.03;
        o.quaternion.identity().slerp(Q0, etp(v, 0, 0.5));
        o.rotateY(Math.sin(etp(v / PLI, 0.37, 0.93) * Math.PI) * 0.55);
        continue;
      }
      const u = cl((v - PLI) / VOL),
        e = u < 0.14 ? 0.055 * io(u / 0.14) : 0.055 + 0.945 * Math.pow((u - 0.14) / 0.86, 1.2),
        s = t * 0.13 + (n + 5) * 1.32,
        f = (s) =>
          V(
            Math.sin(s) * (MOB ? 1.3 : 3.6) + (MOB ? 0.35 : 4.2),
            cy + (MOB ? 1.1 : 2.6) + Math.sin(s * 2.1 + n) * 0.4,
            -18 + Math.cos(s) * 3,
          );
      a.c.getPointAt(e, o.position);
      a.c.getTangentAt(Math.min(0.999, Math.max(0.09, e)), tg);
      const r = etp(v, PLI + VOL * 0.55, PLI + VOL);
      if (r > 0) {
        o.position.lerp(f(s), r);
        t2.copy(f(s + 0.02))
          .sub(f(s))
          .normalize();
        tg.lerp(t2, r).normalize();
      }
      oriente(o, tg, Math.sin(v * 1.7) * 0.3);
      const pr = etp(v, PLI, PLI + 0.42);
      if (pr < 1) {
        Q2.copy(o.quaternion);
        o.quaternion.copy(Q0).slerp(Q2, pr);
      }
    }
    fuite = vue.fuite = sortie === null ? 0 : elan((t - sortie) / SORTIE);
    /* devant le film, les avions volent plus bas : le texte reste lisible */
    if (!flou) vols.position.y = (MOB ? -1.5 : -0.4) * fuite;
    if (debut !== null) {
      const a = t - debut;
      recul = vue.recul = 1 - io(cl(a / OUVERTURE));
      /* les papiers viennent se coller un à un sur la vitre : la vue disparaît */
      papiers.forEach((p, i) => {
        if (p.arrive || a < OUVERTURE - 0.35 + i * POSE) return;
        p.arrive = true;
        p.m.visible = true;
        p.an = { t, sens: -1 };
      });
      if (a > OUVERTURE - 0.35 + papiers.length * POSE + DECROCHE + 0.05) finitOuverture();
    }
    const F = Math.max(fuite, recul),
      R0 = recul * recul,
      /* un film se regarde bien en face : la caméra ne s'incline pas */
      incline = flou;
    par[0] += (souris[0] - par[0]) * (1 - Math.exp(-dt * 3));
    par[1] += (souris[1] - par[1]) * (1 - Math.exp(-dt * 3));
    const v = 1 - F,
      am = CALME ? 0 : v;
    const mont = etpF(fuite);
    cam.position.set(
      par[0] * 0.7 * am + R0 * (MOB ? -1.5 : 2.4) * incline,
      cy + par[1] * 0.26 * am + Math.sin(F * Math.PI) * 0.18 + R0 * 2.3 * incline,
      mix(D, -3, F) - R0 * 5.5,
    );
    cam.rotation.set(
      ((-par[1] * 0.26) / D) * am + (mont * 0.1 - R0 * 0.17) * incline,
      ((par[0] * 0.7) / D) * am,
      Math.sin(F * Math.PI) * 0.012,
    );
    cam.setViewOffset(W, H, deca[0] * v, deca[1] * v, W, H);
    cam.updateMatrixWorld();
    salle.visible = feuilles.visible = F < 0.985;
    vs.copy(soleilM);
    vs.y += cy;
    vs.project(cam);
    uP.s.value.set(cl(vs.x * 0.5 + 0.5, -0.6, 1.6), cl(vs.y * 0.5 + 0.5, -0.6, 1.6));
    uO.s.value.copy(uP.s.value);
    uO.c.value.copy(cS);
    uO.as.value = W / H;
    uP.f.value = ji(J.raie, k) * mix(1, 0.45, F);
    uP.e.value = F;
    uP.m.value = CALME ? 0 : F * flou;
    uP.t.value = t % 10;
    bouge =
      debut !== null ||
      sortie !== null ||
      kv !== cible ||
      souffle > 0.02 ||
      surv !== null ||
      libres.length > 0 ||
      Math.abs(souris[0] - par[0]) + Math.abs(souris[1] - par[1]) > 0.01 ||
      papiers.some((p) => p.an || (p.a && t - p.a.t < PLI + VOL));
    /* les ombres ne sont recalculées que si quelque chose a bougé. Au repos, une fois sur quatre suffit */
    if (rayons || bouge || images++ % 4 === 0) {
      R.shadowMap.needsUpdate = true;
      soleil.shadow.needsUpdate = soleil.intensity > 0.02;
    }
    R.setRenderTarget(rtA);
    R.clear();
    if (rayons) {
      R.render(dehors, cam);
      R.clearDepth();
    }
    R.render(piece, cam);
    if (rayons) {
      R.setRenderTarget(rtB);
      R.clear();
      R.render(cielOcc, ocam);
      R.shadowMap.enabled = false;
      R.clearDepth();
      anneaux.visible = false;
      dehors.overrideMaterial = noir;
      R.render(dehors, cam);
      dehors.overrideMaterial = null;
      anneaux.visible = true;
      R.clearDepth();
      uV.o.value = 1;
      piece.overrideMaterial = noir;
      R.render(piece, cam);
      piece.overrideMaterial = null;
      uV.o.value = 0;
      R.shadowMap.enabled = true;
    }
    R.setRenderTarget(null);
    R.render(post, ocam);
  }
  construit();
  /* la carte graphique prépare les matières en arrière-plan : la page reste libre pendant ce temps */
  R.setRenderTarget(rtA);
  await Promise.all([R.compileAsync(piece, cam), R.compileAsync(dehors, cam), R.compileAsync(post, ocam)]);
  /* une première image complète, papiers et avions compris, cachée sous la photo d'attente : les textures partent
     vers la carte graphique maintenant, et plus au milieu d'une animation */
  for (const p of papiers) {
    p.av.visible = true;
    p.av.position.set(0, cy, 1);
    vols.add(p.av);
  }
  R.shadowMap.needsUpdate = soleil.shadow.needsUpdate = true;
  if (rayons) R.render(dehors, cam);
  R.render(piece, cam);
  for (const p of papiers) {
    p.av.visible = false;
    vols.remove(p.av);
  }
  R.setRenderTarget(null);
  commence();
  let av = maintenant(),
    visible = true;
  /* sur une machine occupée, plusieurs avis arrivent d'un coup : seul le dernier est vrai */
  const observeur = new IntersectionObserver((e) => (visible = e[e.length - 1].isIntersecting));
  observeur.observe(boite);
  let lw = boite.clientWidth,
    lh = boite.clientHeight;
  const mesureur = new ResizeObserver(() => {
    if (boite.clientWidth !== lw || Math.abs(boite.clientHeight - lh) > 90) {
      lw = boite.clientWidth;
      lh = boite.clientHeight;
      construit();
    }
  });
  mesureur.observe(boite);
  /* mode essai : les tests font avancer l'horloge eux-mêmes */
  if (location.hash === '#essai') {
    let horloge = maintenant();
    performance.now = () => horloge * 1000;
    window.__pas = (dt, n = 1) => {
      for (let i = 0; i < n; i++) {
        horloge += dt;
        image(dt, horloge);
      }
    };
  } else {
    let n = 0,
      som = 0,
      saute = 0,
      froid = 8,
      depart = 0,
      paliers = 0;
    R.setAnimationLoop(() => {
      const t = maintenant(),
        reel = t - av;
      if (!visible) return (av = t);
      /* derrière une feuille ouverte, une image sur six suffit, une fois le papier arrivé */
      if (lecture && t - luDepuis > DECROCHE + 0.3 && saute++ % 6) return;
      /* au repos, une image sur deux, ou sur cinq si la machine est lente : elle garde sa vitesse pour les animations */
      if (!bouge && saute++ % (sobre ? 5 : 2)) return;
      av = t;
      const suivi = bouge;
      image(Math.min(0.05, reel), t);
      /* machine lente : on baisse la définition par paliers, sans rien reconstruire */
      if (lecture || !suivi || reel > 0.25 || froid > 0) {
        froid--;
        n = som = 0;
        return;
      }
      som += reel;
      if (++n < 20) return;
      const m = som / n;
      n = som = 0;
      if (m < 0.0215 || paliers < 0) return;
      if (paliers >= 2 && m > depart * 0.93) {
        /* baisser n'a rien changé (économie d'énergie : 30 images par seconde) : on rend la netteté */
        qual = 1;
        sobre = false;
        paliers = -1;
      } else if (!sobre) {
        depart = m;
        paliers++;
        sobre = true;
      } else if (R.getPixelRatio() * 0.85 >= 0.8) {
        paliers++;
        qual *= 0.85;
      } else return;
      taille();
      froid = 6;
    });
  }

  return actions;
}
