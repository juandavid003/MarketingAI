# La oficina de la landing

`scene.js` es un piso en 3D (three.js) con un departamento por módulo del sistema, más Responder (próximamente). `music.py` compone la música de fondo desde cero, sin licencias de terceros. `render.mjs` lo dibuja con Chrome y genera, juntos:

- `public/office/oficina.mp4` y `oficina.jpg` (portada)
- `src/app/(marketing)/landing/office.json`: qué dice cada uno, cuándo y dónde va su globo

Para cambiar un diálogo se edita `LINES` en `scene.js` y se vuelve a generar. Si cambian los tiempos, revisa también `TURNS` en `OfficeScene.tsx`.

`three` y `puppeteer-core` no son dependencias de la app. Se instalan en una carpeta aparte (Node 20 o más, Chrome y ffmpeg):

```bash
mkdir ../office-deps && cd ../office-deps && npm init -y && npm i three puppeteer-core
cd ../MarketingProject
OFFICE_DEPS=../office-deps node scripts/office/render.mjs stills 0,9,20   # fotos sueltas, en office-deps/out
python scripts/office/music.py ../office-deps/musica.wav                  # la música (Python con numpy)
OFFICE_DEPS=../office-deps node scripts/office/render.mjs                 # el video completo
```
