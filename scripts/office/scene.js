// The landing's office: one floor, a department per module of the app
// taking a sample campaign from the idea to the result. Everything is a pure
// function of the time, so any frame can be drawn on its own and the last one
// joins the first. render.mjs turns it into the video. See README.md.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export const DURATION = 60;

// What is said, by whom and when (seconds). The texts are drawn by the page
// over the video, so they stay sharp; `step` is the department at work.
export const LINES = [
  { from: 1.0, to: 4.4, who: "negocio", text: "Esto vende el negocio y estos son sus precios." },
  { from: 5.8, to: 9.0, who: "ideas", text: "La competencia no ofrece nada los viernes. Hagamos un 2x1." },
  { from: 12.1, to: 14.8, who: "crear", text: "Escribo el guion y grabo un video de 30 segundos." },
  { from: 15.0, to: 17.0, who: "ideas", text: "Que empiece con la masa." },
  { from: 19.9, to: 22.3, who: "crear", text: "Así quedó. ¿Lo publicamos?" },
  { from: 22.6, to: 24.6, who: "tu", text: "Aprobado" },
  { from: 27.2, to: 30.5, who: "publicar", text: "Al calendario: viernes a las 6, en las cuatro redes." },
  { from: 32.3, to: 35.3, who: "responder", text: "Preguntan el precio. Respondo con lo que aprobó el negocio." },
  { from: 35.8, to: 38.2, who: "responder", text: "Mesa reservada, viernes a las 8." },
  { from: 38.6, to: 41.3, who: "responder", text: "Si alguien no reserva, le escribo después, con su permiso." },
  { from: 43.0, to: 46.0, who: "medir", text: "31 consultas y 12 ventas. Fue lo que más vendió." },
  { from: 48.6, to: 51.8, who: "negocio", text: "Lo guardo: aquí funcionan los viernes y los videos de la masa." },
  { from: 54.3, to: 57.2, who: "ideas", text: "Ya sé qué proponer la próxima semana." },
];

const C = {
  niebla: "#f1f8ff", brisa: "#9dcbff", zafiro: "#395c8e", crepusculo: "#1e3a8a", noche: "#0b1a33",
  sky: "#dcebfb", floor: "#e6eef8", wall: "#fafcff", wood: "#d9b48a", woodDark: "#b98d60", white: "#ffffff",
  leaf: "#4f8f78", leaf2: "#6fae92", pot: "#e8edf4", orange: "#f2994a", metal: "#8fa3bf",
};

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (v) => { const x = clamp(v); return x * x * x * (x * (x * 6 - 15) + 10); };
const between = (t, a, b) => ease((t - a) / (b - a));
const wave = (t, turns, phase = 0) => Math.sin((2 * Math.PI * turns * t) / DURATION + phase); // whole turns: it loops
const CAMERA_SIDE = Math.PI / 4;

const mats = new Map();
function mat(color, extra) {
  const key = color + JSON.stringify(extra ?? {});
  if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.78, metalness: 0, ...extra }));
  return mats.get(key);
}
function add(parent, geometry, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}
const box = (p, w, h, d, color, x, y, z, r = 0.04) =>
  add(p, new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), mat(color), x, y, z);
const cyl = (p, r1, r2, h, color, x, y, z) => add(p, new THREE.CylinderGeometry(r1, r2, h, 40), mat(color), x, y, z);
const ball = (p, r, color, x, y, z) => add(p, new THREE.SphereGeometry(r, 32, 24), mat(color), x, y, z);
const capsule = (p, r, l, color, x, y, z) => add(p, new THREE.CapsuleGeometry(r, l, 8, 20), mat(color), x, y, z);
function group(parent, x = 0, y = 0, z = 0, turn = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = turn;
  parent.add(g);
  return g;
}

// A lit screen, redrawn on every frame by `draw(ctx, w, h, t)`.
const screens = [];
function screen(parent, w, h, x, y, z, draw, { turn = 0, px = 260, frame = C.noche } = {}) {
  const g = group(parent, x, y, z, turn);
  if (frame) box(g, w + 0.12, h + 0.12, 0.08, frame, 0, 0, -0.05, 0.05);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * px);
  canvas.height = Math.round(h * px);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 16;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }));
  m.position.z = 0.002;
  g.add(m);
  screens.push({ canvas, texture, draw });
  return g;
}
function rr(c, x, y, w, h, r, fill) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = fill;
  c.fill();
}
function label(c, text, x, y, size, color, align = "left", weight = 800) {
  c.font = `${weight} ${size}px Manrope, "Segoe UI", Arial, sans-serif`;
  c.textAlign = align;
  c.textBaseline = "middle";
  c.fillStyle = color;
  c.fillText(text, x, y);
}
function pizza(c, x, y, r, turn = 0) {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  const disc = (rad, color, px = 0, py = 0) => { c.beginPath(); c.arc(px, py, rad, 0, 7); c.fillStyle = color; c.fill(); };
  disc(r, "#d99a52");
  disc(r * 0.86, "#f7c65b");
  for (let i = 0; i < 7; i++) disc(r * 0.14, "#d4543a", Math.cos(i * 0.9 + 0.3) * r * (i % 2 ? 0.58 : 0.34), Math.sin(i * 0.9 + 0.3) * r * (i % 2 ? 0.58 : 0.34));
  for (let i = 0; i < 6; i++) disc(r * 0.06, "#4f8f58", Math.cos(i * 1.05) * r * 0.62, Math.sin(i * 1.05) * r * 0.62);
  c.restore();
}

// ---------------------------------------------------------------------------
// People
// ---------------------------------------------------------------------------

function person({ skin, hair, top, legs, style = "short", headset = false, scale = 1 }) {
  const root = new THREE.Group();
  root.scale.setScalar(scale);
  const body = group(root, 0, 0, 0);
  const hips = group(body, 0, 0.74, 0);
  box(hips, 0.38, 0.22, 0.25, legs, 0, 0.02, 0, 0.1);
  const torso = group(hips, 0, 0.08, 0);
  const trunk = add(torso, new THREE.CapsuleGeometry(0.2, 0.28, 10, 24), mat(top), 0, 0.3, 0);
  trunk.scale.set(1.08, 1, 0.78);
  cyl(torso, 0.065, 0.075, 0.14, skin, 0, 0.63, 0);

  const head = group(torso, 0, 0.7, 0);
  const skull = ball(head, 0.2, skin, 0, 0.15, 0);
  skull.scale.set(0.94, 1.06, 0.96);
  const cap = add(head, new THREE.SphereGeometry(0.216, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.52), mat(hair), 0, 0.17, -0.018);
  cap.rotation.x = -0.52;
  cap.scale.set(0.98, 1.06, 1);
  const nape = ball(head, 0.19, hair, 0, 0.13, -0.05);
  nape.scale.set(1.02, 1, 0.92);
  if (style === "bun") ball(head, 0.095, hair, 0, 0.41, -0.09);
  if (style === "long") {
    const l = add(head, new THREE.CapsuleGeometry(0.17, 0.2, 8, 20), mat(hair), 0, 0.02, -0.09);
    l.scale.set(1.12, 1, 0.62);
  }
  if (style === "curly") for (let i = 0; i < 9; i++) ball(head, 0.095, hair, Math.cos(i * 0.7) * 0.16, 0.3 + (i % 3) * 0.035, Math.sin(i * 0.7) * 0.15 - 0.05);
  if (style === "beard") {
    const b = ball(head, 0.15, hair, 0, 0.04, 0.055);
    b.scale.set(1.02, 0.72, 0.86);
  }
  for (const s of [-1, 1]) {
    ball(head, 0.022, C.noche, s * 0.07, 0.165, 0.182);
    ball(head, 0.035, skin, s * 0.188, 0.14, 0);
  }
  if (headset) {
    const band = add(head, new THREE.TorusGeometry(0.222, 0.018, 12, 40, Math.PI), mat(C.noche), 0, 0.17, 0);
    band.scale.y = 1.12;
    for (const s of [-1, 1]) ball(head, 0.055, C.noche, s * 0.215, 0.15, 0);
    capsule(head, 0.012, 0.13, C.noche, 0.15, 0.075, 0.13).rotation.set(1.1, 0.5, 0);
  }
  const mouth = ball(head, 0.026, "#8c3b34", 0, 0.075, 0.19);

  const arm = (s) => {
    const shoulder = group(torso, s * 0.245, 0.46, 0);
    capsule(shoulder, 0.066, 0.2, top, 0, -0.13, 0);
    const elbow = group(shoulder, 0, -0.27, 0);
    capsule(elbow, 0.054, 0.18, style === "beard" || style === "bun" ? skin : top, 0, -0.1, 0);
    ball(elbow, 0.066, skin, 0, -0.25, 0);
    return { shoulder, elbow };
  };
  const leg = (s) => {
    const hip = group(hips, s * 0.105, -0.04, 0);
    capsule(hip, 0.088, 0.22, legs, 0, -0.16, 0);
    const knee = group(hip, 0, -0.34, 0);
    capsule(knee, 0.074, 0.2, legs, 0, -0.13, 0);
    box(knee, 0.15, 0.1, 0.27, C.white, 0, -0.31, 0.05, 0.05);
    return { hip, knee };
  };
  return { root, body, hips, torso, head, mouth, left: arm(1), right: arm(-1), legL: leg(1), legR: leg(-1) };
}

function pose(p, { phase = 0, stride = 0, talk = 0, t = 0, seed = 0, sit = false, type = 0, carry = 0 }) {
  const swing = Math.sin(phase) * stride;
  const breath = wave(t, 13, seed) * 0.012;
  p.body.position.y = (sit ? -0.22 : 0) + Math.abs(Math.cos(phase)) * 0.045 * stride;
  p.torso.rotation.set(sit ? 0.1 : 0.05 * stride, swing * 0.12, 0);
  p.torso.scale.y = 1 + breath;
  p.head.rotation.set(
    (type ? 0.2 : 0) + wave(t, 7, seed * 2) * 0.04 + talk * Math.sin(t * 7.1) * 0.05,
    wave(t, 4, seed * 3) * (type ? 0.1 : 0.2) + talk * Math.sin(t * 3.3) * 0.1,
    talk * Math.sin(t * 4.3) * 0.04
  );
  p.mouth.scale.set(1.1, 0.3 + talk * (0.5 + 0.5 * Math.sin(t * 19)) * 1.1, 0.5);
  if (sit) {
    for (const l of [p.legL, p.legR]) { l.hip.rotation.x = -1.5; l.knee.rotation.x = 1.5; }
  } else {
    p.legL.hip.rotation.x = -swing * 0.62;
    p.legR.hip.rotation.x = swing * 0.62;
    p.legL.knee.rotation.x = Math.max(0, Math.cos(phase)) * 0.75 * stride;
    p.legR.knee.rotation.x = Math.max(0, -Math.cos(phase)) * 0.75 * stride;
  }
  const set = (a, s) => {
    let up = swing * 0.6 * s, out = 0.09 * s, bend = -0.22 - stride * 0.4;
    const g = talk * (0.5 + 0.5 * Math.sin(t * 3.7 + (s > 0 ? 0 : 1.9)));
    up += -0.55 * g - 0.18 * talk;
    out += 0.24 * g * s;
    bend += -0.95 * g - 0.35 * talk;
    if (type) {
      up = -0.72;
      out = -0.1 * s;
      bend = -0.92 + Math.sin(t * 17 + s * 1.4) * 0.05 * type;
    }
    if (carry) {
      up += (-0.62 - up) * carry;
      out += (-0.16 * s - out) * carry;
      bend += (-1.05 - bend) * carry;
    }
    a.shoulder.rotation.set(up, 0, out);
    a.elbow.rotation.x = bend;
  };
  set(p.left, 1);
  set(p.right, -1);
}

// ---------------------------------------------------------------------------
// Where each one is
// ---------------------------------------------------------------------------

// Around the central table: [across the screen, towards the camera].
const spot = (s, d) => [(s + d) / Math.SQRT2, (d - s) / Math.SQRT2];
// The floor is drawn in two halves with their own origin: the west one (your
// business, results) and the east one (the rest, around the table).
const HALF = 4.35;
const west = (x, z) => [x - HALF, z];
const east = (x, z) => [x + HALF, z];
const TABLE = east(0, 0);
const HOME = {
  negocio: west(-5.6, -2.6), ideas: east(-6.4, -2.4), crear: east(5.5, -1.7),
  medir: west(-3.3, 1.9), responder: east(-7.0, 4.1), publicar: east(1.9, 4.1),
};
const MEET = { ideas: east(...spot(-1.6, -0.75)), responder: east(...spot(-2.0, 0.95)), crear: east(...spot(1.6, -0.75)), publicar: east(...spot(2.05, 0.95)) };
const VISIT = { ideas: east(2.55, -2.35), medir: west(-3.9, -2.1), negocio: [-3.7, -1.5] };

const LEADS = {
  negocio: {
    look: { skin: "#c98f68", hair: "#2a2230", top: "#2f7f8f", legs: C.noche, style: "short" },
    walks: [
      { from: 51.9, to: 54.2, path: [HOME.negocio, [-8.4, -1.2], [-6.0, -1.0], VISIT.negocio] },
      { from: 57.2, to: 59.5, path: [VISIT.negocio, [-6.0, -1.0], [-8.4, -1.2], HOME.negocio] },
    ],
    looks: [[0, CAMERA_SIDE * 0.6], [48.0, VISIT.medir], [54.2, HOME.ideas], [59.5, CAMERA_SIDE * 0.6]],
  },
  ideas: {
    look: { skin: "#e8b48f", hair: "#4a2c20", top: C.brisa, legs: C.crepusculo, style: "long" },
    walks: [
      { from: 8.9, to: 12.0, path: [HOME.ideas, east(-3.8, -1.4), east(0.2, -1.75), VISIT.ideas] },
      { from: 17.1, to: 19.6, path: [VISIT.ideas, east(0.2, -2.1), east(-1.3, -1.2), MEET.ideas] },
      { from: 24.7, to: 27.4, path: [MEET.ideas, east(-3.0, -1.2), HOME.ideas] },
    ],
    looks: [[0, CAMERA_SIDE * 0.6], [12.0, 1.45], [19.6, TABLE], [27.4, CAMERA_SIDE * 0.6], [53.4, VISIT.negocio], [57.4, CAMERA_SIDE * 0.6]],
  },
  crear: {
    look: { skin: "#a8704c", hair: "#1d1a22", top: C.orange, legs: "#2c3f5e", style: "beard" },
    walks: [
      { from: 17.4, to: 19.7, path: [HOME.crear, east(2.6, -1.7), MEET.crear] },
      { from: 24.7, to: 27.0, path: [MEET.crear, east(2.6, -1.7), HOME.crear] },
    ],
    looks: [[0, 2.6], [10.9, -1.4], [12.5, -0.5], [14.9, -1.2], [19.7, CAMERA_SIDE * 0.4], [22.5, TABLE], [27.0, 2.6]],
  },
  publicar: {
    look: { skin: "#f0c8a6", hair: "#c07a3e", top: C.crepusculo, legs: "#7f93b2", style: "bun" },
    walks: [
      { from: 17.0, to: 19.5, path: [HOME.publicar, east(1.3, 2.2), east(2.2, 0.8), MEET.publicar] },
      { from: 24.7, to: 26.9, path: [MEET.publicar, east(2.2, 0.8), east(1.3, 2.2), HOME.publicar] },
    ],
    looks: [[0, 2.4], [19.5, TABLE], [26.9, CAMERA_SIDE * 1.3], [31.0, 2.4]],
  },
  responder: {
    look: { skin: "#e8b48f", hair: "#1d1a22", top: "#1f9d6b", legs: "#2c3f5e", style: "short", headset: true },
    walks: [
      { from: 16.2, to: 19.6, path: [HOME.responder, east(-6.9, 1.6), east(-4.0, 0.7), MEET.responder] },
      { from: 24.7, to: 28.2, path: [MEET.responder, east(-4.0, 0.7), east(-6.9, 1.6), HOME.responder] },
    ],
    looks: [[0, 2.2], [19.6, TABLE], [28.2, 2.2], [32.0, CAMERA_SIDE * 1.3], [41.6, 2.2]],
  },
  medir: {
    look: { skin: "#7d4f36", hair: "#17141a", top: "#5f8fd0", legs: C.noche, style: "curly" },
    walks: [
      { from: 46.0, to: 48.3, path: [HOME.medir, west(-3.7, 0), VISIT.medir] },
      { from: 52.2, to: 54.5, path: [VISIT.medir, west(-3.7, 0), HOME.medir] },
    ],
    looks: [[0, -1.4], [42.4, CAMERA_SIDE * 1.2], [48.3, HOME.negocio], [54.5, -1.4]],
  },
};

for (const lead of Object.values(LEADS)) {
  for (const w of lead.walks) {
    w.curve = new THREE.CatmullRomCurve3(w.path.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, "centripetal");
    w.length = w.curve.getLength();
  }
}
// Quick start and stop, steady in between.
const pace = (u) => { const x = clamp(u); const s = x * x * (3 - 2 * x); return 0.55 * x + 0.45 * s; };

function placeOf(lead, t) {
  let at = lead.walks[0].path[0];
  for (const w of lead.walks) {
    if (t >= w.to) at = w.path.at(-1);
    else if (t > w.from) {
      const u = pace((t - w.from) / (w.to - w.from));
      const p = w.curve.getPointAt(u);
      const d = w.curve.getTangentAt(u);
      const stride = Math.min(1, (t - w.from) / 0.25, (w.to - t) / 0.25);
      return { x: p.x, z: p.z, angle: Math.atan2(d.x, d.z), stride, phase: (u * w.length * Math.PI) / 0.72 };
    }
  }
  const look = lead.looks.filter(([from]) => from <= t).at(-1)[1];
  const angle = Array.isArray(look) ? Math.atan2(look[0] - at[0], look[1] - at[1]) : look;
  return { x: at[0], z: at[1], angle, stride: 0, phase: 0 };
}
function facing(lead, t) {
  let x = 0, z = 0;
  for (let i = -5; i <= 5; i++) {
    const a = placeOf(lead, (t + i * 0.06 + DURATION) % DURATION).angle;
    x += Math.sin(a);
    z += Math.cos(a);
  }
  return Math.atan2(x, z);
}
const talking = (who, t) => {
  const l = LINES.find((x) => x.who === who && t > x.from - 0.1 && t < x.to);
  return l ? Math.min(1, (t - l.from + 0.1) / 0.3, (l.to - t) / 0.5) : 0;
};

// ---------------------------------------------------------------------------
// Camera: [seconds, what it looks at (x, z), height of the view]
// ---------------------------------------------------------------------------

const WIDE = [-0.35, -0.35, 20.8];
const SHOTS = [
  [0, WIDE], [0.4, WIDE], [2.0, [-7.9, -3.6, 8.3]], [4.5, [-7.8, -3.6, 8.1]], [6.2, [0.5, -3.6, 8.2]], [8.9, [0.6, -3.6, 8]],
  [11.9, [7.9, -2.9, 8.2]], [17.0, [8.05, -3.0, 7.8]], [19.6, [HALF, 0, 7.2]], [24.6, [HALF, 0, 6.9]],
  [27.2, [7.7, 2.8, 8.2]], [30.5, [7.8, 2.8, 7.9]], [32.3, [-0.7, 2.9, 7.6]], [41.3, [-0.7, 2.9, 7.2]],
  [43.0, [-9.25, 2.4, 8.2]], [46.0, [-9.25, 2.2, 8]], [48.2, [-8.0, -3.3, 8]], [51.8, [-7.9, -3.3, 7.8]],
  [54.2, [-0.4, -3.3, 8.2]], [57.2, [-0.3, -3.3, 8]], [59.5, WIDE], [DURATION, WIDE],
];
function shot(t) {
  const i = SHOTS.findIndex(([at]) => at > t);
  if (i < 1) return WIDE;
  const [a, from] = SHOTS[i - 1];
  const [b, to] = SHOTS[i];
  const k = between(t, a, b);
  return from.map((v, n) => v + (to[n] - v) * k);
}

// ---------------------------------------------------------------------------
// The floor
// ---------------------------------------------------------------------------

function plant(p, x, z, s = 1) {
  const g = group(p, x, 0, z);
  g.scale.setScalar(s);
  cyl(g, 0.25, 0.19, 0.46, C.pot, 0, 0.23, 0);
  for (let i = 0; i < 11; i++) {
    const leaf = add(g, new THREE.SphereGeometry(0.17, 16, 12), mat(i % 2 ? C.leaf : C.leaf2));
    const a = i * 2.4, tilt = 0.25 + (i % 4) * 0.2;
    leaf.scale.set(0.5, 2.1, 0.22);
    leaf.position.set(Math.sin(a) * tilt * 0.55, 0.86 - tilt * 0.12 + (i % 3) * 0.08, Math.cos(a) * tilt * 0.55);
    leaf.rotation.set(Math.cos(a) * tilt, a, -Math.sin(a) * tilt);
  }
}
function desk(p, x, z, turn, w = 1.9) {
  const g = group(p, x, 0, z, turn);
  box(g, w, 0.07, 0.85, C.wood, 0, 0.8, 0, 0.03);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, 0.06, 0.78, 0.06, C.white, sx * (w / 2 - 0.1), 0.39, sz * 0.33, 0.02);
  return g;
}
function laptop(g, x, z) {
  box(g, 0.5, 0.025, 0.34, C.metal, x, 0.85, z, 0.01);
  const lid = box(g, 0.5, 0.33, 0.022, "#a9bad2", x, 1.0, z + 0.2, 0.01);
  lid.rotation.x = 0.22;
}
function mug(g, x, z, color = C.crepusculo) { cyl(g, 0.05, 0.045, 0.11, color, x, 0.89, z); }
function chair(p, x, z, turn, color) {
  const g = group(p, x, 0, z, turn);
  box(g, 0.52, 0.09, 0.5, color, 0, 0.5, 0, 0.04);
  box(g, 0.5, 0.52, 0.08, color, 0, 0.86, -0.25, 0.04);
  cyl(g, 0.035, 0.035, 0.42, C.metal, 0, 0.27, 0);
  cyl(g, 0.26, 0.28, 0.05, C.metal, 0, 0.04, 0);
}

// Someone at a desk, facing the camera's side.
const seated = [];
function worker(p, x, z, turn, look, seed, chairColor = C.zafiro) {
  const g = group(p, x, 0, z, turn);
  chair(g, 0, -0.75, 0, chairColor);
  const who = person(look);
  who.root.position.set(0, 0, -0.7);
  g.add(who.root);
  seated.push({ who, seed });
  const d = desk(g, 0, 0, 0);
  laptop(d, 0, -0.05);
  mug(d, 0.62, 0.08, seed % 2 ? C.orange : C.crepusculo);
  box(d, 0.3, 0.05, 0.22, C.brisa, -0.62, 0.86, 0.05, 0.01);
  return g;
}

function floorName(p, text, x, z) {
  const w = 3.6, h = 0.8;
  const canvas = document.createElement("canvas");
  canvas.width = w * 220;
  canvas.height = h * 220;
  label(canvas.getContext("2d"), text, 0, canvas.height / 2, 150, C.zafiro);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 16;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.set(x + w / 2, 0.065, z);
  p.add(m);
}

export function build(canvas, width, height) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: "high-performance" });
  renderer.setSize(width, height, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(C.sky);
  scene.add(new THREE.HemisphereLight("#ffffff", "#cddff5", 1.9));
  const sun = new THREE.DirectionalLight("#fff3e2", 1.8);
  sun.position.set(5, 16, 11);
  sun.castShadow = true;
  sun.shadow.mapSize.set(6144, 4096);
  sun.shadow.radius = 5;
  sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 17, bottom: -17, near: 1, far: 50 });
  scene.add(sun);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);

  // Slab, rugs and walls
  const L = 16 + 2 * HALF;
  box(scene, L, 0.5, 13, "#c5d6ea", 0, -0.27, 0, 0.12);
  box(scene, L - 0.2, 0.06, 12.8, C.floor, 0, 0, 0, 0.02);
  const RUGS = [
    ["Mi negocio", -1, -1, "#cfe6e6"], ["Ideas", 0, -1, "#c4dcf8"], ["Crear", 1, -1, "#f8dfc2"],
    ["Medir", -1, 1, "#c3d5ef"], ["Responder", 0, 1, "#cbe8da"], ["Publicar", 1, 1, "#b4d2f6"],
  ];
  for (const [name, col, row, color] of RUGS) {
    box(scene, 6.3, 0.05, 5.0, color, col * 2 * HALF, 0.02, row * 3.6, 0.02);
    floorName(scene, name, col * 2 * HALF - 2.95, row < 0 ? -1.55 : 5.65);
  }
  box(scene, L, 2.9, 0.2, C.wall, 0, 1.45, -6.4, 0.03);
  box(scene, 0.2, 2.9, 13, C.wall, -7.9 - HALF, 1.45, 0, 0.03);
  box(scene, L - 0.2, 0.14, 0.06, "#cddcee", 0, 0.09, -6.27, 0.01);
  box(scene, 0.06, 0.14, 12.8, "#cddcee", -7.77 - HALF, 0.09, 0, 0.01);
  const M = group(scene, -HALF);
  const W = group(scene, HALF);

  // ── Mi negocio: what the others work with, and what has been learned ──
  screen(M, 3.6, 1.75, -4.0, 1.65, -6.24, (c, w, h, t) => {
    rr(c, 0, 0, w, h, 0, "#ffffff");
    rr(c, 0, 0, w, 84, 0, "#2f7f8f");
    label(c, "Pizzería Don Leo", 34, 44, 44, "#ffffff");
    [["Qué vende", "Pizza de masa madre"], ["Precios", "Aprobados ✓"], ["Clientes", "Familias y oficinas"]].forEach(([a, b], i) => {
      label(c, a, 34, 136 + i * 106, 25, "#586b89", "left", 700);
      label(c, b, 34, 172 + i * 106, 32, C.noche);
    });
    rr(c, 450, 108, w - 480, h - 134, 18, "#e1f1f1");
    label(c, "Lo que mejor funciona", 474, 146, 32, "#1f6573");
    ["Viernes 2x1", "Videos de la masa", "A las 6 de la tarde"].forEach((text, i) => {
      const k = Math.min(between(t, 48.8 + i * 0.7, 49.4 + i * 0.7), 1 - between(t, 58.6, 59.5));
      rr(c, 474, 180 + i * 78, w - 528, 62, 12, "#ffffff");
      c.globalAlpha = k;
      rr(c, 474, 180 + i * 78, w - 528, 62, 12, "#2f7f8f");
      label(c, "✓ " + text, 492, 213 + i * 78, 30, "#ffffff");
      c.globalAlpha = 1;
    });
  }, { frame: "#b9cbe2" });
  for (const z of [-4.4, -2.5]) {
    box(M, 0.06, 1.5, 1.6, "#bcd9f7", -7.79, 1.75, z, 0.02);
    box(M, 0.09, 1.5, 0.06, C.white, -7.77, 1.75, z, 0.01);
    box(M, 0.12, 0.08, 1.75, C.white, -7.76, 0.98, z, 0.02);
  }
  worker(M, -2.6, -3.4, CAMERA_SIDE * 0.8, { skin: "#f0c8a6", hair: "#6b3f2a", top: C.white, legs: C.zafiro, style: "long" }, 4);
  plant(M, -7.1, -5.7, 1.2);

  // ── Ideas: the board where notes become a campaign ──
  screen(W, 3.4, 1.75, -2.75, 1.65, -6.24, (c, w, h, t) => {
    rr(c, 0, 0, w, h, 0, "#ffffff");
    label(c, "Oportunidades", 40, 52, 42, C.crepusculo);
    const notes = [[0, 0, C.brisa], [1, 0, "#ffd9a8"], [2, 0, "#cfe3fb"], [0, 1, "#cfe3fb"], [1, 1, C.brisa], [2, 1, "#ffd9a8"]];
    for (const [i, j, color] of notes) {
      rr(c, 40 + i * 150, 100 + j * 160, 130, 135, 8, color);
      rr(c, 56 + i * 150, 124 + j * 160, 92, 11, 5, "rgba(11,26,51,.35)");
      rr(c, 56 + i * 150, 148 + j * 160, 66, 11, 5, "rgba(11,26,51,.22)");
    }
    const k = Math.min(between(t, 6.6, 7.4), 1 - between(t, 58.8, 59.6));
    c.save();
    c.translate(690, 260);
    c.scale(0.7 + 0.3 * k, 0.7 + 0.3 * k);
    c.globalAlpha = k;
    rr(c, -175, -125, 350, 250, 18, C.crepusculo);
    label(c, "Viernes", 0, -48, 52, "#ffffff", "center");
    label(c, "2x1", 0, 42, 112, C.brisa, "center");
    c.restore();
  }, { frame: "#b9cbe2" });
  screen(W, 2.0, 1.45, -5.75, 1.7, -6.24, (c, w, h, t) => {
    rr(c, 0, 0, w, h, 0, "#13233f");
    label(c, "Competencia", 28, 48, 42, "#ffffff");
    [["Lun", 0.7], ["Mié", 0.55], ["Vie", 0.04], ["Sáb", 0.85]].forEach(([day, v], i) => {
      const y = 108 + i * 66;
      const here = i === 2 && t > 5.2 && t < 30;
      label(c, day, 28, y + 17, 30, here ? "#f2994a" : C.brisa);
      rr(c, 112, y, w - 142, 34, 8, "#27426b");
      rr(c, 112, y, (w - 142) * v + 8, 34, 8, here ? "#f2994a" : "#5f8fd0");
    });
  });
  worker(W, -2.6, -3.4, CAMERA_SIDE * 0.8, { skin: "#d99f78", hair: "#2a2230", top: C.white, legs: C.zafiro, style: "short" }, 1);
  plant(W, -0.55, -5.75, 0.95);

  // ── Crear: a small set, its camera and the editing screen ──
  const set = group(W, 2.6, 0, -5.0);
  box(set, 2.7, 2.35, 0.06, C.orange, 0, 1.2, -1.1, 0.02);
  box(set, 2.7, 0.03, 1.5, C.orange, 0, 0.06, -0.4, 0.01);
  cyl(set, 0.52, 0.42, 0.8, C.white, 0, 0.45, -0.35);
  const pie = group(set, 0, 0.9, -0.35);
  cyl(pie, 0.45, 0.45, 0.03, C.woodDark, 0, -0.03, 0);
  cyl(pie, 0.4, 0.38, 0.06, "#d99a52", 0, 0.01, 0);
  cyl(pie, 0.34, 0.34, 0.03, "#f7c65b", 0, 0.035, 0);
  for (let i = 0; i < 7; i++) cyl(pie, 0.055, 0.055, 0.02, "#d4543a", Math.cos(i * 0.9) * (i % 2 ? 0.24 : 0.13), 0.055, Math.sin(i * 0.9) * (i % 2 ? 0.24 : 0.13));
  const softbox = (x, z, turn) => {
    const g = group(W, x, 0, z, turn);
    cyl(g, 0.025, 0.025, 2.0, C.noche, 0, 1.0, 0);
    cyl(g, 0.3, 0.32, 0.03, C.noche, 0, 0.06, 0);
    const lamp = group(g, 0, 2.0, 0.08);
    lamp.rotation.x = 0.35;
    box(lamp, 0.8, 0.6, 0.16, C.noche, 0, 0, 0, 0.04);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.52), new THREE.MeshBasicMaterial({ color: "#fffaf0" }));
    glow.position.z = 0.085;
    lamp.add(glow);
  };
  softbox(0.95, -4.5, 2.2);
  const rig = group(W, 2.75, 0, -3.45, Math.PI);
  for (let i = 0; i < 3; i++) {
    const l = cyl(rig, 0.022, 0.022, 1.3, C.noche, Math.sin(i * 2.09) * 0.2, 0.63, Math.cos(i * 2.09) * 0.2);
    l.rotation.set(-Math.cos(i * 2.09) * 0.3, 0, Math.sin(i * 2.09) * 0.3);
  }
  box(rig, 0.26, 0.24, 0.42, C.noche, 0, 1.36, 0, 0.04);
  const lens = cyl(rig, 0.09, 0.1, 0.2, "#24364f", 0, 1.36, 0.28);
  lens.rotation.x = Math.PI / 2;
  const rec = ball(rig, 0.035, "#e5484d", 0.09, 1.51, -0.12);
  rec.material = new THREE.MeshBasicMaterial({ color: "#e5484d" });
  const filmer = person({ skin: "#f0c8a6", hair: "#6b3f2a", top: C.zafiro, legs: C.noche, style: "bun" });
  filmer.root.position.set(3.25, 0.04, -3.05);
  filmer.root.rotation.y = Math.PI + 0.45;
  W.add(filmer.root);
  // Editing on the wall
  screen(W, 2.3, 1.35, 5.9, 1.8, -6.22, (c, w, h, t) => {
    rr(c, 0, 0, w, h, 0, "#13233f");
    const done = clamp((t - 12.5) / 6);
    rr(c, 20, 20, w - 40, 212, 10, "#f2994a");
    pizza(c, w / 2, 126, 84 + 8 * wave(t, 6), t * 0.12);
    ["#9dcbff", "#f2994a", "#5f8fd0"].forEach((color, row) => {
      for (let i = 0; i < 5; i++) rr(c, 20 + i * 112, 250 + row * 30, [100, 84, 104, 70, 96][(i + row) % 5], 22, 5, i / 5 <= done || t < 11 || t > 27 ? color : "#27426b");
    });
    const x = 20 + ((t * 45) % (w - 40));
    rr(c, x, 242, 4, 100, 2, "#ffffff");
  });
  worker(W, 6.2, -4.75, Math.PI, { skin: "#d99f78", hair: "#17141a", top: "#cfe3fb", legs: C.crepusculo, style: "curly" }, 5, C.orange);
  plant(W, 7.2, -1.9, 1.05);

  // ── Publicar: the four networks and the hour of each ──
  const NETS = [["Instagram", "#d6417f", "#f2994a"], ["Facebook", "#1877f2", "#1877f2"], ["TikTok", "#0b0b0f", "#23f0e8"], ["YouTube", "#e5342b", "#e5342b"]];
  const wall = group(W, 4.75, 0, 2.35);
  box(wall, 5.3, 0.1, 0.5, C.noche, 0, 0.08, 0, 0.03);
  box(wall, 0.08, 0.5, 0.06, C.noche, -2.08, 0.32, -0.05, 0.02);
  screen(wall, 0.92, 1.5, -2.08, 1.25, 0, (c, w, h, t) => {
    const set = Math.min(between(t, 27.4, 27.9), 1 - between(t, 58.4, 59.2));
    rr(c, 0, 0, w, h, 0, "#ffffff");
    rr(c, 0, 0, w, 62, 0, C.crepusculo);
    label(c, "Calendario", w / 2, 32, 33, "#ffffff", "center");
    for (let i = 0; i < 20; i++) {
      const fri = i % 4 === 3;
      rr(c, 14 + (i % 4) * 54, 78 + Math.floor(i / 4) * 60, 47, 52, 8, fri ? `rgba(242,153,74,${0.25 + 0.75 * set})` : "#e1efff");
      if (fri && set > 0.5) label(c, "2x1", 37 + (i % 4) * 54, 105 + Math.floor(i / 4) * 60, 23, "#ffffff", "center");
    }
  });
  NETS.forEach(([name, a, b], i) => {
    const x = -1.04 + i * 1.04;
    box(wall, 0.08, 0.5, 0.06, C.noche, x, 0.32, -0.05, 0.02);
    screen(wall, 0.9, 1.5, x, 1.25, 0, (c, w, h, t) => {
      const live = Math.min(between(t, 28.0 + i * 0.5, 28.4 + i * 0.5), 1 - between(t, 58.4, 59.2));
      rr(c, 0, 0, w, h, 0, "#ffffff");
      const g = c.createLinearGradient(0, 0, w, 0);
      g.addColorStop(0, a);
      g.addColorStop(1, name === "TikTok" ? a : b);
      c.fillStyle = g;
      c.fillRect(0, 0, w, 62);
      label(c, name, w / 2, 32, 33, "#ffffff", "center");
      rr(c, 16, 78, w - 32, 200, 12, i % 2 ? "#cfe3fb" : "#fbd3a6");
      pizza(c, w / 2, 178, 66, i);
      rr(c, 16, 292, w - 32, 12, 6, "#c2d7ef");
      rr(c, 16, 314, w - 90, 12, 6, "#dbe8f7");
      rr(c, 16, h - 50, w - 32, 38, 10, live > 0.5 ? "#1f9d6b" : "#e1efff");
      label(c, live > 0.5 ? "Vie 18:00 ✓" : "Por programar", w / 2, h - 30, live > 0.5 ? 27 : 23, live > 0.5 ? "#ffffff" : C.zafiro, "center");
    });
  });
  worker(W, 5.5, 5.0, CAMERA_SIDE * 0.7, { skin: "#8d5a3c", hair: "#1a1518", top: "#cfe3fb", legs: C.crepusculo, style: "long" }, 2);
  plant(W, 7.25, 3.4, 0.9);

  // ── Responder (coming soon): from the question to the booking ──
  const desk3 = group(W, -3.95, 0, 2.35);
  box(desk3, 4.4, 0.1, 0.5, C.noche, 0, 0.08, 0, 0.03);
  for (const x of [-1.6, 0, 1.6]) box(desk3, 0.08, 0.5, 0.06, C.noche, x, 0.32, -0.05, 0.02);
  const fade = (t) => 1 - between(t, 58.2, 59.2);
  screen(desk3, 1.0, 1.6, -1.6, 1.3, 0, (c, w, h, t) => {
    rr(c, 0, 0, w, h, 0, "#ffffff");
    rr(c, 0, 0, w, 62, 0, "#d6417f");
    label(c, "Comentarios", w / 2, 32, 33, "#ffffff", "center");
    ["¿Precio?", "¡Qué rico!", "¿Reservan?"].forEach((text, i) => {
      const k = Math.min(between(t, 31.6 + i * 0.7, 32.0 + i * 0.7), fade(t));
      c.globalAlpha = 0.25 + 0.75 * k;
      c.beginPath();
      c.arc(36, 112 + i * 106, 19, 0, 7);
      c.fillStyle = ["#f2994a", "#5f8fd0", "#2f7f8f"][i];
      c.fill();
      rr(c, 64, 86 + i * 106, w - 80, 50, 12, "#e1efff");
      label(c, text, 76, 112 + i * 106, 27, C.noche);
      if (k > 0.9 && t > 33.4 + i * 0.5) label(c, "Respondido ✓", 68, 154 + i * 106, 22, "#1f9d6b");
    });
    c.globalAlpha = 1;
  });
  screen(desk3, 1.75, 1.75, 0, 1.38, 0, (c, w, h, t) => {
    rr(c, 0, 0, w, h, 0, "#e9f3ec");
    rr(c, 0, 0, w, 66, 0, "#1f7d5a");
    label(c, "WhatsApp", 24, 35, 38, "#ffffff");
    [[32.0, false, "¿Cuánto cuesta el 2x1?"], [33.4, true, "Dos pizzas por $12."], [34.2, true, "¿Te reservo mesa?"], [35.2, false, "Sí, a las 8"], [35.9, true, "¡Reservada! ✓"]].forEach(([at, mine, text], i) => {
      const k = Math.min(between(t, at, at + 0.4), fade(t));
      if (k <= 0) return;
      c.font = '800 31px Manrope, "Segoe UI", Arial, sans-serif';
      const bw = c.measureText(text).width + 36;
      c.globalAlpha = k;
      const x = mine ? w - bw - 18 : 18;
      const y = 82 + i * 73 + 14 * (1 - k);
      rr(c, x, y, bw, 60, 16, mine ? "#bfeccf" : "#ffffff");
      label(c, text, x + 18, y + 31, 31, C.noche);
    });
    c.globalAlpha = 1;
  });
  screen(desk3, 1.0, 1.6, 1.6, 1.3, 0, (c, w, h, t) => {
    rr(c, 0, 0, w, h, 0, "#ffffff");
    rr(c, 0, 0, w, 62, 0, C.crepusculo);
    label(c, "Reservas", w / 2, 32, 34, "#ffffff", "center");
    ["18:00", "19:00", "20:00", "21:00"].forEach((hour, i) => {
      const k = i === 2 ? Math.min(between(t, 36.0, 36.6), fade(t)) : 0;
      rr(c, 16, 80 + i * 82, w - 32, 66, 12, "#e1efff");
      c.globalAlpha = k;
      rr(c, 16, 80 + i * 82, w - 32, 66, 12, "#1f9d6b");
      c.globalAlpha = 1;
      label(c, hour, 32, 114 + i * 82, 29, k > 0.5 ? "#ffffff" : C.zafiro);
      if (k > 0.5) label(c, "Mesa ✓", w - 28, 114 + i * 82, 27, "#ffffff", "right");
    });
  });
  worker(W, -3.3, 5.0, CAMERA_SIDE * 0.7, { skin: "#a8704c", hair: "#2a2230", top: "#cbe8da", legs: C.noche, style: "bun", headset: true }, 6);

  // ── Medir: the results on the wall ──
  screen(M, 3.6, 1.85, -7.74, 1.62, 3.2, (c, w, h, t) => {
    rr(c, 0, 0, w, h, 0, "#ffffff");
    label(c, "Consultas", 44, 58, 46, C.noche);
    const k = Math.min(between(t, 42.4, 44.0), 1 - between(t, 58.4, 59.4));
    label(c, String(Math.round(9 + 22 * k)), w - 44, 66, 92, C.crepusculo, "right");
    c.globalAlpha = k;
    rr(c, 44, 96, 232, 62, 14, "#1f9d6b");
    label(c, "12 ventas", 160, 129, 38, "#ffffff", "center");
    c.globalAlpha = 1;
    [60, 95, 78, 120, 104, 140].forEach((v, i) => rr(c, 44 + i * 118, h - 40 - v, 84, v, 10, "#bcd6f3"));
    const top = 90 + 190 * k;
    rr(c, 44 + 6 * 118, h - 40 - top, 100, top, 10, k > 0.05 ? C.crepusculo : "#bcd6f3");
    c.fillStyle = "#c2d7ef";
    c.fillRect(44, h - 38, w - 88, 4);
  }, { turn: Math.PI / 2 });
  worker(M, -3.4, 4.3, CAMERA_SIDE * 1.1, { skin: "#f0c8a6", hair: "#8a8f9c", top: C.zafiro, legs: C.noche, style: "beard" }, 3);
  plant(M, -7.2, 0.6, 1.0);

  // ── The table in the middle, where a piece is approved ──
  cyl(W, 1.05, 1.05, 0.08, C.wood, 0, 0.62, 0);
  cyl(W, 0.12, 0.16, 0.6, C.white, 0, 0.31, 0);
  cyl(W, 0.5, 0.54, 0.05, C.white, 0, 0.06, 0);
  const stand = group(W, 0, 0, 0, CAMERA_SIDE);
  box(stand, 0.5, 0.06, 0.3, C.noche, 0, 0.69, -0.02, 0.02);
  const preview = screen(stand, 0.86, 1.4, 0, 1.45, 0, (c, w, h, t) => {
    const on = Math.min(between(t, 18.8, 19.6), 1 - between(t, 26.0, 26.8));
    const ok = Math.min(between(t, 22.6, 23.1), 1 - between(t, 26.0, 26.8));
    rr(c, 0, 0, w, h, 0, C.crepusculo);
    label(c, "Tu contenido", w / 2, h / 2, 29, C.brisa, "center");
    c.globalAlpha = on;
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#f7b267");
    g.addColorStop(1, "#e5733c");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    pizza(c, w / 2, h * 0.45, 82 + 6 * Math.sin(t * 1.6), t * 0.3);
    label(c, "Viernes", w / 2, 44, 34, "#ffffff", "center");
    label(c, "2x1", w / 2, h - 82, 66, "#ffffff", "center");
    rr(c, 18, h - 28, w - 36, 9, 4, "rgba(255,255,255,.4)");
    rr(c, 18, h - 28, (w - 36) * clamp((t - 19.4) / 5.5), 9, 4, "#ffffff");
    if (ok > 0) {
      c.globalAlpha = ok;
      c.fillStyle = "rgba(11,26,51,.45)";
      c.fillRect(0, 0, w, h);
      c.beginPath();
      c.arc(w / 2, h * 0.47, 68 * (0.6 + 0.4 * ok), 0, 7);
      c.fillStyle = "#1f9d6b";
      c.fill();
      c.beginPath();
      c.lineWidth = 15;
      c.lineCap = c.lineJoin = "round";
      c.strokeStyle = "#ffffff";
      c.moveTo(w / 2 - 30, h * 0.47 + 2);
      c.lineTo(w / 2 - 8, h * 0.47 + 25);
      c.lineTo(w / 2 + 32, h * 0.47 - 23);
      c.stroke();
    }
    c.globalAlpha = 1;
  });
  mugOn(W, 0.62, 0.35);
  mugOn(W, -0.35, 0.72);
  function mugOn(p, x, z) { cyl(p, 0.05, 0.045, 0.11, C.white, x, 0.71, z); }

  // ── The four in charge ──
  const cast = Object.fromEntries(
    Object.entries(LEADS).map(([key, lead]) => {
      const who = person(lead.look);
      scene.add(who.root);
      return [key, { lead, who }];
    })
  );
  // The idea, on a card that goes from hand to hand.
  const card = group(cast.ideas.who.torso, 0, 0.3, 0.42);
  card.rotation.x = -0.35;
  screen(card, 0.42, 0.3, 0, 0, 0, (c, w, h) => {
    rr(c, 0, 0, w, h, 0, C.crepusculo);
    label(c, "2x1", w / 2, h / 2, 48, C.brisa, "center");
  }, { frame: C.white });

  const v = new THREE.Vector3();
  const project = (obj, dy) => {
    obj.getWorldPosition(v);
    v.y += dy;
    v.project(camera);
    return [(v.x + 1) / 2, (1 - v.y) / 2];
  };

  function draw(time) {
    const t = ((time % DURATION) + DURATION) % DURATION;
    for (const s of screens) {
      s.draw(s.canvas.getContext("2d"), s.canvas.width, s.canvas.height, t);
      s.texture.needsUpdate = true;
    }
    Object.entries(cast).forEach(([key, { lead, who }], i) => {
      const at = placeOf(lead, t);
      who.root.position.set(at.x, 0.04, at.z);
      who.root.rotation.y = facing(lead, t);
      const carry = key === "ideas" ? Math.min(between(t, 8.6, 9.1), 1 - between(t, 12.5, 13.0)) : 0;
      pose(who, { ...at, t, seed: i * 1.7 + 0.6, talk: talking(key, t), carry });
      if (key === "ideas") {
        card.visible = carry > 0.02;
        card.scale.setScalar(Math.max(0.01, carry));
      }
    });
    seated.forEach(({ who, seed }) => pose(who, { t, seed, sit: true, type: 1 }));
    pose(filmer, { t, seed: 5, carry: 0.92 });
    rec.visible = Math.sin(t * 5) > -0.3;
    pie.rotation.y = (2 * Math.PI * 3 * t) / DURATION;

    const [x, z, size] = shot(t);
    const aspect = width / height;
    Object.assign(camera, { left: (-size * aspect) / 2, right: (size * aspect) / 2, top: size / 2, bottom: -size / 2 });
    camera.position.set(x + 20, 19.5, z + 20);
    camera.lookAt(x, 0.75, z);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }
  // Where the balloon of whoever speaks points to, from 0 to 1.
  function anchor(who) {
    return who === "tu" ? project(preview, 0.82) : project(cast[who].who.head, 0.44);
  }
  return { draw, anchor };
}
