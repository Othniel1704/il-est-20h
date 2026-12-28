/**
 * Le monde vu par la fenêtre : ciel, collines, village, immeuble, grue, camion, arbres.
 * Tout est modelé en code. Chaque morceau apparaît quand une signature est donnée.
 *
 * `vue` est partagé avec bureau.js : { MOB, cy, fuite }.
 */
export function creeMonde({
  THREE,
  RoundedBoxGeometry,
  mergeGeometries,
  mergeVertices,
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
}) {
  /* le dehors : une maquette en volume. Chaque teinte a une couleur par demi-heure, de 20 h à 17 h 30 */
  let al = 7;
  const hz = () => (al = (al * 16807) % 2147483647) / 2147483647;
  const tuile = (w, h, f, rx = 1, ry = 1, srgb = true) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    f(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.anisotropy = 8;
    return t;
  };
  const grain = (g, w, h) => {
    g.fillStyle = '#f4f4f4';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) {
      const v = hz() < 0.5 ? 0 : 255;
      g.fillStyle = `rgba(${v},${v},${v},${hz() * 0.05})`;
      g.beginPath();
      g.ellipse(hz() * w, hz() * h, 20 + hz() * 90, 14 + hz() * 50, hz() * 3, 0, 7);
      g.fill();
    }
    for (let i = 0; i < 9000; i++) {
      const v = hz() < 0.6 ? 0 : 255;
      g.fillStyle = `rgba(${v},${v},${v},${hz() * 0.09})`;
      g.fillRect(hz() * w, hz() * h, 1 + hz() * 2, 1 + hz() * 2);
    }
  };
  const herbe = (g, w, h) => {
    g.fillStyle = '#d8dccb';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      g.fillStyle = `rgba(${hz() < 0.5 ? '60,80,20' : '255,250,190'},${hz() * 0.13})`;
      g.beginPath();
      g.ellipse(hz() * w, hz() * h, 16 + hz() * 70, 10 + hz() * 40, hz() * 3, 0, 7);
      g.fill();
    }
    for (let i = 0; i < 15000; i++) {
      const x = hz() * w,
        y = hz() * h,
        l = 3 + hz() * 8;
      g.strokeStyle = hz() < 0.55 ? `rgba(30,60,10,${0.08 + hz() * 0.2})` : `rgba(255,255,205,${0.06 + hz() * 0.2})`;
      g.lineWidth = 0.8 + hz();
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (hz() - 0.5) * 4, y - l);
      g.stroke();
    }
  };
  const tGrain = tuile(512, 512, grain),
    tHerbe = tuile(512, 512, herbe);
  const P0 = {
    jaune: '#F6B21B',
    beton: '#D8CFC2',
    beton2: '#BDB3A6',
    dalle: '#E9E2D6',
    brique: '#D9603C',
    vitre: '#4A78C8',
    cadre: '#FAF6EA',
    tige: '#AEB6C4',
    bois: '#C98F56',
    encre: '#1E2230',
    bleu: '#2349FF',
    corail: '#F2583C',
    blanc: '#F7F2E6',
    peau: '#E9B08C',
    pneu: '#23252B',
    murA: '#F6E9D2',
    murB: '#F4C766',
    murC: '#F2A79A',
    murD: '#E9D6C0',
    toit: '#CE5636',
    toit2: '#B9472F',
    toit3: '#5C6A86',
    pierre: '#DCCDB2',
    pre1: '#93B962',
    pre2: '#7FA955',
    pre3: '#6E9C4C',
    loin2: '#7FB07F',
    loin1: '#94B79C',
    ble: '#F2CE62',
    colza: '#FFE04A',
    labour: '#B98457',
    vigne: '#5E9E48',
    terre: '#C99A66',
    route: '#8C8F9C',
    ligne: '#F4EEDD',
    f1: '#4A8F47',
    f2: '#86B24A',
    f3: '#F596B8',
    f4: '#FF9E3A',
    f5: '#2E7F4C',
    tronc: '#7B5338',
    herbe1: '#8DB857',
    herbe2: '#5F9843',
    fl1: '#FF6FA5',
    fl2: '#FFC21F',
    fl3: '#FFFFFF',
    fl4: '#FF5A3C',
    fl5: '#8E7BFF',
  };
  /* le soir, tout glisse vers le bleu nuit, le violet puis l'orangé */
  const SOIR = ['#1A2A86', '#8A3C96', '#D9607A', '#F2A08A', '#FFFFFF', '#FFFFFF'],
    PSOIR = [0.5, 0.36, 0.24, 0.12, 0, 0];
  const LIG = [],
    ROLE = {},
    role = (n) => {
      if (!(n in ROLE)) {
        ROLE[n] = LIG.length;
        LIG.push(
          SOIR.map((h, k) => {
            const c = C(P0[n]).lerp(C(h), PSOIR[k]);
            return [c.r, c.g, c.b];
          }),
        );
      }
      return ROLE[n];
    };
  const uT = { pal: { value: null }, heure: { value: 0 }, vent: { value: 0 } };
  const matiere = (o, vent) => {
    const m = new THREE.MeshStandardMaterial(o);
    m.onBeforeCompile = (q) => {
      Object.assign(q.uniforms, uT);
      q.vertexShader =
        'attribute vec3 teinte;uniform sampler2D pal;uniform float heure,vent;varying vec3 vT;varying float vL;\n' +
        q.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
int h0=int(min(4.,floor(heure))),li=int(teinte.x+.5);vT=mix(texelFetch(pal,ivec2(h0,li),0).rgb,texelFetch(pal,ivec2(h0+1,li),0).rgb,heure-float(h0))*teinte.z;vL=1.-smoothstep(teinte.y,teinte.y+.3,heure);
${vent ? '#ifdef USE_INSTANCING\nvec3 ip=instanceMatrix[3].xyz;transformed.xz+=vec2(sin(vent*1.5+ip.x*.6+ip.z*.3),.5*cos(vent*1.2+ip.z))*' + vent + '*transformed.y*transformed.y;\n#endif' : ''}`,
        );
      q.fragmentShader =
        'varying vec3 vT;varying float vL;\n' +
        q.fragmentShader
          .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb*=vT*(1.-vL);')
          .replace(
            '#include <emissivemap_fragment>',
            '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vL*vec3(1.5,.86,.3);',
          );
    };
    m.customProgramCacheKey = () => 'm' + (vent || 0);
    return m;
  };
  const mP = matiere({ map: tGrain, bumpMap: tGrain, bumpScale: 1.1, roughness: 0.82 }),
    mT = matiere({ map: tHerbe, bumpMap: tHerbe, bumpScale: 2.2, roughness: 1 }),
    mL = matiere({ roughness: 0.28, metalness: 0.05 }),
    mV = matiere({ map: tGrain, roughness: 0.95 }, 0.022),
    tFeu = tuile(512, 512, (g, w, h) => {
      g.fillStyle = '#000';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 620; i++) {
        const x = hz() * w,
          y = hz() * h,
          a = hz() * 6.3,
          v = (150 + hz() * 105) | 0;
        for (const [dx, dy] of [
          [0, 0],
          [w, 0],
          [-w, 0],
          [0, h],
          [0, -h],
        ]) {
          g.fillStyle = `rgb(${v},${v},${v})`;
          g.beginPath();
          g.ellipse(x + dx, y + dy, 13, 6, a, 0, 7);
          g.fill();
        }
      }
    }),
    mF = matiere({ map: tFeu, alphaMap: tFeu, alphaTest: 0.42, roughness: 0.9, side: THREE.DoubleSide }, 0.022),
    mH = matiere({ roughness: 1, side: THREE.DoubleSide }, 0.16);
  const finPalette = () => {
    const d = new Float32Array(LIG.length * 24);
    LIG.forEach((l, y) => l.forEach((c, x) => d.set([...c, 1], (y * 6 + x) * 4)));
    const t = new THREE.DataTexture(d, 6, LIG.length, THREE.RGBAFormat, THREE.FloatType);
    t.needsUpdate = true;
    uT.pal.value = t;
  };
  const monde = new THREE.Group();
  dehors.add(monde);
  const hemD = new THREE.HemisphereLight(0xffffff, 0x88aa66, 2),
    dirD = new THREE.DirectionalLight(0xffffff, 3.5),
    remp = new THREE.DirectionalLight(0xffffff, 0.6);
  dirD.castShadow = true;
  dirD.shadow.radius = 4;
  dirD.shadow.bias = -0.0009;
  dirD.shadow.normalBias = 0.045;
  dehors.add(hemD, dirD, dirD.target, remp, remp.target);
  dehors.fog = new THREE.Fog(0xffffff, 24, 92);
  const LJ = {
    hemi: ['#4d66e6', '#a583e0', '#ffb9a6', '#ffe0cc', '#e2edff', '#d6e6ff'].map(C),
    sol2: ['#20265c', '#5a2f58', '#84504a', '#8d7a58', '#86a060', '#8cae62'].map(C),
    hi: [1.15, 1.45, 1.6, 1.65, 1.65, 1.65],
    dir: ['#7f96ff', '#ff7434', '#ff9848', '#ffc07c', '#ffe3b6', '#fff0d2'].map(C),
    di: [0.8, 3.4, 4, 4, 3.9, 3.9],
    br: ['#262f78', '#c4607c', '#f2a07c', '#f6cdaa', '#cfe0fb', '#c2d8fb'].map(C),
  };
  /* --- outils de modelage --- */
  const b3 = (() => {
    const h = (x, y, z) => {
        const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
        return s - Math.floor(s);
      },
      l = (a, b, t) => a + (b - a) * t,
      f = (t) => t * t * (3 - 2 * t);
    return (x, y, z = 0) => {
      const X = Math.floor(x),
        Y = Math.floor(y),
        Z = Math.floor(z),
        u = f(x - X),
        v = f(y - Y),
        w = f(z - Z);
      return l(
        l(l(h(X, Y, Z), h(X + 1, Y, Z), u), l(h(X, Y + 1, Z), h(X + 1, Y + 1, Z), u), v),
        l(l(h(X, Y, Z + 1), h(X + 1, Y, Z + 1), u), l(h(X, Y + 1, Z + 1), h(X + 1, Y + 1, Z + 1), u), v),
        w,
      );
    };
  })();
  /* prépare une forme : sommets simples, texture à l'échelle du monde, teinte, lumière de nuit, ombre de contact */
  const prep = (g, n, nuit = -9, occ = 0.28, ech = 0.45, aoF) => {
    if (g.index) g = g.toNonIndexed();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    const p = g.attributes.position,
      q = g.attributes.normal,
      N = p.count,
      uv = new Float32Array(N * 2),
      a = new Float32Array(N * 3),
      r = role(n);
    let y0 = 1e9,
      y1 = -1e9;
    for (let i = 0; i < N; i++) {
      y0 = Math.min(y0, p.getY(i));
      y1 = Math.max(y1, p.getY(i));
    }
    const hh = Math.max(0.05, Math.min(0.9, y1 - y0));
    for (let i = 0; i < N; i++) {
      const ax = Math.abs(q.getX(i)),
        ay = Math.abs(q.getY(i));
      uv[i * 2] = (ax > 0.6 ? p.getZ(i) : p.getX(i)) * ech;
      uv[i * 2 + 1] = (ay > 0.6 ? p.getZ(i) : p.getY(i)) * ech;
      a[i * 3] = r;
      a[i * 3 + 1] = nuit;
      a[i * 3 + 2] = aoF ? aoF(p.getX(i), p.getY(i), p.getZ(i), i) : 1 - occ + occ * cl((p.getY(i) - y0) / hh);
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('teinte', new THREE.BufferAttribute(a, 3));
    return g;
  };
  const met = (gr, g, n, x = 0, y = 0, z = 0, o = {}) => {
    if (o.rx) g.rotateX(o.rx);
    if (o.rz) g.rotateZ(o.rz);
    if (o.ry) g.rotateY(o.ry);
    if (!o.seul) g.translate(x, y, z);
    const m = new THREE.Mesh(prep(g, n, o.nuit, o.occ), o.m || mP);
    if (o.seul) m.position.set(x, y, z);
    m.castShadow = o.om !== false;
    m.receiveShadow = true;
    m.userData.seul = !!o.seul;
    gr.add(m);
    return m;
  };
  const bloc3 = (gr, w, h, d, n, x, y, z, o = {}) => {
    const g = o.r ? new RoundedBoxGeometry(w, h, d, 2, o.r) : new THREE.BoxGeometry(w, h, d);
    g.translate(0, h / 2, 0);
    return met(gr, g, n, x, y, z, o);
  };
  const tube = (gr, a, b, r, n, o = {}) => {
    const d = b.clone().sub(a),
      l = d.length(),
      g = new THREE.CylinderGeometry(r, r, l, o.c || 6, 1);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()));
    const c = a.clone().add(b).multiplyScalar(0.5);
    return met(gr, g, n, c.x, c.y, c.z, { occ: 0, ...o });
  };
  const POP = [],
    VIE = [];
  const pose = (x, y, z, s = 0, r = 0, par = monde) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    par.add(g);
    if (s > 0) {
      POP.push({ g, s, r, t: null });
      g.visible = false;
    }
    return g;
  };
  /* rassemble les formes fixes d'un même groupe : un seul dessin par groupe et par matière */
  function fusionne() {
    const gs = [];
    monde.traverse((o) => {
      if (o.isGroup) gs.push(o);
    });
    for (const g of gs)
      for (const ma of [mP, mL, mT])
        for (const om of [true, false]) {
          const l = g.children.filter(
            (m) => m.isMesh && !m.isInstancedMesh && m.material === ma && !m.userData.seul && m.castShadow === om,
          );
          if (l.length < 2) continue;
          const m = new THREE.Mesh(mergeGeometries(l.map((m) => m.geometry)), ma);
          m.castShadow = om;
          m.receiveShadow = true;
          l.forEach((q) => {
            g.remove(q);
            q.geometry.dispose();
          });
          g.add(m);
        }
  }
  /* --- le ciel --- */
  const uS = Object.fromEntries(['haut', 'mil', 'hor', 'nl', 'no', 'cs'].map((k) => [k, { value: C(0) }]));
  Object.assign(uS, {
    s: { value: new THREE.Vector2() },
    t: { value: 0 },
    et: { value: 0 },
    di: { value: 0 },
    jo: { value: 0 },
    fin: { value: 0 },
    mo: { value: 0 },
  });
  const CIEL = {
    haut: ['#070D34', '#23246E', '#3A4CB4', '#2F63DC', '#2559F0', '#1F4BF5'],
    mil: ['#18256E', '#A8478A', '#F27E62', '#F6AE88', '#7FB2FA', '#5E93FF'],
    hor: ['#46509E', '#FF8240', '#FFBE62', '#FFDCA2', '#E4EFFF', '#D6E7FF'],
    nl: ['#3C4A9E', '#FF9A70', '#FFD69E', '#FFF0D8', '#FFFFFF', '#FFFFFF'],
    no: ['#121A54', '#73367E', '#C2627A', '#DB9FA6', '#A4BFEE', '#9DBCF6'],
    cs: ['#9fb0ff', '#ff7a38', '#ffa550', '#ffd08c', '#fff0cc', '#fff6e0'],
  };
  for (const k in CIEL) CIEL[k] = CIEL[k].map(C);
  const voute = new THREE.Mesh(
    new THREE.PlaneGeometry(230, 120),
    new THREE.ShaderMaterial({
      uniforms: uS,
      depthWrite: false,
      fog: false,
      vertexShader: `varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `precision highp float;varying vec2 p;uniform vec3 haut,mil,hor,nl,no,cs;uniform vec2 s;uniform float t,et,di,jo,fin,mo;
float h(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5);}
float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 q){float a=.5,r=0.;for(int i=0;i<6;i++){r+=a*n(q);q=mat2(1.6,1.2,-1.2,1.6)*q+3.1;a*=.5;}return r;}
float nu(vec2 q){return fb(q+.22*vec2(fb(q*2.3+t*.004),fb(q*2.3+5.)));}
void main(){float y=p.y,d=length((p-s)*vec2(1.,1.));vec3 c=mix(hor,mil,smoothstep(-1.,13.,y));c=mix(c,haut,smoothstep(8.,30.,y));
c+=cs*(exp(-d*.075)*.34+exp(-d*.3)*.4)*jo;
vec2 q=vec2(p.x*.062+t*.003,y*.13+2.4);vec2 so=normalize(s-p+vec2(0.,6.))*vec2(.07,.13);float a=nu(q),b=nu(q+so),b2=nu(q+so*2.2);
float bande=smoothstep(1.,7.,y)*smoothstep(30.,15.,y),lib=mix(1.,mo>.5?1.-smoothstep(1.,6.,y):max(smoothstep(4.,16.,p.x),1.-smoothstep(0.,6.,y)),fin);
float se=.545-.05*exp(-pow((y-9.)/8.,2.)),m=smoothstep(se,se+.075,a)*bande*lib;float l=clamp(.62+(a-b)*3.4+(a-b2)*2.,0.,1.);l=mix(l,1.,.35*smoothstep(se+.12,se,a));vec3 cn=mix(no,nl,l)+cs*exp(-d*.1)*.3*jo;c=mix(c,cn,m*.96);
vec2 e=p*.9,ce=floor(e);float r=h(ce);c+=vec3(.86,.91,1.)*step(.93,r)*smoothstep(.13,.0,length(fract(e)-.5-.4*(vec2(h(ce+3.),h(ce+9.))-.5)))*et*(1.-m)*(.5+.5*sin(t*1.5+r*90.))*smoothstep(2.,12.,y);
vec3 so2=cs*vec3(1.,.93,.66);c=mix(c,so2*2.4,smoothstep(1.85,1.15,d)*di*(1.-m*.45));c+=so2*(.55*exp(-d*.62)+.22*exp(-d*.2))*di*(1.-m*.4);gl_FragColor=vec4(c,1.);}`,
    }),
  );
  voute.position.z = -78;
  voute.renderOrder = -9;
  monde.add(voute);
  /* --- les collines : de vrais reliefs --- */
  const fL1 = (x) => 4.6 + 2 * Math.sin(x * 0.1 + 1.1) + 0.9 * Math.sin(x * 0.23),
    fL2 = (x) => 1.1 + 1.5 * Math.sin(x * 0.11 - 1.3) + 0.7 * Math.sin(x * 0.27 + 0.6),
    fP1 = (x) => -1.75 + 0.6 * Math.sin(x * 0.2 + 0.5) + 0.22 * Math.sin(x * 0.55),
    fP2 = (x) => -3.6 + 0.35 * Math.sin(x * 0.24 + 2) + 0.1 * Math.sin(x * 0.7),
    fP3 = (x) => -4.4 + 0.42 * Math.sin(x * 0.3 - 0.4) + 0.16 * Math.sin(x * 0.9);
  const terrain = (f, zc, { av, ar, pl, ch, n, L, nx, nz, br, taille }) => {
    const H = (x, z) => {
      const d = z - zc;
      let y = f(x);
      if (d > pl) y -= ch * Math.pow((d - pl) / (av - pl), 1.35);
      if (d < -3) y -= Math.pow((-d - 3) / 3, 2) * 1.1;
      if (taille) {
        const lis = (a, b, v) => {
            v = cl((v - a) / (b - a));
            return v * v * (3 - 2 * v);
          },
          c = lis(-31.1, -30, z + 0.25 * b3(x * 2, 3)) * lis(-10.5, -8.8, x) * lis(9.6, 8, x);
        y = mix(y, Math.min(y, fP2(x) - 0.45), c);
      }
      return y + br * (b3(x * 0.55 + zc, z * 0.7) - 0.5);
    };
    const g = new THREE.PlaneGeometry(L * 2, av + ar, nx, nz);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = p.getZ(i) + zc + (av - ar) / 2;
      p.setXYZ(i, x, H(x, z), z);
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(
      prep(g, n, -9, 0, 0.3, (x, y, z) => 0.8 + 0.36 * b3(x * 0.32 + 9, z * 0.5)),
      mT,
    );
    m.receiveShadow = true;
    m.castShadow = true;
    m.userData.seul = true;
    monde.add(m);
    return H;
  };
  const H1 = terrain(fL1, -60, { av: 12, ar: 6, pl: 1, ch: 6, n: 'loin1', L: 62, nx: 90, nz: 10, br: 0.7 }),
    H2 = terrain(fL2, -46, { av: 12, ar: 6, pl: 0.6, ch: 5.4, n: 'loin2', L: 48, nx: 100, nz: 16, br: 0.5 }),
    H3 = terrain(fP1, -32, {
      av: 8,
      ar: 6,
      pl: 1.4,
      ch: 3.6,
      n: 'pre1',
      L: 34,
      nx: 150,
      nz: 42,
      br: 0.16,
      taille: true,
    }),
    H4 = terrain(fP2, -26.4, { av: 8, ar: 5, pl: 1.7, ch: 3.2, n: 'pre2', L: 28, nx: 110, nz: 22, br: 0.1 }),
    H5 = terrain(fP3, -19.5, { av: 7, ar: 4, pl: 0.8, ch: 3.6, n: 'pre3', L: 22, nx: 100, nz: 22, br: 0.14 });
  /* un morceau posé sur le relief : champ, terre, route */
  const drape = (H, x0, x1, z0, z1, n, o = {}) => {
    const nx = o.nx || Math.ceil((x1 - x0) * 3),
      nz = o.nz || Math.ceil((z1 - z0) * 4),
      g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i) + (x0 + x1) / 2,
        z = p.getZ(i) + (z0 + z1) / 2;
      if (o.bord) {
        const bx = Math.min(x - x0, x1 - x),
          bz = Math.min(z - z0, z1 - z);
        if (bx < 0.01) x += (b3(z * 1.7, x0) - 0.5) * o.bord;
        if (bz < 0.01) z += (b3(x * 1.3, z0) - 0.5) * o.bord;
      }
      if (o.biais) x += (z - z0) * o.biais;
      p.setXYZ(i, x, H(x, z) + (o.h || 0.035), z);
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(
      prep(g, n, -9, 0, 0.5, (x, y, z) =>
        o.sillon ? (Math.sin((o.sx ? x : z) * o.sillon) > 0 ? 1.04 : 0.8) : 0.9 + 0.2 * b3(x * 1.4, z * 1.4),
      ),
      o.m || mT,
    );
    m.receiveShadow = true;
    m.castShadow = false;
    m.userData.seul = true;
    monde.add(m);
  };
  drape(H2, -22, -13, -43.6, -38.5, 'ble', { sillon: 9, biais: 0.4 });
  drape(H2, -10, -2.5, -43.8, -39, 'colza', { biais: -0.3 });
  drape(H2, 4, 12, -43.5, -38.5, 'labour', { sillon: 7, sx: true, biais: 0.3 });
  drape(H2, 15, 25, -43.8, -39, 'ble', { sillon: 8, biais: -0.2 });
  drape(H3, -26, -19, -30.4, -27, 'colza', {});
  drape(H3, 16.5, 24, -30.4, -27, 'vigne', { sillon: 11, sx: true });
  drape(H4, -8.2, 4.9, -29.6, -24.75, 'terre', { bord: 0.9, h: 0.03, m: mP });
  drape(H4, -28, 28, -23.95, -22.75, 'route', { nz: 6, nx: 170, h: 0.05, m: mP });
  for (let i = 0; i < 30; i++)
    drape(H4, -27 + i * 1.85, -26.1 + i * 1.85, -23.4, -23.3, 'ligne', { nx: 4, nz: 1, h: 0.075, m: mP });
  /* --- maisons --- */
  const maison = (x, z, w, h, d, mur, toit, s, r, ry, vo = 'bleu') => {
    const g = pose(x, H3(x, z) - 0.12, z, s, r);
    g.rotation.y = ry;
    bloc3(g, w, h, d, mur, 0, 0, 0, { occ: 0.34 });
    const rh = d * 0.42,
      L = Math.hypot(d / 2 + 0.14, (rh * (d / 2 + 0.14)) / (d / 2)),
      an = Math.atan2(rh, d / 2);
    {
      const t = new THREE.ExtrudeGeometry(
        new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, rh)]),
        { depth: w, bevelEnabled: false },
      );
      t.translate(0, 0, -w / 2);
      t.rotateY(Math.PI / 2);
      met(g, t, mur, 0, h, 0, { occ: 0 });
    }
    for (const c of [-1, 1]) {
      const gx = new THREE.BoxGeometry(w + 0.26, 0.075, L);
      const pi = new THREE.Group(),
        my = h + rh - (L / 2) * Math.sin(an) + 0.05,
        mz = ((c * L) / 2) * Math.cos(an);
      met(g, gx, toit, 0, my, mz, { rx: c * an, occ: 0 });
      for (let i = 0; i < 6; i++) {
        const q = ((i + 0.5) / 6) * L - L / 2;
        const t = new THREE.BoxGeometry(w + 0.27, 0.03, 0.035);
        met(
          g,
          t,
          toit === 'toit3' ? 'encre' : 'toit2',
          0,
          my - q * Math.sin(an) * 1 + 0.045,
          mz + c * q * Math.cos(an),
          { rx: c * an, occ: 0, om: false },
        );
      }
    }
    bloc3(g, 0.2, 0.55, 0.2, 'brique', w * 0.28, h + rh * 0.55, -0.12, { occ: 0 });
    const ze = d / 2;
    for (const [fx, nu] of w > 1.6
      ? [
          [-0.32, 0.5],
          [0.05, 1.3],
          [0.36, -9],
        ]
      : [
          [-0.27, 0.9],
          [0.27, hz() < 0.5 ? 1.6 : -9],
        ]) {
      const X = fx * w,
        Y = h * 0.42,
        fw = 0.24,
        fh = h * 0.34;
      bloc3(g, fw + 0.08, fh + 0.08, 0.05, 'cadre', X, Y - 0.04, ze, { occ: 0, om: false });
      bloc3(g, fw, fh, 0.03, 'vitre', X, Y, ze + 0.028, { occ: 0, om: false, nuit: nu, m: mL });
      for (const c of [-1, 1])
        bloc3(g, 0.13, fh + 0.04, 0.035, vo, X + c * (fw / 2 + 0.115), Y - 0.02, ze + 0.02, { occ: 0, om: false });
    }
    bloc3(g, 0.24, h * 0.55, 0.05, vo === 'bleu' ? 'corail' : 'bleu', w > 1.6 ? -0.13 * w : 0, 0, ze, {
      occ: 0,
      om: false,
    });
    return g;
  };
  [
    [-15.5, -32, 1.9, 1.15, 1.5, 'murB', 'toit', 1, 0.05, 0.2],
    [-12.8, -31.6, 1.6, 1.4, 1.4, 'murA', 'toit', 1, 0.1, -0.25, 'corail'],
    [-10.4, -32.2, 2, 1.1, 1.5, 'murC', 'toit2', 1, 0.02, 0.12],
    [5, -31.9, 1.65, 1.3, 1.4, 'murC', 'toit', 1, 0.12, -0.15],
    [7, -31.4, 2, 1.1, 1.5, 'murA', 'toit2', 1, 0.06, 0.18],
    [9.2, -32.1, 1.6, 1.5, 1.4, 'murB', 'toit', 1, 0.16, -0.3, 'corail'],
    [11.6, -31.5, 2.1, 1.15, 1.5, 'murD', 'toit', 1, 0.1, 0.1],
    [14.4, -32, 1.7, 1.4, 1.4, 'murC', 'toit2', 1, 0.2, 0.3],
    [2, -32.6, 1.5, 1.1, 1.3, 'murB', 'toit', 1, 0.14, 0.25],
    [-1.35, -32.4, 1.45, 1.2, 1.3, 'murA', 'toit2', 0, 0, -0.2, 'corail'],
    [3.4, -31.5, 1.35, 1.05, 1.25, 'murD', 'toit', 0, 0, -0.1],
    [-18.4, -31.8, 1.8, 1.2, 1.4, 'murD', 'toit', 1, 0.2, 0.1],
  ].forEach((m) => maison(...m));
  /* église */
  {
    const x = 0.35,
      z = -33,
      g = pose(x, H3(x, z) - 0.15, z, 1, 0.2);
    bloc3(g, 1.5, 1.35, 2.6, 'pierre', 0, 0, -1.1, { occ: 0.3 });
    {
      const t = new THREE.ExtrudeGeometry(
        new THREE.Shape([new THREE.Vector2(-0.9, 0), new THREE.Vector2(0.9, 0), new THREE.Vector2(0, 0.85)]),
        { depth: 2.8, bevelEnabled: false },
      );
      met(g, t, 'toit', 0, 1.33, -2.5, { occ: 0 });
    }
    bloc3(g, 0.92, 3.1, 0.92, 'pierre', 0, 0, 0.35, { occ: 0.25 });
    bloc3(g, 1.06, 0.1, 1.06, 'dalle', 0, 3.05, 0.35, { occ: 0 });
    const f = new THREE.CylinderGeometry(0, 0.78, 2.5, 4, 8);
    {
      const p = f.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const v = (p.getY(i) + 1.25) / 2.5,
          k = 1 - 0.32 * Math.sin(v * Math.PI);
        p.setX(i, p.getX(i) * k);
        p.setZ(i, p.getZ(i) * k);
      }
      f.computeVertexNormals();
    }
    met(g, f, 'toit3', 0, 4.4, 0.35, { ry: Math.PI / 4, occ: 0 });
    tube(g, V(0, 5.6, 0.35), V(0, 6.05, 0.35), 0.025, 'encre');
    tube(g, V(-0.13, 5.9, 0.35), V(0.13, 5.9, 0.35), 0.025, 'encre');
    for (const y of [1.1, 2.1]) {
      const s = new THREE.Shape();
      s.moveTo(-0.13, 0);
      s.lineTo(0.13, 0);
      s.lineTo(0.13, 0.38);
      s.absarc(0, 0.38, 0.13, 0, Math.PI, false);
      met(
        g,
        new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: false, curveSegments: 10 }),
        'vitre',
        0,
        y,
        0.81,
        { occ: 0, om: false, nuit: 1.2, m: mL },
      );
    }
    const c = new THREE.CylinderGeometry(0.19, 0.19, 0.05, 24);
    met(g, c, 'blanc', 0, 2.82, 0.82, { rx: Math.PI / 2, occ: 0, om: false });
  }
  /* --- l'immeuble en construction --- */
  {
    const g = pose(-4.3, H4(-4, -27.4) - 0.08, -27.9, 0),
      W = 5,
      D3 = 3.4,
      E = 1.28;
    g.rotation.y = -0.34;
    const baie = (c, x, y, z, ry, l, type, nu) => {
      const k = new THREE.Group();
      k.position.set(x, y, z);
      k.rotation.y = ry;
      c.add(k);
      const ep = 0.16,
        H = E - 0.16;
      if (type === 0) {
        bloc3(k, l, H, 0.08, 'encre', 0, 0, -1.1, { occ: 0, om: false });
        tube(k, V(-l * 0.22, 0, -0.35), V(-l * 0.22, H, -0.35), 0.028, 'corail');
        tube(k, V(l * 0.2, 0, -0.6), V(l * 0.2, H, -0.6), 0.028, 'corail');
        for (const y of [0.38, 0.72]) tube(k, V(-l / 2, y, 0.02), V(l / 2, y, 0.02), 0.018, 'jaune');
      } else {
        const mu = type === 2 ? 'brique' : 'beton',
          fw = l * 0.56,
          fh = H * 0.6,
          y0 = H * 0.24;
        bloc3(k, (l - fw) / 2, H, ep, mu, -(l + fw) / 4, 0, 0, { occ: 0.2 });
        bloc3(k, (l - fw) / 2, H, ep, mu, (l + fw) / 4, 0, 0, { occ: 0.2 });
        bloc3(k, fw, y0, ep, mu, 0, 0, 0, { occ: 0.2 });
        bloc3(k, fw, H - y0 - fh, ep, mu, 0, y0 + fh, 0, { occ: 0 });
        bloc3(k, fw, fh, 0.03, 'vitre', 0, y0, -0.05, { occ: 0, om: false, nuit: nu, m: mL });
        bloc3(k, 0.035, fh, 0.05, 'cadre', 0, y0, -0.03, { occ: 0, om: false });
        bloc3(k, fw + 0.08, 0.05, 0.1, 'dalle', 0, y0 - 0.03, ep / 2, { occ: 0 });
        if (type === 2)
          for (let i = 1; i < 7; i++)
            for (const c2 of [-1, 1])
              bloc3(k, (l - fw) / 2, 0.012, 0.012, 'dalle', (c2 * (l + fw)) / 4, (i * H) / 7, ep / 2, {
                occ: 0,
                om: false,
              });
      }
    };
    for (let e = 0; e < 4; e++) {
      bloc3(g, W + 0.36, 0.15, D3 + 0.36, 'dalle', 0, e * E - 0.02, -D3 / 2 + 0.1, { occ: 0, r: 0.03 });
      for (let i = 0; i < 4; i++)
        baie(
          g,
          -W / 2 + W / 8 + (i * W) / 4,
          e * E + 0.13,
          0,
          0,
          W / 4 - 0.12,
          [1, 1, 2, 1, 1, 0, 1, 1, 1, 2, 1, 1, 0, 1, 1, 0][e * 4 + i],
          (i * 5 + e * 3) % 4 ? 0.3 + ((i * 7 + e * 5) % 6) * 0.3 : -9,
        );
      for (let i = 0; i < 3; i++)
        baie(
          g,
          W / 2,
          e * E + 0.13,
          -D3 / 6 - (i * D3) / 3,
          Math.PI / 2,
          D3 / 3 - 0.12,
          [1, 2, 1, 1, 1, 1, 1, 0, 2, 0, 1, 1][e * 3 + i],
          (i + e) % 2 ? 0.6 + i * 0.4 : -9,
        );
      for (let i = 0; i <= 4; i++) bloc3(g, 0.17, E, 0.2, 'beton2', -W / 2 + (i * W) / 4, e * E, 0, { occ: 0.15 });
      for (let i = 1; i <= 3; i++) bloc3(g, 0.2, E, 0.17, 'beton2', W / 2, e * E, (-i * D3) / 3, { occ: 0.15 });
      bloc3(g, W - 0.1, E, 0.1, 'beton', 0, e * E, -D3 + 0.05, { occ: 0 });
      bloc3(g, 0.1, E, D3 - 0.1, 'beton', -W / 2 + 0.05, e * E, -D3 / 2, { occ: 0 });
    }
    const T = 4 * E;
    bloc3(g, W + 0.36, 0.16, D3 + 0.36, 'dalle', 0, T - 0.02, -D3 / 2 + 0.1, { occ: 0, r: 0.03 });
    for (let i = 0; i < 9; i++)
      for (const z of [-0.15, -D3 + 0.3])
        if ((i !== 6 && i !== 7) || z < -1)
          for (let j = 0; j < 3; j++)
            tube(
              g,
              V(-W / 2 + 0.25 + i * 0.56 + j * 0.06, T + 0.1, z),
              V(-W / 2 + 0.25 + i * 0.56 + j * 0.07, T + 0.5 + ((i * j) % 3) * 0.1, z),
              0.012,
              'brique',
              { om: false },
            );
    /* échafaudage */ const ec = pose(0, 0, 0.42, 2, 0.25, g);
    for (let i = 0; i <= 5; i++)
      for (const z of [0, 0.5])
        tube(ec, V(-W / 2 - 0.2 + i * 1.08, 0, z), V(-W / 2 - 0.2 + i * 1.08, T + 0.75, z), 0.026, 'tige');
    for (let e = 1; e <= 4; e++) {
      bloc3(ec, W + 0.5, 0.05, 0.52, 'bois', 0, e * E - 0.35, 0.25, { occ: 0 });
      for (const y of [0.12, 0.42])
        tube(ec, V(-W / 2 - 0.25, e * E + y, 0.5), V(W / 2 + 0.25, e * E + y, 0.5), 0.018, 'tige', { om: false });
      bloc3(ec, W + 0.5, 0.1, 0.02, 'jaune', 0, e * E - 0.32, 0.52, { occ: 0, om: false });
    }
    for (let e = 0; e < 4; e++)
      for (const a of [0, 3])
        tube(
          ec,
          V(-W / 2 - 0.2 + a * 1.08, e * E - 0.3, 0.51),
          V(-W / 2 - 0.2 + (a + 1.9) * 1.08, (e + 1) * E - 0.35, 0.51),
          0.016,
          'tige',
          { om: false },
        );
    /* Clément et Alexis, tout en haut */ const bonh = (x, c, r, sens) => {
      const b = pose(x, T + 0.13, -0.35, 4, r, g),
        k = new THREE.Group();
      b.add(k);
      for (const s of [-1, 1]) {
        tube(k, V(s * 0.07, 0.02, 0), V(s * 0.06, 0.42, 0), 0.055, 'encre', { c: 10 });
        bloc3(k, 0.1, 0.07, 0.18, 'bois', s * 0.07, 0, 0.03, { occ: 0, r: 0.02 });
      }
      const to = new THREE.CapsuleGeometry(0.15, 0.26, 6, 14);
      met(k, to, c, 0, 0.66, 0, { occ: 0.15 });
      met(k, new THREE.CylinderGeometry(0.158, 0.158, 0.05, 14), 'blanc', 0, 0.62, 0, { occ: 0, om: false });
      met(k, new THREE.SphereGeometry(0.13, 18, 14), 'peau', 0, 1.05, 0, { occ: 0 });
      met(k, new THREE.SphereGeometry(0.155, 20, 10, 0, 7, 0, Math.PI / 2), 'jaune', 0, 1.07, 0, { occ: 0, m: mL });
      met(k, new THREE.CylinderGeometry(0.19, 0.19, 0.02, 20), 'jaune', 0, 1.08, 0.03, { occ: 0, m: mL });
      tube(k, V(-0.15 * sens, 0.82, 0), V(-0.27 * sens, 0.52, 0.05), 0.045, c, { c: 8 });
      const br = new THREE.Group();
      br.position.set(0.15 * sens, 0.82, 0);
      k.add(br);
      tube(br, V(0, 0, 0), V(0.26 * sens, 0.32, 0.02), 0.045, c, { c: 8 });
      met(br, new THREE.SphereGeometry(0.055, 10, 8), 'peau', 0.28 * sens, 0.36, 0.02, { occ: 0 });
      VIE.push((t) => {
        br.rotation.z = sens * (Math.sin(t * 5.2 + x) * 0.34 + 0.1);
        k.position.y = Math.abs(Math.sin(t * 2.6 + x * 2)) * 0.05;
      });
      k.scale.setScalar(1.08);
    };
    bonh(1, 'bleu', 0.35, -1);
    bonh(1.85, 'corail', 0.5, 1);
    const fa = pose(1.42, T + 0.1, -0.5, 5, 0.35, g);
    tube(fa, V(0, 0, 0), V(0, 1.75, 0), 0.025, 'tige');
    const pg = new THREE.PlaneGeometry(0.95, 0.55, 12, 1);
    pg.translate(0.475, 0, 0);
    const dr = met(fa, pg, 'bleu', 0, 1.45, 0, { seul: true, occ: 0 });
    dr.material = matiere({ side: THREE.DoubleSide, roughness: 0.8 });
    const dp = dr.geometry.attributes.position,
      d0 = dp.array.slice();
    VIE.push((t) => {
      for (let i = 0; i < dp.count; i++) {
        const x = d0[i * 3];
        dp.setZ(i, Math.sin(x * 7 - t * 6) * 0.11 * x);
        dp.setY(i, d0[i * 3 + 1] - x * 0.08);
      }
      dp.needsUpdate = true;
      dr.geometry.computeVertexNormals();
    });
  }
  /* --- le chantier autour --- */
  {
    const g = pose(0, 0, 0, 2, 0.35),
      pal = (x, z, n, ry) => {
        const y = H4(x, z) + 0.02,
          k = new THREE.Group();
        k.position.set(x, y, z);
        k.rotation.y = ry;
        g.add(k);
        for (const q of [-0.3, 0, 0.3]) bloc3(k, 0.1, 0.09, 0.72, 'bois', q, 0, 0, { occ: 0 });
        bloc3(k, 0.82, 0.03, 0.74, 'bois', 0, 0.09, 0, { occ: 0 });
        for (let a = 0; a < 4; a++)
          for (let b = 0; b < 3; b++)
            (bloc3(k, 0.25, 0.125, 0.33, n, -0.26 + b * 0.26, 0.125 + a * 0.135, -0.17, { occ: 0, r: 0.012 }),
              bloc3(k, 0.25, 0.125, 0.33, n, -0.26 + b * 0.26, 0.125 + a * 0.135, 0.18, { occ: 0, r: 0.012 }));
      };
    pal(-0.55, -25.1, 'brique', 0.3);
    pal(0.55, -25.4, 'brique', -0.15);
    pal(-7.4, -25.2, 'beton2', 0.2);
    {
      const y = H4(1.55, -24.95) + 0.16;
      for (const [a, b] of [
        [0, 0],
        [0.36, 0],
        [0.18, 0.31],
      ]) {
        const o = new THREE.CylinderGeometry(0.17, 0.17, 1.3, 18, 1, true),
          i = new THREE.CylinderGeometry(0.13, 0.13, 1.3, 18, 1, true);
        i.scale(-1, 1, 1);
        met(g, o, 'dalle', 1.55 + a, y + b, -24.95, { rx: Math.PI / 2 - 0.1, occ: 0 });
        met(g, i, 'encre', 1.55 + a, y + b, -24.95, { rx: Math.PI / 2 - 0.1, occ: 0, om: false });
      }
    }
    {
      const s = new THREE.ConeGeometry(0.75, 0.6, 26, 8);
      const p = s.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const f = 1 + 0.22 * (b3(p.getX(i) * 3, p.getY(i) * 3, p.getZ(i) * 3) - 0.5);
        p.setXYZ(i, p.getX(i) * f, p.getY(i) - 0.06 * Math.hypot(p.getX(i), p.getZ(i)), p.getZ(i) * f);
      }
      s.computeVertexNormals();
      met(g, s, 'ble', -1.75, H4(-1.75, -24.9) + 0.26, -24.95, { occ: 0.1 });
    }
    /* bungalows */ for (const [x, y2, n] of [
      [5.7, 0, 'bleu'],
      [5.95, 1.16, 'blanc'],
    ]) {
      const k = new THREE.Group();
      k.position.set(x, H4(5.7, -27.4) + y2, -27.5);
      k.rotation.y = -0.22;
      g.add(k);
      bloc3(k, 2.7, 1.1, 1.25, n, 0, 0, 0, { r: 0.04, occ: 0.2 });
      for (let i = 0; i < 17; i++)
        bloc3(k, 0.045, 0.94, 0.03, n, -1.24 + i * 0.155, 0.08, 0.625, { occ: 0, om: false });
      bloc3(k, 0.62, 0.44, 0.05, 'cadre', -0.55, 0.42, 0.63, { occ: 0, om: false });
      bloc3(k, 0.54, 0.36, 0.03, 'vitre', -0.55, 0.46, 0.655, { occ: 0, om: false, nuit: 1.4, m: mL });
      bloc3(k, 0.42, 0.82, 0.05, 'cadre', 0.62, 0.06, 0.63, { occ: 0, om: false });
    }
    /* barrières */ for (let i = 0; i < 9; i++) {
      const x = -7.6 + i * 1.42;
      if (i > 5 && i < 8) continue;
      const z = -24.55,
        y = H4(x, z);
      for (const a of [-0.55, 0.55]) tube(g, V(x + a, y, z), V(x + a, y + 0.52, z), 0.022, 'tige');
      for (let j = 0; j < 5; j++)
        bloc3(g, 0.22, 0.16, 0.03, j % 2 ? 'blanc' : 'corail', x - 0.44 + j * 0.22, y + 0.32, z, { occ: 0 });
    }
  }
  /* --- la grue --- */
  const treillis = (gr, a, b, s, nb, e, n) => {
    const ax = b.clone().sub(a).normalize(),
      u = Math.abs(ax.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0),
      v = ax.clone().cross(u),
      co = [
        [1, 1],
        [1, -1],
        [-1, -1],
        [-1, 1],
      ].map(([p, q]) =>
        u
          .clone()
          .multiplyScalar((p * s) / 2)
          .add(v.clone().multiplyScalar((q * s) / 2)),
      );
    for (let c = 0; c < 4; c++) {
      tube(gr, a.clone().add(co[c]), b.clone().add(co[c]), e, n);
      for (let i = 0; i < nb; i++) {
        const p = a.clone().lerp(b, i / nb),
          q = a.clone().lerp(b, (i + 1) / nb),
          k = (c + i) % 2;
        tube(gr, p.clone().add(co[(c + k) % 4]), q.clone().add(co[(c + 1 - k) % 4]), e * 0.6, n, { c: 4 });
        tube(gr, p.clone().add(co[c]), p.clone().add(co[(c + 1) % 4]), e * 0.6, n, { c: 4 });
      }
    }
  };
  {
    const X = 2.9,
      Z = -27.6,
      g = pose(X, H4(X, Z) - 0.05, Z, 2, 0),
      h = 6.3;
    bloc3(g, 1.5, 0.24, 1.5, 'beton2', 0, 0, 0, { r: 0.03 });
    for (const a of [-0.45, 0.45]) bloc3(g, 0.4, 0.3, 1.1, 'beton', a, 0.24, 0, { r: 0.02 });
    treillis(g, V(0, 0.3, 0), V(0, h, 0), 0.5, 12, 0.042, 'jaune');
    bloc3(g, 0.78, 0.2, 0.78, 'jaune', 0, h, 0, { r: 0.03, occ: 0 });
    const f = new THREE.Group();
    f.position.set(0, h + 0.2, 0);
    f.scale.setScalar(1);
    g.add(f);
    bloc3(f, 0.55, 0.62, 0.6, 'blanc', 0.02, 0.02, 0.5, { r: 0.06, occ: 0, m: mL });
    bloc3(f, 0.45, 0.36, 0.03, 'vitre', 0.02, 0.2, 0.81, { occ: 0, om: false, m: mL, nuit: 2.2 });
    const G = 6.6;
    {
      const A = V(-0.2, 0.55, 0),
        B = V(-G, 0.5, 0),
        n = 17;
      for (const z of [-0.2, 0.2]) tube(f, V(0, 0.32, z), V(-G, 0.32, z), 0.035, 'jaune');
      tube(f, V(0, 0.74, 0), V(-G + 0.3, 0.7, 0), 0.035, 'jaune');
      for (let i = 0; i < n; i++) {
        const x0 = (-i * G) / n,
          x1 = (-(i + 1) * G) / n,
          m = (x0 + x1) / 2;
        for (const z of [-0.2, 0.2]) {
          tube(f, V(x0, 0.32, z), V(m, 0.73, 0), 0.018, 'jaune', { c: 4 });
          tube(f, V(m, 0.73, 0), V(x1, 0.32, z), 0.018, 'jaune', { c: 4 });
        }
        tube(f, V(x0, 0.32, -0.2), V(x0, 0.32, 0.2), 0.016, 'jaune', { c: 4 });
      }
    }
    for (const z of [-0.2, 0.2]) tube(f, V(0, 0.36, z), V(2.3, 0.36, z), 0.04, 'jaune');
    for (let i = 0; i < 5; i++) tube(f, V(i * 0.5, 0.36, -0.2), V(i * 0.5 + 0.25, 0.36, 0.2), 0.02, 'jaune', { c: 4 });
    bloc3(f, 0.75, 0.85, 0.5, 'beton', 1.85, -0.4, 0, { r: 0.03, occ: 0 });
    tube(f, V(0, 0.3, -0.16), V(0, 1.75, 0), 0.035, 'jaune');
    tube(f, V(0, 0.3, 0.16), V(0, 1.75, 0), 0.035, 'jaune');
    tube(f, V(0, 1.74, 0), V(-G * 0.72, 0.72, 0), 0.013, 'encre', { c: 4, om: false });
    tube(f, V(0, 1.74, 0), V(-G * 0.36, 0.74, 0), 0.013, 'encre', { c: 4, om: false });
    tube(f, V(0, 1.74, 0), V(2.1, 0.4, 0), 0.013, 'encre', { c: 4, om: false });
    met(f, new THREE.SphereGeometry(0.07, 10, 8), 'corail', 0, 1.8, 0, { occ: 0, nuit: 2.4 });
    const ch = new THREE.Group();
    f.add(ch);
    bloc3(ch, 0.4, 0.13, 0.46, 'encre', 0, 0.17, 0, { occ: 0 });
    const fg = new THREE.CylinderGeometry(0.012, 0.012, 1, 4);
    fg.translate(0, -0.5, 0);
    const fil = met(ch, fg, 'encre', 0, 0.18, 0, { seul: true, occ: 0, om: false }),
      bl = new THREE.Group();
    ch.add(bl);
    bloc3(bl, 0.16, 0.2, 0.14, 'jaune', 0, 0.1, 0, { occ: 0, r: 0.03 });
    for (const [a, b] of [
      [-0.42, -0.2],
      [0.42, -0.2],
      [-0.42, 0.2],
      [0.42, 0.2],
    ])
      tube(bl, V(0, 0.12, 0), V(a, -0.42, b), 0.01, 'encre', { c: 4, om: false });
    bloc3(bl, 0.95, 0.05, 0.5, 'bois', 0, -0.95, 0, { occ: 0 });
    for (let a = 0; a < 3; a++)
      for (let b = 0; b < 4; b++)
        bloc3(bl, 0.21, 0.13, 0.44, 'brique', -0.33 + b * 0.22, -0.9 + a * 0.145, 0, { occ: 0, r: 0.012 });
    VIE.push((t) => {
      f.rotation.y = Math.sin(t * 0.17) * 0.34 + 0.06;
      const x = -3.4 + Math.sin(t * 0.23) * 1.7,
        b = 1.55 + Math.sin(t * 0.31 + 1) * 0.6;
      ch.position.x = x;
      fil.scale.y = b;
      bl.position.y = 0.18 - b;
      bl.rotation.z = Math.sin(t * 1.1) * 0.045;
      bl.rotation.y = Math.sin(t * 0.4) * 0.5;
    });
  }
  /* --- le camion toupie --- */
  {
    const g = pose(0, 0, -23.35, 3, 0.1),
      k = new THREE.Group();
    g.add(k);
    bloc3(k, 3, 0.16, 0.6, 'encre', 0.1, 0.34, 0, { occ: 0, r: 0.03 });
    bloc3(k, 0.95, 1.02, 0.98, 'corail', 1.38, 0.42, 0, { occ: 0.1, r: 0.12, m: mL });
    bloc3(k, 0.5, 0.4, 1, 'vitre', 1.62, 0.92, 0, { occ: 0, r: 0.05, m: mL, nuit: -9 });
    bloc3(k, 0.36, 0.36, 1.005, 'vitre', 1.22, 0.94, 0, { occ: 0, r: 0.04, m: mL });
    bloc3(k, 0.1, 0.16, 0.9, 'blanc', 1.86, 0.46, 0, { occ: 0, r: 0.03 });
    for (const z of [-0.33, 0.33])
      met(k, new THREE.SphereGeometry(0.07, 12, 8), 'blanc', 1.9, 0.62, z, { occ: 0, nuit: 2.6, om: false });
    const cu = new THREE.Group();
    cu.position.set(-0.42, 1.12, 0);
    cu.rotation.z = -0.16;
    k.add(cu);
    const pr = [
      [0.02, -1.05],
      [0.3, -1.02],
      [0.5, -0.72],
      [0.6, -0.3],
      [0.6, 0.12],
      [0.5, 0.55],
      [0.32, 0.92],
      [0.24, 1.08],
      [0.02, 1.08],
    ].map((p) => new THREE.Vector2(...p));
    const to = new THREE.Group();
    cu.add(to);
    met(to, new THREE.LatheGeometry(new THREE.SplineCurve(pr).getPoints(28), 36), 'blanc', 0, 0, 0, {
      occ: 0,
      rz: Math.PI / 2,
      m: mL,
    });
    {
      const cb = [];
      for (let i = 0; i <= 110; i++) {
        const v = i / 110,
          x = -0.95 + v * 1.9,
          q = new THREE.SplineCurve(pr).getPoint(0.12 + v * 0.78),
          a = v * Math.PI * 6;
        cb.push(V(-q.y, Math.cos(a) * q.x * 1.005, Math.sin(a) * q.x * 1.005));
      }
      met(to, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cb), 220, 0.055, 6), 'bleu', 0, 0, 0, {
        occ: 0,
        m: mL,
      });
    }
    bloc3(k, 0.12, 0.7, 0.5, 'encre', -1.42, 0.48, 0, { occ: 0 });
    const ro = [-1.05, -0.5, 1.32].flatMap((x) =>
      [-0.42, 0.42].map((z) => {
        const w = new THREE.Group();
        w.position.set(x, 0.27, z);
        k.add(w);
        met(w, new THREE.TorusGeometry(0.19, 0.085, 10, 22), 'pneu', 0, 0, 0, { occ: 0 });
        met(w, new THREE.CylinderGeometry(0.13, 0.13, 0.12, 14), 'tige', 0, 0, 0, { rx: Math.PI / 2, occ: 0 });
        for (let i = 0; i < 5; i++)
          met(
            w,
            new THREE.SphereGeometry(0.02, 6, 5),
            'encre',
            Math.cos(i * 1.257) * 0.075,
            Math.sin(i * 1.257) * 0.075,
            z > 0 ? 0.065 : -0.065,
            { occ: 0, om: false },
          );
        return w;
      }),
    );
    VIE.push((t) => {
      const L = vue.MOB ? 17 : 36,
        x = ((t * 0.95 + L * 0.36) % L) - L / 2,
        Z = -23.35;
      g.position.set(x, H4(x, Z) + 0.05, Z);
      k.rotation.z = Math.atan((H4(x + 0.8, Z) - H4(x - 0.8, Z)) / 1.6);
      k.position.y = Math.abs(Math.sin(t * 6)) * 0.018;
      to.rotation.x = t * 1.3;
      ro.forEach((w) => (w.rotation.z = -t * 3.5));
    });
  }
  /* --- végétation, en série --- */
  const boule = (det, gr, bos) => {
    let g = new THREE.IcosahedronGeometry(1, det);
    g.deleteAttribute('uv');
    g.deleteAttribute('normal');
    g = mergeVertices(g);
    const p = g.attributes.position,
      k = [];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i),
        d = (b3(x * 2 + gr, y * 2, z * 2) - 0.5) * bos + (b3(x * 5.2 + gr, y * 5.2, z * 5.2) - 0.5) * bos * 0.7;
      p.setXYZ(i, x * (1 + d), y * (1 + d), z * (1 + d));
    }
    g.computeVertexNormals();
    return g.toNonIndexed();
  };
  const coque = (g, e, ech) => {
    const p = g.attributes.position,
      q = g.attributes.normal,
      u = g.attributes.uv,
      t = g.attributes.teinte;
    for (let i = 0; i < p.count; i++) {
      p.setXYZ(i, p.getX(i) + q.getX(i) * e, p.getY(i) + q.getY(i) * e, p.getZ(i) + q.getZ(i) * e);
      u.setXY(i, u.getX(i) * ech, u.getY(i) * ech);
      t.setZ(i, t.getZ(i) * 1.5);
    }
    return g;
  };
  const feuille = (n, liste, tr) => {
    const l = liste.map(([x, y, z, a, b, det], i) => {
      const g = boule(det ?? 3, i * 7.3 + x * 3, 0.42);
      g.scale(a, b ?? a, a);
      g.translate(x, y, z);
      const q = g.attributes.normal;
      return prep(
        g,
        n,
        -9,
        0,
        0.9,
        (X, Y, Z, j) => 0.6 + 0.42 * (q.getY(j) * 0.5 + 0.5) + 0.2 * (b3(X * 4 + 3, Y * 4, Z * 4) - 0.5),
      );
    });
    if (tr) {
      const t = new THREE.CylinderGeometry(tr * 0.7, tr, 1.3, 8);
      t.translate(0, 0.35, 0);
      l.push(prep(t, 'tronc', -9, 0.2));
    }
    return mergeGeometries(l);
  };
  const MODEL = {};
  const DT = innerWidth < 861 ? 2 : 3;
  for (const n of ['f1', 'f2', 'f3', 'f4'])
    MODEL[n] = feuille(
      n,
      [
        [-0.42, 1.35, 0.1, 0.62, 0.56, DT],
        [0.46, 1.42, -0.05, 0.64, 0.58, DT],
        [0.02, 1.95, 0, 0.72, 0.66, DT],
        [0.05, 1.3, 0.42, 0.56, 0.5, DT],
      ],
      0.12,
    );
  MODEL.cy = (() => {
    const g = boule(DT, 4, 0.3),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const v = (p.getY(i) + 1) / 2,
        k = 0.42 * (1 - 0.62 * v * v);
      p.setXYZ(i, p.getX(i) * k, p.getY(i) * 1.45 + 1.65, p.getZ(i) * k);
    }
    g.computeVertexNormals();
    const q = g.attributes.normal,
      t = new THREE.CylinderGeometry(0.08, 0.1, 0.5, 7);
    t.translate(0, 0.1, 0);
    return mergeGeometries([
      prep(
        g,
        'f5',
        -9,
        0,
        0.9,
        (X, Y, Z, j) => 0.62 + 0.4 * (q.getY(j) * 0.5 + 0.5) + 0.24 * (b3(X * 7, Y * 5, Z * 7) - 0.5),
      ),
      prep(t, 'tronc', -9, 0),
    ]);
  })();
  for (const [n, c] of [
    ['l1', 'f1'],
    ['l2', 'f2'],
    ['l5', 'f5'],
  ])
    MODEL[n] = feuille(
      c,
      [
        [0, 0.55, 0, 0.62, 0.6, 2],
        [0.42, 0.42, 0.1, 0.42, 0.4, 1],
      ],
      0,
    );
  const SEM = {};
  const plante = (m, x, z, H, q, s = 0, r = 0) =>
    (SEM[m] ??= []).push({ x, y: H(x, z) - 0.08 * q, z, q, ry: hz() * 6.3, s, r, t: null });
  for (let i = 0; i < 150; i++) {
    const x = -30 + hz() * 60,
      z = -46.5 + hz() * 8 * hz();
    plante(['l1', 'l5', 'l2'][i % 3], x, z, H2, 0.75 + hz() * 0.7);
  }
  for (let i = 0; i < 110; i++) {
    const x = -34 + hz() * 68;
    plante(['l5', 'l1'][i % 2], x, -60 + hz() * 3, H1, 1.1 + hz() * 0.9);
  }
  for (let i = 0; i < 46; i++) {
    const x = -22 + hz() * 44;
    if (Math.abs(x - 0.3) < 1.4) continue;
    plante(['l1', 'l2', 'l5'][i % 3], x, -33.6 - hz() * 1.6, H3, 0.8 + hz() * 0.6);
  }
  for (let i = 0; i < 40; i++) {
    const x = -20 + i + hz() * 0.6;
    if (x > -8.4 && x < 6.8) continue;
    plante('l' + (i % 2 ? 1 : 2), x, -29.3 + hz() * 0.7, H3, 0.5 + hz() * 0.25);
  }
  [
    [-7.6, -31, 0.62, 'vue.cy', 1, 0.2],
    [-8.6, -31.2, 0.6, 'f2', 1, 0.25],
    [4.25, -31, 0.55, 'vue.cy', 1, 0.3],
    [0.9, -30.7, 0.42, 'f3', 3, 0.1],
    [-2.5, -31, 0.55, 'f4', 3, 0.15],
    [8.1, -30.5, 0.6, 'f3', 3, 0.2],
    [12.9, -30.9, 0.7, 'vue.cy', 1, 0.4],
    [-11.7, -30.7, 0.58, 'f4', 3, 0.25],
    [-17, -31, 0.75, 'f2', 1, 0.3],
    [-14.2, -30.6, 0.55, 'f3', 3, 0.3],
    [10.5, -30.4, 0.55, 'f1', 3, 0.1],
    [16.2, -31, 0.7, 'f4', 3, 0.2],
  ].forEach(([x, z, q, m, s, r]) => plante(m, x, z, H3, q, s, r));
  [
    [-8.9, -26, 1, 'f4', 3, 0.1],
    [-10.2, -27, 1.1, 'vue.cy', 3, 0.2],
    [-11.2, -25.6, 1, 'f3', 3, 0.15],
    [7.9, -26.2, 1, 'f3', 3, 0.1],
    [9.2, -27.2, 1.15, 'vue.cy', 3, 0.2],
    [10.3, -25.8, 1.05, 'f2', 3, 0.25],
    [12.2, -26.5, 1.1, 'f4', 3, 0.3],
    [-13.4, -26.6, 1.15, 'f1', 3, 0.28],
    [14.6, -26.2, 1.1, 'f1', 3, 0.3],
    [-16, -26.4, 1.1, 'f2', 3, 0.2],
    [4.3, -25, 0.62, 'f3', 3, 0.05],
  ].forEach(([x, z, q, m, s, r]) => plante(m, x, z, H4, q, s, r));
  [
    [-5.6, -20.2, 0.78, 'f3', 3, 0.2],
    [-7, -19.6, 0.85, 'f2', 3, 0.3],
    [5, -20, 0.8, 'f4', 3, 0.25],
    [6.3, -19.6, 0.9, 'vue.cy', 3, 0.35],
    [9, -20, 1, 'f1', 3, 0.4],
    [-9.8, -20, 1, 'vue.cy', 3, 0.45],
  ].forEach(([x, z, q, m, s, r]) => plante(m, x, z, H5, q, s, r));
  /* herbe et fleurs du premier plan */
  const brin = (n, nb) => {
    const p = [],
      q = [],
      a = [],
      r = role(n);
    for (let i = 0; i < nb; i++) {
      const an = (i / nb) * 6.3 + hz(),
        x = Math.cos(an) * 0.06,
        z = Math.sin(an) * 0.06,
        l = 0.2 + hz() * 0.17,
        px = Math.cos(an) * 0.1,
        pz = Math.sin(an) * 0.1,
        e = 0.017,
        cx = -Math.sin(an) * e,
        cz = Math.cos(an) * e;
      p.push(x - cx, 0, z - cz, x + cx, 0, z + cz, x + px, l, z + pz);
      for (let j = 0; j < 3; j++) q.push(px * 2, 1, pz * 2 + 0.35);
      a.push(r, -9, 0.5, r, -9, 0.5, r, -9, 1.18);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(q, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(nb * 6), 2));
    g.setAttribute('teinte', new THREE.Float32BufferAttribute(a, 3));
    return g;
  };
  MODEL.h1 = brin('herbe1', 9);
  MODEL.h2 = brin('herbe2', 9);
  {
    const nb = innerWidth < 861 ? 1300 : 3200,
      la = innerWidth < 861 ? 7 : 13;
    for (let i = 0; i < nb; i++)
      plante(i % 2 ? 'h1' : 'h2', (hz() - 0.5) * 2 * la, -20.4 + hz() * 6.2, H5, 0.7 + hz() * 0.8);
    for (let i = 0; i < nb * 0.35; i++)
      plante(i % 2 ? 'h1' : 'h2', (hz() - 0.5) * 2 * la * 1.2, -22.6 + hz() * 2, H4, 0.6 + hz() * 0.6);
  }
  for (const n of ['fl1', 'fl2', 'fl3', 'fl4', 'fl5']) {
    const l = [];
    for (let i = 0; i < 6; i++) {
      const g = new THREE.SphereGeometry(0.05, 7, 5);
      g.scale(1.1, 0.4, 0.75);
      g.rotateZ(0.35);
      g.translate(0.062, 0, 0);
      g.rotateY(i * 1.047);
      g.rotateX(0.6);
      g.translate(0, 0.4, 0);
      l.push(prep(g, n, -9, 0));
    }
    const c = new THREE.SphereGeometry(0.036, 7, 5);
    c.translate(0, 0.41, 0.012);
    l.push(prep(c, n === 'fl2' ? 'corail' : 'fl2', -9, 0));
    const t = new THREE.CylinderGeometry(0.009, 0.011, 0.42, 4);
    t.translate(0, 0.2, 0);
    l.push(prep(t, 'herbe2', -9, 0));
    MODEL[n] = mergeGeometries(l);
  }
  for (let i = 0; i < (innerWidth < 861 ? 90 : 190); i++) {
    const la = innerWidth < 861 ? 6.5 : 12.5;
    plante('fl' + (1 + (i % 5)), (hz() - 0.5) * 2 * la, -20.2 + hz() * 5.6, H5, 0.8 + hz() * 0.6, 5, hz() * 0.5);
  }
  for (const n of ['f1', 'f2', 'f3', 'f4'])
    MODEL['x' + n] = mergeGeometries(
      [0.05, 0.13].map((e, i) =>
        coque(
          feuille(
            n,
            [
              [-0.42, 1.35, 0.1, 0.62, 0.56, DT],
              [0.46, 1.42, -0.05, 0.64, 0.58, DT],
              [0.02, 1.95, 0, 0.72, 0.66, DT],
              [0.05, 1.3, 0.42, 0.56, 0.5, DT],
            ],
            0,
          ),
          e,
          1.25 + i * 0.2,
        ),
      ),
    );
  MODEL.xcy = (() => {
    const g = boule(DT, 4, 0.3),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const v = (p.getY(i) + 1) / 2,
        k = 0.42 * (1 - 0.62 * v * v);
      p.setXYZ(i, p.getX(i) * k, p.getY(i) * 1.45 + 1.65, p.getZ(i) * k);
    }
    g.computeVertexNormals();
    const q = g.attributes.normal;
    return coque(
      prep(g, 'f5', -9, 0, 0.9, (X, Y, Z, j) => 0.62 + 0.4 * (q.getY(j) * 0.5 + 0.5)),
      0.05,
      1.5,
    );
  })();
  for (const n of ['f1', 'f2', 'f3', 'f4', 'vue.cy']) if (SEM[n]) SEM['x' + n] = SEM[n].map((p) => ({ ...p }));
  const SERIES = Object.entries(SEM).map(([m, l]) => {
    const im = new THREE.InstancedMesh(
      MODEL[m],
      m[0] === 'h' || m.startsWith('fl') ? mH : m[0] === 'x' ? mF : mV,
      l.length,
    );
    im.castShadow = !/^h|^fl|^l|^x/.test(m);
    im.receiveShadow = true;
    im.frustumCulled = false;
    monde.add(im);
    return { im, l, fini: false };
  });
  /* oiseaux */
  {
    const mOis = new THREE.MeshBasicMaterial({ color: '#FFFDF6', side: THREE.DoubleSide }),
      go = (() => {
        const g = new THREE.BufferGeometry();
        g.setAttribute(
          'position',
          new THREE.Float32BufferAttribute(
            [0, 0, 0, 0.1, 0, 0.16, 0.62, 0, -0.05, 0, 0, 0, -0.1, 0, 0.16, -0.62, 0, -0.05],
            3,
          ),
        );
        g.computeVertexNormals();
        return g;
      })();
    for (let i = 0; i < 7; i++) {
      const m = new THREE.Mesh(go.clone(), mOis);
      monde.add(m);
      const a = m.geometry.attributes.position;
      VIE.push((t, k) => {
        const v = cl((k - 3.4) * 1.5);
        m.visible = v > 0;
        const p = (t * 0.05 + i * 0.028) % 1;
        m.position.set((p - 0.5) * 30, 3.9 + Math.sin(p * 9 + i) * 0.5 + (i % 3) * 0.45, -23 - (i % 4) * 0.7);
        m.rotation.set(0.35, Math.PI / 2 + 0.25, 0);
        m.scale.setScalar(v * 0.6);
        const f = Math.sin(t * 8 + i * 1.7) * 0.34;
        a.setY(2, f);
        a.setY(5, f);
        a.needsUpdate = true;
      });
    }
  }
  /* confettis de papier, à la sortie */
  const NC = 70,
    conf = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(0.12, 0.18),
      new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }),
      NC,
    ),
    CF = Array.from({ length: NC }, (_, i) => {
      conf.setColorAt(i, C(['#FF6B4A', '#FFC93D', '#FF9EC4', '#FAF6EA', '#2349FF', '#8FBCFF'][i % 6]));
      return [(hz() - 0.5) * 17, hz(), -8 - hz() * 12, hz() * 9, 0.5 + hz() * 0.8];
    });
  conf.frustumCulled = false;
  conf.visible = false;
  monde.add(conf);
  /* lueur du soleil, pour les rayons */
  const cielOcc = new THREE.Scene(),
    uO = { s: { value: new THREE.Vector2(0.5, 0.5) }, c: { value: C(0) }, as: { value: 1 } };
  cielOcc.add(
    new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        uniforms: uO,
        depthTest: false,
        depthWrite: false,
        vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
        fragmentShader: `varying vec2 v;uniform vec2 s;uniform vec3 c;uniform float as;void main(){float d=length((v-s)*vec2(as,1.));gl_FragColor=vec4(c*(exp(-d*7.)*1.1+.05),1.);}`,
      }),
    ),
  );
  fusionne();
  finPalette();
  const anneaux = voute,
    AN5 = CIEL.hor,
    AN1 = CIEL.haut,
    soleilM = V(0, 0, 0);
  const ressort = (u) => (u >= 1 ? 1 : 1 - Math.pow(2, -9 * u) * Math.cos(u * Math.PI * 2.7)),
    oS = new THREE.Object3D();
  function theatre(t, dt, k) {
    uT.heure.value = k;
    uT.vent.value = CALME ? 0 : t;
    const jr = ji(J.jour, k);
    for (const n in CIEL) uS[n].value.copy(ji(CIEL[n], k));
    voute.position.y = 4;
    soleilM.set(vue.MOB ? 9 : 19, ji(J.sy, k), -78);
    uS.s.value.set(soleilM.x, soleilM.y - 4);
    uS.t.value = CALME ? 9 : t;
    uS.et.value = cl(1 - k * 0.9);
    uS.di.value = cl(k * 1.4);
    uS.jo.value = cl(k * 1.1);
    uS.fin.value = vue.fuite;
    uS.mo.value = vue.MOB ? 1 : 0;
    hemD.color.copy(ji(LJ.hemi, k));
    hemD.groundColor.copy(ji(LJ.sol2, k));
    hemD.intensity = ji(LJ.hi, k);
    dirD.color.copy(ji(LJ.dir, k));
    dirD.intensity = ji(LJ.di, k);
    dirD.position.set(17, vue.cy + mix(4.5, 15, jr), -26 + mix(13, 15, jr));
    remp.color.copy(ji(LJ.hemi, k));
    remp.intensity = mix(0.35, 0.75, jr);
    dehors.fog.color.copy(ji(LJ.br, k));
    dehors.fog.near = cam.position.z + mix(26, 34, jr);
    dehors.fog.far = cam.position.z + mix(95, 128, jr);
    dehors.environmentIntensity = mix(0.06, 0.42, jr);
    for (const p of POP) {
      if (p.t === null && k > p.s - 0.72) p.t = t + p.r * 1.6;
      if (p.t === null || t < p.t) {
        p.g.visible = false;
        continue;
      }
      const u = cl((t - p.t) / 1.5),
        e = CALME ? 1 : Math.max(0.001, ressort(u));
      p.g.visible = true;
      p.g.scale.set(0.6 + 0.4 * e, e, 0.6 + 0.4 * e);
    }
    for (const S of SERIES) {
      if (S.fini) continue;
      let tout = true;
      S.l.forEach((p, i) => {
        let e = 1;
        if (p.s) {
          if (p.t === null && k > p.s - 0.72) p.t = t + p.r * 1.6;
          if (p.t === null || t < p.t) {
            e = 0.0001;
            tout = false;
          } else {
            const u = cl((t - p.t) / 1.4);
            e = CALME ? 1 : Math.max(0.001, ressort(u));
            if (u < 1) tout = false;
          }
        }
        oS.position.set(p.x, p.y, p.z);
        oS.rotation.set(0, p.ry, 0);
        oS.scale.set(p.q * (0.5 + 0.5 * e) * (e < 0.01 ? 0 : 1), p.q * e, p.q * (0.5 + 0.5 * e) * (e < 0.01 ? 0 : 1));
        oS.updateMatrix();
        S.im.setMatrixAt(i, oS.matrix);
      });
      S.im.instanceMatrix.needsUpdate = true;
      S.fini = tout;
    }
    for (const f of VIE) f(CALME ? 2 : t, k);
  }

  return {
    monde,
    voute,
    theatre,
    POP,
    SERIES,
    conf,
    CF,
    NC,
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
  };
}
