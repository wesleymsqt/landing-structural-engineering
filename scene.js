/* =========================================================
   Tirante Engenharia Estrutural · cena 3D do hero
   Um edifício em concreto armado desenhado como prancha de
   projeto (blueprint): estacas, blocos, pilares, vigas, lajes e
   contraventamentos que se montam com o scroll. Depois a cena
   mostra o caminho das cargas e a deformação sob vento.
   Tudo procedural, sem GLB.
   ========================================================= */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const LINE = '#9cc4ea';   // traço do desenho
const STEEL = '#17222e';  // preenchimento
const ORANGE = '#ff6a13'; // segurança / cargas
const AMBER = '#ffb81c';  // solda / destaque

// Etapas mostradas na legenda (mesma ordem do HTML)
export const STAGES = [
  { title: 'Fundações e pilares', spec: 'Estacas Ø 40 cm, blocos de coroamento e pilares do térreo.' },
  { title: 'Vigas e lajes', spec: 'Pórtico em concreto armado, fck 30 MPa, lajes de 12 cm.' },
  { title: 'Caminho das cargas', spec: 'O peso desce pelas lajes, vigas e pilares até as estacas.' },
  { title: 'Ação do vento', spec: 'Deslocamento no topo conferido contra o limite H/1700 da NBR 6118.' },
];

// Tipos de peça (atributo aKind)
const K = { PILE: 0, COL: 1, BEAM: 2, SLAB: 3, BRACE: 4, CRANE: 5 };

/* ---------- Shaders ---------- */
const commonVert = /* glsl */ `
  attribute vec3 aPivot;
  attribute float aOrder;
  attribute float aKind;
  uniform float uBuild;
  uniform float uTime;
  uniform float uSway;
  uniform float uStress;
  uniform float uH;
  varying float vReveal;
  varying float vFresh;
  varying float vKind;
  varying float vY;
  varying float vHN;

  vec3 build(vec3 p) {
    float r = clamp((uBuild - aOrder) / 0.05, 0.0, 1.0);
    r = r * r * (3.0 - 2.0 * r);
    vReveal = r;
    vFresh = r > 0.0 ? 1.0 - clamp((uBuild - aOrder - 0.05) / 0.1, 0.0, 1.0) : 0.0;
    vKind = aKind;
    vec3 q = mix(aPivot, p, r);
    // deformação lateral: cresce com a altura (modo de viga em balanço)
    float hn = clamp(q.y / uH, 0.0, 1.0);
    vHN = hn * step(aKind, 4.5);
    float d = (uStress * 0.22 + uSway * 0.16 * sin(uTime * 4.2)) * hn * hn;
    q.x += d * step(aKind, 4.5);
    vY = q.y;
    return q;
  }
`;

const lineVert = /* glsl */ `
  ${commonVert}
  void main() {
    vec3 q = build(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(q, 1.0);
  }
`;

const lineFrag = /* glsl */ `
  uniform vec3 uLine;
  uniform vec3 uOrange;
  uniform vec3 uAmber;
  uniform float uTime;
  uniform float uFlow;
  uniform float uStress;
  uniform float uCrane;
  varying float vReveal;
  varying float vFresh;
  varying float vKind;
  varying float vY;
  varying float vHN;

  void main() {
    if (vReveal < 0.01) discard;
    vec3 col = uLine;
    float a = 0.9;
    bool isCol = vKind > 0.5 && vKind < 1.5;
    bool isPile = vKind < 0.5;
    bool isCrane = vKind > 4.5;

    // peças recém-montadas brilham como solda
    col = mix(col, uAmber, vFresh * 0.9);

    // caminho das cargas: pulsos descendo pelos pilares e estacas
    if (isCol || isPile) {
      float band = smoothstep(0.78, 1.0, fract(vY * 0.85 + uTime * 0.9));
      col = mix(col, uOrange, uFlow * (0.35 + band * 0.65));
    } else if (!isCrane) {
      a *= 1.0 - uFlow * 0.45;
    }

    // mapa de deslocamento: azul embaixo, âmbar e laranja no topo
    vec3 heat = mix(uLine, uAmber, smoothstep(0.15, 0.6, vHN));
    heat = mix(heat, uOrange, smoothstep(0.6, 1.0, vHN));
    col = mix(col, heat, uStress * (isCrane ? 0.0 : 1.0));

    if (isCrane) { col = uAmber; a *= uCrane * 0.5; }
    if (isPile) a *= 0.75;
    gl_FragColor = vec4(col, a * vReveal);
  }
`;

const fillVert = /* glsl */ `
  ${commonVert}
  varying vec3 vN;
  void main() {
    vec3 q = build(position);
    vN = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(q, 1.0);
  }
`;

const fillFrag = /* glsl */ `
  uniform vec3 uSteel;
  uniform vec3 uLine;
  uniform vec3 uOrange;
  uniform float uFlow;
  varying float vReveal;
  varying float vFresh;
  varying float vKind;
  varying vec3 vN;
  varying float vY;
  varying float vHN;

  void main() {
    if (vReveal < 0.01) discard;
    float light = 0.55 + 0.45 * max(dot(vN, normalize(vec3(0.4, 0.8, 0.5))), 0.0);
    vec3 col = mix(uSteel, uLine, 0.18) * light;
    float a = vKind > 2.5 ? 0.16 : 0.34;
    if (vKind > 2.5) col = mix(col, uLine, 0.12);
    gl_FragColor = vec4(col, a * vReveal);
  }
`;

const groundFrag = /* glsl */ `
  uniform vec3 uLine;
  uniform float uFade;
  varying vec2 vUv;
  float grid(vec2 uv, float n, float w) {
    vec2 g = abs(fract(uv * n - 0.5) - 0.5) / fwidth(uv * n);
    return 1.0 - min(min(g.x, g.y) / w, 1.0);
  }
  void main() {
    float fine = grid(vUv, 40.0, 1.0) * 0.35;
    float bold = grid(vUv, 8.0, 1.2);
    float edge = smoothstep(0.5, 0.15, length(vUv - 0.5));
    float a = max(fine, bold * 0.6) * edge * 0.55 * uFade;
    if (a < 0.01) discard;
    gl_FragColor = vec4(uLine, a);
  }
`;

const pointVert = /* glsl */ `
  ${commonVert}
  uniform float uSize;
  void main() {
    vec3 q = build(position);
    vec4 mv = modelViewMatrix * vec4(q, 1.0);
    gl_PointSize = uSize * (8.0 / -mv.z);
    gl_Position = projectionMatrix * mv;
  }
`;

const pointFrag = /* glsl */ `
  uniform vec3 uLine;
  uniform vec3 uOrange;
  uniform float uFlow;
  varying float vReveal;
  varying float vFresh;
  void main() {
    if (vReveal < 0.5) discard;
    vec2 c = abs(gl_PointCoord - 0.5);
    float sq = max(c.x, c.y);
    if (sq > 0.5) discard;
    float ring = step(0.32, sq);
    vec3 col = mix(uLine, uOrange, max(uFlow, vFresh));
    gl_FragColor = vec4(col, (ring * 0.75 + 0.15 * uFlow) * vReveal);
  }
`;

/* ---------- Geometria de uma peça (caixa orientada de a até b) ---------- */
const Y = new THREE.Vector3(0, 1, 0);
function memberGeo(a, b, t, kind, order, edges) {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const dir = vb.clone().sub(va);
  const len = dir.length();
  let g = new THREE.BoxGeometry(t[0], len, t[1]);
  if (edges) {
    const e = new THREE.EdgesGeometry(g);
    g.dispose();
    g = e;
  }
  const m = new THREE.Matrix4().compose(
    va.clone().add(vb).multiplyScalar(0.5),
    new THREE.Quaternion().setFromUnitVectors(Y, dir.normalize()),
    new THREE.Vector3(1, 1, 1),
  );
  g.applyMatrix4(m);
  return tag(g, a, kind, order);
}

function slabGeo(x0, x1, z0, z1, y, th, order, edges) {
  let g = new THREE.BoxGeometry(x1 - x0, th, z1 - z0);
  if (edges) {
    const e = new THREE.EdgesGeometry(g);
    g.dispose();
    g = e;
  }
  g.translate((x0 + x1) / 2, y, (z0 + z1) / 2);
  return tag(g, [x0, y, (z0 + z1) / 2], K.SLAB, order);
}

function tag(g, pivot, kind, order) {
  const n = g.attributes.position.count;
  const p = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) p.set(pivot, i * 3);
  g.setAttribute('aPivot', new THREE.BufferAttribute(p, 3));
  g.setAttribute('aOrder', new THREE.BufferAttribute(new Float32Array(n).fill(order), 1));
  g.setAttribute('aKind', new THREE.BufferAttribute(new Float32Array(n).fill(kind), 1));
  if (g.index) g = g.toNonIndexed();
  ['uv'].forEach((k) => g.deleteAttribute(k));
  return g;
}

/* ---------- Texto de cota em canvas ---------- */
function labelTexture(text, color) {
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  const size = 56;
  const font = `500 ${size}px "IBM Plex Mono", ui-monospace, Menlo, monospace`;
  g.font = font;
  c.width = Math.ceil(g.measureText(text).width + 24);
  c.height = Math.ceil(size * 1.5);
  const ctx = c.getContext('2d');
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 12, c.height / 2);
  return c;
}

/* ---------- Cena ---------- */
export function createStructureScene(canvas, { isMobile = false, lowPower = false, reducedMotion = false } = {}) {
  const lite = isMobile || lowPower;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !lite, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lite ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);

  const disposables = [];
  const track = (o) => { disposables.push(o); return o; };

  const root = new THREE.Group(); // escala, posição e inclinação do mouse
  const spin = new THREE.Group(); // giro em torno do eixo vertical
  root.add(spin);
  scene.add(root);

  /* ----- Malha estrutural ----- */
  const NX = lite ? 4 : 5;   // linhas de pilares em x
  const NZ = 3;              // linhas de pilares em z
  const FL = lite ? 6 : 7;   // pavimentos
  const SP = 1.2;            // vão (1,2 u = 6,00 m)
  const FH = 0.6;            // pé-direito (0,6 u = 3,00 m)
  const H = FL * FH;
  const xs = Array.from({ length: NX }, (_, i) => (i - (NX - 1) / 2) * SP);
  const zs = Array.from({ length: NZ }, (_, i) => (i - (NZ - 1) / 2) * SP);
  const x0 = xs[0];
  const x1 = xs[NX - 1];
  const z0 = zs[0];
  const z1 = zs[NZ - 1];

  const lines = [];
  const fills = [];
  const joints = []; // [x, y, z, order]
  const add = (fn) => { lines.push(fn(true)); fills.push(fn(false)); };

  // ordem de montagem: 0 → 0,12 fundações; depois um bloco por pavimento
  const FOUND = 0.12;
  const per = (1 - FOUND - 0.08) / FL;
  const colT = [0.11, 0.11];
  const beamT = [0.07, 0.08];

  xs.forEach((x, i) => zs.forEach((z, k) => {
    const o = ((i + k) / (NX + NZ)) * FOUND * 0.8;
    // estaca abaixo do terreno + bloco de coroamento
    add((e) => memberGeo([x, -0.02, z], [x, -1.1, z], [0.07, 0.07], K.PILE, o, e));
    add((e) => memberGeo([x, -0.18, z], [x, 0.02, z], [0.34, 0.34], K.PILE, o + 0.01, e));
  }));

  for (let f = 0; f < FL; f++) {
    const yb = f * FH;
    const yt = yb + FH;
    const base = FOUND + f * per;
    xs.forEach((x, i) => zs.forEach((z, k) => {
      const o = base + ((i + k) / (NX + NZ)) * per * 0.35;
      add((e) => memberGeo([x, yb, z], [x, yt, z], colT, K.COL, o, e));
      joints.push([x, yt, z, base + per * 0.55]);
    }));
    // vigas em x e em z
    zs.forEach((z) => xs.slice(0, -1).forEach((x, i) => {
      const o = base + per * (0.35 + (i / NX) * 0.3);
      add((e) => memberGeo([x, yt - 0.04, z], [xs[i + 1], yt - 0.04, z], beamT, K.BEAM, o, e));
    }));
    xs.forEach((x, i) => zs.slice(0, -1).forEach((z, k) => {
      const o = base + per * (0.4 + (i / NX) * 0.3);
      add((e) => memberGeo([x, yt - 0.04, z], [x, yt - 0.04, zs[k + 1]], beamT, K.BEAM, o, e));
    }));
    // laje do pavimento
    lines.push(slabGeo(x0 - 0.12, x1 + 0.12, z0 - 0.12, z1 + 0.12, yt + 0.01, 0.05, base + per * 0.75, true));
    fills.push(slabGeo(x0 - 0.12, x1 + 0.12, z0 - 0.12, z1 + 0.12, yt + 0.01, 0.05, base + per * 0.75, false));
  }

  // contraventamento em X nas duas faces laterais (núcleo rígido)
  for (let f = 0; f < FL; f++) {
    const yb = f * FH;
    const yt = yb + FH;
    const o = 0.9 + (f / FL) * 0.08;
    [x0, x1].forEach((x) => {
      add((e) => memberGeo([x, yb, z0], [x, yt, zs[1]], [0.035, 0.035], K.BRACE, o, e));
      add((e) => memberGeo([x, yb, zs[1]], [x, yt, z0], [0.035, 0.035], K.BRACE, o, e));
    });
  }

  /* ----- Grua (só traço, sem preenchimento) ----- */
  const craneSeg = [];
  const cx = x0 - 1.2;
  const cz = z0 - 0.9;
  const mastH = H + 0.9;
  const mw = 0.16;
  const corners = [[-mw, -mw], [mw, -mw], [mw, mw], [-mw, mw]];
  corners.forEach(([dx, dz]) => craneSeg.push([cx + dx, 0, cz + dz], [cx + dx, mastH, cz + dz]));
  for (let y = 0; y < mastH - 0.01; y += 0.32) {
    for (let c = 0; c < 4; c++) {
      const [ax, az] = corners[c];
      const [bx, bz] = corners[(c + 1) % 4];
      craneSeg.push([cx + ax, y, cz + az], [cx + bx, y + 0.32, cz + bz]);
      craneSeg.push([cx + ax, y, cz + az], [cx + bx, y, cz + bz]);
    }
  }
  const jib = new THREE.Group();
  jib.position.set(cx, mastH, cz);
  const jibSeg = [];
  const jl = 3.2;
  const jc = 1.0;
  jibSeg.push([-jc, 0, -0.1], [jl, 0, -0.1], [-jc, 0, 0.1], [jl, 0, 0.1], [-jc, 0.32, 0], [jl * 0.8, 0.32, 0]);
  for (let x = -jc; x < jl - 0.01; x += 0.3) {
    jibSeg.push([x, 0, -0.1], [x + 0.3, 0.32 * (x + 0.3 < jl * 0.8 ? 1 : 0), 0]);
    jibSeg.push([x, 0, 0.1], [x + 0.3, 0.32 * (x + 0.3 < jl * 0.8 ? 1 : 0), 0]);
  }
  jibSeg.push([0, 0.32, 0], [0, 0.9, 0], [0, 0.9, 0], [jl * 0.8, 0.32, 0], [0, 0.9, 0], [-jc, 0.1, 0]);
  // cabo e gancho
  jibSeg.push([2.2, 0, 0], [2.2, -1.4, 0], [2.1, -1.4, 0], [2.3, -1.4, 0]);

  const craneLineGeo = (segs, orderFn) => {
    const g = new THREE.BufferGeometry().setFromPoints(segs.map((p) => new THREE.Vector3(...p)));
    const n = g.attributes.position.count;
    const piv = new Float32Array(n * 3);
    const ord = new Float32Array(n);
    for (let i = 0; i < n; i += 2) {
      const a = segs[i];
      piv.set(a, i * 3); piv.set(a, (i + 1) * 3);
      ord[i] = ord[i + 1] = orderFn(a);
    }
    g.setAttribute('aPivot', new THREE.BufferAttribute(piv, 3));
    g.setAttribute('aOrder', new THREE.BufferAttribute(ord, 1));
    g.setAttribute('aKind', new THREE.BufferAttribute(new Float32Array(n).fill(K.CRANE), 1));
    return g;
  };

  /* ----- Materiais ----- */
  const uniforms = {
    uBuild: { value: 0 },
    uTime: { value: 0 },
    uSway: { value: 0 },
    uStress: { value: 0 },
    uFlow: { value: 0 },
    uCrane: { value: 1 },
    uH: { value: H },
    uSize: { value: lite ? 16 : 18 },
    uLine: { value: new THREE.Color(LINE) },
    uSteel: { value: new THREE.Color(STEEL) },
    uOrange: { value: new THREE.Color(ORANGE) },
    uAmber: { value: new THREE.Color(AMBER) },
  };
  const lineMat = track(new THREE.ShaderMaterial({ vertexShader: lineVert, fragmentShader: lineFrag, uniforms, transparent: true, depthWrite: false }));
  const fillMat = track(new THREE.ShaderMaterial({ vertexShader: fillVert, fragmentShader: fillFrag, uniforms, transparent: true, depthWrite: false }));
  const pointMat = track(new THREE.ShaderMaterial({ vertexShader: pointVert, fragmentShader: pointFrag, uniforms, transparent: true, depthWrite: false }));

  const lineGeo = track(mergeGeometries(lines));
  const fillGeo = track(mergeGeometries(fills));
  lines.forEach((g) => g.dispose());
  fills.forEach((g) => g.dispose());
  const fillMesh = new THREE.Mesh(fillGeo, fillMat);
  const lineMesh = new THREE.LineSegments(lineGeo, lineMat);
  fillMesh.renderOrder = 1;
  lineMesh.renderOrder = 2;
  spin.add(fillMesh, lineMesh);

  // nós (encontro pilar-viga)
  const jGeo = track(new THREE.BufferGeometry());
  const jp = new Float32Array(joints.length * 3);
  const jo = new Float32Array(joints.length);
  joints.forEach(([x, y, z, o], i) => { jp.set([x, y, z], i * 3); jo[i] = o; });
  jGeo.setAttribute('position', new THREE.BufferAttribute(jp, 3));
  jGeo.setAttribute('aPivot', new THREE.BufferAttribute(jp.slice(), 3));
  jGeo.setAttribute('aOrder', new THREE.BufferAttribute(jo, 1));
  jGeo.setAttribute('aKind', new THREE.BufferAttribute(new Float32Array(joints.length).fill(K.COL), 1));
  const points = new THREE.Points(jGeo, pointMat);
  points.renderOrder = 3;
  spin.add(points);

  const mastGeo = track(craneLineGeo(craneSeg, (a) => 0.02 + (a[1] / mastH) * 0.1));
  const jibGeo = track(craneLineGeo(jibSeg, () => 0.13));
  // a grua "sobe" junto com o prédio: o mastro escala e a lança acompanha o topo
  const mast = new THREE.LineSegments(mastGeo, lineMat);
  mast.position.set(0, 0, 0);
  const mastPivot = new THREE.Group();
  mastPivot.add(mast);
  spin.add(mastPivot);
  jib.add(new THREE.LineSegments(jibGeo, lineMat));
  spin.add(jib);

  /* ----- Terreno quadriculado ----- */
  const groundMat = track(new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: groundFrag,
    uniforms: { uLine: uniforms.uLine, uFade: { value: 1 } },
    transparent: true,
    depthWrite: false,
  }));
  const ground = new THREE.Mesh(track(new THREE.PlaneGeometry(16, 16)), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.001;
  spin.add(ground);

  /* ----- Cotas (linhas de dimensão com texto) ----- */
  const dimMat = track(new THREE.LineBasicMaterial({ color: LINE, transparent: true, opacity: 0.6 }));
  const dimPts = [];
  const zd = z1 + 0.75;
  dimPts.push([x0, 0, zd], [x1, 0, zd]);
  xs.forEach((x) => dimPts.push([x, 0, zd - 0.12], [x, 0, zd + 0.12], [x - 0.06, 0, zd + 0.06], [x + 0.06, 0, zd - 0.06]));
  const xh = x1 + 0.75;
  dimPts.push([xh, 0, z1], [xh, H, z1]);
  for (let f = 0; f <= FL; f++) dimPts.push([xh - 0.1, f * FH, z1], [xh + 0.1, f * FH, z1]);
  const dimGeo = track(new THREE.BufferGeometry().setFromPoints(dimPts.map((p) => new THREE.Vector3(...p))));
  const dims = new THREE.LineSegments(dimGeo, dimMat);
  spin.add(dims);

  const labels = [];
  const addLabel = (text, pos, h, color = LINE, minBuild = 0) => {
    const c = labelTexture(text, color);
    const tex = track(new THREE.CanvasTexture(c));
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = track(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 }));
    const sp = new THREE.Sprite(mat);
    sp.scale.set((h * c.width) / c.height, h, 1);
    sp.position.set(...pos);
    sp.userData = { text, color, h, minBuild, canvas: c };
    spin.add(sp);
    labels.push(sp);
  };
  const span = `${NX - 1} × 6,00 m`;
  addLabel(span, [0, 0.02, zd + 0.42], 0.22, LINE, 0.05);
  addLabel(`${FL} pav. · ${(FL * 3).toFixed(1).replace('.', ',')} m`, [xh + 0.55, H * 0.5, z1], 0.22, LINE, 0.9);
  addLabel('Estaca Ø 40', [x0 - 0.2, -0.75, z0], 0.18, LINE, 0.05);
  addLabel('P1 30×60', [x0 + 0.05, FH * 1.5, z1 + 0.35], 0.18, AMBER, 0.2);
  addLabel('V204 20×50', [0.2, FH * 2 + 0.2, z1 + 0.3], 0.18, AMBER, 0.35);
  addLabel('L301 h=12', [x1 - 0.2, FH * 3 + 0.2, z0 - 0.35], 0.18, AMBER, 0.5);
  addLabel('fck 30 MPa', [0, H + 0.3, z0], 0.2, LINE, 0.95);

  // redesenha as cotas quando a fonte mono chegar
  if (document.fonts?.load) {
    document.fonts.load('500 56px "IBM Plex Mono"').then(() => {
      labels.forEach((sp) => {
        const { text, color, h } = sp.userData;
        const c = labelTexture(text, color);
        sp.material.map.image = c;
        sp.material.map.needsUpdate = true;
        sp.scale.set((h * c.width) / c.height, h, 1);
      });
    }).catch(() => {});
  }

  /* ----- Setas de vento ----- */
  const windGroup = new THREE.Group();
  const windMat = track(new THREE.LineBasicMaterial({ color: ORANGE, transparent: true, opacity: 0 }));
  const windPts = [];
  const arrows = lite ? 4 : 6;
  for (let i = 0; i < arrows; i++) {
    const y = 0.5 + (i / (arrows - 1)) * (H - 0.6);
    const len = 0.5 + (y / H) * 0.7; // perfil de vento cresce com a altura
    const z = (i % 2 ? 0.35 : -0.35);
    windPts.push([-len, y, z], [0, y, z], [-0.14, y + 0.08, z], [0, y, z], [-0.14, y - 0.08, z], [0, y, z]);
  }
  const windGeo = track(new THREE.BufferGeometry().setFromPoints(windPts.map((p) => new THREE.Vector3(...p))));
  windGroup.add(new THREE.LineSegments(windGeo, windMat));
  windGroup.position.x = x0 - 0.5;
  spin.add(windGroup);

  /* ----- Estado ----- */
  const rig = { intro: 0 };
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  let scrollP = 0;
  let gust = 0;
  let time = 0;
  let w = 1;
  let h = 1;
  let narrow = false;
  let stage = 0;
  let built = 0;

  // k = 0 com o texto do hero na tela; k = 1 com o prédio sozinho, centralizado
  let viewK = -1;
  const layoutView = (k) => {
    if (Math.abs(k - viewK) < 0.001) return;
    viewK = k;
    camera.aspect = w / h;
    if (narrow) {
      root.scale.setScalar((w < 520 ? 0.66 : 0.78) * (1 + k * 0.12));
      camera.setViewOffset(w, h, 0, -h * 0.25 * (1 - k * 0.75), w, h);
    } else {
      root.scale.setScalar(1 + k * 0.06);
      camera.setViewOffset(w, h, -w * 0.25 * (1 - k * 0.8), h * 0.02, w, h);
    }
    camera.updateProjectionMatrix();
  };
  const resize = () => {
    w = canvas.clientWidth || window.innerWidth;
    h = canvas.clientHeight || window.innerHeight;
    narrow = w < 900;
    renderer.setSize(w, h, false);
    const k = Math.max(viewK, 0);
    viewK = -1;
    layoutView(k);
  };
  camera.position.set(8.6, 5.2, 11.2);
  camera.lookAt(0, H * 0.42, 0);
  resize();

  const smooth = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
  const band = (p, a, b) => smooth((p - a) / (b - a));

  const update = (dt) => {
    time += reducedMotion ? 0 : dt;
    pointer.sx += (pointer.x - pointer.sx) * Math.min(1, dt * 3);
    pointer.sy += (pointer.y - pointer.sy) * Math.min(1, dt * 3);
    gust = Math.max(0, gust - dt * 0.45);

    const p = reducedMotion ? 1 : scrollP;
    const intro = rig.intro; // 1 → 0 na abertura
    // a abertura monta fundações e os primeiros pavimentos; o scroll completa o prédio
    const introBuild = 0.36 * (1 - intro);
    const target = reducedMotion ? 1 : Math.max(introBuild, 0.36 + 0.64 * band(p, 0.02, 0.48));
    built += (target - built) * Math.min(1, dt * 5);
    if (reducedMotion) built = 1;
    const flow = reducedMotion ? 0 : band(p, 0.5, 0.62);
    const stress = reducedMotion ? 0 : band(p, 0.74, 0.88);

    const u = uniforms;
    u.uBuild.value = built;
    u.uTime.value = time;
    u.uFlow.value = flow * (1 - stress * 0.7);
    u.uStress.value = stress;
    u.uSway.value = gust * gust;
    u.uCrane.value = 1 - band(p, 0.45, 0.6);

    layoutView(reducedMotion ? 0 : band(p, 0.06, 0.3));
    stage = reducedMotion ? 1 : p < 0.2 ? 0 : p < 0.5 ? 1 : p < 0.74 ? 2 : 3;

    root.rotation.x = -pointer.sy * 0.08;
    root.rotation.y = pointer.sx * 0.28;
    spin.rotation.y = -0.55 + (reducedMotion ? 0 : time * 0.03) + p * 0.85 + intro * 0.6;
    const floorsUp = Math.min(FL, Math.max(0, (built - FOUND) / per));
    const craneTop = Math.min(mastH, Math.max(FH * 2, floorsUp * FH) + 0.9);
    mastPivot.scale.y = craneTop / mastH;
    jib.position.y = craneTop;
    jib.rotation.y = reducedMotion ? 0.8 : Math.sin(time * 0.18) * 0.9 + 0.6;

    labels.forEach((sp) => {
      const vis = built > sp.userData.minBuild ? 1 : 0;
      const target2 = vis * (1 - flow * 0.6) * (1 - intro);
      sp.material.opacity += (target2 - sp.material.opacity) * Math.min(1, dt * 4);
    });
    dimMat.opacity = 0.55 * (1 - intro);
    windMat.opacity = Math.max(stress, gust * 0.8);
    windGroup.position.x = x0 - 0.5 + (reducedMotion ? 0 : ((time * 0.9) % 1) * 0.25 - 0.1);
    groundMat.uniforms.uFade.value = 1 - intro * 0.7;
  };

  return {
    rig,
    render(dt) {
      update(dt);
      renderer.render(scene, camera);
    },
    resize,
    setPointer(x, y) { pointer.x = x; pointer.y = y; },
    setScroll(p) { scrollP = p; },
    gust() { gust = 1; },
    currentStage() { return stage; },
    dispose() {
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          mats.forEach((m) => { m.map?.dispose(); m.dispose(); });
        }
      });
      disposables.forEach((d) => d.dispose?.());
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
