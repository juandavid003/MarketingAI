// The landing's office: one floor, a department per module of the app
// taking a sample campaign from the idea to the result. Everything is a pure
// function of the time, so any frame can be drawn on its own and the last one
// joins the first. render.mjs turns it into the video. See README.md.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export const DURATION = 60;

// What is said, by whom and when (seconds). The texts are drawn by the page
// over the video, so they stay sharp. `who` is the department; `by`, the
// person when it isn't the one in charge. Short and formal: one idea each.
export const LINES = [
  { from: 1.2, to: 4.0, who: "negocio", text: "Este es el negocio: qué vende y a quién." },
  { from: 6.6, to: 8.9, who: "ideas", by: "ideas2", text: "La competencia no publica los viernes." },
  { from: 9.1, to: 11.2, who: "ideas", text: "Propongo un 2x1 los viernes." },
  { from: 14.3, to: 16.6, who: "crear", text: "Preparamos guion, textos y video." },
  { from: 17.0, to: 19.0, who: "crear", by: "crear2", text: "El video está listo." },
  { from: 21.8, to: 23.6, who: "crear", text: "¿Lo aprueba?" },
  { from: 23.9, to: 25.7, who: "tu", text: "Aprobado" },
  { from: 28.3, to: 30.7, who: "publicar", text: "Programado en las cuatro redes." },
  { from: 31.0, to: 33.1, who: "publicar", by: "publicar2", text: "Publicado. Ya hay comentarios." },
  { from: 35.2, to: 37.4, who: "responder", by: "responder2", text: "Un cliente pregunta el precio." },
  { from: 37.8, to: 40.4, who: "responder", text: "Respondido. Mesa reservada." },
  { from: 43.2, to: 45.5, who: "medir", by: "medir2", text: "31 consultas y 12 ventas." },
  { from: 45.8, to: 48.1, who: "medir", text: "El 2x1 funciona. Hay que repetirlo." },
  { from: 50.8, to: 53.2, who: "negocio", text: "Guardado: ya sabemos qué funciona." },
  { from: 55.6, to: 58.0, who: "ideas", text: "Preparamos el próximo mes." },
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
  medir: west(-2.6, 2.2), responder: east(-7.0, 4.1), publicar: east(1.9, 4.1),
};
const MEET = { ideas: east(...spot(-1.6, -0.75)), responder: east(...spot(-2.0, 0.95)), crear: east(...spot(1.6, -0.75)), publicar: east(...spot(2.05, 0.95)) };
const VISIT = { negocio: [-3.7, -1.5], ideas: east(2.55, -2.35), publicar: east(0.0, 4.3), responder: west(-0.7, 2.6), medir: west(-3.9, -2.1) };
const FRONT = CAMERA_SIDE * 0.6;

// Those in charge. The work goes around in their hands:
// negocio → ideas → crear → (the table) → publicar → responder → medir → negocio.
const LEADS = {
  negocio: {
    look: { skin: "#c98f68", hair: "#2a2230", top: "#2f7f8f", legs: C.noche, style: "short" },
    walks: [
      { from: 4.0, to: 6.4, path: [HOME.negocio, [-8.4, -1.2], [-6.0, -1.0], VISIT.negocio], card: "Perfil" },
      { from: 13.0, to: 15.4, path: [VISIT.negocio, [-6.0, -1.0], [-8.4, -1.2], HOME.negocio] },
    ],
    looks: [[0, FRONT], [6.4, HOME.ideas], [15.4, FRONT], [50.4, VISIT.medir], [54.6, FRONT]],
  },
  ideas: {
    look: { skin: "#e8b48f", hair: "#4a2c20", top: C.brisa, legs: C.crepusculo, style: "long" },
    walks: [
      { from: 11.2, to: 14.2, path: [HOME.ideas, east(-4.0, -0.9), east(-1.6, -0.6), east(0.5, -1.6), VISIT.ideas], card: "2x1" },
      { from: 19.1, to: 21.6, path: [VISIT.ideas, east(0.2, -2.1), east(-1.3, -1.2), MEET.ideas] },
      { from: 25.8, to: 28.5, path: [MEET.ideas, east(-3.0, -0.6), HOME.ideas] },
    ],
    looks: [[0, FRONT], [6.0, VISIT.negocio], [6.9, east(-1.0, -2.6)], [9.2, FRONT], [14.2, 1.45], [21.6, TABLE], [28.5, FRONT]],
  },
  crear: {
    look: { skin: "#a8704c", hair: "#1d1a22", top: C.orange, legs: "#2c3f5e", style: "beard" },
    walks: [
      { from: 19.3, to: 21.6, path: [HOME.crear, east(2.6, -1.7), MEET.crear], card: "Video" },
      { from: 25.8, to: 28.1, path: [MEET.crear, east(2.6, -1.7), HOME.crear] },
    ],
    looks: [[0, 2.6], [13.4, -1.4], [14.6, -0.5], [16.8, 2.9], [21.6, CAMERA_SIDE * 0.4], [23.8, TABLE], [28.1, 2.6]],
  },
  publicar: {
    look: { skin: "#f0c8a6", hair: "#c07a3e", top: C.crepusculo, legs: "#7f93b2", style: "bun" },
    walks: [
      { from: 18.9, to: 21.5, path: [HOME.publicar, east(0.5, 2.9), east(1.0, 1.4), east(2.2, 0.75), MEET.publicar] },
      { from: 25.8, to: 28.2, path: [MEET.publicar, east(2.2, 0.75), east(1.0, 1.4), east(0.5, 2.9), HOME.publicar], card: "Video" },
      { from: 33.2, to: 34.9, path: [HOME.publicar, VISIT.publicar], card: "Clientes" },
      { from: 38.6, to: 40.3, path: [VISIT.publicar, HOME.publicar] },
    ],
    looks: [[0, 2.4], [21.5, TABLE], [28.2, CAMERA_SIDE * 1.3], [31.0, -2.6], [34.9, -1.4], [40.3, 2.4]],
  },
  responder: {
    look: { skin: "#e8b48f", hair: "#1d1a22", top: "#1f9d6b", legs: "#2c3f5e", style: "short", headset: true },
    walks: [
      { from: 18.0, to: 21.6, path: [HOME.responder, east(-6.65, 2.4), east(-6.2, 1.2), east(-4.0, 0.7), MEET.responder] },
      { from: 25.8, to: 29.4, path: [MEET.responder, east(-4.0, 0.7), east(-6.2, 1.2), east(-6.65, 2.4), HOME.responder] },
      { from: 40.6, to: 42.9, path: [HOME.responder, VISIT.responder], card: "Ventas" },
      { from: 48.6, to: 50.8, path: [VISIT.responder, HOME.responder] },
    ],
    looks: [[0, 2.2], [21.6, TABLE], [29.4, 2.2], [37.6, CAMERA_SIDE * 1.3], [42.9, HOME.medir], [50.8, 2.2]],
  },
  medir: {
    look: { skin: "#7d4f36", hair: "#17141a", top: "#5f8fd0", legs: C.noche, style: "curly" },
    walks: [
      { from: 48.2, to: 50.6, path: [HOME.medir, west(-3.7, 0), VISIT.medir], card: "2x1 ✓" },
      { from: 54.6, to: 57.0, path: [VISIT.medir, west(-3.7, 0), HOME.medir] },
    ],
    looks: [[0, -1.4], [42.4, VISIT.responder], [43.2, west(-5.0, 0.7)], [45.6, CAMERA_SIDE * 1.2], [50.6, HOME.negocio], [57.0, -1.4]],
  },
};

// The rest of each team: they talk among themselves and turn to whoever
// speaks in their department.
const SKIN = ["#e8b48f", "#a8704c", "#f0c8a6", "#7d4f36", "#c98f68"];
const HAIR = ["#4a2c20", "#17141a", "#8a5a34", "#2a2230", "#6d7079"];
const mate = (who, at, angle, i, top, style, extra) => ({ who, at, angle, look: { skin: SKIN[i % 5], hair: HAIR[(i * 2) % 5], top, legs: i % 2 ? C.noche : C.zafiro, style, ...extra }, seed: i * 1.31 + 0.4 });
const TEAM = {
  negocio2: mate("negocio", west(-5.2, -5.3), Math.PI, 0, C.brisa, "bun"),
  negocio3: mate("negocio", west(-6.6, -4.7), 1.9, 1, "#e8eef6", "short"),
  ideas2: mate("ideas", east(-1.0, -2.6), -1.6, 2, "#5f8fd0", "short"),
  ideas3: mate("ideas", east(-7.0, -4.7), 2.3, 3, C.white, "curly"),
  crear3: mate("crear", east(4.4, -4.8), -1.4, 4, "#ffd9a8", "long"),
  crear4: mate("crear", east(7.1, -3.1), -1.3, 1, C.crepusculo, "short"),
  publicar2: mate("publicar", east(1.2, 2.5), 0.9, 3, C.brisa, "short"),
  publicar3: mate("publicar", east(7.2, 4.9), -1.9, 0, "#5f8fd0", "beard"),
  responder2: mate("responder", east(-7.6, 2.4), 1.3, 2, "#cbe8da", "long", { headset: true }),
  responder3: mate("responder", east(-0.9, 4.3), -1.9, 4, "#1f7d5a", "bun", { headset: true }),
  medir2: mate("medir", west(-5.0, 0.7), 0.6, 0, C.white, "long"),
  medir3: mate("medir", west(-6.4, 2.6), -1.6, 1, C.crepusculo, "beard"),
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
const speaker = (l) => l.by ?? l.who;
const talking = (id, t) => {
  const l = LINES.find((x) => speaker(x) === id && t > x.from - 0.1 && t < x.to);
  return l ? Math.min(1, (t - l.from + 0.1) / 0.3, (l.to - t) / 0.5) : 0;
};
// Small talk in the background, by turns, quiet while their department speaks.
const chatting = (m, t) => {
  if (LINES.some((l) => l.who === m.who && t > l.from - 0.6 && t < l.to + 0.4)) return 0;
  return clamp(wave(t, 9, m.seed * 2.3) * 3 - 1) * 0.65;
};

// ---------------------------------------------------------------------------
// Camera: [seconds, what it looks at (x, z), height of the view]
// ---------------------------------------------------------------------------

const WIDE = [-0.35, -0.35, 20.8];
const SHOTS = [
  [0, WIDE], [0.4, WIDE], [2.0, [-7.9, -3.6, 8.3]], [4.2, [-7.8, -3.6, 8.1]], [6.6, [0.4, -3.4, 8.3]], [11.2, [0.5, -3.4, 8]],
  [14.2, [7.9, -2.9, 8.2]], [19.0, [8.05, -3.0, 7.9]], [21.6, [HALF, 0, 7.2]], [25.7, [HALF, 0, 6.9]],
  [28.3, [7.4, 2.7, 8.4]], [33.0, [7.3, 2.8, 8.1]], [35.1, [-0.7, 2.7, 8]], [40.5, [-0.7, 2.8, 7.7]],
  [43.0, [-8.9, 2.3, 8.4]], [48.1, [-8.9, 2.2, 8.2]], [50.6, [-7.9, -3.3, 8.2]], [53.3, [-7.8, -3.3, 8.1]],
  [55.6, [0.2, -3.4, 9]], [57.8, [0.2, -3.4, 9.2]], [59.6, WIDE], [DURATION, WIDE],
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
const people = {}; // by name, to know where whoever speaks is
function worker(p, x, z, turn, look, seed, chairColor = C.zafiro, name = null) {
  const g = group(p, x, 0, z, turn);
  chair(g, 0, -0.75, 0, chairColor);
  const who = person(look);
  who.root.position.set(0, 0, -0.7);
  g.add(who.root);
  seated.push({ who, seed, name });
  if (name) people[name] = who;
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
      const k = Math.min(between(t, 50.9 + i * 0.6, 51.4 + i * 0.6), 1 - between(t, 58.6, 59.5));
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
    const k = Math.min(between(t, 9.1, 9.8), 1 - between(t, 58.8, 59.6));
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
    const done = clamp((t - 14.3) / 3.6);
    rr(c, 20, 20, w - 40, 212, 10, "#f2994a");
    pizza(c, w / 2, 126, 84 + 8 * wave(t, 6), t * 0.12);
    ["#9dcbff", "#f2994a", "#5f8fd0"].forEach((color, row) => {
      for (let i = 0; i < 5; i++) rr(c, 20 + i * 112, 250 + row * 30, [100, 84, 104, 70, 96][(i + row) % 5], 22, 5, i / 5 <= done || t < 11 || t > 27 ? color : "#27426b");
    });
    const x = 20 + ((t * 45) % (w - 40));
    rr(c, x, 242, 4, 100, 2, "#ffffff");
  });
  worker(W, 6.2, -4.75, Math.PI, { skin: "#d99f78", hair: "#17141a", top: "#cfe3fb", legs: C.crepusculo, style: "curly" }, 5, C.orange, "crear2");
  plant(W, 7.2, -1.9, 1.05);

  // ── Publicar: the four networks and the hour of each ──
  const NETS = [["Instagram", "#d6417f", "#f2994a"], ["Facebook", "#1877f2", "#1877f2"], ["TikTok", "#0b0b0f", "#23f0e8"], ["YouTube", "#e5342b", "#e5342b"]];
  const wall = group(W, 4.75, 0, 2.35);
  box(wall, 5.3, 0.1, 0.5, C.noche, 0, 0.08, 0, 0.03);
  box(wall, 0.08, 0.5, 0.06, C.noche, -2.08, 0.32, -0.05, 0.02);
  screen(wall, 0.92, 1.5, -2.08, 1.25, 0, (c, w, h, t) => {
    const set = Math.min(between(t, 28.2, 28.7), 1 - between(t, 58.4, 59.2));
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
      const live = Math.min(between(t, 28.8 + i * 0.4, 29.2 + i * 0.4), 1 - between(t, 58.4, 59.2));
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
      rr(c, 16, h - 50, w - 32, 38, 10, live > 0.5 ? (t > 31 + i * 0.25 ? "#1f9d6b" : C.crepusculo) : "#e1efff");
      label(c, live > 0.5 ? (t > 31 + i * 0.25 ? "Publicado ✓" : "Vie 18:00") : "Por programar", w / 2, h - 30, live > 0.5 ? 27 : 23, live > 0.5 ? "#ffffff" : C.zafiro, "center");
    });
  });
  worker(W, 5.5, 5.0, CAMERA_SIDE * 0.7, { skin: "#8d5a3c", hair: "#1a1518", top: "#cfe3fb", legs: C.crepusculo, style: "long" }, 2);
  plant(W, 7.4, 1.1, 0.85);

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
      const k = Math.min(between(t, 32.0 + i * 0.7, 32.4 + i * 0.7), fade(t));
      c.globalAlpha = 0.25 + 0.75 * k;
      c.beginPath();
      c.arc(36, 112 + i * 106, 19, 0, 7);
      c.fillStyle = ["#f2994a", "#5f8fd0", "#2f7f8f"][i];
      c.fill();
      rr(c, 64, 86 + i * 106, w - 80, 50, 12, "#e1efff");
      label(c, text, 76, 112 + i * 106, 27, C.noche);
      if (k > 0.9 && t > 38.0 + i * 0.5) label(c, "Respondido ✓", 68, 154 + i * 106, 22, "#1f9d6b");
    });
    c.globalAlpha = 1;
  });
  screen(desk3, 1.75, 1.75, 0, 1.38, 0, (c, w, h, t) => {
    rr(c, 0, 0, w, h, 0, "#e9f3ec");
    rr(c, 0, 0, w, 66, 0, "#1f7d5a");
    label(c, "WhatsApp", 24, 35, 38, "#ffffff");
    [[35.0, false, "¿Cuánto cuesta el 2x1?"], [37.0, true, "Dos pizzas por $12."], [37.6, true, "¿Le reservo mesa?"], [38.4, false, "Sí, a las 8"], [39.0, true, "Mesa reservada ✓"]].forEach(([at, mine, text], i) => {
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
      const k = i === 2 ? Math.min(between(t, 39.1, 39.6), fade(t)) : 0;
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
    const k = Math.min(between(t, 43.0, 44.4), 1 - between(t, 58.4, 59.4));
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
    const on = Math.min(between(t, 20.8, 21.6), 1 - between(t, 27.0, 27.8));
    const ok = Math.min(between(t, 23.9, 24.4), 1 - between(t, 27.0, 27.8));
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
    rr(c, 18, h - 28, (w - 36) * clamp((t - 21.2) / 4.5), 9, 4, "#ffffff");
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
  for (const [name, m] of Object.entries(TEAM)) {
    const who = person(m.look);
    who.root.position.set(m.at[0], 0.04, m.at[1]);
    scene.add(who.root);
    people[name] = who;
  }
  for (const [name, { who }] of Object.entries(cast)) people[name] = who;
  // What each one hands to the next department.
  const cards = [];
  for (const { lead, who } of Object.values(cast)) {
    for (const w of lead.walks) {
      if (!w.card) continue;
      const g = group(who.torso, 0, 0.3, 0.42);
      g.rotation.x = -0.35;
      screen(g, 0.5, 0.32, 0, 0, 0, (c, cw, ch) => {
        rr(c, 0, 0, cw, ch, 0, C.crepusculo);
        label(c, w.card, cw / 2, ch / 2, w.card.length > 6 ? 27 : w.card.length > 3 ? 34 : 48, C.brisa, "center");
      }, { frame: C.white });
      cards.push({ g, w });
    }
  }
  const carrying = (w, t) => (w.card ? Math.min(between(t, w.from - 0.4, w.from + 0.1), 1 - between(t, w.to + 0.3, w.to + 0.8)) : 0);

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
      const carry = Math.max(...lead.walks.map((w) => carrying(w, t)));
      pose(who, { ...at, t, seed: i * 1.7 + 0.6, talk: talking(key, t), carry });
    });
    for (const { g, w } of cards) {
      const k = carrying(w, t);
      g.visible = k > 0.02;
      g.scale.setScalar(Math.max(0.01, k));
    }
    for (const [name, m] of Object.entries(TEAM)) {
      const who = people[name];
      // Turns to whoever speaks in the department, and back.
      let x = Math.sin(m.angle), z = Math.cos(m.angle);
      for (const l of LINES) {
        if (l.who !== m.who) continue;
        const k = 1.6 * Math.min(between(t, l.from - 0.5, l.from + 0.2), 1 - between(t, l.to + 0.1, l.to + 0.8));
        if (k <= 0) continue;
        const own = speaker(l) === name;
        const to = own ? null : people[speaker(l)].root.getWorldPosition(new THREE.Vector3());
        const a = own ? CAMERA_SIDE : Math.atan2(to.x - m.at[0], to.z - m.at[1]);
        x = x * (1 - k / 1.6) + Math.sin(a) * k;
        z = z * (1 - k / 1.6) + Math.cos(a) * k;
      }
      who.root.rotation.y = Math.atan2(x, z);
      pose(who, { t, seed: m.seed, talk: Math.max(talking(name, t), chatting(m, t)) });
    }
    seated.forEach(({ who, seed, name }) => {
      const talk = name ? talking(name, t) : 0;
      pose(who, { t, seed, sit: true, type: talk > 0 ? 0 : 1, talk });
    });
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
  function anchor(line) {
    return line.who === "tu" ? project(preview, 0.82) : project(people[speaker(line)].head, 0.44);
  }
  return { draw, anchor };
}
