# Web de THRYXE STUDIOS

Página estática en español (`/`) e inglés (`/en/`). Hecha con Astro, TypeScript y CSS propio, sin bibliotecas de animación ni 3D: todo el JavaScript de la página pesa unos 51 KB, 22 una vez comprimido.

## Ponerla en marcha

```powershell
npm install
npm run dev
```

Se abre en http://localhost:3250.

## THE DEEP MINE

El juego es un proyecto independiente en `mine/project.godot` (Godot 4.6.3). No cambia las portadas de Astro. Con el editor y las plantillas de exportación instaladas, `npm run mine:export` genera `public/the-deep-mine/`; la siguiente compilación de Astro lo incluye en `/the-deep-mine/`. Para jugar, generar un HTML autónomo o repetir las pruebas, véase [el manual del juego](docs/the-deep-mine.md).

## Órdenes de la web

| Orden               | Para qué                                 |
| ------------------- | ---------------------------------------- |
| `npm run dev`       | Trabajar con recarga automática          |
| `npm run build`     | Generar la web en `dist/`                |
| `npm run preview`   | Ver lo generado en http://localhost:3251 |
| `npm run check`     | Tipos, compilación y pruebas en Chrome   |
| `npm run preflight` | Lista de lo que falta antes de publicar  |

## Antes de publicar

1. **Correo de contacto.** Escríbelo en `email`, en `src/config/site.ts`. Hasta entonces el formulario solo deja copiar el mensaje y lo dice.
2. **Dominio.** Escríbelo en `url`, en el mismo archivo. De él salen la dirección canónica, los enlaces entre idiomas y la imagen al compartir.
3. **Aviso legal.** Hacen falta los datos del titular. La web no usa cookies ni guarda datos: el formulario abre el correo de quien escribe.
4. **Imágenes.** Confirmad que tenéis los derechos de las ilustraciones de marca (cabeza, manos y globo).

## Cambiar cosas

- **Textos:** `src/i18n/es.ts` y `src/i18n/en.ts`. Si falta una clave en un idioma, `npm run check` avisa.
- **Nombre, correo y dominio:** `src/config/site.ts`.
- **Lema:** es un dibujo, así que se cambia en tres sitios: `tools/brand/slogan.py`, `src/lib/slogan.ts` y `src/config/site.ts`. Si no coinciden, la web no compila y lo dice.
- **Colores, tamaños y espacios:** al principio de `src/styles/global.css`.
- **Logo:** `src/lib/emblem.ts`. De esas medidas salen el logo, el icono de la pestaña y la 404. Si cambia, o cambian la portada o el lema, ejecuta `npm run dev` y, en otra terminal, `node scripts/brand-assets.ts` para rehacer los iconos y la imagen de compartir.

### Cambiar los juegos del stand

La web enseña los juegos de `projects.stand.games` (en `src/i18n/`). Para cambiar o añadir uno, en la carpeta de los juegos (`thryxe-games`):

1. `node kit/tools/film.mjs JUEGO es CARPETA` y lo mismo con `en`: graba el vídeo.
2. `node kit/tools/site.mjs CARPETA`: trae aquí los vídeos y las cifras del laboratorio (`src/assets/shorts/`). Si el laboratorio tiene fallos, no trae nada.
3. Su logo va en `src/assets/stand/` y se añade a la lista del principio de `Stand.astro`. En la pared hay sitio para tres; con más, los sitios se cambian en `tools/brand/stand.py`.

La dirección visual, la voz de los textos y sus reglas están en `docs/direccion-visual.md`.

## Cómo está hecha

Lo que se ve:

- `src/components/sections/Hero.astro` y `src/scripts/fabric/`: la portada. Es el cartel de la marca a cualquier tamaño, con la tela viva en WebGL2.
- `src/scripts/halftone/`: la trama de puntos que hace de fondo en toda la web menos en la portada. Solo se dibuja mientras la página se mueve, y se aparta de los textos (`zones.ts`).
- `src/scripts/slogan.ts`: el lema del pie, impreso en puntos.
- `src/scripts/sequence/`: los vídeos que avanzan y retroceden al bajar. Ninguno se descarga hasta que hace falta.
- `src/components/Stand.astro` y `src/scripts/shorts.ts`: el stand. Los logos de la pared eligen el juego y su vídeo sale en la pantalla.
- `src/scripts/page.ts`: todo lo demás que responde al desplazamiento.

Sin WebGL, sin JavaScript, con «reducir movimiento» o con el ahorro de datos activado, la web se muestra quieta y completa.

Lo que lo prepara, solo si cambian las imágenes. Cada archivo explica cómo se usa al principio:

| Herramienta                 | Qué hace                                                                  |
| --------------------------- | ------------------------------------------------------------------------- |
| `tools/brand/fabric.py`     | La tela del cartel sin letras, en tres formatos de pantalla               |
| `tools/brand/halftone.py`   | Mide la trama original para poder dibujarla nítida a cualquier tamaño     |
| `tools/brand/slogan.py`     | Dibuja el lema con la letra gorda y desenfocada de la marca               |
| `tools/blender/teardown.py` | Genera con Blender el juego que se abre por piezas, y su silueta          |
| `tools/sequences/cutout.py` | Separa cada figura de su fondo para que la trama se vea alrededor         |
| `tools/sequences/pack.py`   | Convierte vídeos o fotogramas en los archivos `.bin` que reproduce la web |
| `tools/sequences/stills.py` | Las imágenes fijas de esas mismas escenas                                 |
| `tools/brand/stand.py`      | El stand sin logos pintados y con la pantalla grande, para ordenador y móvil |
| `scripts/brand-assets.ts`   | Los iconos y la imagen que se ve al compartir el enlace                   |

## De dónde sale cada imagen

- **Del estudio:** la imagen del stand, el cartel de la portada, la trama de puntos, la referencia de la letra del lema y las ilustraciones de la cabeza, las manos y el globo.
- **Con IA, a partir de esas ilustraciones:** la ampliación (Canva), el movimiento de los tres vídeos (Kling, desde Higgsfield), la tela que falta a los lados del cartel (Runway) y la cara del juego por piezas (Meshy, desde Higgsfield).
- **Hecho para la web:** el mecanismo del juego por piezas (Sculta), su animación (Blender) y los vídeos de los juegos, grabados en sus demos.

## Dependencias

`npm audit` avisa de fallos en `svgo` y sus dependencias, que Astro usa solo al compilar y solo con archivos de este proyecto; no llegan a la web publicada. La corrección que propone npm es bajar a una versión antigua de Astro, así que se ha dejado como está. Revísalo cuando Astro actualice.

La letra es Hubot Sans, con licencia SIL OFL 1.1 (`src/assets/hubot-sans-LICENSE.txt`). El cero sale de Pompa Sans, la misma letra con el cero sin tachar, y con la misma licencia.
