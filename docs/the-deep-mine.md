# THE DEEP MINE · THRYXE STUDIO

Demo local. No hay cuentas, pagos, compras, almacenamiento de saldo ni servicios externos. El saldo inicial es de 1.000 créditos ficticios. El historial conserva las seis últimas rondas de la sesión. Si quedan menos de 1,00 créditos, la siguiente ronda repone el saldo inicial antes de descontar la apuesta.

## Abrir y jugar

- Con Godot **4.6.3 estable** (edición estándar, GDScript), importar `mine/project.godot` y pulsar F5. Desde la raíz: `godot --path mine --import --headless` y luego `godot --path mine`.
- Elegir la apuesta y la cantidad de bombas. Pulsar **Comenzar ronda**. Cada toque o clic sobre una losa cerrada la rompe. **Continuar** elige una losa sin abrir al azar. **Recoger** ingresa el premio bruto, incluida la apuesta. Una bomba deja el premio en cero. **Nueva ronda** vuelve a sortear todo el tablero.
- El altavoz silencia o reactiva los efectos y el ambiente. El historial indica apuesta, bombas, losas seguras y premio bruto. El botón de ayuda explica las reglas.

## Exportar

Instalar las plantillas oficiales de la misma versión en Godot. Los comandos se ejecutan desde la raíz, con `godot` en el PATH. No hace falta regenerar los recursos artísticos.

```sh
npm run mine:export
python3 -m http.server 8090 --directory public/the-deep-mine
```

Abrir `http://localhost:8090/`. Para integrar la demo en la web estática, ejecutar `npm run build` **después** de `mine:export`. La exportación sin hilos usa WebGL 2 y WebAssembly sin exigir `SharedArrayBuffer` ni cabeceras de aislamiento. Servir por HTTPS o localhost para AudioWorklet, con `application/wasm` y, preferiblemente, Brotli o gzip. Los archivos generados no se versionan.

Para una copia sin servidor, tras generar la web:

```sh
python3 tools/mine/offline.py The-Deep-Mine.html
```

Abrir ese HTML en Chromium moderno. Incluye el motor, el paquete de recursos y el audio. El empaquetador depende del cargador de Godot 4.6.3 y de `DecompressionStream`. No abrir directamente el `index.html` de la exportación convencional.

Para escritorio, crear primero `dist/` y ejecutar `godot --headless --path mine --export-release Linux` o `godot --headless --path mine --export-release Windows`. El paquete de recursos queda integrado en el ejecutable x86-64. En móviles se usa el navegador con eventos táctiles; no se incluyen paquetes de tienda ni firmas de plataforma.

## Escena, modelos y rendimiento

`mine.tscn` une `MiningController`, la cámara, la excavación, los efectos, el audio y la interfaz. `BoardManager` construye 49 `BlockController` con geometría propia. `CameraController` encuadra según la ventana; el rayo de cámara corta el plano de la cuadrícula. La pequeña variación de altura no modifica el área lógica de una losa. El perímetro está agrupado en una malla estática.

El material lee pigmento y dos componentes de normal de un atlas de 16 piedras. Usa rugosidad, luz direccional con un único mapa de sombras de 1024, oclusión aproximada por altura y bordes, y focos locales simulados en el shader. No necesita SSAO ni reflejos de pantalla. La refracción de las gemas es una aproximación por facetas. El polvo usa lotes de cuadriláteros animados por GPU; 22 fragmentos reutilizables vuelan con trayectorias balísticas. El render 3D baja de resolución sobre 1,75 megapíxeles, con escala mínima 0,5; el HUD se mantiene nativo. MSAA está desactivado en web y móvil.

Los scripts de `tools/mine/` son opcionales: `stone.py` y `sound.py` sintetizan texturas y sonido (Python, NumPy, SciPy y Pillow). `typography.py /ruta/a/node_modules` usa además fontTools, Brotli, `@fontsource/anton` y `lucide-static` para generar el título y preparar la tipografía. El emblema y Hubot Sans proceden de la web del estudio. Licencias en `mine/art/`. Motor: [Godot Engine y licencias de terceros](https://godotengine.org/license/).

## Modelo matemático

`GameManager` conserva el saldo y los premios en centésimas enteras. `ProbabilityManager.deal` fija los 49 resultados antes de la primera excavación. Coloca exactamente `B` bombas y genera cada mineral de forma independiente con pesos configurables `48:28:18:6` (oro, diamante, esmeralda y éter). Baraja con Fisher–Yates y un RNG local independiente del usado por la presentación. Los minerales son visualmente distintos pero valen lo mismo a igual profundidad.

Tras `k` éxitos, la probabilidad de bomba en la siguiente losa es `B/(49-k)`. La de un mineral concreto es `(1 - B/(49-k)) · peso / suma(pesos)`. La probabilidad de sobrevivir hasta `k` es:

```text
S(B,k) = producto para i=0..k-1 de (49-B-i)/(49-i)
M(B,0) = 1  (sin opción de cobrar)
M(B,k) = min(límite, floor(100 · factor / S(B,k)) / 100)   para k > 0
premio = round(apuesta_en_centésimas · M(B,k)) si se cobra; en otro caso, 0
```

`RewardManager` define el factor de diseño (0,97) y el límite (10.000×). Al llegar al límite o agotar las losas seguras el cobro es automático. Para una estrategia de retirada fija alcanzable, el retorno bruto esperado es `S(B,k) · premio / apuesta_en_centésimas`. El redondeo y el límite hacen que no equivalga necesariamente al factor. **No es un RTP certificado.**

Los selectores se configuran en `GameManager.STAKES` y `BOMBS`. La transición `MINING → REVEALING` reserva la posición y bloquea nuevos intentos o cobros hasta resolver el efecto. El historial solo se actualiza al cerrar la ronda. La demo es manipulable por definición: todos los datos residen en el cliente. Una integración futura tendría que reemplazar el reparto local por un servicio autoritativo que custodie los resultados, valide cada transición, use un RNG auditado y liquide transacciones idempotentes. Nunca aceptar saldos, premios ni resultados calculados en el navegador.

## Verificación

`npm run mine:test` usa el editor en modo headless, con aserciones activas. `simulation.gd` comprueba estados, límites, depósitos, distribución y supervivencia en 50.000 rondas reproducibles. `playthrough.gd` verifica las 49 proyecciones en cuatro tamaños, abre los cuatro minerales, comprueba las señales de efectos y sonido, cobra, pierde y reinicia. Para revisar la entrega web hay que comprobar además en el navegador el golpe, el polvo, la repetición de un toque, el sonido tras la primera interacción, la ayuda, el historial y los cambios de orientación.
