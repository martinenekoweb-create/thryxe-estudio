# Dirección visual y voz

## Idea

La portada es el cartel de la marca: THRYXE detrás de una tela que se mueve. Al bajar, la tela se aclara, se come las letras y deja a la vista el papel de la web, que está impreso con la trama de puntos del estudio.

La pieza que une todo es el triángulo azul del logotipo. Es la que completa la figura, y de ahí sale el mensaje de la web: el juego que le falta al catálogo del cliente.

## Reglas

1. **El azul solo existe como triángulo.** Ni textos, ni fondos, ni bordes, ni degradados azules. Es la pieza que pone el juego en marcha: gira de ▲ a ▶ cuando algo se puede activar.
2. **Un solo fondo para toda la web: la trama de puntos**, tal como la dibujó el estudio. La única excepción es la portada, que tiene su propia imagen.
3. **Donde hay algo que leer no hay puntos.** Se hacen pequeños hasta desaparecer alrededor de cada texto, de cada campo y de cada botón. Hay una prueba automática que lo vigila.
4. **Nada termina en un borde recto sobre la trama.** Las figuras van recortadas, las que se cortan se deshacen en puntos y la sala oscura del stand son esos mismos puntos, que crecen hasta cerrarse.
5. **El movimiento es del lector.** La página al bajar mueve los pliegues de la trama, las escenas y el enfoque del lema. Cuando se para, todo se queda quieto. Solo la tela de la portada y los vídeos de los juegos se mueven por su cuenta, y los vídeos se pueden parar.
6. **Una pieza memorable por sección como mucho**, y siempre para explicar algo. El resto es tipografía y aire.
7. **Los titulares aparecen con el corte de las palas del emblema (46°)**, no con el típico fundido hacia arriba.

## Color

| Nombre    | Valor     | Uso                                              |
| --------- | --------- | ------------------------------------------------ |
| Negro     | `#000000` | Portada, sala del stand, puntos y textos         |
| Papel     | `#EFEFEF` | El fondo de toda la web, debajo de los puntos    |
| Grafito   | `#505357` | Texto secundario sobre papel                     |
| Acero     | `#A9ADB2` | Texto secundario sobre negro                     |
| Triángulo | `#00C8F0` | Solo el triángulo                                |

## La trama

Sale de la imagen del estudio: dos familias de filas cuya separación y cuyo ángulo cambian de una esquina a otra. `tools/brand/halftone.py` las mide y la web las vuelve a dibujar, así que los puntos son nítidos en cualquier pantalla. El margen con el original es de un 1,6 % y un 2,4 % según la familia.

- Los puntos nacen debajo de la portada, donde la tela ya se ha convertido en papel.
- Con «reducir movimiento», la trama está quieta y solo acompaña a la página.
- Los navegadores que no pueden dibujarla muestran una trama de puntos grises, fija.

## Tipografía

Hubot Sans, una sola familia variable (licencia OFL), con tres voces:

| Voz       | Ancho y peso                 | Dónde                                             |
| --------- | ---------------------------- | ------------------------------------------------- |
| Titulares | 75 % y 900, en mayúsculas    | Portada, secciones, bloques dentro de ellas y 404 |
| Nombres   | 118 % y 500                  | Pasos, capas, categorías, acuerdos y menú         |
| Texto     | 100 % y 400 (500 en botones) | Todo lo demás                                     |

La voz de los titulares sale de las referencias que reunió el estudio: letra negra, estrecha y en mayúsculas. Esos carteles y logotipos son de otras personas, así que no se usan sus letras: se llega al mismo carácter con la familia que la web ya tenía.

- **El lema tiene letra propia:** gorda, redonda y desenfocada, impresa en puntos. Está dibujada para la web a partir de la referencia del estudio, con las letras que el lema necesita. Solo se usa ahí, en el pie y en la imagen para compartir. Llega como una nube de puntos y se enfoca al bajar. Debajo sigue estando el texto, para lectores de pantalla, para buscadores y para navegadores que no pueden dibujarla.
- **Interlineado de 0,97, y de 1,05 en español.** Con menos, los acentos de las mayúsculas tocan la línea de arriba.
- **Mientras llega la letra** se ve una del sistema igual de estrecha (Impact o, si no está, Arial reducida). Así el titular no sale cortado ni cambia de sitio.

## Voz

La web habla al cliente: casinos, plataformas y agregadores.

1. **En presente.** Nada de «queremos», «nuestro objetivo» o «en el futuro». Hay una prueba automática que lo vigila.
2. **El cliente es el protagonista.** Cada sección responde a una pregunta suya.
3. **Primero lo que gana; después, cómo se hace.**
4. **Solo lo que se puede demostrar.** Ni clientes, ni cifras, ni resultados, ni certificados que no existan. El stand enseña solo juegos con demo, con las cifras que salen de su matemática, y dice que no están certificados.
5. **Frases cortas.** Si una no aporta nada nuevo, sobra.

## Recorrido

| Sección         | Pieza                                                                 | Pregunta del cliente que responde          |
| --------------- | --------------------------------------------------------------------- | ------------------------------------------ |
| Inicio          | El cartel de la marca, con la tela en movimiento                      | ¿Pueden ayudarme a mejorar mi negocio?     |
| Qué recibes     | Un juego que se abre en cinco capas al bajar                          | ¿Qué pueden aportar a mi empresa?          |
| Método          | La cabeza de cromo, que gira, y la línea de pasos                     | ¿Entienden mis problemas?                  |
| Juegos          | El stand del estudio: eliges un juego en la pared y su vídeo sale en la pantalla | ¿Qué juegos tienen y cómo se juegan? |
| Por qué THRYXE  | El globo de mármol, que gira                                          | ¿Por qué debería trabajar con ellos?       |
| Contacto        | Dos manos que se acercan al triángulo                                 | ¿Cómo empiezo?                             |
| Pie             | El lema, impreso en puntos                                            |                                            |

## Qué se ha evitado

Tarjetas iguales en fila, iconos decorativos, etiquetas en mayúsculas sobre cada titular, números que no indican un orden, brillos de neón, flechas en los enlaces y cifras o logotipos de clientes que no existen.
