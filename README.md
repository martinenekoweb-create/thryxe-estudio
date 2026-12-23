# Web de THRYXE STUDIOS

Página estática en español (`/`) e inglés (`/en/`). Hecha con Astro, TypeScript y CSS propio, sin bibliotecas de animación ni 3D: todo el JavaScript de la página pesa unos 26 KB antes de comprimir.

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
- **Nombre, lema, correo y dominio:** `src/config/site.ts`.
- **Colores, tamaños y espacios:** al principio de `src/styles/global.css`.
- **Logo:** `src/lib/emblem.ts`. De esas medidas salen el logo, el emblema 3D, el icono de la pestaña y la 404. Si cambia, ejecuta `npm run dev` y, en otra terminal, `node scripts/brand-assets.ts` para rehacer los iconos y la imagen de compartir.

La dirección visual, la voz de los textos y sus reglas están en `docs/direccion-visual.md`.

## Cómo está hecha

- `src/scripts/aperture/`: emblema del inicio, en WebGL2. Sin WebGL o sin JavaScript se ve una imagen fija.
- `src/scripts/field/`: las siete formas de jugar. Cada una es una función en `modes.ts`.
- `src/scripts/page.ts`: todo lo que responde al desplazamiento.
- `tools/blender/teardown.py`: genera con Blender el juego que se abre por piezas, en versión ancha y alta.
- `tools/sequences/pack.py`: convierte los fotogramas de Blender o los vídeos de `tools/sequences/clips/` en los archivos `.bin` que la web reproduce al bajar.
- `tools/brand/stills.py`: prepara las imágenes fijas de la cabeza, el globo y las manos.

Con "reducir movimiento" activado en el sistema, la web se muestra quieta y completa.

## Dependencias

`npm audit` avisa de fallos en `svgo` y sus dependencias, que Astro usa solo al compilar y solo con archivos de este proyecto; no llegan a la web publicada. La corrección que propone npm es bajar a una versión antigua de Astro, así que se ha dejado como está. Revísalo cuando Astro actualice.

La letra es Hubot Sans, con licencia SIL OFL 1.1 (`src/assets/hubot-sans-LICENSE.txt`).
