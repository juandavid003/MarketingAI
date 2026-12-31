// Draws the landing's office (scene.js) with Chrome and encodes it. README.md.
//   node render.mjs stills 1,12,20   → stills in ./out
//   node render.mjs                  → the video, its poster and its timeline (needs musica.wav, by music.py)
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "../..");
// three and puppeteer-core live outside the project: OFFICE_DEPS=<folder with node_modules>
const DEPS = resolve(process.env.OFFICE_DEPS ?? HERE);
const OUT = join(DEPS, "out");
const CHROME = process.env.CHROME_PATH ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
const [W, H, FPS, PAGES] = [1920, 1440, 30, 4];
const puppeteer = createRequire(join(DEPS, "package.json"))("puppeteer-core");

const HTML = `<!doctype html><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Manrope:wght@800&display=block">
<script type="importmap">{"imports":{"three":"/deps/three/build/three.module.js","three/addons/":"/deps/three/examples/jsm/"}}</script>
<canvas id="c"></canvas><script type="module">
import { build, DURATION, LINES } from "/scene.js";
await document.fonts.load("800 40px Manrope");
const canvas = document.getElementById("c");
const office = build(canvas, ${W}, ${H});
window.info = { DURATION, LINES };
window.frame = async (t, name, type) => {
  office.draw(t);
  const blob = await new Promise((r) => canvas.toBlob(r, type, 0.96));
  await fetch("/save/" + name, { method: "POST", body: blob });
};
window.track = (line) => {
  const points = [];
  for (let t = line.from; t <= line.to + 0.001; t += 0.2) { office.draw(t); points.push(office.anchor(line).map((v) => Math.round(v * 1000) / 1000)); }
  return points;
};
window.ready = true;
</script>`;

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
const server = createServer((req, res) => {
  const path = decodeURIComponent(req.url.split("?")[0]);
  if (path.startsWith("/save/")) {
    const parts = [];
    req.on("data", (d) => parts.push(d)).on("end", () => {
      writeFileSync(join(OUT, path.slice(6)), Buffer.concat(parts));
      res.end();
    });
    return;
  }
  if (path === "/") return res.setHeader("content-type", "text/html").end(HTML);
  try {
    const file = path.startsWith("/deps/") ? join(DEPS, "node_modules", path.slice(6)) : join(HERE, path);
    res.setHeader("content-type", extname(file) === ".js" ? "text/javascript" : "application/octet-stream").end(readFileSync(file));
  } catch {
    res.writeHead(404).end();
  }
}).listen(0, "127.0.0.1");
await new Promise((r) => server.once("listening", r));

// The stills are full-range JPEG; video players expect limited-range BT.709.
const toVideo = (size) => `scale=${size}:flags=lanczos:in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p`;
const BT709 = ["-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709"];
const run = (args) =>
  new Promise((done, fail) =>
    spawn(process.env.FFMPEG_PATH ?? "ffmpeg", ["-y", "-loglevel", "error", ...args], { stdio: "inherit" }).on("exit", (c) => (c ? fail(new Error(`ffmpeg ${c}`)) : done()))
  );

const browsers = [];
async function open() {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"], protocolTimeout: 600_000 });
  browsers.push(browser);
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.error(e.message));
  page.on("console", (m) => m.type() === "error" && console.error(m.text()));
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.waitForFunction("window.ready", { timeout: 60_000 });
  return page;
}

try {
  if (process.argv[2] === "stills") {
    const page = await open();
    for (const t of process.argv[3].split(",").map(Number)) await page.evaluate((s, n) => window.frame(s, n, "image/jpeg"), t, `still-${t}.jpg`);
  } else {
    const pages = await Promise.all(Array.from({ length: PAGES }, open));
    const { DURATION, LINES } = await pages[0].evaluate(() => window.info);
    const total = DURATION * FPS;
    await Promise.all(
      pages.map(async (page, p) => {
        for (let i = p; i < total; i += PAGES) await page.evaluate((s, n) => window.frame(s, n, "image/jpeg"), i / FPS, `f${String(i).padStart(5, "0")}.jpg`);
      })
    );
    const lines = [];
    for (const line of LINES) lines.push({ ...line, at: await pages[0].evaluate((l) => window.track(l), line) });
    writeFileSync(join(ROOT, "src/app/(marketing)/landing/office.json"), JSON.stringify({ duration: DURATION, lines }) + "\n");
    const dest = join(ROOT, "public/office");
    mkdirSync(dest, { recursive: true });
    const encode = (size, crf, name) =>
      run(["-framerate", String(FPS), "-i", join(OUT, "f%05d.jpg"), "-i", join(DEPS, "musica.wav"), "-vf", toVideo(size), ...BT709, "-c:v", "libx264", "-preset", "slow", "-crf", crf, "-tune", "animation", "-c:a", "aac", "-b:a", "96k", "-shortest", "-movflags", "+faststart", join(dest, name)]);
    await Promise.all([
      encode("1280:960", "29", "oficina.mp4"),
      encode("800:600", "28", "oficina-movil.mp4"),
      run(["-i", join(OUT, "f00000.jpg"), "-vf", "scale=1280:960:flags=lanczos", "-q:v", "4", join(dest, "oficina.jpg")]),
    ]);
  }
} finally {
  await Promise.all(browsers.map((b) => b.close()));
  server.close();
}
