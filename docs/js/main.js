// Runs the one-scroll flight: cover, Earth zoom, clouds, then the KArawBOT building.
import * as THREE from '../vendor/three.module.min.js';
import { makeSky, makeEarth, makeVeil, INSETS, BLR } from './space.js?v=4';
import { makeCity } from './city.js?v=4';
import { COVER } from './cover.js';

const $ = s => document.querySelector(s);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const mix = (a, b, k) => a + (b - a) * k;
const still = matchMedia('(prefers-reduced-motion: reduce)');
const journey = $('#journey'), canvas = $('#stage');

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
catch (e) { gate.open(); document.body.classList.add('flat'); throw e; }        // no 3D here: the still poster stays as the cover
renderer.autoClear = false;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false;                      // the building does not move, so its shadows are drawn once
renderer.shadowMap.type = THREE.PCFShadowMap;
const aniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());

const small = Math.min(innerWidth, innerHeight) < 600;
let done = 0, total = 0;
// Pictures are decoded off the main thread, so loading never freezes the page
const load = async (file, opt = {}, premultiply = false) => {
  total++;
  const url = new URL('../img/' + file, import.meta.url).href;
  let t;
  try {
    const blob = await (await fetch(url, { credentials: 'same-origin' })).blob();
    t = new THREE.Texture(await createImageBitmap(blob, { imageOrientation: 'flipY', premultiplyAlpha: premultiply ? 'premultiply' : 'none', colorSpaceConversion: 'none' }));
    t.flipY = false;
  } catch { t = await new THREE.TextureLoader().loadAsync(url); t.premultiplyAlpha = premultiply; }
  t.anisotropy = aniso; Object.assign(t, opt); t.needsUpdate = true;
  done++; $('#loadbar').style.transform = `scaleX(${done / total * .8})`;
  return t;
};

const tx = {};
const files = { day: 'earth-day.jpg', night: 'earth-night.jpg', relief: 'earth-relief-clouds.jpg', sky: 'milkyway.jpg' };
INSETS.forEach(([n]) => { files[n] = n + '.jpg'; });
const layerFiles = COVER.layers;
await Promise.all([
  ...Object.entries(files).map(async ([k, f]) => {
    tx[k] = await load(f, ['day', 'night', 'relief', 'sky'].includes(k) ? { wrapS: THREE.RepeatWrapping } : {});
  }),
  ...layerFiles.map(async l => { l.tex = await load(l.file, {}, true); }),
  document.fonts?.load('800 80px Saira').catch(() => {}),
]);

const sky = makeSky(tx.sky), earth = makeEarth(tx), veil = makeVeil();
let city = null, warming = true;
const skyCam = new THREE.PerspectiveCamera(62, 1, .1, 100);

// Poster layers are flat pictures in the poster's own frame, drawn behind and in front of the live Earth.
const flatCam = new THREE.OrthographicCamera(0, 1, 0, 1, -10, 10);
const layers = layerFiles.map(l => {
  const scene = new THREE.Scene();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: l.screen ? THREE.OneMinusSrcColorFactor : THREE.OneMinusSrcAlphaFactor,
    uniforms: { map: { value: l.tex }, a: { value: 1 }, soft: { value: 0 }, span: { value: l.box[3] / 2160 }, base: { value: l.box[1] / 2160 } },
    vertexShader: 'varying vec2 v;void main(){v=vec2(uv.x,1.-uv.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform sampler2D map;uniform float a,soft,span,base;varying vec2 v;void main(){gl_FragColor=texture2D(map,v)*a*(1.-soft*smoothstep(.93,1.,base+(1.-v.y)*span));}',
  }));
  scene.add(m);
  return { scene, m, front: l.front, box: l.box };
});

let W = 0, H = 0, PR = 1, F = null;
PR = Math.min(devicePixelRatio || 1, small ? 2 : 1.75);
const limit = () => { PR = Math.min(PR, Math.sqrt(3.2e6 / Math.max(1, canvas.clientWidth * canvas.clientHeight))); };  // very large screens
function size() {
  W = canvas.clientWidth; H = canvas.clientHeight; limit();
  renderer.setPixelRatio(PR); renderer.setSize(W, H, false);
  F = COVER.fit(W, H);
}
new ResizeObserver(size).observe(canvas);
size();

const cap = $('#where'), capName = $('#where b'), capAlt = $('#where span'), pin = $('#pin'), cover = $('#cover'), arrive = $('#arrive'), hint = $('#hint');
const PLACES = [[60, 'Earth'], [16, 'India'], [4.5, 'South India'], [.9, 'Karnataka'], [0, 'Bengaluru']];
const sunCover = new THREE.Vector3(...COVER.sun), sunDay = new THREE.Vector3(-.35, .45, .85), sun = new THREE.Vector3();
const endDist = 1 + earth.altFor(.05);
let spin = 0, last = performance.now(), T = 0, shown = '';
const op = (el, v) => { if (warming) return; el.style.opacity = v.toFixed(3); el.style.visibility = v < .01 ? 'hidden' : 'visible'; };

// ---- The flight. One scroll plays it from the cover to the building, then the page scrolls as usual. ----
const FLY = 3, BACK = 1.5;                                   // seconds down, seconds back up
let at = 0, goal = 0, from = 0, clock = 0, quietUntil = 0, lastWheel = 0;
const flying = () => at !== goal, onCover = () => at === 0 && goal === 0;
const skip = $('#skip');
function fly(to) {
  if (goal === to) return;
  goal = to; from = at; clock = 0;
  if (still.matches) land();
}
function land() { at = goal; quietUntil = performance.now() + 900; }
function settle(p) { at = goal = p; }
function advance(dt) {
  if (!flying()) return;
  clock += dt;
  const span = Math.abs(goal - from) * (goal ? FLY : BACK), k = clamp(clock / span);
  // Gentle start and stop, steady in between
  const e = k < .12 ? k * k / .2112 : k > .88 ? 1 - (1 - k) * (1 - k) / .2112 : (k - .06) / .88;
  at = mix(from, goal, e);
  if (k >= 1) land();
}
const held = () => document.body.classList.contains('live') && (at !== 1 || goal !== 1);
const home = () => scrollTo({ top: 0, behavior: 'instant' });

addEventListener('wheel', e => {
  if (e.ctrlKey || !e.deltaY) return;                         // pinch zoom and sideways scrolling stay native
  const now = performance.now(), fresh = now - lastWheel > 220; lastWheel = now;
  if (held()) { e.preventDefault(); if (onCover() && e.deltaY > 0) fly(1); return; }
  if (scrollY <= 1) {
    if (now < quietUntil && !fresh) { e.preventDefault(); quietUntil = Math.min(now + 220, quietUntil + 60); return; }  // leftover spin from the scroll that started the flight
    if (e.deltaY < 0 && fresh && document.body.classList.contains('live')) { e.preventDefault(); fly(0); }
  }
}, { passive: false });

let ty = null, tTop = false;
addEventListener('touchstart', e => { ty = e.touches.length === 1 ? e.touches[0].clientY : null; tTop = scrollY <= 1 && !held(); }, { passive: true });
addEventListener('touchmove', e => {
  if (ty === null || e.touches.length > 1) return;
  const d = ty - e.touches[0].clientY;
  if (held()) { if (e.cancelable) e.preventDefault(); if (onCover() && d > 8) { fly(1); ty = null; } return; }
  if (tTop && d < -40 && scrollY <= 1 && document.body.classList.contains('live')) { if (e.cancelable) e.preventDefault(); fly(0); ty = null; }
}, { passive: false });

addEventListener('keydown', e => {
  if (e.target.matches('input,textarea,select,#lab') || e.altKey || e.ctrlKey || e.metaKey) return;
  const press = e.target.matches('a,button,summary') && (e.key === ' ' || e.key === 'Enter');
  if (press) return;
  const down = ['ArrowDown', 'PageDown', ' '].includes(e.key) && !e.shiftKey, up = ['ArrowUp', 'PageUp'].includes(e.key);
  if (held() && (down || up)) { e.preventDefault(); if (onCover() && down) fly(1); }
  else if (held() && e.key === 'Escape' && goal === 1) { at = 1; land(); }
  else if (!held() && up && scrollY <= 1) { e.preventDefault(); fly(0); }
});

addEventListener('scroll', () => {
  if (!held() || scrollY < 1) return;
  if (scrollY > H * .5) settle(1);                            // a jump further down: a link, Tab, or find in page
  else { home(); if (onCover()) fly(1); }                     // the scrollbar was dragged
}, { passive: true });

document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]'); if (!a) return;
  if (a.hash === '#home') { e.preventDefault(); settle(0); home(); } else settle(1);
}, true);
$('#fly').addEventListener('click', () => fly(1));
skip.addEventListener('click', () => { at = 1; goal = 1; land(); });

function frame(now) {
  requestAnimationFrame(frame);
  if (document.hidden || journey.getBoundingClientRect().bottom < 0) { last = now; return; }
  advance(Math.min(.067, (now - last) / 1000));
  render(now, at * .95);
  const showSkip = flying() && goal === 1; if (skip.hidden === showSkip) skip.hidden = !showSkip;
}
function render(now, p) {
  const dt = Math.min(.1, (now - last) / 1000); last = now;
  if (!still.matches) T += dt;
  if (p < .03 && !still.matches) spin += dt * 2.4;          // one turn in 150 seconds

  const veilUp = ss(.61, .68, p), veilDn = 1 - ss(.69, .765, p), cut = .685;
  renderer.clear();
  if (p < cut) {
    const c = ss(.03, .26, p);
    const lon0 = COVER.lon - spin, d = ((lon0 - BLR.lon + 540) % 360 + 360) % 360 - 180;
    const lon = BLR.lon + d * (1 - c), lat = mix(COVER.lat, BLR.lat, c);
    const d0 = earth.distFor(F.r, H), z = clamp((p - .05) / .60), zz = z * z * (1.6 - .6 * z);
    const dist = 1 + Math.exp(mix(Math.log(d0 - 1), Math.log(endDist - 1), zz));
    const cx = mix(F.x, W / 2, c), cy = mix(F.y, H / 2, c);
    const grow = earth.radiusFor(dist, H) / F.r;
    const day = ss(.10, .34, p), ground = (dist - 1) / earth.altFor(1);

    skyCam.fov = 62; skyCam.aspect = W / H; skyCam.updateProjectionMatrix();
    sky.group.rotation.set(.12, 3 + T * .0045 + p * .5, .55, 'ZXY');
    // The sky plate covers the screen with room to drift, and swells gently on the way down
    const fit = Math.max(W / H / (16 / 9), 1), breathe = .90 - .10 * ss(0, .3, p);
    sky.u.scl.value.set(W / H / (16 / 9) / fit, 1 / fit * .5625).multiplyScalar(breathe);
    sky.u.off.value.set(Math.sin(T * .035) * .035 + (W < H ? -.12 : 0), Math.cos(T * .028) * .018);
    sky.u.rot.value = Math.sin(T * .02) * .012;
    sky.update(T, 1 - ss(.2, .4, p) * .6, PR);
    renderer.render(sky.scene, skyCam);

    const fade = 1 - ss(1.35, 3.1, grow);
    flatCam.right = W; flatCam.bottom = H; flatCam.top = 0; flatCam.updateProjectionMatrix();
    const draw = front => layers.forEach(l => {
      if (l.front !== front || fade < .01) return;
      // Scale the poster frame about Earth's centre, so the hand rushes past as the globe grows
      const s = F.s * grow, b = l.box, X = cx + (b[0] + b[2] / 2 - COVER.earth.x) * s, Y = cy + (b[1] + b[3] / 2 - COVER.earth.y) * s;
      l.m.position.set(X, Y, 0); l.m.scale.set(b[2] * s, b[3] * s, 1); l.m.material.uniforms.a.value = fade; l.m.material.uniforms.soft.value = F.soft ? 1 : 0;
      renderer.render(l.scene, flatCam);
    });
    draw(false);
    renderer.clearDepth();
    sun.copy(sunCover).normalize().lerp(sunDay.clone().normalize(), day);
    earth.update({ w: W, h: H, cx, cy, dist, lon, lat, tilt: COVER.tilt * (1 - c), sun, t: T, daylight: day, clouds: 1 - ss(34, 12, ground), dim: 1, orbitK: 1 - ss(.10, .2, p) });
    renderer.render(earth.scene, earth.cam);
    draw(true);

    const name = PLACES.find(x => ground >= x[0])[1];
    if (!warming && name !== shown) { shown = name; capName.textContent = name; }
    const km = (dist - 1) * 6371;
    if (!warming) capAlt.textContent = 'Altitude ' + (km > 100 ? Math.round(km / 10) * 10 : km.toFixed(1)).toLocaleString('en-IN') + ' km';
    op(cap, ss(.12, .18, p) * (1 - ss(.62, .66, p)));
    op(pin, ss(.26, .32, p) * (1 - ss(.62, .66, p)));
  } else { op(cap, 0); op(pin, 0); }

  if (p >= cut) {
    city.update({ w: W, h: H, k: clamp((p - cut) / .25), t: T });
    renderer.render(city.scene, city.cam);
  }
  const v = p < cut ? veilUp : veilDn;
  if (v > .001) {
    veil.u.a.value = v; veil.u.t.value = T; veil.u.asp.value = W / H; veil.u.z.value = p < cut ? mix(1.5, .8, veilUp) : mix(.8, .5, 1 - veilDn);
    renderer.render(veil.scene, flatCam);
  }
  const cv = 1 - ss(.02, .09, p); op(cover, cv); op(hint, cv);
  op(arrive, ss(.84, .92, p));
  if (!warming) document.body.classList.toggle('day', p > .645);
}
// ---- Get everything ready behind the still poster, one small step at a time, so the first flight is smooth. ----
const pipe = new MessageChannel(), queue = [];
pipe.port1.onmessage = () => queue.shift()?.();
const breath = () => new Promise(r => { queue.push(r); pipe.port2.postMessage(0); });
const mark = n => performance.mark('site-' + n);
mark('loaded');
const bar = k => { $('#loadbar').style.transform = `scaleX(${.8 + .2 * k})`; };
for (const t of [...Object.values(tx), ...layerFiles.map(l => l.tex)]) { renderer.initTexture(t); await breath(); }
bar(.3); mark('uploaded');
city = makeCity(aniso);
await breath();
city.update({ w: W, h: H, k: 1, t: 0 });
await Promise.all([[sky.scene, skyCam], [earth.scene, earth.cam], [veil.scene, flatCam], [city.scene, city.cam], ...layers.map(l => [l.scene, flatCam])].map(a => renderer.compileAsync(...a)));
bar(.6); mark('compiled');
renderer.shadowMap.needsUpdate = true;
const gl = renderer.getContext(), px = new Uint8Array(4);
for (const p of [.95, .8, .72, .67, .62, .5, .35, .2, 0]) {   // draw each part of the flight once; the last one is the cover
  render(performance.now(), p);
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);   // wait until the graphics card has really finished
  await breath();
}
mark('drawn');
// Time the heaviest moments on this computer, and soften the picture until each frame fits in a 60th of a second
const cost = p => { const t = performance.now(); render(t, p); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - t; };
const began = performance.now();
for (let i = 0; i < 5; i++) {
  if (performance.now() - began > 900) { PR = Math.min(PR, .75); renderer.setPixelRatio(PR); break; }   // very slow graphics: stop measuring
  let worst = 0;
  for (const p of [0, .3, .64, .72, .95]) { cost(p); worst = Math.max(worst, Math.min(cost(p), cost(p))); await breath(); }
  if (worst < 12.5 || PR <= .75) break;
  PR = Math.max(.75, PR * Math.max(.7, Math.sqrt(12 / worst))); renderer.setPixelRatio(PR);
}
render(performance.now(), 0);
bar(1); mark('ready');
warming = false;

if (scrollY > 1 || (location.hash && location.hash !== '#home')) settle(1);
last = performance.now();
render(last, at * .95);
document.body.classList.add('live');
const early = gate.want;
gate.open();
requestAnimationFrame(frame);
if (early && at === 0) setTimeout(() => { if (onCover()) fly(1); }, 350);   // the scroll made while loading
window.__stage = { settle, fly, get at() { return at; } };
