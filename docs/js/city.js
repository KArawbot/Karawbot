// Street level: a KArawBOT building in a Bengaluru neighbourhood at sunrise. Everything here is modelled in code.
import * as THREE from '../vendor/three.module.min.js';

export function makeCity(aniso = 4) {
  const scene = new THREE.Scene();
  const HAZE = 0xf6cdbb;
  scene.fog = new THREE.Fog(HAZE, 90, 420);
  const cam = new THREE.PerspectiveCamera(38, 1, .5, 900);
  let s0 = 11;
  const rnd = () => (s0 = (s0 * 16807) % 2147483647) / 2147483647;
  // Simple matte shading everywhere: it looks the same in this light and costs a fraction on integrated graphics
  const std = (color, r, m, x = {}) => new THREE.MeshLambertMaterial({ color, ...x });

  // Sky
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(800, 32, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: `varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 p;void main(){float h=max(p.y,0.);vec3 lo=vec3(.965,.80,.735),mi=vec3(.93,.66,.72),hi=vec3(.40,.47,.74);
      vec3 c=mix(lo,mi,smoothstep(0.,.16,h));c=mix(c,hi,smoothstep(.10,.62,h));
      float s=max(dot(p,normalize(vec3(-.62,.16,-.72))),0.);c+=vec3(1.,.72,.42)*(pow(s,9.)*.30+pow(s,320.)*1.2);
      gl_FragColor=vec4(c,1.);}`,
  })));

  scene.add(new THREE.HemisphereLight(0xc9d3f5, 0xb98a78, 1.55));
  const sun = new THREE.DirectionalLight(0xffc9a0, 3.3);
  sun.position.set(-70, 62, 48);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 1, far: 260 });
  sun.shadow.bias = -.0006; sun.shadow.normalBias = .12;
  scene.add(sun);

  const add = (geo, mat, x, y, z, o = {}) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = o.cast !== false; m.receiveShadow = o.receive !== false;
    if (o.ry) m.rotation.y = o.ry;
    (o.to || scene).add(m);
    return m;
  };
  const box = (w, h, d, mat, x, y, z, o) => add(new THREE.BoxGeometry(w, h, d), mat, x, y + h / 2, z, o);
  const canvasTex = (w, h, draw, srgb = true) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t;
  };

  // Ground, roads, plaza
  add(new THREE.PlaneGeometry(1200, 1200), std(0xb59a86, 1), 0, -.02, 0, { cast: false, receive: false }).rotation.x = -Math.PI / 2;
  const road = std(0x4a4a54, .95), mark = std(0xe9e4de, .9), pave = std(0xd9cfc8, .9);
  const flat = (w, d, m, x, y, z) => { const p = add(new THREE.PlaneGeometry(w, d), m, x, y, z, { cast: false }); p.rotation.x = -Math.PI / 2; return p; };
  flat(900, 14, road, 0, .02, 42); flat(14, 900, road, 52, .025, 0); flat(14, 900, road, -52, .025, 0); flat(900, 12, road, 0, .02, -46);
  for (let x = -200; x < 200; x += 9) flat(4, .28, mark, x, .05, 42);
  flat(88, 72, pave, 0, .04, -2);
  const lawn = std(0x7d9a5b, 1);
  box(20, .35, 9, lawn, -29, 0, 27, { cast: false }); box(20, .35, 9, lawn, 29, 0, 27, { cast: false });

  // Neighbourhood blocks
  const wallTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      const on = (x * 7 + y * 5) % 6 === 0;
      g.fillStyle = on ? '#ffd9a0' : '#7d8296'; g.fillRect(x * 64 + 14, y * 64 + 14, 36, 34);
      g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(x * 64 + 31, y * 64 + 14, 2, 34);
      g.fillStyle = 'rgba(60,45,45,.18)'; g.fillRect(x * 64 + 8, y * 64 + 50, 48, 4);
    }
  });
  wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping;
  const cols = [0xf3e6d8, 0xe9b9a0, 0xf0cf9f, 0xd9a08c, 0xcfd6dc, 0xf5efe8, 0xe3a7ac, 0xb9c4cf];
  const blocks = [];
  const lot = 17;
  for (let i = -17; i <= 17; i++) for (let j = -22; j <= 7; j++) {
    const x = i * lot + (rnd() - .5) * 3, z = j * lot + (rnd() - .5) * 3;
    if (Math.abs(x) < 63 && z > -57 && z < 70) continue;
    if (Math.abs(Math.abs(x) - 52) < 14 || Math.abs(z - 42) < 14 || Math.abs(z + 46) < 13) continue;
    if (rnd() < .13) continue;
    const far = Math.hypot(x, z);
    blocks.push([x, z, 9 + rnd() * 6, (rnd() < .07 && far > 130 ? 24 + rnd() * 26 : 6 + Math.floor(rnd() * 4) * 3.2), 9 + rnd() * 6, cols[Math.floor(rnd() * cols.length)]]);
  }
  // Nearest to the final view first, so hidden walls are skipped by the graphics card
  blocks.sort((a, b) => Math.hypot(a[0] + 15, a[1] - 47) - Math.hypot(b[0] + 15, b[1] - 47));
  const byH = new Map();
  blocks.forEach(b => { const k = Math.max(1, Math.round(b[3] / 6.4)); (byH.get(k) || byH.set(k, []).get(k)).push(b); });
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), C = new THREE.Color();
  byH.forEach((list, k) => {
    const g = new THREE.BoxGeometry(1, 1, 1), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) { const top = i >= 8 && i < 16; uv.setXY(i, top ? .01 : uv.getX(i), top ? .01 : uv.getY(i) * k * .5); }
    const m = new THREE.InstancedMesh(g, std(0xffffff, 0, 0, { map: wallTex }), list.length);
    list.forEach((b, i) => { M.compose(new THREE.Vector3(b[0], b[3] / 2, b[1]), Q, new THREE.Vector3(b[2], b[3], b[4])); m.setMatrixAt(i, M); m.setColorAt(i, C.setHex(b[5])); });
    scene.add(m);
  });
  // Rooftop water tanks
  const tanks = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 2, 8), std(0x2d2e36), Math.min(260, blocks.length));
  blocks.slice(0, 260).forEach((b, i) => { M.compose(new THREE.Vector3(b[0] + b[2] * .25, b[3] + 1, b[1] - b[4] * .2), Q, new THREE.Vector3(1, 1, 1)); tanks.setMatrixAt(i, M); });
  scene.add(tanks);

  // Hills on the horizon
  for (const [x, z, w, h, c] of [[-190, -430, 170, 44, 0xc79fae], [40, -470, 220, 60, 0xc9a3b4], [260, -420, 160, 38, 0xcba4ac]]) {
    const hill = add(new THREE.SphereGeometry(1, 40, 20), new THREE.MeshBasicMaterial({ color: c, fog: false }), x, -4, z, { cast: false });
    hill.scale.set(w, h, 40);
  }

  // Pink tabebuia trees, the blossom that lines Bengaluru's streets
  const spots = [[-37, 28], [-31, 26], [31, 26], [37, 28], [-40, 8], [-40, -8], [40, 8], [40, -8], [-40, -24], [40, -24]];
  for (let x = -130; x <= 130; x += 13) { if (Math.abs(x) > 60) spots.push([x, 32], [x + 5, 52]); }
  for (let x = -56; x <= 56; x += 16) if (Math.abs(Math.abs(x) - 52) > 9) spots.push([x, 53]);
  const puffs = 26, blo = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), std(0xffffff, 0, 0, { flatShading: true }), spots.length * puffs);
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(.16, .3, 1, 8), std(0x6b4b44), spots.length);
  const pinks = [0xf48fb4, 0xf7a9c4, 0xee6f9f, 0xfbc4d6];
  let n = 0;
  spots.forEach(([x, z], i) => {
    const h = 4 + rnd() * 1.6;
    M.compose(new THREE.Vector3(x, h / 2, z), Q, new THREE.Vector3(1, h, 1)); trunk.setMatrixAt(i, M);
    for (let k = 0; k < puffs; k++, n++) {
      const a = rnd() * 6.28, r = Math.sqrt(rnd()) * 2.9, s = .58 + rnd() * .68;
      M.compose(new THREE.Vector3(x + Math.cos(a) * r, h + .5 + rnd() * 2.9 - r * .38, z + Math.sin(a) * r), Q, new THREE.Vector3(s, s * .8, s));
      blo.setMatrixAt(n, M); blo.setColorAt(n, C.setHex(pinks[Math.floor(rnd() * 4)]));
    }
  });
  blo.castShadow = trunk.castShadow = true; blo.receiveShadow = true;
  scene.add(blo, trunk);

  // ---- The KArawBOT building ----
  const hq = new THREE.Group(); scene.add(hq);
  const white = std(0xf7f5f3, .55), dark = std(0x23242c, .5, .3), warm = std(0xffe2bd, .9, 0, { emissive: 0xffb877, emissiveIntensity: .55 });
  const accent = std(0xe0347c, .5, 0, { emissive: 0xe0347c, emissiveIntensity: .35 });
  const glass = new THREE.MeshBasicMaterial({ color: 0xbfd0ea, transparent: true, opacity: .16, depthWrite: false });
  const o = { to: hq };
  box(48, 1, 26, white, 0, 0, -8, o);                        // plinth
  box(46, .3, 24, warm, 0, 1, -8, { ...o, cast: false });    // hall floor
  box(46, 9, .6, warm, 0, 1.2, -19.6, o);                    // hall back wall
  box(.8, 9, 24, white, -23.4, 1, -8, o); box(.8, 9, 24, white, 23.4, 1, -8, o);
  box(52, 1.1, 30, white, 0, 10, -7, o);                     // floating slab
  box(36, 6, 19, warm, 5, 11.1, -9.6, { ...o, cast: false });
  box(41, .9, 25, white, 5, 17.1, -8, o);
  box(24, 5, 14, warm, 11, 18, -11, { ...o, cast: false });
  box(29, .9, 19, white, 11, 23, -10, o);
  const pane = (w, h, x, y, z) => { const p = add(new THREE.PlaneGeometry(w, h), glass, x, y + h / 2, z, { ...o, cast: false }); p.renderOrder = 3; };
  pane(46, 9, 0, 1, 3.9); pane(36, 6, 5, 11.1, .1); pane(24, 5, 11, 18, -3.9);
  for (let i = 0; i <= 12; i++) box(.18, 9, .3, dark, -23 + i * 46 / 12, 1, 3.95, o);
  for (let i = 0; i <= 18; i++) box(.16, 6, .7, white, -13 + i * 2, 11.1, .35, o);
  for (let i = 0; i <= 12; i++) box(.16, 5, .7, white, -1 + i * 2, 18, -3.6, o);
  for (const x of [-23, 23]) box(.7, 10, .7, white, x, 0, 6.6, o);
  box(52.1, .22, .2, accent, 0, 10.2, 8.02, { ...o, cast: false });
  for (let i = 0; i < 7; i++) box(4.2, .15, 2.4, dark, -8 + i * 4.6, 18.35, -.5 - 12, { ...o, cast: false });
  for (let i = 0; i < 3; i++) box(14 + i * 3, .33, 1.2, white, 0, .66 - i * .33, 5.6 + i * 1.1, { ...o, cast: false });

  // Sign: letters standing on the slab
  const sign = canvasTex(2048, 320, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.font = '800 270px Saira, "Arial Black", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#fff'; g.fillText('KArawBOT', w / 2, h / 2 + 12, w - 60);
  });
  const signBack = [];
  for (let i = 0; i < 7; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(25, 25 * 320 / 2048), new THREE.MeshBasicMaterial({ map: sign, transparent: true, alphaTest: .4, color: i === 6 ? 0xe0347c : 0x8f1c4c, side: THREE.DoubleSide }));
    m.position.set(-11.2, 13.2, 7.2 + i * .07); hq.add(m); signBack.push(m);
  }
  box(25, .22, .5, dark, -11.2, 11.1, 7.4, o);

  // Robots at work in the hall
  const rw = std(0xffffff, .4), arms = [];
  const armAt = (x, z, ph) => {
    const g = new THREE.Group(); g.position.set(x, 1.3, z); hq.add(g);
    const p = { to: g };
    add(new THREE.CylinderGeometry(.8, 1, .7, 24), dark, 0, .35, 0, p);
    const t = new THREE.Group(); t.position.y = .7; g.add(t);
    add(new THREE.CylinderGeometry(.62, .62, .9, 24), rw, 0, .45, 0, { to: t });
    const a = new THREE.Group(); a.position.y = 1; t.add(a);
    add(new THREE.CylinderGeometry(.5, .5, 1.1, 20), dark, 0, 0, 0, { to: a }).rotation.x = Math.PI / 2;
    box(.55, 2.7, .55, rw, 0, 0, 0, { to: a });
    const f = new THREE.Group(); f.position.y = 2.7; a.add(f);
    add(new THREE.CylinderGeometry(.42, .42, .95, 20), accent, 0, 0, 0, { to: f }).rotation.x = Math.PI / 2;
    box(.42, 2.2, .42, rw, 0, 0, 0, { to: f });
    box(.7, .5, .3, dark, 0, 2.2, 0, { to: f });
    arms.push([t, a, f, ph]);
  };
  [[-18, -4, 0], [-10.5, -4, 1.7], [10.5, -4, 3.1], [18, -4, 4.4]].forEach(v => armAt(...v));
  box(44, .9, 2.2, dark, 0, 1.3, -9, o);
  for (let i = 0; i < 9; i++) box(1.5, 1.1, 1.5, i % 3 ? rw : accent, -19 + i * 4.8, 2.2, -9, o);
  // Humanoid in the entrance
  const hum = new THREE.Group(); hum.position.set(0, 1.3, .8); hum.scale.setScalar(1.45); hq.add(hum);
  const cap = (r, l, m, x, y, z, rz = 0) => { const c = add(new THREE.CapsuleGeometry(r, l, 6, 14), m, x, y, z, { to: hum }); c.rotation.z = rz; return c; };
  cap(.17, .75, rw, -.25, .75, 0); cap(.17, .75, rw, .25, .75, 0); cap(.2, .15, dark, 0, 1.45, 0, 1.57); cap(.4, .5, rw, 0, 2.05, 0);
  cap(.12, .85, rw, -.62, 1.9, 0, -.16); const wave = cap(.12, .85, rw, .72, 2.5, 0, 2.6); cap(.1, .1, dark, 0, 2.75, 0);
  add(new THREE.SphereGeometry(.3, 24, 18), rw, 0, 3.12, 0, { to: hum }); const visor = add(new THREE.SphereGeometry(.27, 24, 18), dark, 0, 3.12, .07, { to: hum }); visor.scale.y = .62;
  const inner = new THREE.PointLight(0xffb877, 260, 46, 1.7); inner.position.set(0, 7.5, -4); hq.add(inner);

  // Traffic: cars, green and yellow autorickshaws, and one delivery robot on the plaza
  const movers = [];
  const wheel = new THREE.CylinderGeometry(.42, .42, .3, 14);
  const vehicle = (kind, z, dir, sp, off) => {
    const g = new THREE.Group(); scene.add(g); const p = { to: g };
    if (kind === 'auto') { box(2.7, .95, 1.5, std(0x1f7a4d, .5), 0, .35, 0, p); box(2.1, .95, 1.4, std(0x22252b, .4), -.1, 1.25, 0, p); box(2.4, .3, 1.55, std(0xf4c430, .55), -.1, 2.1, 0, p); }
    else { box(4.3, .85, 1.9, std(kind, .35, .2), 0, .4, 0, p); box(2.3, .75, 1.7, std(0x22252b, .2, .3), -.2, 1.2, 0, p); }
    const wx = kind === 'auto' ? .9 : 1.4;
    for (const x of [-wx, wx]) for (const y of [-.75, .75]) add(wheel, dark, x, .42, y, p).rotation.x = Math.PI / 2;
    g.position.z = z; if (dir < 0) g.rotation.y = Math.PI;
    movers.push([g, dir * sp, off]);
  };
  vehicle('auto', 45, 1, 6.5, 0); vehicle(0xf2f2f2, 45, 1, 9, 60); vehicle('auto', 45, 1, 6.5, 120); vehicle(0x35508a, 45, 1, 9, 165);
  vehicle('auto', 39, -1, 6, 20); vehicle(0xb33a3a, 39, -1, 8.5, 84); vehicle(0xd8d8dc, 39, -1, 8.5, 150);
  const bot = new THREE.Group(); scene.add(bot);
  box(2.4, 1, 1.7, rw, 0, .35, 0, { to: bot }); box(2.1, .8, 1.5, accent, 0, 1.35, 0, { to: bot }); box(.12, .3, 1.2, dark, 1.2, .7, 0, { to: bot });
  for (const x of [-.75, .75]) for (const y of [-.8, .8]) add(wheel, dark, x, .4, y, { to: bot }).rotation.x = Math.PI / 2;

  // Shadows are drawn once, so moving things carry a simple dark patch instead
  const patch = new THREE.MeshBasicMaterial({ color: 0x1c1a26, transparent: true, opacity: .3, depthWrite: false });
  [...movers.map(m => m[0]), bot].forEach(g => {
    g.traverse(o => { o.castShadow = false; });
    const s = new THREE.Mesh(new THREE.PlaneGeometry(g === bot ? 2.9 : 4.6, 2.5), patch); s.rotation.x = -Math.PI / 2; s.position.set(.3, .07, 0); g.add(s);
  });
  arms.forEach(([T]) => T.traverse(o => { o.castShadow = false; }));

  const from = new THREE.Vector3(6, 235, 60), mid = new THREE.Vector3(-58, 62, 92), end = new THREE.Vector3(-15, 6.2, 47), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), tgt = new THREE.Vector3();
  return {
    scene, cam,
    update({ w, h, k, t }) {
      const asp = w / h;
      cam.aspect = asp; cam.fov = asp < 1 ? 58 : 38; cam.updateProjectionMatrix();
      const e = k * k * (3 - 2 * k);
      v1.lerpVectors(from, mid, e); v2.lerpVectors(mid, end, e); cam.position.lerpVectors(v1, v2, e);
      if (asp < 1) { cam.position.x *= .8; cam.position.z += e * 26 * (1 - asp); cam.position.y += e * 5; }
      cam.position.x += Math.sin(t * .22) * .5 * e;
      tgt.set(asp < 1 ? -9 * e : 1 - e, e * (asp < 1 ? 7 : 12.5), -6); cam.lookAt(tgt);
      movers.forEach(([g, s, o]) => { const span = 220; g.position.x = ((s * t + o + 1e5 * span) % span) - span / 2; });
      const u = Math.sin(t * .16); bot.position.set(u * 24, .04, 14.5); bot.rotation.y = Math.cos(t * .16) > 0 ? 0 : Math.PI;
      arms.forEach(([T, a, f, p]) => { T.rotation.y = Math.sin(t * .5 + p) * 1.2; a.rotation.z = .45 + Math.sin(t * .7 + p) * .25; f.rotation.z = -1.7 + Math.sin(t * .9 + p) * .35; });
      wave.rotation.z = 2.6 + Math.sin(t * 3) * .22;
    },
  };
}
