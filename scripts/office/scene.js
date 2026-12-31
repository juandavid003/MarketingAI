// The landing's office: six separate offices, one per module of the app, and a
// meeting room in the middle. The team agrees on a goal, each office does its
// part and they meet again with the results. Everything is a pure function of
// the time, so any frame can be drawn on its own and the last one joins the
// first. render.mjs turns it into the video. See README.md.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export const DURATION = 58;

// What is said, by whom and when (seconds). The texts are drawn by the page
// over the video, so they stay sharp. `who` is the department; `by`, the
// person when it isn't the one in charge; `below`, the balloon goes under the
// desk. Short and formal: one idea each.
export const LINES = [
  { from: 1.4, to: 3.6, who: "negocio", text: "La clínica necesita más citas." },
  { from: 3.9, to: 6.0, who: "medir", text: "En enero bajan las consultas." },
  { from: 6.3, to: 8.2, who: "ideas", text: "Preparamos una campaña." },
  { from: 12.6, to: 15.0, who: "negocio", below: true, by: "negocio2", text: "Estos son los servicios y precios." },
  { from: 16.5, to: 18.6, who: "ideas", below: true, by: "ideas2", text: "Nadie habla de limpieza dental." },
  { from: 18.9, to: 20.9, who: "ideas", below: true, text: "Ese será el tema." },
  { from: 22.5, to: 24.4, who: "crear", below: true, text: "Guion listo. Grabamos." },
  { from: 24.8, to: 26.8, who: "crear", below: true, by: "crear2", text: "El video está terminado." },
  { from: 27.2, to: 29.0, who: "tu", text: "Aprobado" },
  { from: 30.7, to: 32.9, who: "publicar", below: true, text: "Publicado en cuatro redes." },
  { from: 34.4, to: 36.4, who: "responder", below: true, by: "responder2", text: "Un paciente pregunta el precio." },
  { from: 36.8, to: 39.2, who: "responder", below: true, text: "Respondido. Cita reservada." },
  { from: 40.8, to: 43.0, who: "medir", below: true, by: "medir2", text: "31 consultas y 12 citas." },
  { from: 47.9, to: 49.9, who: "medir", text: "La campaña funcionó." },
  { from: 50.2, to: 52.3, who: "negocio", text: "Guardamos lo que funciona." },
  { from: 52.6, to: 54.7, who: "ideas", text: "Preparamos el próximo mes." },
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
function tooth(c, x, y, r) {
  c.save();
  c.translate(x, y);
  c.scale(r / 50, r / 50);
  c.beginPath();
  c.moveTo(0, -34);
  c.bezierCurveTo(18, -50, 46, -44, 44, -12);
  c.bezierCurveTo(43, 12, 32, 18, 28, 42);
  c.bezierCurveTo(25, 56, 14, 54, 12, 38);
  c.bezierCurveTo(9, 18, -9, 18, -12, 38);
  c.bezierCurveTo(-14, 54, -25, 56, -28, 42);
  c.bezierCurveTo(-32, 18, -43, 12, -44, -12);
  c.bezierCurveTo(-46, -44, -18, -50, 0, -34);
  c.fillStyle = "#ffffff";
  c.fill();
  c.restore();
}
// The campaign's piece, as it looks everywhere it appears.
function post(c, x, y, w, h, r) {
  const g = c.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, "#7cc4c9");
  g.addColorStop(1, "#2f7f8f");
  rr(c, x, y, w, h, r, g);
  if (w > h * 1.6) {
    tooth(c, x + w * 0.24, y + h * 0.5, h * 0.3);
    label(c, "Limpieza", x + w * 0.42, y + h * 0.4, h * 0.2, "#ffffff");
    label(c, "dental", x + w * 0.42, y + h * 0.63, h * 0.2, "#ffffff");
  } else {
    tooth(c, x + w / 2, y + h * 0.38, Math.min(w, h) * 0.27);
    label(c, "Limpieza", x + w / 2, y + h * 0.82, Math.min(w, h) * 0.16, "#ffffff", "center");
  }
}
function tick(c, x, y, r) {
  c.beginPath();
  c.arc(x, y, r, 0, 7);
  c.fillStyle = "#1f9d6b";
  c.fill();
  c.beginPath();
  c.lineWidth = r * 0.22;
  c.lineCap = c.lineJoin = "round";
  c.strokeStyle = "#ffffff";
  c.moveTo(x - r * 0.44, y + r * 0.03);
  c.lineTo(x - r * 0.12, y + r * 0.37);
  c.lineTo(x + r * 0.47, y - r * 0.34);
  c.stroke();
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

function pose(p, { phase = 0, stride = 0, talk = 0, t = 0, seed = 0, sit = 0, type = 0, carry = 0 }) {
  const swing = Math.sin(phase) * stride;
  const breath = wave(t, 13, seed) * 0.012;
  p.body.position.y = -0.22 * sit + Math.abs(Math.cos(phase)) * 0.045 * stride;
  p.torso.rotation.set(0.1 * sit + 0.05 * stride, swing * 0.12, 0);
  p.torso.scale.y = 1 + breath;
  p.head.rotation.set(
    (type ? 0.2 : 0) + wave(t, 7, seed * 2) * 0.04 + talk * Math.sin(t * 7.1) * 0.05,
    wave(t, 4, seed * 3) * (type ? 0.1 : 0.2) + talk * Math.sin(t * 3.3) * 0.1,
    talk * Math.sin(t * 4.3) * 0.04
  );
  p.mouth.scale.set(1.1, 0.3 + talk * (0.5 + 0.5 * Math.sin(t * 19)) * 1.1, 0.5);
  // sit: 0 on foot, 1 on the chair, and in between while getting up.
  p.legL.hip.rotation.x = -swing * 0.62 * (1 - sit) - 1.5 * sit;
  p.legR.hip.rotation.x = swing * 0.62 * (1 - sit) - 1.5 * sit;
  p.legL.knee.rotation.x = Math.max(0, Math.cos(phase)) * 0.75 * stride + 1.5 * sit;
  p.legR.knee.rotation.x = Math.max(0, -Math.cos(phase)) * 0.75 * stride + 1.5 * sit;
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
// The floor plan: three offices at the back, three at the front and the
// meeting room in the middle. x grows to the right, z towards the camera.
// ---------------------------------------------------------------------------

const COL = 8.2; // width of an office
const BACK = -8.6, FRONT = 8.6; // edges of the floor
const HALL_B = -3.8, HALL_F = 3.8; // where the offices end and the hall starts
const SIDE = 1.5 * COL;
const MEET_X = 4.6, MEET_Z = 2.45;

// door: which side of the office its door is on.
const ROOMS = {
  negocio: { name: "Mi negocio", cx: -COL, back: true, door: 1, color: "#cfe6e6", top: "#2f7f8f" },
  ideas: { name: "Ideas", cx: 0, back: true, door: 1, color: "#c4dcf8", top: C.brisa },
  crear: { name: "Crear", cx: COL, back: true, door: -1, color: "#f8dfc2", top: C.orange },
  medir: { name: "Medir", cx: -COL, back: false, door: 1, color: "#c3d5ef", top: "#5f8fd0" },
  responder: { name: "Responder", cx: 0, back: false, door: 1, color: "#cbe8da", top: "#1f9d6b" },
  publicar: { name: "Publicar", cx: COL, back: false, door: -1, color: "#b4d2f6", top: C.crepusculo },
};
const deskZ = (r) => (r.back ? -5.55 : 6.75);
const SEAT = 0.7; // from the desk to who sits at it
const DOOR = 2.45; // from the middle of the office to its door

const LOOKS = {
  negocio: { skin: "#c98f68", hair: "#2a2230", legs: C.noche, style: "short" },
  ideas: { skin: "#e8b48f", hair: "#4a2c20", legs: C.crepusculo, style: "long" },
  crear: { skin: "#a8704c", hair: "#1d1a22", legs: "#2c3f5e", style: "beard" },
  publicar: { skin: "#f0c8a6", hair: "#c07a3e", legs: "#7f93b2", style: "bun" },
  responder: { skin: "#e8b48f", hair: "#1d1a22", legs: "#2c3f5e", style: "short", headset: true },
  medir: { skin: "#7d4f36", hair: "#17141a", legs: C.noche, style: "curly" },
};

// Those in charge: they start at the table, go to their offices and come back
// with the results. [leaves the table, sits at the desk, gets up, is back]
const TIMES = {
  ideas: [8.4, 11.4, 43.9, 46.9], negocio: [8.8, 12.7, 43.3, 47.1], crear: [9.2, 13.1, 43.6, 47.5],
  responder: [8.4, 11.4, 43.9, 46.9], medir: [8.8, 12.7, 43.3, 47.1], publicar: [9.2, 13.1, 43.6, 47.5],
};
const LEADS = Object.fromEntries(
  Object.entries(ROOMS).map(([key, r]) => {
    const s = r.back ? -1 : 1;
    const chairAt = [Math.sign(r.cx) * 1.6, s * 1.42];
    const home = [r.cx + r.door * 1.0, deskZ(r) - SEAT];
    const gap = r.cx === 0 ? 0.8 : Math.sign(r.cx) * 0.8;
    const out = [
      chairAt, [gap, s * 1.95], [gap * 0.7, s * 2.6], [(gap + r.cx + r.door * DOOR) / 2, s * 3.1],
      [r.cx + r.door * DOOR, s * 3.6], [r.cx + r.door * (DOOR - 0.1), s * 4.5], [home[0] + r.door * 1.05, home[1] - 0.1], home,
    ];
    const [a, b, c, d] = TIMES[key];
    const walk = (path, from, to) => {
      const curve = new THREE.CatmullRomCurve3(path.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, "centripetal");
      return { curve, from, to, path, length: curve.getLength() };
    };
    return [key, { look: { ...LOOKS[key], top: r.top }, table: r.back ? 0 : Math.PI, chairAt, home, walks: [walk(out, a, b), walk([...out].reverse(), c, d)] }];
  })
);

// Quick start and stop, steady in between.
const pace = (u) => { const x = clamp(u); return 0.55 * x + 0.45 * x * x * (3 - 2 * x); };
function placeOf(lead, t) {
  const [out, back] = lead.walks;
  for (const w of lead.walks) {
    if (t <= w.from || t >= w.to) continue;
    const u = pace((t - w.from) / (w.to - w.from));
    const p = w.curve.getPointAt(u);
    const d = w.curve.getTangentAt(u);
    return { x: p.x, z: p.z, angle: Math.atan2(d.x, d.z), stride: Math.min(1, (t - w.from) / 0.25, (w.to - t) / 0.25), phase: (u * w.length * Math.PI) / 0.72, sit: 0 };
  }
  const working = t >= out.to && t <= back.from;
  const [x, z] = working ? lead.home : lead.chairAt;
  // Gets up before leaving and sits down on arrival.
  const sit = working ? Math.min(between(t, out.to, out.to + 0.5), 1 - between(t, back.from - 0.5, back.from)) : t < out.from ? 1 - between(t, out.from - 0.5, out.from) : between(t, back.to, back.to + 0.5);
  return { x, z, angle: working ? 0 : lead.table, stride: 0, phase: 0, sit };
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

// ---------------------------------------------------------------------------
// Camera: [seconds, what it looks at (x, z), height of the view]
// ---------------------------------------------------------------------------

const WIDE = [-0.2, -0.3, 23];
const SHOTS = [
  [0, WIDE], [0.3, WIDE], [1.6, [0, 0, 7.6]], [8.2, [0, 0, 7.2]], [10.2, [-3, -2.6, 12]],
  [12.5, [-7.9, -6.1, 8.2]], [15.1, [-7.9, -6.1, 8]], [16.5, [0.3, -6.1, 8.2]], [21.0, [0.3, -6.1, 8]],
  [22.5, [7.9, -6.7, 8.7]], [29.1, [7.9, -6.7, 8.5]], [30.7, [8.6, 6.0, 8.4]], [33.0, [8.6, 6.0, 8.2]],
  [34.4, [0.1, 6.0, 8.2]], [39.3, [0.1, 6.0, 8]], [40.8, [-8.1, 6.0, 8.2]], [43.0, [-8.1, 6.0, 8.1]],
  [44.9, [-3, 2.4, 12]], [47.4, [0, 0, 7.6]], [54.9, [0, 0, 7.3]], [57.2, WIDE], [DURATION, WIDE],
];
function shot(t) {
  const i = SHOTS.findIndex(([at]) => at > t);
  if (i < 1) return WIDE;
  const [a, from] = SHOTS[i - 1];
  const [b, to] = SHOTS[i];
  const k = between(t, a, b);
  return from.map((v, n) => v + (to[n] - v) * k);
}

// The work, flying from an office to the next one.
const HANDOFFS = [
  { from: 14.9, to: 16.5, a: "negocio", b: "ideas" },
  { from: 20.9, to: 22.5, a: "ideas", b: "crear" },
  { from: 29.0, to: 30.7, a: "crear", b: "publicar" },
  { from: 32.9, to: 34.4, a: "publicar", b: "responder" },
  { from: 39.2, to: 40.8, a: "responder", b: "medir" },
];

// ---------------------------------------------------------------------------
// Furniture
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

function sofa(p, x, z, turn, color) {
  const g = group(p, x, 0, z, turn);
  box(g, 2.3, 0.3, 0.85, color, 0, 0.34, 0, 0.1);
  box(g, 2.3, 0.6, 0.24, color, 0, 0.66, -0.36, 0.1);
  for (const s of [-1, 1]) box(g, 0.24, 0.5, 0.85, color, s * 1.1, 0.45, 0, 0.1);
}
const seated = []; // everyone who doesn't leave their place
const people = {}; // by name, to know where whoever speaks is
function sitter(p, x, z, turn, look, name, does = "type") {
  const who = person(look);
  who.root.position.set(x, 0.03, z);
  who.root.rotation.y = turn;
  p.add(who.root);
  seated.push({ who, name, does, seed: seated.length * 1.37 + 0.5 });
  if (name) people[name] = who;
}
const glass = new THREE.MeshStandardMaterial({ color: "#a9d0f5", transparent: true, opacity: 0.24, roughness: 0.15, depthWrite: false });
// A glass partition along x (turn 0) or z, with its frame.
function partition(p, x, z, length, along) {
  const g = group(p, x, 0, z, along === "z" ? Math.PI / 2 : 0);
  box(g, length, 0.22, 0.1, C.white, 0, 0.12, 0, 0.02);
  box(g, length, 0.06, 0.09, C.zafiro, 0, 1.62, 0, 0.02);
  const pane = add(g, new THREE.BoxGeometry(length, 1.36, 0.03), glass, 0, 0.91, 0);
  pane.castShadow = pane.receiveShadow = false;
  const posts = Math.max(1, Math.round(length / 1.6));
  for (let i = 0; i <= posts; i++) box(g, 0.06, 1.62, 0.09, C.zafiro, -length / 2 + (i * length) / posts, 0.82, 0, 0.02);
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


const CLINIC = "Clínica Dental Sonrisa";
const TEAL = "#2f7f8f";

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
  sun.shadow.mapSize.set(6144, 6144);
  sun.shadow.radius = 5;
  sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 1, far: 50 });
  scene.add(sun);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 110);

  // ── Floor, outer walls and the offices, each with its door ──
  const L = SIDE * 2 + 0.5, D = FRONT - BACK + 0.5;
  box(scene, L, 0.5, D, "#c5d6ea", 0, -0.27, 0, 0.12);
  box(scene, L - 0.2, 0.06, D - 0.2, C.floor, 0, 0, 0, 0.02);
  box(scene, L, 2.9, 0.2, C.wall, 0, 1.45, BACK - 0.12, 0.03);
  box(scene, 0.2, 2.9, D, C.wall, -SIDE - 0.12, 1.45, 0, 0.03);
  for (const r of Object.values(ROOMS)) {
    const [z0, z1] = r.back ? [BACK, HALL_B] : [HALL_F, FRONT];
    box(scene, COL - 0.12, 0.05, z1 - z0, r.color, r.cx, 0.015, (z0 + z1) / 2, 0.01);
    floorName(scene, r.name, r.cx - 3.75, z1 - 0.5);
    const wallZ = r.back ? HALL_B : HALL_F;
    const doorAt = r.cx + r.door * DOOR, gap = 0.75;
    for (const [a, b] of [[r.cx - COL / 2, doorAt - gap], [doorAt + gap, r.cx + COL / 2]]) partition(scene, (a + b) / 2, wallZ, b - a, "x");
  }
  for (const x of [-COL / 2, COL / 2]) {
    partition(scene, x, (BACK + HALL_B) / 2, HALL_B - BACK, "z");
    partition(scene, x, (FRONT + HALL_F) / 2, FRONT - HALL_F, "z");
  }

  // Three desks per office (two where something is filmed): the one in
  // charge is next to the door.
  const SKIN = ["#e8b48f", "#a8704c", "#f0c8a6", "#7d4f36", "#c98f68"];
  const HAIR = ["#4a2c20", "#17141a", "#8a5a34", "#2a2230", "#6d7079"];
  const STYLE = ["bun", "short", "long", "curly", "beard"];
  let n = 0;
  const look = (top, extra) => { n++; return { skin: SKIN[n % 5], hair: HAIR[(n * 2) % 5], legs: n % 2 ? C.noche : C.zafiro, style: STYLE[(n * 3) % 5], top, ...extra }; };
  for (const [key, r] of Object.entries(ROOMS)) {
    const places = key === "crear" ? [1.0, -1.0] : [1.0, -0.95, -2.9];
    places.forEach((at, i) => {
      const x = r.cx + r.door * at, z = deskZ(r);
      const d = desk(scene, x, z, 0, 1.75);
      laptop(d, 0, -0.05);
      mug(d, 0.6, 0.1, i % 2 ? C.orange : C.crepusculo);
      box(d, 0.28, 0.05, 0.2, C.brisa, -0.6, 0.86, 0.05, 0.01);
      chair(scene, x, z - SEAT - 0.05, 0, r.top === C.orange ? C.orange : C.zafiro);
      if (i > 0) sitter(scene, x, z - SEAT, 0, look(i === 1 ? C.white : r.top, { headset: key === "responder" }), `${key}${i + 1}`);
    });
  }

  // ── Mi negocio: what the others work with, and what has been learned ──
  const wallZ = BACK + 0.06;
  screen(scene, 3.8, 1.8, -COL - 1.0, 1.75, wallZ, (c, w, h, t) => {
    rr(c, 0, 0, w, h, 0, "#ffffff");
    rr(c, 0, 0, w, 84, 0, TEAL);
    label(c, CLINIC, 34, 44, 44, "#ffffff");
    [["Servicio", "Limpieza dental"], ["Precio", "$35, aprobado ✓"], ["Pacientes", "Familias de la zona"]].forEach(([a, b], i) => {
      const k = clamp((t - 12.4 - i * 0.5) / 0.4) * (t < 57 ? 1 : 0);
      rr(c, 22, 106 + i * 112, 440, 100, 12, k > 0 ? "#e1f1f1" : "#ffffff");
      label(c, a, 40, 136 + i * 112, 25, "#586b89", "left", 700);
      label(c, b, 40, 174 + i * 112, 34, C.noche);
    });
    rr(c, 490, 106, w - 512, h - 128, 18, "#e1f1f1");
    label(c, "Lo que mejor funciona", 512, 146, 32, "#1f6573");
    ["Video corto", "Los martes", "Precio claro"].forEach((text, i) => {
      const k = t > 50 ? 1 - between(t, 56.6, 57.5) : 0;
      rr(c, 512, 180 + i * 80, w - 556, 64, 12, "#ffffff");
      c.globalAlpha = k;
      rr(c, 512, 180 + i * 80, w - 556, 64, 12, TEAL);
      label(c, "✓ " + text, 532, 214 + i * 80, 31, "#ffffff");
      c.globalAlpha = 1;
    });
  }, { frame: "#b9cbe2" });
  for (const z of [-7.2, -5.2]) {
    box(scene, 0.06, 1.5, 1.6, "#bcd9f7", -SIDE + 0.01, 1.75, z, 0.02);
    box(scene, 0.09, 1.5, 0.06, C.white, -SIDE + 0.03, 1.75, z, 0.01);
  }
  plant(scene, -SIDE + 0.6, BACK + 0.6, 1.15);

  // ── Ideas: the competition and the campaign that comes out of it ──
  screen(scene, 2.3, 1.6, -2.65, 1.75, wallZ, (c, w, h, t) => {
    rr(c, 0, 0, w, h, 0, "#13233f");
    label(c, "Competencia", 28, 50, 44, "#ffffff");
    [["Ortodoncia", 0.8], ["Implantes", 0.62], ["Limpieza", 0.03], ["Estética", 0.7]].forEach(([name, v], i) => {
      const y = 104 + i * 76;
      const here = i === 2 && t > 16.4 && t < 40;
      label(c, name, 28, y + 14, 27, here ? "#f2994a" : C.brisa);
      rr(c, 28, y + 34, w - 56, 24, 8, "#27426b");
      rr(c, 28, y + 34, (w - 56) * v + 8, 24, 8, here ? "#f2994a" : "#5f8fd0");
    });
  });
  screen(scene, 3.3, 1.75, 0.65, 1.75, wallZ, (c, w, h, t) => {
    rr(c, 0, 0, w, h, 0, "#ffffff");
    label(c, "Oportunidades", 36, 52, 42, C.crepusculo);
    [C.brisa, "#ffd9a8", "#cfe3fb", "#cfe3fb", C.brisa, "#ffd9a8"].forEach((color, i) => {
      const x = 36 + (i % 3) * 126, y = 100 + Math.floor(i / 3) * 165;
      rr(c, x, y, 110, 140, 8, color);
      rr(c, x + 14, y + 26, 76, 11, 5, "rgba(11,26,51,.35)");
      rr(c, x + 14, y + 50, 54, 11, 5, "rgba(11,26,51,.22)");
    });
    const k = Math.min(between(t, 18.9, 19.6), 1 - between(t, 56.6, 57.5));
    c.save();
    c.translate(635, 255);
    c.scale(0.7 + 0.3 * k, 0.7 + 0.3 * k);
    c.globalAlpha = k;
    rr(c, -205, -140, 410, 280, 18, C.crepusculo);
    label(c, "Campaña", 0, -76, 40, C.brisa, "center");
    label(c, "Limpieza", 0, 0, 72, "#ffffff", "center");
    label(c, "dental", 0, 74, 72, "#ffffff", "center");
    c.restore();
  }, { frame: "#b9cbe2" });
  plant(scene, COL / 2 - 0.6, BACK + 0.6, 1);

  // ── Crear: the dentist on set, the camera and the editing screen ──
  const set = group(scene, COL + 2.45, 0, BACK + 0.95);
  box(set, 2.7, 2.35, 0.06, "#7cc4c9", 0, 1.2, -0.75, 0.02);
  box(set, 2.7, 0.03, 1.7, "#7cc4c9", 0, 0.06, 0.05, 0.01);
  cyl(set, 0.34, 0.3, 0.8, C.white, 0.62, 0.45, -0.1);
  const model = group(set, 0.62, 0.92, -0.1); // a big tooth
  const outline = new THREE.Shape();
  outline.moveTo(0, 0.34);
  outline.bezierCurveTo(0.18, 0.5, 0.46, 0.44, 0.44, 0.12);
  outline.bezierCurveTo(0.43, -0.12, 0.32, -0.18, 0.28, -0.42);
  outline.bezierCurveTo(0.25, -0.56, 0.14, -0.54, 0.12, -0.38);
  outline.bezierCurveTo(0.09, -0.18, -0.09, -0.18, -0.12, -0.38);
  outline.bezierCurveTo(-0.14, -0.54, -0.25, -0.56, -0.28, -0.42);
  outline.bezierCurveTo(-0.32, -0.18, -0.43, -0.12, -0.44, 0.12);
  outline.bezierCurveTo(-0.46, 0.44, -0.18, 0.5, 0, 0.34);
  const solid = new THREE.ExtrudeGeometry(outline, { depth: 0.16, bevelSize: 0.05, bevelThickness: 0.06, bevelSegments: 5, curveSegments: 20 });
  solid.translate(0, 0.52, -0.08);
  solid.scale(0.75, 0.75, 0.75);
  add(model, solid, mat(C.white));
  sitterStanding(set, -0.35, -0.05, 0.25, { skin: "#c98f68", hair: "#2a2230", top: C.white, legs: "#7cc4c9", style: "bun" }, "dentist", "present");
  const lampAt = group(scene, COL + 0.75, 0, BACK + 1.5, 2.3);
  cyl(lampAt, 0.025, 0.025, 2.0, C.noche, 0, 1.0, 0);
  cyl(lampAt, 0.26, 0.28, 0.03, C.noche, 0, 0.06, 0);
  const lamp = group(lampAt, 0, 2.0, 0.08);
  lamp.rotation.x = 0.35;
  box(lamp, 0.8, 0.6, 0.16, C.noche, 0, 0, 0, 0.04);
  const rig = group(scene, COL + 2.35, 0, BACK + 2.7, Math.PI);
  for (let i = 0; i < 3; i++) {
    const l = cyl(rig, 0.022, 0.022, 1.3, C.noche, Math.sin(i * 2.09) * 0.2, 0.63, Math.cos(i * 2.09) * 0.2);
    l.rotation.set(-Math.cos(i * 2.09) * 0.3, 0, Math.sin(i * 2.09) * 0.3);
  }
  box(rig, 0.26, 0.24, 0.42, C.noche, 0, 1.36, 0, 0.04);
  cyl(rig, 0.09, 0.1, 0.2, "#24364f", 0, 1.36, 0.28).rotation.x = Math.PI / 2;
  const rec = ball(rig, 0.035, "#e5484d", 0.09, 1.51, -0.12);
  rec.material = new THREE.MeshBasicMaterial({ color: "#e5484d" });
  sitterStanding(scene, COL + 2.9, BACK + 3.15, Math.PI + 0.35, { skin: "#f0c8a6", hair: "#6b3f2a", top: C.zafiro, legs: C.noche, style: "curly" }, "filmer", "film");
  const editing = screen(scene, 2.9, 1.7, COL - 1.5, 1.75, wallZ, (c, w, h, t) => {
    rr(c, 0, 0, w, h, 0, "#13233f");
    const done = t > 57 ? 0 : clamp((t - 22.8) / 3.4);
    post(c, 20, 20, w - 40, 280, 12);
    [C.brisa, "#f2994a", "#5f8fd0"].forEach((color, row) => {
      for (let i = 0; i < 6; i++) rr(c, 20 + i * 119, 322 + row * 36, [104, 88, 108, 74, 100, 92][(i + row) % 6], 27, 5, i / 6 < done ? color : "#27426b");
    });
    rr(c, 20 + ((t * 45) % (w - 40)), 312, 4, 118, 2, "#ffffff");
    const ok = Math.min(between(t, 27.2, 27.7), 1 - between(t, 56.6, 57.5));
    if (ok > 0) {
      c.globalAlpha = ok;
      rr(c, 0, 0, w, h, 0, "rgba(11,26,51,.5)");
      tick(c, w / 2, h / 2 - 10, 92 * (0.6 + 0.4 * ok));
      c.globalAlpha = 1;
    }
  });

  // ── Publicar: the calendar and the four networks ──
  const NETS = [["Instagram", "#d6417f"], ["Facebook", "#1877f2"], ["TikTok", "#0b0b0f"], ["YouTube", "#e5342b"]];
  const frontZ = HALL_F + 0.16;
  screen(scene, 1.0, 1.6, COL - 0.95, 1.4, frontZ, (c, w, h, t) => {
    const on = Math.min(between(t, 30.4, 30.9), 1 - between(t, 56.6, 57.5));
    rr(c, 0, 0, w, h, 0, "#ffffff");
    rr(c, 0, 0, w, 62, 0, C.crepusculo);
    label(c, "Calendario", w / 2, 32, 35, "#ffffff", "center");
    for (let i = 0; i < 20; i++) rr(c, 14 + (i % 4) * 59, 80 + Math.floor(i / 4) * 66, 51, 56, 8, i % 4 === 1 ? `rgba(47,127,143,${0.2 + 0.8 * on})` : "#e1efff");
  });
  NETS.forEach(([name, color], i) => {
    screen(scene, 0.96, 1.6, COL + 0.15 + i * 1.08, 1.4, frontZ, (c, w, h, t) => {
      const live = Math.min(between(t, 30.8 + i * 0.35, 31.2 + i * 0.35), 1 - between(t, 56.6, 57.5)) > 0.5;
      const out = live && t > 32.6;
      rr(c, 0, 0, w, h, 0, "#ffffff");
      rr(c, 0, 0, w, 62, 0, color);
      label(c, name, w / 2, 32, 34, "#ffffff", "center");
      post(c, 14, 76, w - 28, 230, 12);
      rr(c, 14, 320, w - 28, 12, 6, "#c2d7ef");
      rr(c, 14, h - 56, w - 28, 42, 10, live ? (out ? "#1f9d6b" : C.crepusculo) : "#e1efff");
      label(c, live ? (out ? "Publicado ✓" : "Mar 18:00") : "Por programar", w / 2, h - 34, live ? 29 : 24, live ? "#ffffff" : C.zafiro, "center");
    });
  });
  plant(scene, SIDE - 0.6, FRONT - 0.7, 1);

  // ── Responder (coming soon): from the question to the appointment ──
  const fade = (t) => 1 - between(t, 56.6, 57.5);
  screen(scene, 1.15, 1.65, -3.2, 1.4, frontZ, (c, w, h, t) => {
    rr(c, 0, 0, w, h, 0, "#ffffff");
    rr(c, 0, 0, w, 62, 0, "#d6417f");
    label(c, "Comentarios", w / 2, 32, 36, "#ffffff", "center");
    ["¿Precio?", "¿Horarios?", "¿Dónde es?"].forEach((text, i) => {
      const k = Math.min(between(t, 33.4 + i * 0.4, 33.8 + i * 0.4), fade(t));
      c.globalAlpha = k;
      c.beginPath();
      c.arc(38, 112 + i * 112, 21, 0, 7);
      c.fillStyle = ["#f2994a", "#5f8fd0", TEAL][i];
      c.fill();
      rr(c, 70, 84 + i * 112, w - 86, 54, 12, "#e1efff");
      label(c, text, 84, 112 + i * 112, 30, C.noche);
      if (t > 37 + i * 0.4) label(c, "Respondido ✓", 76, 158 + i * 112, 24, "#1f9d6b");
    });
    c.globalAlpha = 1;
  });
  screen(scene, 2.0, 1.75, -1.5, 1.45, frontZ, (c, w, h, t) => {
    rr(c, 0, 0, w, h, 0, "#e9f3ec");
    rr(c, 0, 0, w, 66, 0, "#1f7d5a");
    label(c, "WhatsApp", 24, 35, 40, "#ffffff");
    [[34.3, false, "¿Cuánto cuesta la limpieza?"], [36.6, true, "$35, con revisión."], [37.2, true, "¿Le agendo una cita?"], [37.8, false, "Sí, el martes"], [38.4, true, "Cita reservada ✓"]].forEach(([at, mine, text], i) => {
      const k = Math.min(between(t, at, at + 0.4), fade(t));
      if (k <= 0) return;
      c.font = '800 33px Manrope, "Segoe UI", Arial, sans-serif';
      const bw = c.measureText(text).width + 36;
      c.globalAlpha = k;
      const x = mine ? w - bw - 18 : 18;
      const y = 80 + i * 74 + 14 * (1 - k);
      rr(c, x, y, bw, 62, 16, mine ? "#bfeccf" : "#ffffff");
      label(c, text, x + 18, y + 32, 33, C.noche);
    });
    c.globalAlpha = 1;
  });
  screen(scene, 1.15, 1.65, 0.2, 1.4, frontZ, (c, w, h, t) => {
    rr(c, 0, 0, w, h, 0, "#ffffff");
    rr(c, 0, 0, w, 62, 0, C.crepusculo);
    label(c, "Citas", w / 2, 32, 38, "#ffffff", "center");
    ["9:00", "10:00", "11:00", "12:00"].forEach((hour, i) => {
      const k = i === 1 ? Math.min(between(t, 38.4, 38.9), fade(t)) : 0;
      rr(c, 16, 80 + i * 86, w - 32, 70, 12, "#e1efff");
      c.globalAlpha = k;
      rr(c, 16, 80 + i * 86, w - 32, 70, 12, "#1f9d6b");
      c.globalAlpha = 1;
      label(c, hour, 32, 116 + i * 86, 32, k > 0.5 ? "#ffffff" : C.zafiro);
      if (k > 0.5) label(c, "Cita ✓", w - 28, 116 + i * 86, 30, "#ffffff", "right");
    });
  });
  plant(scene, COL / 2 - 0.6, FRONT - 0.7, 0.95);

  // ── Medir: the results ──
  screen(scene, 4.2, 1.8, -COL - 1.3, 1.48, frontZ, (c, w, h, t) => {
    rr(c, 0, 0, w, h, 0, "#ffffff");
    const k = Math.min(between(t, 40.5, 42.0), fade(t));
    [["Consultas", 9 + 22 * k, C.crepusculo], ["Citas", 3 + 9 * k, "#1f9d6b"]].forEach(([name, v, color], i) => {
      label(c, name, 36 + i * 250, 50, 36, "#586b89", "left", 700);
      label(c, String(Math.round(v)), 36 + i * 250, 118, 92, color);
    });
    [60, 95, 78, 120, 104, 140, 128].forEach((v, i) => rr(c, 36 + i * 118, h - 34 - v, 88, v, 10, "#bcd6f3"));
    const top = 110 + 270 * k;
    rr(c, 36 + 7 * 118, h - 34 - top, 110, top, 10, k > 0.05 ? C.crepusculo : "#bcd6f3");
    c.fillStyle = "#c2d7ef";
    c.fillRect(36, h - 32, w - 72, 4);
  });
  plant(scene, -SIDE + 0.6, FRONT - 0.7, 1);

  // ── The meeting room ──
  box(scene, MEET_X * 2, 0.05, MEET_Z * 2, "#dfe6f3", 0, 0.015, 0, 0.01);
  for (const s of [-1, 1]) {
    partition(scene, s * MEET_X, 0, MEET_Z * 2, "z");
    for (const z of [-MEET_Z, MEET_Z]) partition(scene, s * (MEET_X / 2 + 0.65), z, MEET_X - 1.3, "x");
  }
  box(scene, 5.0, 0.09, 1.7, C.wood, 0, 0.8, 0, 0.04);
  for (const x of [-1.7, 1.7]) box(scene, 0.18, 0.78, 1.0, C.white, x, 0.4, 0, 0.04);
  for (const { chairAt, table } of Object.values(LEADS)) {
    chair(scene, chairAt[0], chairAt[1] + (table ? 0.05 : -0.05), table, C.crepusculo);
    laptopAt(chairAt[0], table ? 0.48 : -0.48, table);
  }
  function laptopAt(x, z, turn) {
    const g = group(scene, x, 0.02, z, turn);
    laptop(g, 0, 0);
  }
  for (const [x, z] of [[-0.8, 0.1], [0.85, -0.1], [2.2, 0.15]]) mug(scene, x, z, C.white);
  const board = group(scene, -MEET_X + 0.35, 0, 0, Math.PI / 2);
  screen(board, 2.5, 1.5, 0, 1.75, 0, (c, w, h, t) => {
    const results = t > 47 && t < 57.2;
    rr(c, 0, 0, w, h, 0, "#ffffff");
    rr(c, 0, 0, w, 76, 0, TEAL);
    label(c, CLINIC, w / 2, 39, 42, "#ffffff", "center");
    if (results) {
      const k = between(t, 47.3, 48.3);
      label(c, String(Math.round(31 * k)), w * 0.27, 190, 130, C.crepusculo, "center");
      label(c, "consultas", w * 0.27, 285, 40, "#586b89", "center", 700);
      label(c, String(Math.round(12 * k)), w * 0.73, 190, 130, "#1f9d6b", "center");
      label(c, "citas", w * 0.73, 285, 40, "#586b89", "center", 700);
    } else {
      label(c, "Objetivo", w / 2, 150, 42, "#586b89", "center", 700);
      label(c, "Más citas", w / 2, 235, 96, C.crepusculo, "center");
      label(c, "en enero", w / 2, 325, 58, TEAL, "center");
    }
  });
  for (const x of [-0.9, 0.9]) box(board, 0.07, 1.1, 0.07, C.noche, x, 0.55, -0.05, 0.02);

  // The hall: a sofa on one side and the coffee corner on the other.
  sofa(scene, -9.6, -1.6, 0, "#5f8fd0");
  box(scene, 1.1, 0.08, 0.6, C.wood, -9.6, 0.42, -0.1, 0.03);
  for (const x of [-9.95, -9.25]) box(scene, 0.06, 0.4, 0.4, C.white, x, 0.2, -0.1, 0.02);
  sitter(scene, -10.1, -1.5, 0.5, look("#ffd9a8"), null, "chat");
  sitter(scene, -9.1, -1.5, -0.5, look(C.crepusculo), null, "chat");
  plant(scene, -SIDE + 0.6, -1.7, 1.1);
  box(scene, 0.8, 1.0, 2.4, C.white, SIDE - 0.7, 0.5, 0, 0.05);
  box(scene, 0.9, 0.06, 2.5, C.wood, SIDE - 0.7, 1.02, 0, 0.02);
  box(scene, 0.45, 0.5, 0.5, C.noche, SIDE - 0.7, 1.3, -0.6, 0.05);
  for (const z of [0.1, 0.4, 0.7]) cyl(scene, 0.05, 0.045, 0.11, C.orange, SIDE - 0.7, 1.1, z);
  sitterStanding(scene, SIDE - 2.0, -0.5, 0.9, look(C.brisa), null, "chat");
  sitterStanding(scene, SIDE - 1.8, 0.8, 2.6, look("#cbe8da"), null, "chat");
  plant(scene, SIDE - 0.7, 2.4, 1);

  function sitterStanding(p, x, z, turn, lookOf, name, does) {
    sitter(p, x, z, turn, lookOf, name, does);
    seated.at(-1).stands = true;
  }

  const cast = Object.entries(LEADS).map(([key, lead]) => {
    const who = person(lead.look);
    scene.add(who.root);
    people[key] = who;
    return { key, lead, who };
  });

  // The work itself, going from one office to the next.
  const parcel = group(scene);
  const tag = new THREE.Group();
  parcel.add(tag);
  tag.rotation.y = CAMERA_SIDE;
  screen(tag, 0.95, 0.7, 0, 0, 0, (c, w, h, t) => {
    if (t > 17) return post(c, 0, 0, w, h, 0);
    // Before the campaign exists, what travels is the clinic's own data.
    rr(c, 0, 0, w, h, 0, "#e1f1f1");
    label(c, "Servicios", w / 2, h * 0.36, h * 0.21, TEAL, "center");
    label(c, "y precios", w / 2, h * 0.64, h * 0.21, TEAL, "center");
  }, { frame: C.white });
  const deskOf = (key) => new THREE.Vector3(ROOMS[key].cx, 1.6, deskZ(ROOMS[key]));

  const v = new THREE.Vector3();
  const project = (x, y, z) => {
    v.set(x, y, z).project(camera);
    return [(v.x + 1) / 2, (1 - v.y) / 2];
  };

  function draw(time) {
    const t = ((time % DURATION) + DURATION) % DURATION;
    for (const s of screens) {
      s.draw(s.canvas.getContext("2d"), s.canvas.width, s.canvas.height, t);
      s.texture.needsUpdate = true;
    }
    cast.forEach(({ key, lead, who }, i) => {
      const at = placeOf(lead, t);
      who.root.position.set(at.x, 0.03, at.z);
      who.root.rotation.y = facing(lead, t);
      const working = t > lead.walks[0].to + 0.6 && t < lead.walks[1].from - 0.6;
      const talk = talking(key, t);
      pose(who, { ...at, t, seed: i * 1.7 + 0.6, talk, type: working && !talk ? 1 : 0 });
      // At the table, everyone looks at whoever speaks.
      if (!working && at.sit > 0.9) {
        const l = LINES.find((x) => t > x.from - 0.3 && t < x.to + 0.3);
        const other = l && speaker(l) !== key ? LEADS[l.who] : null;
        if (other) {
          const [ox, oz] = other.chairAt;
          const a = Math.atan2(ox - at.x, oz - at.z) - lead.table;
          const k = Math.min(between(t, l.from - 0.3, l.from + 0.2), 1 - between(t, l.to, l.to + 0.3));
          who.head.rotation.y += Math.max(-1.1, Math.min(1.1, Math.atan2(Math.sin(a), Math.cos(a)))) * k;
        }
      }
    });
    for (const { who, name, does, seed, stands } of seated) {
      const talk = name ? talking(name, t) : does === "chat" ? clamp(wave(t, 9, seed * 2.3) * 3 - 0.6) * 0.8 : 0;
      pose(who, { t, seed, sit: stands ? 0 : 1, type: does === "type" && !talk ? 1 : 0, talk: does === "present" ? 0.7 : talk, carry: does === "film" ? 0.92 : 0 });
    }
    rec.visible = Math.sin(t * 5) > -0.3;
    model.rotation.y = CAMERA_SIDE + 0.6 * wave(t, 6);
    const h = HANDOFFS.find((x) => t > x.from && t < x.to);
    parcel.visible = Boolean(h);
    if (h) {
      const u = (t - h.from) / (h.to - h.from);
      parcel.position.lerpVectors(deskOf(h.a), deskOf(h.b), ease(u));
      parcel.position.y += Math.sin(Math.PI * ease(u)) * 1.5;
      parcel.scale.setScalar(Math.max(0.01, Math.min(1, u / 0.18, (1 - u) / 0.18)));
    }

    const [x, z, size] = shot(t);
    const aspect = width / height;
    Object.assign(camera, { left: (-size * aspect) / 2, right: (size * aspect) / 2, top: size / 2, bottom: -size / 2 });
    camera.position.set(x + 24, 23.2, z + 24);
    camera.lookAt(x, 0.75, z);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    renderer.render(scene, camera);
  }
  // Where the balloon of whoever speaks points to, from 0 to 1. In the
  // offices it hangs below the desk, so it never covers the screens.
  function anchor(line) {
    if (line.who === "tu") {
      editing.getWorldPosition(v);
      return project(v.x, 2.7, v.z);
    }
    const p = people[speaker(line)].root.getWorldPosition(new THREE.Vector3());
    return line.below ? project(p.x, 0.25, p.z + 1.15) : project(p.x, 1.62, p.z);
  }
  return { draw, anchor };
}
