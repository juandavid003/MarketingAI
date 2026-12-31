# La oficina de la landing

`scene.js` es un piso en 3D (three.js) con una oficina por módulo del sistema, más Responder (próximamente), y una sala de reuniones en el centro. El equipo acuerda el objetivo de una clínica dental de ejemplo, cada oficina hace su parte y todos se reúnen con los resultados. `render.mjs` lo dibuja con Chrome y genera, juntos:

- `public/office/oficina.mp4`, `oficina-movil.mp4` (celulares) y `oficina.jpg` (portada). Sin sonido
- `src/app/(marketing)/landing/office.json`: qué dice cada uno, cuándo y dónde va su globo

Para cambiar un diálogo se edita `LINES` en `scene.js` y se vuelve a generar. Si cambian los tiempos, revisa también `TURNS` en `OfficeScene.tsx`.

`three` y `puppeteer-core` no son dependencias de la app. Se instalan en una carpeta aparte (Node 20 o más, Chrome y ffmpeg):

```bash
mkdir ../office-deps && cd ../office-deps && npm init -y && npm i three puppeteer-core
cd ../MarketingProject
OFFICE_DEPS=../office-deps node scripts/office/render.mjs stills 0,9,20   # fotos sueltas, en office-deps/out
OFFICE_DEPS=../office-deps node scripts/office/render.mjs                 # el video completo
```
