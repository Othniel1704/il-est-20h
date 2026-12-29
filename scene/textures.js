/** Hasard reproductible et textures dessinées en code, partagés par le bureau et les deux vues de la fenêtre. */
export function creeTextures(THREE) {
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
  return { hz, tuile, grain };
}
