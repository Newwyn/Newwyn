/* Cảnh biển 3D và khối Rubik. Phần này chỉ vẽ và nhận thao tác kéo, luật chơi nằm ở app.js. */
(function () {
  const C = window.Cube;
  const STICKER = { U: '#ffd000', D: '#f4fbff', F: '#0fae4b', B: '#1458e0', R: '#ff7a00', L: '#e3122d' };
  const HIDDEN = '#2b4552';

  const NEUTRAL = `vec3 CustomToneMapping( vec3 color ) {
    const float s = 0.76; color *= toneMappingExposure;
    float x = min( color.r, min( color.g, color.b ) );
    color -= x < 0.08 ? x - 6.25 * x * x : 0.04;
    float peak = max( color.r, max( color.g, color.b ) );
    if ( peak < s ) return color;
    float d = 1. - s, np = 1. - d * d / ( peak + d - s );
    color *= np / peak;
    return mix( color, vec3( np ), 1. - 1. / ( 0.15 * ( peak - np ) + 1. ) );
  }`;

  const NOISE = `
    float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
    float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
      return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
    float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}`;

  const PALETTES = {
    day: { top: '#0a58bd', mid: '#3b9fe8', hor: '#bdebf5', sun: '#fff1cf', cl: '#ffffff', cd: '#7fb4da', deep: '#075a9c', shallow: '#12c4bd',
      fog: '#b5e2f0', dir: [.5, .5, -.72], key: 2.7, amb: 1, keyColor: '#fff4e0', stars: 0, cloud: .5, foam: 1, rough: 1, sunSize: 1 },
    sunset: { top: '#2a2f7d', mid: '#c9558a', hor: '#ffb35c', sun: '#ffcf87', cl: '#ffc39a', cd: '#8a4a86', deep: '#2b2f78', shallow: '#c5608a',
      fog: '#f0a06f', dir: [.36, .1, -.93], key: 2.4, amb: .85, keyColor: '#ffd2a0', stars: .25, cloud: .52, foam: .8, rough: .9, sunSize: 2.2 },
    night: { top: '#040a22', mid: '#0b2752', hor: '#2d6d92', sun: '#cfe4ff', cl: '#4a6f98', cd: '#0d2342', deep: '#041a35', shallow: '#0b5a72',
      fog: '#1f5073', dir: [-.42, .4, -.8], key: 2.3, amb: .7, keyColor: '#d5e6ff', stars: 1, cloud: .46, foam: .5, rough: .8, sunSize: 1.6 },
    storm: { top: '#16242e', mid: '#3a5260', hor: '#8aa5a8', sun: '#b9cdd0', cl: '#7e959c', cd: '#1b2a33', deep: '#0d2f3b', shallow: '#2f7476',
      fog: '#6d8a90', dir: [.3, .5, -.8], key: 2.3, amb: .8, keyColor: '#dfeef0', stars: 0, cloud: .74, foam: 1.6, rough: 2.3, sunSize: 0 },
    kraken: { top: '#020d10', mid: '#0a3b3a', hor: '#4fae82', sun: '#b6ffd0', cl: '#2f7a63', cd: '#03161a', deep: '#02191d', shallow: '#0d5e50',
      fog: '#256b57', dir: [.05, .22, -.97], key: 2.3, amb: .65, keyColor: '#d9ffe8', stars: .1, cloud: .7, foam: 1.3, rough: 2, sunSize: 2.6 }
  };

  let T, R, scene, cam, cube, pivot, sun, fill, amb, sky, water, mirror, mirrorCam, env, pmrem, envScene, envRT;
  let W = 1, H = 1, ratio = 1, still = false, time = 0, last = 0, cb = {};
  const cubies = [], stickers = [], mats = {}, U = { time: { value: 0 } }, props = {}, movers = [], beings = {};
  const area = { x: 0, y: 0, w: 1, h: 1 }, eye = { d: 16, x: 0, y: 0, ready: false };
  const look = { q: null, to: null, tilt: null, rot: C.Y[0], hold: false };
  const fx = { tide: 0, tideTo: 0, vis: 1, visTo: 1, beam: null, storm: 0, stormTo: 0, kraken: 0, krakenTo: 0, flash: 0, kick: 0, nextBolt: 4, shake: 0, blur: 0 };
  let anim = null, drag = null, arrow = null, pal = null, palTo = null, palK = 1, envDirty = 0;

  /* ---------- Nhiễu dùng cho địa hình và mặt nước ---------- */
  function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const hash3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
  function noise3(x, y, z) {
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = t => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j), w = f(z - k), m = (a, b, t) => a + (b - a) * t;
    const e = (a, b, c) => hash3(i + a, j + b, k + c);
    return m(m(m(e(0, 0, 0), e(1, 0, 0), u), m(e(0, 1, 0), e(1, 1, 0), u), v), m(m(e(0, 0, 1), e(1, 0, 1), u), m(e(0, 1, 1), e(1, 1, 1), u), v), w);
  }
  function waveNormals(n = 256) {
    const rnd = mulberry(5), h = new Float32Array(n * n);
    for (const [per, amp] of [[4, 1], [8, .62], [16, .36], [32, .2], [64, .1]]) {
      const g = Array.from({ length: per * per }, () => { const a = rnd() * 6.283; return [Math.cos(a), Math.sin(a)]; });
      const dot = (i, j, x, y) => { const v = g[((j % per) * per) + (i % per)]; return v[0] * x + v[1] * y; };
      const f = t => t * t * t * (t * (t * 6 - 15) + 10);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const px = x / n * per, py = y / n * per, i = px | 0, j = py | 0, fx = px - i, fy = py - j, u = f(fx), v = f(fy);
        const a = dot(i, j, fx, fy), b = dot(i + 1, j, fx - 1, fy), c = dot(i, j + 1, fx, fy - 1), d = dot(i + 1, j + 1, fx - 1, fy - 1);
        h[y * n + x] += amp * (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v);
      }
    }
    const px = new Uint8Array(n * n * 4), at = (x, y) => h[((y + n) % n) * n + (x + n) % n];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * 9, dy = (at(x, y + 1) - at(x, y - 1)) * 9, l = Math.hypot(dx, dy, 1), o = (y * n + x) * 4;
      px[o] = (-dx / l * .5 + .5) * 255; px[o + 1] = (-dy / l * .5 + .5) * 255; px[o + 2] = (1 / l * .5 + .5) * 255; px[o + 3] = (at(x, y) * .5 + .5) * 255;
    }
    const t = new T.DataTexture(px, n, n);
    t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter;
    t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
    return t;
  }

  /* ---------- Hình khối ---------- */
  function roundBox(w, r, seg = 4) {
    seg = seg * 2 + 1;
    const g = new T.BoxGeometry(1, 1, 1, seg, seg, seg).toNonIndexed(), p = g.attributes.position, nn = g.attributes.normal, v = new T.Vector3(), n = new T.Vector3();
    const half = w / 2 - r, hs = .5 / seg;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); n.copy(v);
      n.set(n.x - Math.sign(n.x) * hs, n.y - Math.sign(n.y) * hs, n.z - Math.sign(n.z) * hs).normalize();
      p.setXYZ(i, half * Math.sign(v.x) + n.x * r, half * Math.sign(v.y) + n.y * r, half * Math.sign(v.z) + n.z * r);
      nn.setXYZ(i, n.x, n.y, n.z);
    }
    return g;
  }
  function tile(w, r, depth) {
    const s = new T.Shape(), h = w / 2;
    s.moveTo(-h + r, -h); s.lineTo(h - r, -h); s.quadraticCurveTo(h, -h, h, -h + r); s.lineTo(h, h - r); s.quadraticCurveTo(h, h, h - r, h);
    s.lineTo(-h + r, h); s.quadraticCurveTo(-h, h, -h, h - r); s.lineTo(-h, -h + r); s.quadraticCurveTo(-h, -h, -h + r, -h);
    return new T.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: .018, bevelSize: .022, bevelSegments: 3, curveSegments: 6 });
  }
  function tint(g, fn) {
    g = g.index ? g.toNonIndexed() : g;
    g.computeVertexNormals();
    const p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3), col = new T.Color();
    for (let i = 0; i < p.count; i += 3) {
      const mx = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, my = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, mz = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
      col.set(typeof fn === 'string' ? fn : fn(mx, my, mz, n.getY(i)));
      for (let k = 0; k < 3; k++) col.toArray(c, (i + k) * 3);
    }
    g.setAttribute('color', new T.BufferAttribute(c, 3));
    g.deleteAttribute('uv');
    return g;
  }
  function merge(list) {
    const g = new T.BufferGeometry();
    for (const [name, size] of [['position', 3], ['normal', 3], ['color', 3]]) {
      const arr = new Float32Array(list.reduce((s, x) => s + x.attributes[name].array.length, 0));
      let o = 0;
      for (const x of list) { arr.set(x.attributes[name].array, o); o += x.attributes[name].array.length; }
      g.setAttribute(name, new T.BufferAttribute(arr, size));
    }
    return g;
  }
  const put = (g, x, y, z, ry = 0, s = 1) => g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), ry), new T.Vector3(s, s, s)));

  // Núi đá vôi kiểu vịnh Hạ Long: vách dựng đứng, chân bị sóng khoét, đỉnh phủ cây.
  function karst(r, h, seed) {
    const pts = [], N = 22;
    for (let i = 0; i <= N; i++) {
      const t = i / N, wall = t < .05 ? 1.02 : t < .12 ? .9 : 1 - .34 * t * t;
      pts.push(new T.Vector2(Math.max(.001, r * wall * Math.pow(Math.max(0, 1 - Math.pow(t, 5)), .55)), t * h - .3));
    }
    const g = new T.LatheGeometry(pts, 30).toNonIndexed(), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x);
      const k = .68 + .62 * noise3(Math.cos(a) * 1.7 + seed, y / h * 2.2, Math.sin(a) * 1.7 + seed) + .16 * noise3(Math.cos(a) * 6 + seed, y / h * 7, Math.sin(a) * 6);
      p.setXYZ(i, x * k, y * (.86 + .3 * noise3(Math.cos(a) * 1.3 + seed * 2, 0, Math.sin(a) * 1.3)), z * k);
    }
    return tint(g, (x, y, z, ny) => {
      const m = noise3(x * .9 + seed, y * .7, z * .9);
      if (y < h * .05) return '#5c6a62';
      if (ny > .42 || m > .56 - y / h * .22) return m > .55 ? '#3f8f4a' : m > .4 ? '#2f7a43' : '#5aa850';
      return m > .4 ? '#b9b7a2' : '#94978a';
    });
  }
  function cluster(list, x, z) {
    const g = new T.Mesh(merge(list.map(([r, h, dx, dz], i) => put(karst(r, h, i * 3.7 + x), dx, 0, dz))), props.land);
    place(g, x, 0, z);
    for (const [r, , dx, dz] of list) foam(g, r * 1.32, dx, dz);
    return g;
  }
  function foam(parent, r, x, z) {
    const m = new T.Mesh(props.ring, props.foam);
    m.position.set(x, .12, z); m.scale.setScalar(r); m.renderOrder = 2;
    parent.add(m);
  }
  function place(o, x, y, z) { o.position.set(x, y, z); o.userData.x = x; (props.placed ||= []).push(o); scene.add(o); return o; }

  function palm(h, lean) {
    const out = [], c = new T.QuadraticBezierCurve3(new T.Vector3(), new T.Vector3(lean * .2, h * .6, 0), new T.Vector3(lean, h, 0));
    out.push(tint(new T.TubeGeometry(c, 8, .13, 6), (x, y) => (y * 3 | 0) % 2 ? '#8a6a48' : '#a5835c'));
    for (let i = 0; i < 9; i++) {
      const g = new T.PlaneGeometry(2.5, .62, 7, 2), p = g.attributes.position;
      for (let k = 0; k < p.count; k++) {
        const t = p.getX(k) / 2.5 + .5, w = p.getY(k) * Math.sin(Math.min(1, t * 1.15 + .12) * Math.PI) * 1.1;
        p.setXYZ(k, t * 2.4, .55 * Math.sin(t * 2.2) - t * t * 1.5 - Math.abs(w) * .5, w);
      }
      out.push(put(tint(g, (x, y, z) => z > 0 ? '#3fa648' : '#2c8a40'), lean, h, 0, i / 9 * 6.283 + (i % 2) * .2, .8 + (i % 3) * .14));
    }
    for (let i = 0; i < 3; i++) out.push(put(tint(new T.IcosahedronGeometry(.17, 0), '#7a4d22'), lean + Math.cos(i * 2) * .2, h - .15, Math.sin(i * 2) * .2));
    return out;
  }
  function islet() {
    const g = new T.SphereGeometry(1, 28, 10, 0, 6.283, 0, 1.57), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), k = .85 + .35 * noise3(x * 1.6 + 4, 0, z * 1.6); p.setXYZ(i, x * 6 * k, p.getY(i) * 1.25 - .12, z * 3.6 * k); }
    const parts = [tint(g, (x, y) => y > .82 ? '#6fb457' : y > .7 ? '#a9c26a' : '#f6e2b3')];
    parts.push(...palm(4.4, 1.3).map(q => put(q, .4, .9, .2)), ...palm(3.5, -1.2).map(q => put(q, -.8, .9, -.3)), ...palm(2.7, .8).map(q => put(q, 2.2, .7, .5, .9)));
    for (const [x, z, s] of [[-3.2, .9, .55], [-3.8, .4, .38], [3.6, -.6, .5]]) parts.push(put(tint(new T.DodecahedronGeometry(s, 0), '#9aa19a'), x, .3, z, s * 9));
    const m = new T.Mesh(merge(parts), props.landTwo);
    foam(m, 1, 0, 0); m.children[0].scale.set(7.2, 1, 4.6);
    return m;
  }
  function lighthouse() {
    const parts = [put(karst(3.4, 2.6, 9), 0, 0, 0)];
    for (let i = 0; i < 5; i++) parts.push(put(tint(new T.CylinderGeometry(1.02 - i * .11 - .11, 1.02 - i * .11, 1.5, 16), i % 2 ? '#e8352e' : '#fbfdfb'), 0, 2.7 + i * 1.5, 0));
    parts.push(put(tint(new T.CylinderGeometry(.85, .85, .16, 16), '#17303c'), 0, 9.55, 0), put(tint(new T.ConeGeometry(.72, .8, 16), '#e8352e'), 0, 11, 0));
    const m = new T.Mesh(merge(parts), props.landTwo);
    foam(m, 4.4, 0, 0);
    props.lamp = new T.Mesh(new T.CylinderGeometry(.44, .44, .9, 12), new T.MeshBasicMaterial({ color: '#fff2b0', fog: false }));
    props.lamp.position.y = 10.1; m.add(props.lamp);
    const cone = new T.ConeGeometry(5.5, 62, 24, 1, true); cone.translate(0, -31, 0); cone.rotateX(-Math.PI / 2);
    props.beam = new T.Mesh(cone, new T.ShaderMaterial({
      transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { k: { value: 0 } },
      vertexShader: 'varying float d;void main(){d=length(position)/62.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying float d;uniform float k;void main(){gl_FragColor=vec4(vec3(1.,.93,.66)*k*.3*pow(1.-clamp(d,0.,1.),1.5),1.);}'
    }));
    props.beam.position.y = 10.1; props.beam.renderOrder = 5; m.add(props.beam);
    return m;
  }
  function junk() {
    const g = new T.BoxGeometry(6, 1, 1.7, 12, 3, 4), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), t = Math.abs(x) / 3;
      p.setXYZ(i, x * (1 + (y + .5) * .14), y + t * t * t * .85, p.getZ(i) * (1 - Math.pow(t, 2.6) * .72) * (.6 + (y + .5) * .45));
    }
    const parts = [tint(g, (x, y) => y > .35 ? '#c98a4a' : '#6e3b22'), put(tint(new T.BoxGeometry(1.7, .8, 1), '#a4683a'), -1.7, .95, 0)];
    const sail = (w, h) => {
      const s = new T.PlaneGeometry(w, h, 6, 7), q = s.attributes.position;
      for (let i = 0; i < q.count; i++) {
        const u = q.getX(i) / w + .5, v = q.getY(i) / h + .5;
        q.setXYZ(i, (u - .3) * w * (1 - v * .42) + v * .25, v * h + u * h * .2 * (1 - v * .3) , Math.sin(u * 3.1) * .4 * (1 - v * .3));
      }
      return tint(s, (x, y) => (y / h * 7 | 0) % 2 ? '#c93a22' : '#dd5230');
    };
    for (const [x, w, h] of [[.2, 2.8, 4.6], [2, 1.9, 3.3], [-2, 1.7, 2.7]]) {
      parts.push(put(tint(new T.CylinderGeometry(.05, .07, h + 1.4, 6), '#5a3822'), x, .4 + h / 2 + .3, 0), put(sail(w, h), x, 1.1, .08));
    }
    return new T.Mesh(merge(parts), props.landTwo);
  }
  function gull() {
    const g = new T.Group(), wing = s => {
      const b = new T.BufferGeometry();
      b.setAttribute('position', new T.Float32BufferAttribute([0, 0, .16, 0, 0, -.18, s * .7, .1, -.02, 0, 0, -.18, s * .62, .1, -.2, s * .7, .1, -.02, s * .7, .1, -.02, s * .62, .1, -.2, s * 1.5, 0, -.3], 3));
      b.computeVertexNormals();
      return new T.Mesh(b, props.gull);
    };
    const body = new T.Mesh(new T.SphereGeometry(.13, 8, 6), props.gull); body.scale.set(.8, .75, 2.8);
    g.add(body, wing(1), wing(-1));
    return g;
  }
  function dolphin() {
    const prof = [[0, -1.5], [.05, -1.46], [.09, -1.2], [.2, -.98], [.34, -.5], [.38, 0], [.3, .55], [.16, 1.1], [.06, 1.5], [0, 1.52]].map(a => new T.Vector2(a[0], a[1]));
    const g = new T.LatheGeometry(prof, 14); g.rotateX(Math.PI / 2);
    const parts = [tint(g, (x, y) => y < -.1 ? '#e4f1f5' : '#3f7391')];
    const fin = pts => { const s = new T.Shape(pts.map(a => new T.Vector2(...a))); return new T.ExtrudeGeometry(s, { depth: .05, bevelEnabled: false }); };
    const dors = fin([[-.3, 0], [.3, 0], [.42, .5]]); dors.rotateY(-Math.PI / 2); parts.push(put(tint(dors, '#36657f'), .02, .3, 0));
    const tail = fin([[0, 0], [.7, .42], [.5, .02], [0, .18], [-.5, .02], [-.7, .42]]); tail.rotateX(Math.PI / 2); parts.push(put(tint(tail, '#36657f'), 0, 0, 1.4));
    for (const s of [1, -1]) { const f = fin([[0, 0], [.75 * s, .5], [.3 * s, .42]]); f.rotateX(Math.PI / 2); parts.push(put(tint(f, '#36657f'), .22 * s, -.18, -.55)); }
    const m = merge(parts), p = m.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) - Math.pow(p.getZ(i), 2) * .16);
    m.computeVertexNormals();
    return new T.Mesh(m, props.wet);
  }
  function lifebuoy() {
    const g = new T.TorusGeometry(2.05, .36, 14, 64).toNonIndexed(); g.rotateX(Math.PI / 2);
    const n = g.attributes.normal.clone(), b = tint(g, (x, y, z) => { const a = (Math.atan2(z, x) / 6.2832 + 1 + .06) * 4 % 1; return a < .3 ? '#ef3b2f' : '#fdfefd'; });
    b.setAttribute('normal', n);
    return new T.Mesh(b, new T.MeshStandardMaterial({ vertexColors: true, roughness: .4 }));
  }
  function tentacle(k) {
    const NS = 30, NR = 9, g = new T.BufferGeometry(), idx = [], col = [], pos = new Float32Array((NS + 1) * (NR + 1) * 3), a = new T.Color('#5b1f58'), b = new T.Color('#f0a0a8'), c = new T.Color();
    for (let i = 0; i <= NS; i++) for (let j = 0; j <= NR; j++) {
      const u = Math.cos(j / NR * 6.2832); c.lerpColors(a, b, Math.pow(Math.max(0, u), 1.2) * (i % 2 ? 1 : .55)); col.push(c.r, c.g, c.b);
      if (i < NS && j < NR) { const o = i * (NR + 1) + j; idx.push(o, o + 1, o + NR + 1, o + 1, o + NR + 2, o + NR + 1); }
    }
    g.setIndex(idx); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    const m = new T.Mesh(g, props.slime); m.frustumCulled = false; m.visible = false;
    const [x, z, h] = [[-4.3, -1.6, 7.4], [4.4, -1.2, 7], [-3.1, 2.6, 3.6], [3.4, 2.5, 3.9], [.6, -4.6, 8.4]][k];
    m.position.set(x, 0, z);
    m.userData = { NS, NR, h, k, face: Math.atan2(-z, -x), lash: 0 };
    scene.add(m);
    return m;
  }
  function bend(m) {
    const { NS, NR, h, k, face, lash } = m.userData, p = m.geometry.attributes.position, seg = h / NS, grow = fx.kraken;
    let x = 0, y = -1.2 - (1 - grow) * (h + 1.5), out = 0;
    const cx = Math.cos(face), cz = Math.sin(face);
    for (let i = 0; i <= NS; i++) {
      const t = i / NS, r = .62 * Math.pow(1 - t, .75) * (h / 7) + .05;
      const lean = -.28 + Math.sin(time * 1.3 + k * 2.1 + t * 2.6) * .24 * t + t * t * (1.5 + Math.sin(time * .9 + k) * .7) + lash * t * 1.1;
      const side = Math.sin(time * 1.05 + k * 1.7 + t * 4) * .5 * t;
      const dx = Math.sin(lean), dy = Math.cos(lean);
      for (let j = 0; j <= NR; j++) {
        const a = j / NR * 6.2832, u = Math.cos(a) * r, v = Math.sin(a) * r, lx = x + u * dy, ly = y - u * dx, lz = v + out;
        p.setXYZ(i * (NR + 1) + j, lx * cx - lz * cz, ly, lx * cz + lz * cx);
      }
      x += dx * seg; y += dy * seg; out += side * seg;
    }
    p.needsUpdate = true; m.geometry.computeVertexNormals();
  }

  /* ---------- Hạt: bọt nước và mảnh màu ăn mừng ---------- */
  function pool(n, geo, mat, gravity, drag) {
    const m = new T.InstancedMesh(geo, mat, n), list = [], o = new T.Object3D(); let next = 0;
    m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    o.scale.setScalar(0); o.updateMatrix();
    for (let i = 0; i < n; i++) { list.push({ life: 0 }); m.setMatrixAt(i, o.matrix); m.setColorAt(i, new T.Color('#fff')); }
    scene.add(m);
    return {
      emit(p, v, life, size, color) {
        const i = next++ % n; Object.assign(list[i], { x: p.x, y: p.y, z: p.z, vx: v.x, vy: v.y, vz: v.z, life, full: life, size, a: Math.random() * 6, s: (Math.random() - .5) * 12 });
        if (color) { m.setColorAt(i, new T.Color(color)); m.instanceColor.needsUpdate = true; }
        m.visible = true;
      },
      step(dt) {
        if (!m.visible) return;
        let any = false;
        list.forEach((q, i) => {
          if (q.life <= 0) return;
          any = true; q.life -= dt; q.vy -= gravity * dt; const f = Math.exp(-drag * dt); q.vx *= f; q.vz *= f; if (drag) q.vy *= f;
          q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.a += q.s * dt;
          if (q.y < 0) q.life = 0;
          o.position.set(q.x, q.y, q.z); o.rotation.set(q.a, q.a * .7, q.a * 1.3);
          o.scale.setScalar(q.life > 0 ? q.size * Math.min(1, q.life / q.full * 2.4) : 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
        });
        m.instanceMatrix.needsUpdate = true; m.visible = any;
      }
    };
  }

  /* ---------- Trời và nước ---------- */
  function makeSky() {
    for (const k of ['top', 'mid', 'hor', 'sun', 'cl', 'cd', 'deep', 'shallow', 'fog']) U[k] = { value: new T.Color() };
    for (const k of ['stars', 'cloud', 'foam', 'rough', 'flash', 'sunSize']) U[k] = { value: 0 };
    U.dir = { value: new T.Vector3() };
    const m = new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false, uniforms: U,
      vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
      fragmentShader: `varying vec3 d;uniform vec3 top,mid,hor,sun,cl,cd,dir,deep;uniform float time,stars,cloud,flash,sunSize;${NOISE}
      void main(){
        vec3 v=normalize(d);float e=v.y;
        vec3 c=mix(hor,mid,smoothstep(0.,.2,e));c=mix(c,top,smoothstep(.12,.62,e));
        float s=max(dot(v,dir),0.);
        float az=atan(v.x,-v.z);
        if(stars>.01&&e>0.){vec2 g=vec2(az*38.,e*44.),i=floor(g);float r=h21(i);vec2 o=fract(g)-.5-(vec2(h21(i+7.),h21(i+3.))-.5)*.7;
          c+=stars*step(.86,r)*smoothstep(.09,.0,length(o))*(.55+.45*sin(time*2.+r*80.))*smoothstep(.04,.3,e)*1.5;}
        c+=sun*(pow(s,5.)*.13+pow(s,48.)*.3)*min(1.,sunSize+.25);
        float disc=smoothstep(1.-.0011*sunSize,1.-.0008*sunSize,s)*step(.05,sunSize);
        c=mix(c,sun*2.6,disc);
        // Mây tích: đáy phẳng, đỉnh bồng, sáng về phía mặt trời
        vec2 p=vec2(az*2.6+time*.006,e*5.2);
        float bank=smoothstep(.015,.06,e)*(1.-smoothstep(.1,.5,e-.12*vn(vec2(az*1.7+time*.003,4.))));
        float n=fbm(p*1.5),n2=fbm(p*1.5+vec2(dir.x*.16,.2));
        float den=smoothstep(.62-cloud*.3,.74-cloud*.26,n+bank*.16-.1*(1.-bank))*smoothstep(.0,.05,e)*mix(bank,1.,smoothstep(.55,.8,cloud));
        float lit=clamp(.62+(n-n2)*3.6,0.,1.);
        vec3 cc=mix(cd,cl,lit)+sun*pow(s,14.)*.35*min(1.,sunSize);
        c=mix(c,mix(cc,hor,.45*(1.-smoothstep(0.,.16,e))),den*.94);
        c+=flash*vec3(.7,.85,1.)*(.35+den*.9);
        if(e<0.)c=mix(hor,deep*1.1,smoothstep(0.,-.12,e));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
    });
    const mesh = new T.Mesh(new T.SphereGeometry(10, 32, 24), m);
    mesh.frustumCulled = false; mesh.renderOrder = -10;
    return mesh;
  }
  function makeWater() {
    mirror = new T.WebGLRenderTarget(512, 512, { type: T.HalfFloatType, samples: 0 });
    mirrorCam = new T.PerspectiveCamera();
    U.map = { value: mirror.texture }; U.nrm = { value: waveNormals() }; U.mtx = { value: new T.Matrix4() }; U.eye = { value: new T.Vector3() };
    U.cube = { value: new T.Vector3() }; U.useMap = { value: 1 }; U.lamp = { value: 0 };
    const g = new T.PlaneGeometry(1600, 1600); g.rotateX(-Math.PI / 2);
    const m = new T.Mesh(g, new T.ShaderMaterial({
      uniforms: U, fog: false,
      vertexShader: 'uniform mat4 mtx;varying vec4 q;varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;q=mtx*p;gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: `uniform sampler2D map,nrm;uniform vec3 eye,deep,shallow,hor,sun,dir,cube,cl,fog;uniform float time,foam,rough,useMap,flash,sunSize;varying vec4 q;varying vec3 w;
      vec4 tx(vec2 p){return texture2D(nrm,p)*2.-1.;}
      float caustic(vec2 q){vec2 p=mod(q,6.2832)-250.,i=p;float c=1.,t=time*.5+23.;for(int n=0;n<4;n++){float k=t*(1.-3.5/float(n+1));i=p+vec2(cos(k-i.x)+sin(k+i.y),sin(k-i.y)+cos(k+i.x));c+=1./length(vec2(p.x/(sin(i.x+k)/.005),p.y/(cos(i.y+k)/.005)));}
        c=1.17-pow(c/4.,1.4);return min(1.6,pow(abs(c),8.));}
      void main(){
        vec3 V=eye-w;float dist=length(V);V/=dist;
        vec2 p=w.xz;float t=time;
        vec4 a=tx(p*.031+vec2(t*.011,t*.017)),b=tx(p*.083-vec2(t*.021,-t*.013)),c=tx(p*.21+vec2(-t*.03,t*.041)),l=tx(p*.0065+vec2(t*.0024,-t*.0016));
        float near=1./(1.+dist*.012);
        vec2 s=(a.xy*.85+b.xy*.7+c.xy*.42*near+l.xy*.5)*rough;
        // Vòng sóng lan ra từ chiếc phao
        vec2 o=p-cube.xz;float rr=length(o);float rip=sin(rr*3.2-t*3.4)*exp(-abs(rr-3.2)*.42)*.34;s+=o/max(rr,.01)*rip;
        vec3 N=normalize(vec3(s.x*.34,1.,s.y*.34));
        float f=.025+.975*pow(1.-max(dot(N,V),0.),5.);
        f=min(f,.86);
        vec2 uv=q.xy/q.w+N.xz*vec2(.11,.16)*(.35+near);
        vec3 refl=mix(hor,texture2D(map,clamp(uv,.002,.998)).rgb,useMap);
        float sh=clamp(exp(-dist*.02)*1.25+l.w*.45-.05,0.,1.);
        vec3 body=mix(deep,shallow,sh);
        body+=shallow*max(a.w*.5+b.w*.35,0.)*.55;
        body+=(shallow+.12)*caustic(p*.55+N.xz*1.3)*.55*exp(-dist*.035)*min(1.,foam);
        body*=1.-.42*exp(-pow(rr/2.7,3.));
        vec3 col=mix(body,refl,f);
        vec3 hv=normalize(V+dir);float sp=pow(max(dot(N,hv),0.),420.)*5.+pow(max(dot(N,hv),0.),60.)*.28;
        col+=sun*sp*min(1.,sunSize+.12);
        float crest=smoothstep(.34,.72,a.w*.6+b.w*.5+c.w*.3+.12*rough-.1)*smoothstep(.1,.5,.5+c.x*.8);
        col=mix(col,mix(cl,hor,.25),clamp(crest*.55*foam*near,0.,.85));
        col+=flash*.25;
        col=mix(col,mix(hor,fog,.4),1.-exp(-pow(dist*.0052,1.6)));
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
    }));
    return m;
  }
  function renderMirror() {
    const v = cam.position, l = new T.Vector3(0, 0, -1).applyQuaternion(cam.quaternion).add(v), up = new T.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
    mirrorCam.position.set(v.x, -v.y, v.z); mirrorCam.up.set(up.x, -up.y, up.z); mirrorCam.lookAt(l.x, -l.y, l.z);
    mirrorCam.updateMatrixWorld(); mirrorCam.projectionMatrix.copy(cam.projectionMatrix); mirrorCam.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
    U.mtx.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(mirrorCam.projectionMatrix).multiply(mirrorCam.matrixWorldInverse);
    const hide = [water, props.rain, arrow]; const was = hide.map(o => o.visible); hide.forEach(o => { o.visible = false; });
    R.setRenderTarget(mirror); R.clear(); R.render(scene, mirrorCam); R.setRenderTarget(null);
    hide.forEach((o, i) => { o.visible = was[i]; });
  }

  /* ---------- Bảng màu theo thời điểm ---------- */
  const COLORS = ['top', 'mid', 'hor', 'sun', 'cl', 'cd', 'deep', 'shallow', 'fog', 'keyColor'], NUMS = ['stars', 'cloud', 'foam', 'rough', 'sunSize', 'key', 'amb'];
  function readPal(n) { const p = PALETTES[n], o = { dir: new T.Vector3(...p.dir).normalize() }; COLORS.forEach(k => { o[k] = new T.Color(p[k]); }); NUMS.forEach(k => { o[k] = p[k]; }); return o; }
  function mixPal(a, b, k) { const o = { dir: a.dir.clone().lerp(b.dir, k).normalize() }; COLORS.forEach(c => { o[c] = a[c].clone().lerp(b[c], k); }); NUMS.forEach(c => { o[c] = a[c] + (b[c] - a[c]) * k; }); return o; }
  function usePal(p) {
    for (const k in p) if (U[k]) { if (typeof p[k] === 'number') U[k].value = p[k]; else U[k].value.copy(p[k]); }
    scene.fog.color.copy(p.fog); sun.color.copy(p.keyColor); sun.intensity = p.key; fill.intensity = p.key * .8; fill.color.copy(p.keyColor); amb.intensity = p.amb * .8; amb.color.copy(p.hor); amb.groundColor.copy(p.shallow);
    props.foam.uniforms.c.value.copy(p.cl).lerp(p.hor, .2); pal = p;
  }
  function bakeEnv() {
    const old = envRT; envRT = pmrem.fromScene(envScene, 0, .1, 50); scene.environment = envRT.texture; if (old) old.dispose();
  }

  /* ---------- Khởi tạo ---------- */
  function init(canvas, callbacks) {
    T = window.THREE; cb = callbacks;
    if (!T) throw new Error('Không tải được thư viện 3D');
    T.ShaderChunk.tonemapping_pars_fragment = T.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', NEUTRAL);
    R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    R.toneMapping = T.CustomToneMapping; R.toneMappingExposure = 1; R.autoClear = true;
    scene = new T.Scene(); scene.fog = new T.FogExp2('#fff', .0062);
    cam = new T.PerspectiveCamera(32, 1, 1, 900);
    sun = new T.DirectionalLight('#fff', 2.4); sun.position.set(3, 7, 9); scene.add(sun);
    fill = new T.DirectionalLight('#fff', 1); fill.position.set(1.4, .6, 9); scene.add(fill);
    amb = new T.HemisphereLight('#fff', '#088', .5); scene.add(amb);
    const std = o => new T.MeshStandardMaterial({ vertexColors: true, roughness: .95, ...o });
    props.land = std({ flatShading: true, envMapIntensity: .55 }); props.landTwo = std({ side: T.DoubleSide, envMapIntensity: .55 });
    props.gull = new T.MeshStandardMaterial({ color: '#fff', side: T.DoubleSide, roughness: .8 });
    props.wet = std({ roughness: .22 }); props.slime = std({ roughness: .28, side: T.DoubleSide });
    props.ring = new T.PlaneGeometry(2.5, 2.5); props.ring.rotateX(-Math.PI / 2);
    props.foam = new T.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { time: U.time, c: { value: new T.Color('#fff') } },
      vertexShader: 'varying vec2 p;varying vec3 w;void main(){p=position.xz;vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}',
      fragmentShader: `varying vec2 p;varying vec3 w;uniform float time;uniform vec3 c;${NOISE}
        void main(){float r=length(p),n=fbm(w.xz*.55+time*.05)*.5+fbm(w.xz*1.7-time*.08)*.3;float k=smoothstep(1.2,.78,r+n*.45-.1+sin(time*.7+w.x*.3)*.04)*smoothstep(.3,.62,n+.28*(1.3-r));
        gl_FragColor=vec4(c,k*.9);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`
    });
    sky = makeSky(); scene.add(sky);
    water = makeWater(); scene.add(water);
    envScene = new T.Scene(); envScene.add(new T.Mesh(sky.geometry, sky.material));
    const card = new T.Mesh(new T.PlaneGeometry(9, 5), new T.MeshBasicMaterial({ color: new T.Color(2.4, 2.4, 2.4), side: T.DoubleSide })); card.position.set(4, 9, 7); card.lookAt(0, 0, 0); envScene.add(card);
    pmrem = new T.PMREMGenerator(R);

    // Khối
    cube = new T.Group(); pivot = new T.Group(); cube.add(pivot); scene.add(cube);
    const body = roundBox(.99, .11), dark = new T.MeshPhysicalMaterial({ color: '#0b1216', roughness: .42, clearcoat: .5, clearcoatRoughness: .3 }), face = tile(.79, .13, .02);
    for (const f in STICKER) mats[f] = new T.MeshPhysicalMaterial({ color: STICKER[f], roughness: .34, clearcoat: 1, clearcoatRoughness: .08, envMapIntensity: .8 });
    mats['.'] = new T.MeshPhysicalMaterial({ color: HIDDEN, roughness: .5 });
    for (const k in C.AT) {
      const p = k.split(',').map(Number), g = new T.Group(); g.position.set(...p); g.userData.p = p;
      g.add(new T.Mesh(body, dark));
      for (const i of C.AT[k]) {
        const s = new T.Mesh(face, mats[C.STICKERS[i].f]), n = new T.Vector3(...C.STICKERS[i].n);
        s.position.copy(n).multiplyScalar(.482); s.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), n);
        g.add(s); stickers[i] = s;
      }
      cubies.push(g); cube.add(g);
    }
    cube.add(new T.Mesh(new T.SphereGeometry(1.42, 32, 20), dark));
    // Mũi tên gợi ý ôm quanh lớp
    arrow = new T.Group(); const am = new T.MeshBasicMaterial({ color: '#fff' });
    const arc = new T.Mesh(new T.TorusGeometry(2.42, .075, 10, 60, 4.6), am), tip = new T.Mesh(new T.ConeGeometry(.25, .62, 18), am);
    tip.position.set(Math.cos(4.6) * 2.42, Math.sin(4.6) * 2.42, 0); tip.rotation.z = 4.6 + .12; arrow.userData.spin = new T.Group(); arrow.userData.spin.add(arc, tip); arrow.add(arrow.userData.spin);
    arrow.userData.mat = am; arrow.visible = false; cube.add(arrow);

    // Cảnh vật
    props.buoy = lifebuoy(); scene.add(props.buoy);
    cluster([[7, 25, 0, 0], [5, 17, 10, 3], [4, 11, -8, 4], [2.4, 6, 16, 5]], -52, -118);
    cluster([[6, 20, 0, 0], [7.5, 29, 11, -4], [4, 12, 20, 2]], 38, -132);
    cluster([[9, 34, 0, 0], [7, 22, -15, 4]], -12, -215); cluster([[10, 38, 0, 0], [8, 26, 18, 5], [6, 17, -16, 4]], 88, -225);
    cluster([[9, 30, 0, 0], [6, 19, 14, 3]], -118, -205); cluster([[2.6, 6.5, 0, 0], [1.6, 3.4, 3.8, 1]], 27, -62);
    place(lighthouse(), -23, 0, -58); place(islet(), 15.5, 0, -31);
    beings.boat = place(junk(), 20, .1, -84); beings.boat.scale.setScalar(1.25);
    beings.boatTwo = place(junk(), -46, .1, -150); beings.boatTwo.scale.setScalar(1.5);
    beings.gulls = Array.from({ length: 6 }, (_, i) => { const g = gull(); scene.add(g); g.userData = { r: 7 + i * 2.3, h: 9.5 + i * 1.1, s: .16 + i * .017, o: i * 1.4 }; return g; });
    beings.pod = Array.from({ length: 3 }, () => { const d = dolphin(); d.visible = false; scene.add(d); return d; });
    beings.arms = [0, 1, 2, 3, 4].map(tentacle);
    beings.nextLeap = 7;
    const drops = pool(260, new T.SphereGeometry(.07, 6, 5), new T.MeshStandardMaterial({ color: '#dffaff', roughness: .1, transparent: true, opacity: .85 }), 11, 0);
    const bits = pool(320, new T.PlaneGeometry(.26, .26), new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: .5 }), 3.2, 1.1);
    props.drops = drops; props.bits = bits;
    { // Mưa
      const n = 700, p = new Float32Array(n * 6), rnd = mulberry(3);
      for (let i = 0; i < n; i++) { const x = (rnd() - .5) * 46, y = rnd() * 24, z = rnd() * -30 + 9; p.set([x, y, z, x + .1, y + .75, z], i * 6); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('top', new T.BufferAttribute(new Float32Array(n * 2).map((_, i) => i % 2), 1));
      props.rain = new T.LineSegments(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time: U.time, k: { value: 0 } },
        vertexShader: 'attribute float top;uniform float time;varying float a;void main(){vec3 p=position;p.y=mod(p.y-top*.75-time*26.,24.)+top*.75;p.x-=(24.-p.y)*.13;a=top;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
        fragmentShader: 'uniform float k;varying float a;void main(){gl_FragColor=vec4(.82,.93,.97,k*.42*a);}' }));
      props.rain.frustumCulled = false; props.rain.visible = false; scene.add(props.rain);
    }
    look.tilt = new T.Quaternion().setFromEuler(new T.Euler(.5, 0, 0)).multiply(new T.Quaternion().setFromEuler(new T.Euler(0, -.66, 0)));
    look.rots = C.ROT.map(r => { const q = new T.Quaternion(); for (const t of r.seq) { const m = C.MOVE[t], v = new T.Vector3(); v.setComponent(m.axis, 1); q.premultiply(new T.Quaternion().setFromAxisAngle(v, m.q * Math.PI / 2)); } return q; });
    look.to = look.tilt.clone(); look.q = new T.Quaternion().setFromEuler(new T.Euler(.2, -3.4, .3)).multiply(look.to);
    usePal(readPal('day')); bakeEnv();
    pointer(canvas);
    addEventListener('resize', resize); resize();
    requestAnimationFrame(loop);
  }

  /* ---------- Kích thước và máy quay ---------- */
  function resize() {
    W = innerWidth || 1; H = innerHeight || 1;
    ratio = Math.min(devicePixelRatio || 1, 2) * quality;
    R.setPixelRatio(ratio); R.setSize(W, H, false);
    const m = Math.min(1, 900 / Math.max(W, H)); mirror.setSize(Math.max(64, W * m | 0), Math.max(64, H * m | 0));
    const k = Math.min(1, Math.max(.5, W / H / 1.7)); (props.placed || []).forEach(o => { o.position.x = o.userData.x * k; });
    cam.aspect = W / H;
  }
  function frameCam(dt) {
    const s = Math.max(60, Math.min(area.w * .86, area.h * .8)), d = H * 4.95 / (2 * s * Math.tan(cam.fov * Math.PI / 360));
    const k = eye.ready ? 1 - Math.exp(-dt * 6) : 1, dx = area.x + area.w / 2 - W / 2, dy = area.y + area.h / 2 - H / 2; eye.ready = true;
    eye.d += (d - eye.d) * k; eye.x += (dx - eye.x) * k; eye.y += (dy - eye.y) * k;
    const y = 3.35 - fx.tide * 2.9, sh = fx.shake * .16;
    cube.position.y = y + (still ? 0 : Math.sin(time * 1.1) * .07) + fx.kick;
    cam.position.set(Math.sin(time * 40) * sh, y + 1.35 - fx.tide * .35 + Math.cos(time * 47) * sh, eye.d);
    cam.lookAt(0, y, 0);
    cam.setViewOffset(W, H, -eye.x, -eye.y, W, H);
    cam.updateMatrixWorld();
  }

  /* ---------- Kéo tay ---------- */
  const v2 = p => { const v = cube.localToWorld(p.clone()).project(cam); return [(v.x + 1) * W / 2, (1 - v.y) * H / 2]; };
  function hit(x, y) {
    const r = new T.Raycaster(); r.setFromCamera(new T.Vector2(x / W * 2 - 1, 1 - y / H * 2), cam);
    cube.updateMatrixWorld();
    const ray = r.ray.clone().applyMatrix4(cube.matrixWorld.clone().invert()), p = ray.intersectBox(new T.Box3(new T.Vector3(-1.5, -1.5, -1.5), new T.Vector3(1.5, 1.5, 1.5)), new T.Vector3());
    if (!p) return null;
    const a = p.toArray(), ax = a.map(Math.abs).reduce((b, v, i, l) => v > l[b] ? i : b, 0), n = [0, 0, 0]; n[ax] = Math.sign(a[ax]);
    return { p, n, ax, cell: a.map(v => Math.max(-1, Math.min(1, Math.round(v)))) };
  }
  function pointer(el) {
    el.addEventListener('pointerdown', e => {
      if (drag) return;
      cb.touch?.(); flush();
      const h = e.button === 2 || !cb.canTurn() ? null : hit(e.clientX, e.clientY);
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, h, t: performance.now(), vx: 0, vy: 0 };
      if (!h) look.hold = true;
      try { el.setPointerCapture(e.pointerId); } catch { }
    });
    el.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.id) return;
      const now = performance.now(), dt = Math.max(1, now - drag.t), dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.vx = drag.vx * .6 + dx / dt * .4; drag.vy = drag.vy * .6 + dy / dt * .4; drag.x = e.clientX; drag.y = e.clientY; drag.t = now;
      if (!drag.h) {
        const s = 5.2 / Math.min(area.w, area.h * 1.1);
        look.q.premultiply(new T.Quaternion().setFromEuler(new T.Euler(dy * s, dx * s, 0))); look.to.copy(look.q); return;
      }
      const X = drag.x - drag.sx, Y = drag.y - drag.sy;
      if (!drag.axis && Math.hypot(X, Y) > 9) {
        let best = null; const o = v2(drag.h.p);
        for (let a = 0; a < 3; a++) if (a !== drag.h.ax) for (const s of [1, -1]) {
          const d = new T.Vector3(); d.setComponent(a, s); const q = v2(drag.h.p.clone().add(d)), v = [q[0] - o[0], q[1] - o[1]], l = Math.hypot(...v) || 1, c = (v[0] * X + v[1] * Y) / l;
          if (!best || c > best.c) best = { c, v: [v[0] / l, v[1] / l], l, d };
        }
        const w = new T.Vector3(...drag.h.n).cross(best.d).toArray(), axis = w.findIndex(v => Math.abs(v) > .5);
        Object.assign(drag, { axis: [axis], sign: Math.sign(w[axis]), dir: best.v, len: best.l, layer: drag.h.cell[axis], ang: 0 });
        cb.grab?.(); flush(); grab(axis, [drag.layer]);
      }
      if (drag.axis) drag.want = drag.sign * (X * drag.dir[0] + Y * drag.dir[1]) / drag.len / 1.35;
    });
    const up = e => {
      if (!drag || e.pointerId !== drag.id) return;
      const g = drag; drag = null; look.hold = false;
      const fresh = performance.now() - g.t < 90;
      if (!g.h) {
        const k = fresh ? 110 : 0, s = 5.2 / Math.min(area.w, area.h * 1.1);
        const q = new T.Quaternion().setFromEuler(new T.Euler(g.vy * k * s, g.vx * k * s, 0)).multiply(look.q); settle(q); return;
      }
      if (!g.axis) return;
      const v = fresh ? g.sign * (g.vx * g.dir[0] + g.vy * g.dir[1]) / g.len / 1.35 * 140 : 0, a = g.want || 0, pred = a + v;
      let q = Math.round(pred / (Math.PI / 2)); if (!q && Math.abs(pred) > .42) q = Math.sign(pred);
      q = Math.max(-2, Math.min(2, q));
      run({ axis: g.axis[0], layers: [g.layer], q, from: pivot.userData.a || 0, ms: 230, back: true, done: () => q ? cb.turned(g.axis[0], g.layer, q) : cb.idle?.() });
    };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('contextmenu', e => e.preventDefault());
  }
  function settle(q) {
    const r = look.tilt.clone().invert().multiply(q); let b = 0, best = -1;
    look.rots.forEach((o, i) => { const d = Math.abs(o.dot(r)); if (d > best) { best = d; b = i; } });
    view(C.ROT[b]);
  }
  function view(rot) { const changed = look.rot !== rot; look.rot = rot; if (look.tilt) look.to = look.tilt.clone().multiply(look.rots[rot.id]); if (changed) cb.viewed?.(rot); }

  /* ---------- Xoay lớp ---------- */
  function grab(axis, layers) { release(); for (const c of cubies) if (layers.includes(c.userData.p[axis])) pivot.add(c); pivot.userData.axis = axis; setAngle(0); }
  function setAngle(a) { pivot.rotation.set(0, 0, 0); pivot.rotation[['x', 'y', 'z'][pivot.userData.axis || 0]] = a; pivot.userData.a = a; }
  function release() { for (const c of [...pivot.children]) cube.add(c); setAngle(0); }
  function run(o) {
    if (o.from === undefined) grab(o.axis, o.layers);
    anim = { t: 0, from: 0, to: o.q * Math.PI / 2, ms: 200, ...o };
    if (o.from !== undefined) anim.from = o.from;
  }
  function finish() { const a = anim; anim = null; release(); a.done?.(); if (a.q) splash(a); }
  function flush() { for (let i = 0; anim && i < 200; i++) finish(); }
  function splash(a) {
    if (still) return;
    const n = new T.Vector3(); n.setComponent(a.axis, a.layers[0] || 0);
    for (let i = 0; i < 9; i++) {
      const u = Math.random() * 6.283, p = new T.Vector3(); p.setComponent((a.axis + 1) % 3, Math.cos(u) * 1.9); p.setComponent((a.axis + 2) % 3, Math.sin(u) * 1.9); p.add(n);
      const w = cube.localToWorld(p.clone()), d = w.clone().sub(cube.position).multiplyScalar(.7); d.y += 1.6 + Math.random() * 1.4;
      props.drops.emit(w, d, .7 + Math.random() * .3, .35 + Math.random() * .7);
    }
    fx.kick = -.035;
  }
  const easeBack = t => { const c = 1.25, k = t - 1; return 1 + (c + 1) * k * k * k + c * k * k; }, easeIO = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(2 - 2 * t, 3) / 2;

  /* ---------- Vòng lặp ---------- */
  let quality = 1, slow = 0, frames = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    if (document.hidden) { last = now; return; }
    const raw = (now - last) / 1000 || .016, dt = Math.min(.05, raw); last = now;
    cb.tick?.(Math.min(raw, 1));
    if (!still) time += dt;
    U.time.value = time;
    // Máy yếu thì giảm độ phân giải để giữ chuyển động mượt
    if (raw < .3) { slow += raw; frames++; }
    if (frames === 50) { const ms = slow / 50 * 1000; if (ms > 25 && quality > .45) { quality *= .8; resize(); } slow = frames = 0; }

    if (drag?.axis) { const a = pivot.userData.a, w = drag.want || 0; setAngle(a + (w - a) * (1 - Math.exp(-dt * 34))); }
    if (anim) {
      anim.t += dt * 1000 / anim.ms; const t = Math.min(1, anim.t);
      setAngle(anim.from + (anim.to - anim.from) * (anim.back ? easeBack(t) : easeIO(t)));
      if (t >= 1) finish();
    }
    if (!look.hold) look.q.slerp(look.to, 1 - Math.exp(-dt * 8.5));
    cube.quaternion.copy(look.q);
    const near = (a, b, s) => a + (b - a) * (1 - Math.exp(-dt * s));
    fx.kick = near(fx.kick, 0, 14); fx.tide = near(fx.tide, fx.tideTo, 2.2); fx.vis = near(fx.vis, fx.beam === null ? fx.visTo : fx.beam, 14); fx.storm = near(fx.storm, fx.stormTo, 1.6); fx.kraken = near(fx.kraken, fx.krakenTo, 1.5); fx.shake = near(fx.shake, 0, 4.5); fx.flash = near(fx.flash, 0, 7);
    if (Math.abs(fx.vis - (mats.U.userData.v ?? 1)) > .001) { const h = new T.Color(HIDDEN); for (const f in STICKER) mats[f].color.lerpColors(h, new T.Color(STICKER[f]), fx.vis); mats.U.userData.v = fx.vis; }
    if (palK < 1) { palK = Math.min(1, palK + dt / 1.4); usePal(mixPal(pal0, palTo, easeIO(palK))); envDirty += dt; if (envDirty > .45 || palK === 1) { bakeEnv(); envDirty = 0; } }
    if (fx.storm > .5 && !still) { fx.nextBolt -= dt; if (fx.nextBolt < 0) { fx.flash = 1.1; fx.nextBolt = 3 + Math.random() * 7; cb.bolt?.(); } }
    U.flash.value = fx.flash; sun.intensity = pal.key + fx.flash * 1.6;

    if (arrow.visible) { arrow.userData.spin.rotation.z += dt * arrow.userData.speed; const s = 1 + Math.sin(now / 160) * .025; arrow.userData.spin.scale.set(s, s, 1); }
    props.buoy.position.set(0, .06 + Math.sin(time * 1.3) * .08 - fx.tide * 2.4, 0); props.buoy.rotation.set(Math.sin(time * 1.1) * .05, time * .05, Math.cos(time * .9) * .05);
    props.rain.visible = fx.storm > .02; props.rain.material.uniforms.k.value = fx.storm;
    creatures(dt); props.drops.step(dt); props.bits.step(dt);

    frameCam(dt);
    U.eye.value.copy(cam.position); U.cube.value.copy(cube.position); sky.position.copy(cam.position);
    U.useMap.value = 1; renderMirror(); R.render(scene, cam);
  }
  function leap(i, x, z, dir, delay, size) { const d = beings.pod[i]; d.userData = { t: -delay, x, z, dir, size }; d.scale.setScalar(size); }
  function creatures(dt) {
    const s = Math.min(1, Math.max(.5, W / H / 1.7)), b = beings;
    b.boat.position.x = (((20 - time * .55) + 75) % 150 + 150) % 150 - 75; b.boat.rotation.set(Math.sin(time * .9) * .035, Math.PI, Math.sin(time * .7) * .04);
    b.boatTwo.position.x = ((-46 + time * .4 + 120) % 240) - 120; b.boatTwo.rotation.z = Math.sin(time * .6 + 1) * .04;
    for (const g of b.gulls) { const u = g.userData, a = time * u.s + u.o; g.position.set(Math.cos(a) * u.r * 1.7 * s, u.h - fx.tide * 2 + Math.sin(a * 3) * .6, -14 + Math.sin(a) * u.r); g.rotation.set(0, -a + (0), .22); const f = Math.sin(time * 7 + u.o * 5) * (.5 + .4 * Math.sin(time * .8 + u.o)); g.children[1].rotation.z = f * .6; g.children[2].rotation.z = -f * .6; g.visible = fx.storm < .5; }
    b.nextLeap -= still ? 0 : dt;
    if (b.nextLeap < 0) { b.nextLeap = 13 + Math.random() * 12; const d = Math.random() < .5 ? 1 : -1; for (let i = 0; i < 2; i++) leap(i, (-11 * d - i * 2.2 * d) * s, -17 - i * 2, d, i * .45, 1.15); }
    for (const d of b.pod) {
      const u = d.userData; if (u.t === undefined || u.t > 1.5) { d.visible = false; continue; }
      const t0 = u.t; u.t += dt; const t = u.t / 1.35; d.visible = t > 0 && t < 1; if (t <= 0) continue;
      const y = Math.sin(Math.PI * Math.min(1, t)) * 3.3 * u.size - .7, vx = 6.4 * u.dir, vy = Math.cos(Math.PI * t) * 3.3 * Math.PI * u.size / 1.35;
      d.position.set(u.x + vx * u.t, y, u.z); d.lookAt(d.position.x - vx, d.position.y - vy, u.z);
      if ((t0 <= .12 && u.t > .12) || (t0 <= 1.22 && u.t > 1.22)) for (let i = 0; i < 26; i++) { const a = Math.random() * 6.3, r = Math.random() * 1.6; props.drops.emit({ x: d.position.x + Math.cos(a) * .4, y: .1, z: u.z + Math.sin(a) * .4 }, { x: Math.cos(a) * r + vx * .15, y: 2.5 + Math.random() * 3, z: Math.sin(a) * r }, 1, .8 + Math.random() * 1.3); }
    }
    for (const m of b.arms) { m.visible = fx.kraken > .01; m.userData.lash *= Math.exp(-dt * 2.4); if (m.visible) bend(m); }
    const on = beam.on ? 1 : pal.stars > .5 ? .55 : 0, A = beam.on ? beam.a : time * .7;
    props.beam.material.uniforms.k.value += (on - props.beam.material.uniforms.k.value) * (1 - Math.exp(-dt * 3)); props.beam.visible = props.beam.material.uniforms.k.value > .01;
    props.beam.rotation.y = A;
  }
  const beam = { on: false, a: 0 };
  let pal0 = null;

  window.Sea = {
    init, view, flush, STICKER,
    get rot() { return look.rot; },
    get busy() { return !!anim || !!drag?.axis; },
    get dragging() { return !!drag?.axis; },
    paint(s) { for (let i = 0; i < 54; i++) stickers[i].material = mats[s[i]]; },
    turn(tok, ms, done, soft) { const m = C.MOVE[tok]; run({ axis: m.axis, layers: m.layers, q: m.q, ms, back: soft, done }); },
    area(x, y, w, h) { Object.assign(area, { x, y, w, h }); },
    still(v) { still = v; if (v) look.q?.copy(look.to); },
    palette(n) { pal0 = pal; palTo = readPal(n); palK = 0; envDirty = 0; },
    mood({ storm = 0, kraken = 0 } = {}) { fx.stormTo = storm; fx.krakenTo = kraken; },
    tide(v) { fx.tideTo = v; },
    hide(v) { fx.visTo = v ? 0 : 1; },
    // phase 0..1 là một vòng quét, đèn chiếu vào khối khi phase gần 0
    beam(phase, lit) { beam.on = phase !== null; fx.beam = phase === null ? null : lit; if (phase !== null) beam.a = phase * Math.PI * 2 + .3; },
    arrow(tok, color = '#ffffff') {
      arrow.visible = !!tok; if (!tok) return;
      const m = C.MOVE[tok], ax = new T.Vector3(); ax.setComponent(m.axis, Math.sign(m.q));
      arrow.position.set(0, 0, 0); if (m.layers.length === 1) arrow.position.setComponent(m.axis, m.layers[0]);
      arrow.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), ax); arrow.userData.mat.color.set(color); arrow.userData.speed = Math.abs(m.q) === 2 ? 3.6 : 2.4;
    },
    lash() { fx.shake = 1; for (const a of beings.arms) a.userData.lash = 1; },
    jolt() { fx.shake = .8; fx.flash = Math.max(fx.flash, .5); },
    party() {
      if (still) return;
      const col = Object.values(STICKER);
      for (let i = 0; i < 300; i++) { const a = Math.random() * 6.283, r = 2 + Math.random() * 5; props.bits.emit({ x: Math.cos(a) * 1.4, y: cube.position.y + (Math.random() - .3) * 2, z: Math.sin(a) * 1.4 }, { x: Math.cos(a) * r, y: 4 + Math.random() * 7, z: Math.sin(a) * r }, 2.6 + Math.random() * 1.8, .7 + Math.random() * .8, col[i % 6]); }
      const s = Math.min(1, Math.max(.45, W / H / 1.7)); leap(0, -8 * s, -4.5, 1, .1, 1.35); leap(1, 8 * s, -6, -1, .5, 1.25); leap(2, -9 * s, -8, 1, .9, 1.2);
    }
  };
})();
