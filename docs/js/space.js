// Milky Way sky and the Earth that zooms from orbit down to Bengaluru.
import * as THREE from '../vendor/three.module.min.js';

export const BLR = { lat: 12.9716, lon: 77.5946 };
const RAD = Math.PI / 180;

// Shared GLSL noise
const NOISE = `
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.53,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}`;

// Soft cloud-like noise in a small repeating picture. Reading it is far cheaper than computing noise for every pixel.
function noiseTexture(n = 256) {
  let s = 5; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const out = new Uint8Array(n * n * 4);
  for (let ch = 0; ch < 4; ch++) {
    const f = new Float32Array(n * n); let amp = .55;
    for (let g = 4; g <= 64; g *= 2, amp *= .52) {
      const v = Float32Array.from({ length: g * g }, rnd), k = g / n, sm = t => t * t * (3 - 2 * t);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const X = x * k, Y = y * k, i = X | 0, j = Y | 0, a = sm(X - i), b = sm(Y - j), i1 = (i + 1) % g, j1 = (j + 1) % g;
        f[y * n + x] += amp * ((v[j * g + i] * (1 - a) + v[j * g + i1] * a) * (1 - b) + (v[j1 * g + i] * (1 - a) + v[j1 * g + i1] * a) * b);
      }
    }
    for (let i = 0; i < n * n; i++) out[i * 4 + ch] = Math.min(255, f[i] * 235);
  }
  const t = new THREE.DataTexture(out, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}
const noise = { value: noiseTexture() };

export function makeSky(tex) {
  const scene = new THREE.Scene();
  const group = new THREE.Group();
  scene.add(group);

  // The poster's own Milky Way fills the screen; slow noise bends it and moves light through the gas.
  const u = { map: { value: tex }, noise, t: { value: 0 }, dim: { value: 1 }, scl: { value: new THREE.Vector2(1, 1) }, off: { value: new THREE.Vector2() }, rot: { value: 0 } };
  const back = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    depthWrite: false, depthTest: false, uniforms: u,
    vertexShader: `varying vec2 q;void main(){q=position.xy;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `uniform sampler2D map,noise;uniform float t,dim,rot;uniform vec2 scl,off;varying vec2 q;
      void main(){
        vec2 p=q*scl;p=mat2(cos(rot),sin(rot),-sin(rot),cos(rot))*p;
        vec2 uv=(p+off)*vec2(.5,.8889)+.5;
        vec2 w=texture2D(noise,p*.42+vec2(t*.0035,-t*.0025)).rg-.5;
        vec3 c=texture2D(map,uv+w*.016).rgb;
        float l=dot(c,vec3(.33));
        float wave=.5*(texture2D(noise,p*.36+vec2(t*.008,-t*.005)).b+texture2D(noise,p*.55-vec2(t*.006,t*.007)).a);
        c*=.70+.62*wave;
        c+=l*l*vec3(.30,.13,.34)*smoothstep(.45,.75,wave);
        gl_FragColor=vec4(c*dim,1.);
      }`,
  }));
  back.frustumCulled = false; back.renderOrder = -1;
  scene.add(back);

  // Bright foreground stars, each with its own twinkle
  const N = 1500, pos = new Float32Array(N * 3), a = new Float32Array(N * 3), col = new Float32Array(N * 3);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < N; i++) {
    const near = rnd() < .55;
    const y = near ? (rnd() + rnd() + rnd() - 1.5) * .36 : rnd() * 2 - 1;
    const th = rnd() * Math.PI * 2, r = Math.sqrt(Math.max(0, 1 - y * y));
    pos.set([Math.cos(th) * r * 45, y * 45, Math.sin(th) * r * 45], i * 3);
    a.set([1 + Math.pow(rnd(), 9) * 5.5, rnd() * 6.28, .5 + rnd() * 2.2], i * 3);
    const k = rnd();
    col.set(k < .2 ? [1, .8, .62] : k < .6 ? [1, .97, .93] : [.72, .84, 1], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('a', new THREE.BufferAttribute(a, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const stars = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { t: u.t, dim: u.dim, px: { value: 1 } },
    vertexShader: `attribute vec3 a,color;uniform float t,px;varying vec3 c;varying float s;
      void main(){float tw=.62+.38*sin(t*a.z+a.y)*sin(t*a.z*.37+a.y*3.);c=color*tw;s=a.x;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=a.x*2.4*px;}`,
    fragmentShader: `uniform float dim;varying vec3 c;varying float s;void main(){vec2 q=gl_PointCoord-.5;float d=length(q);
      float f=exp(-d*d*38.);if(s>3.2)f+=.45*exp(-abs(q.x)*46.-abs(q.y)*7.)+.45*exp(-abs(q.y)*46.-abs(q.x)*7.);
      gl_FragColor=vec4(c*f*dim*smoothstep(.5,.35,d),1.);}`,
  }));
  group.add(stars);

  // An occasional shooting star
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
  sg.setAttribute('color', new THREE.BufferAttribute(new Float32Array([1, 1, 1, 0, 0, 0]), 3));
  const streak = new THREE.Line(sg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthTest: false }));
  streak.frustumCulled = false;
  scene.add(streak);

  return {
    scene, group, u,
    update(t, dim, px) {
      u.t.value = t;
      u.dim.value = dim;
      stars.material.uniforms.px.value = px;
      const cyc = 11, k = (t % cyc) / .9, n = Math.floor(t / cyc);
      streak.visible = k < 1 && t > cyc;
      if (streak.visible) {
        const x0 = -14 + ((n * 7.3) % 20), y0 = 9 - ((n * 3.1) % 5), p = streak.geometry.attributes.position;
        p.setXYZ(0, x0 + k * 13, y0 - k * 5, -40);
        p.setXYZ(1, x0 + k * 13 - 3.4, y0 - k * 5 + 1.3, -40);
        p.needsUpdate = true;
        streak.material.opacity = Math.sin(k * Math.PI) * dim;
      }
    },
  };
}

// Satellite insets: half-size in degrees, each centred on Bengaluru. Every level hands over to a sharper one.
export const INSETS = [['india', 12], ['south', 3], ['region', .7], ['city', .17], ['centre', .05]];

export function makeEarth(tx) {
  const scene = new THREE.Scene();
  const b = new THREE.Vector3(Math.cos(BLR.lat * RAD) * Math.cos(BLR.lon * RAD), Math.sin(BLR.lat * RAD), -Math.cos(BLR.lat * RAD) * Math.sin(BLR.lon * RAD));
  const u = {
    day: { value: tx.day }, night: { value: tx.night }, relief: { value: tx.relief },
    sun: { value: new THREE.Vector3(1, 0, 0) }, cam: { value: new THREE.Vector3(0, 0, 3) },
    t: { value: 0 }, daylight: { value: 0 }, clouds: { value: 1 }, dim: { value: 1 },
  };
  INSETS.forEach(([n], i) => { u['i' + i] = { value: tx[n] }; u['r' + i] = { value: 0 }; });
  const half = INSETS.map(x => x[1]);
  const inset = i => `{vec2 q=ll/${half[i].toFixed(3)};float e=max(abs(q.x),abs(q.y));
    float w=(1.-smoothstep(.62,.97,e))*r${i};if(w>0.&&front>.5){vec3 s=texture2D(i${i},q*.5+.5).rgb;c=mix(c,toL(s)*${i ? '1.0' : '1.08'},w);water*=1.-w;}}`;
  const mat = new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: `varying vec2 vUv;varying vec3 vL,vW;void main(){vUv=uv;vL=position;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `precision highp float;varying vec2 vUv;varying vec3 vL,vW;
      uniform sampler2D day,night,relief,i0,i1,i2,i3,i4;uniform float r0,r1,r2,r3,r4,t,daylight,clouds,dim;uniform vec3 sun,cam;
      const vec3 B=vec3(${b.x.toFixed(7)},${b.y.toFixed(7)},${b.z.toFixed(7)});
      vec3 toL(vec3 c){return pow(c,vec3(2.2));}
      void main(){
        vec3 l=normalize(vL),n=normalize(vW),v=normalize(cam-vW);
        // Degrees east and north of Bengaluru
        float lon=degrees(atan(l.x*B.z-l.z*B.x,l.x*B.x+l.z*B.z));
        vec2 ll=vec2(lon,degrees(asin(clamp(l.y,-1.,1.)))-${BLR.lat.toFixed(4)});
        float front=step(0.,dot(l,B));
        vec3 rel=texture2D(relief,vUv).rgb;
        vec3 c=toL(texture2D(day,vUv).rgb);
        float water=1.-smoothstep(.2,.6,rel.g);
        c=mix(c,c*vec3(.34,.46,.62),water);
        ${INSETS.map((_, i) => inset(i)).join('\n')}
        float hx=texture2D(relief,vUv+vec2(.0006,0.)).r-rel.r,hy=texture2D(relief,vUv+vec2(0.,.0012)).r-rel.r;
        float nl=dot(n,sun)-(hx+hy)*1.4*(1.-daylight);
        float lit=mix(smoothstep(-.12,.55,nl),1.,daylight);
        vec2 cu=vUv+vec2(t*.0004,0.);
        float cl=smoothstep(.12,.85,texture2D(relief,cu).b)*clouds;
        float sh=smoothstep(.12,.85,texture2D(relief,cu+vec2(.0016,.0012)).b)*clouds;
        vec3 col=c*(mix(1.5,1.9,daylight)*lit+.012)*(1.-.45*sh);
        vec3 hv=normalize(sun+v);
        col+=water*lit*(1.-daylight)*vec3(1.,.86,.66)*pow(max(dot(n,hv),0.),70.)*.75;
        col=mix(col,vec3(1.)*(1.25*lit+.015),cl*.92);
        vec3 lights=toL(texture2D(night,vUv).rgb);
        col+=lights*vec3(1.,.72,.42)*5.5*(1.-smoothstep(-.10,.34,nl))*(1.-daylight)*(1.-cl*.7);
        float f=pow(1.-max(dot(n,v),0.),3.2);
        col+=vec3(.16,.42,1.)*f*(.12+.85*lit)*(1.-daylight*.75);
        col=col/(1.+col*.32)*1.12;
        gl_FragColor=vec4(pow(col,vec3(1./2.2))*dim,1.);
      }`,
  });
  const globe = new THREE.Mesh(new THREE.SphereGeometry(1, 192, 128), mat);
  scene.add(globe);

  const air = new THREE.Mesh(new THREE.SphereGeometry(1.16, 96, 64), new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { sun: u.sun, cam: u.cam, k: { value: 1 } },
    vertexShader: `varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `uniform vec3 sun,cam;uniform float k;varying vec3 vW;void main(){
      vec3 d=normalize(vW-cam);float tca=-dot(cam,d);vec3 p=cam+d*tca;float h=length(p)-1.;
      float a=exp(-max(h,0.)*26.)*smoothstep(.155,.05,h);float s=smoothstep(-.45,.75,dot(normalize(p),sun));
      gl_FragColor=vec4(mix(vec3(.10,.28,.95),vec3(.42,.72,1.),a)*a*(.10+1.05*s)*k,1.);}`,
  }));
  scene.add(air);

  // The Moon runs along a thin golden orbit, as in the poster
  const orbit = new THREE.Group(); scene.add(orbit);
  const nrm = new THREE.Vector3(.268, .912, .310).normalize(), ax = new THREE.Vector3(1, 0, 0).cross(nrm).normalize(), ay = nrm.clone().cross(ax);
  const on = (a, r = 1.484) => new THREE.Vector3().addScaledVector(ax, Math.cos(a) * r).addScaledVector(ay, Math.sin(a) * r);
  class Ring extends THREE.Curve { getPoint(t, v = new THREE.Vector3()) { return v.copy(on(t * Math.PI * 2)); } }
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffb574, transparent: true, toneMapped: false });
  orbit.add(new THREE.Mesh(new THREE.TubeGeometry(new Ring(), 220, .0055, 6, true), ringMat));
  const moonMat = new THREE.ShaderMaterial({
    transparent: true, uniforms: { sun: u.sun, k: { value: 1 } },
    vertexShader: `varying vec3 n,p;void main(){n=mat3(modelMatrix)*normal;p=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform vec3 sun;uniform float k;varying vec3 n,p;${NOISE}void main(){float m=.55+.45*fbm(p*3.2)+.25*(fbm(p*9.)-.5);
      float l=smoothstep(-.1,.9,dot(normalize(n),sun));gl_FragColor=vec4(vec3(.86,.84,.82)*m*(l*1.15+.05),k);}`,
  });
  const moon = new THREE.Mesh(new THREE.SphereGeometry(.098, 40, 28), moonMat); orbit.add(moon);
  orbit.children.forEach(o => { o.renderOrder = 2; });                    // drawn over the glow of the atmosphere

  const cam = new THREE.PerspectiveCamera(35, 1, .0001, 60);
  const tanH = Math.tan(17.5 * RAD);
  const e = new THREE.Euler(0, 0, 0, 'XYZ');

  return {
    scene, cam, uniforms: u,
    // Distance that gives the globe a radius of r pixels in a view h pixels high
    distFor: (r, h) => Math.sqrt(1 + Math.pow(h / 2 / tanH / r, 2)),
    radiusFor: (d, h) => h / 2 / tanH / Math.sqrt(d * d - 1),
    // Altitude at which `deg` degrees of ground fill the view height
    altFor: deg => deg * RAD / 2 / tanH,
    update({ w, h, cx, cy, dist, lon, lat, tilt = 0, sun, t, daylight, clouds, dim, orbitK = 1 }) {
      orbit.visible = orbitK > .01; ringMat.opacity = moonMat.uniforms.k.value = orbitK; moon.position.copy(on(2.2 - t * .06));
      cam.aspect = w / h;
      cam.near = Math.max((dist - 1) * .3, .00005);
      cam.far = dist + 2.5;
      cam.updateProjectionMatrix();
      // Lens shift: moves the globe on screen without stretching it
      cam.projectionMatrix.elements[8] = -(cx / w * 2 - 1);
      cam.projectionMatrix.elements[9] = (cy / h * 2 - 1);
      cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      cam.position.set(0, 0, dist);
      cam.updateMatrixWorld();
      e.set(lat * RAD, -(lon + 90) * RAD, 0);
      globe.rotation.copy(e);
      globe.rotation.order = 'XYZ';
      if (tilt) globe.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), tilt));
      u.cam.value.copy(cam.position);
      u.sun.value.copy(sun).normalize();
      u.t.value = t; u.daylight.value = daylight; u.clouds.value = clouds; u.dim.value = dim;
      air.material.uniforms.k.value = dim * (.62 - daylight * .2);
      const ground = 2 * (dist - 1) * tanH / RAD; // degrees visible
      half.forEach((hf, i) => { u['r' + i].value = THREE.MathUtils.smoothstep(-Math.log2(ground / hf), -2.6, -1.1); });
    },
  };
}

// Full-screen cloud veil that hides the cut from satellite view to street level
export function makeVeil() {
  const m = new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false,
    uniforms: { noise, a: { value: 0 }, t: { value: 0 }, z: { value: 1 }, asp: { value: 1 } },
    vertexShader: `varying vec2 q;void main(){q=position.xy;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `uniform sampler2D noise;uniform float a,t,z,asp;varying vec2 q;
      void main(){vec2 p=q*vec2(asp,1.);float f=texture2D(noise,p*z*.27+vec2(t*.012,0.)).r*.65+texture2D(noise,p*z*.62+vec2(.4,t*.014)).g*.45;
      float d=smoothstep(1.02-a*1.25,1.25-a*1.25+.12,f+.12);
      vec3 c=mix(vec3(.87,.85,.90),vec3(1.,.975,.96),smoothstep(.35,.8,f));gl_FragColor=vec4(c,clamp(d,0.,1.)*smoothstep(0.,.06,a));}`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m);
  mesh.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(mesh);
  return { scene, u: m.uniforms };
}
