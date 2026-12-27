/**
 * Spanish copy. It talks to the client, in the present, and says what they gain.
 * Every claim comes from the company overview: no clients, figures, results, certifications
 * or dates that cannot be proven, and no goal of the plan told as something already done.
 */
export const es = {
  lang: 'es',
  meta: {
    title: 'Juegos originales para casinos online',
    description:
      'Encontramos lo que le falta a tu catálogo y diseñamos el juego. Juegos originales para operadores de casino, plataformas de iGaming y agregadores.',
    /** Structured data for search engines: who the company is, in the third person. */
    about:
      'Estudio independiente que diseña, desarrolla y prueba juegos originales para operadores de casino, plataformas de iGaming y agregadores.',
  },
  nav: {
    label: 'Principal',
    skip: 'Saltar al contenido',
    home: 'THRYXE STUDIOS, ir al inicio',
    open: 'Menú',
    close: 'Cerrar',
    links: [
      { id: 'que-recibes', text: 'Qué recibes' },
      { id: 'metodo', text: 'Método' },
      { id: 'juegos', text: 'Juegos' },
      { id: 'por-que-thryxe', text: 'Por qué THRYXE' },
    ],
    contact: { id: 'contacto', text: 'Contacto' },
    language: {
      text: 'EN',
      label: 'English version',
      lang: 'en',
      href: '/en/',
    },
  },
  hero: {
    /** Lines this tight only fit without accents in the second and the third. */
    title: ['El juego', 'que le falta', 'a tu casino.'],
    lead: 'Encontramos el hueco, diseñamos un juego original y tú lo pruebas antes de decidir. Para casinos online, plataformas y agregadores.',
    cta: 'Hablemos de tu catálogo',
    more: 'Ver qué recibes',
  },
  what: {
    id: 'que-recibes',
    title: 'Tú pones el casino. Nosotros, el juego.',
    lead: 'Sumas un juego original a tu catálogo sin montar un equipo para crearlo. Y como no tenemos casino, tus jugadores siguen siendo tuyos.',
    anatomy: {
      title: 'Qué te aporta cada capa',
      alt: 'Un juego despiezado en cinco capas: pantalla de cristal con un botón de play azul, relieve cromado, placa de acero con el emblema de THRYXE, tablero negro con bolas de acero que forman una distribución de probabilidad y un bloque técnico con aletas.',
      layers: [
        {
          name: 'Interfaz',
          text: 'Diseñada para que tus jugadores entiendan el juego al abrirlo, también en el móvil.',
        },
        {
          name: 'Arte y animación',
          text: 'Un mundo propio, para que el juego se distinga a primera vista en tu catálogo.',
        },
        {
          name: 'Mecánica',
          text: 'Una idea original: el motivo para elegir este juego y no otro.',
        },
        {
          name: 'Matemática',
          text: 'Cada probabilidad está definida para que tu equipo pueda verificarla.',
        },
        {
          name: 'Tecnología',
          text: 'Rápida, estable y pensada para integrarse con tu plataforma.',
        },
      ],
    },
    chain: {
      title: 'Cómo llega hasta ti',
      text: 'Directamente del estudio o a través de un agregador. El juego aporta algo en cada paso.',
      steps: [
        { name: 'THRYXE', text: 'Diseña y desarrolla el juego' },
        { name: 'Agregador', text: 'Suma algo distinto a su catálogo' },
        { name: 'Casino', text: 'Ofrece un juego que no se parece al resto' },
        { name: 'Jugador', text: 'Encuentra un motivo para elegirlo' },
      ],
    },
    deals: {
      title: 'Elige el acuerdo que te encaja',
      text: 'Lo cerramos juego a juego, según tu mercado, tu distribución y la integración que necesites.',
      items: [
        {
          name: 'Licencia',
          text: 'Una cantidad acordada por comprar el juego o por usarlo. Sabes lo que cuesta antes de empezar.',
        },
        {
          name: 'Participación',
          text: 'Cobramos una parte de los ingresos que defina el contrato. Nos interesa lo mismo que a ti: que el juego funcione.',
        },
        {
          name: 'Híbrido',
          text: 'Un pago inicial y, después, una parte de los ingresos. Repartimos el riesgo.',
        },
        {
          name: 'Agregador',
          text: 'El juego entra en tu catálogo y tus operadores tienen algo nuevo que ofrecer.',
        },
      ],
    },
  },
  approach: {
    id: 'metodo',
    title: 'Tus datos dicen qué se juega. No dicen qué falta.',
    lead: 'Nosotros empezamos por ahí. Así convertimos ese hueco en un juego para tu catálogo.',
    steps: [
      {
        name: 'Estudiamos',
        text: 'Qué se juega en tus mercados, qué ofreces tú y por qué funciona lo que funciona.',
      },
      {
        name: 'Encontramos el hueco',
        text: 'La experiencia que tu catálogo no ofrece.',
      },
      {
        name: 'Validamos la mecánica',
        text: 'Si la idea no se entiende jugando, se queda aquí. No llega a tu casino.',
      },
      {
        name: 'Construimos',
        text: 'Programación, arte, animación y pruebas. Tú tratas con un solo estudio.',
      },
      {
        name: 'Comprobamos',
        text: 'Matemática, seguridad y rendimiento, antes de que el juego salga del estudio.',
      },
      {
        name: 'Lo pruebas',
        text: 'Recibes la ficha y la demo, y decides con el juego delante. Después lo integramos con tu equipo.',
      },
    ],
  },
  projects: {
    id: 'juegos',
    title: 'Elige un juego. La pantalla te lo explica.',
    lead: 'Cada vídeo es una ronda de verdad, contada en menos de medio minuto. Si uno encaja en tu catálogo, pide la demo y juégalo tú.',
    stand: {
      listLabel: 'Juegos',
      games: [
        {
          id: 'pick-or-perish',
          name: 'PICK OR PERISH',
          text: 'Un campo de minas con un minero dentro. Cada losa limpia sube el premio y el jugador decide cuándo parar.',
        },
        {
          id: 'pop-or-drop',
          name: 'POP OR DROP',
          text: 'Un plinko con decisión. El jugador revienta la bola cuando le gusta el premio, o la deja caer.',
        },
        {
          id: 'jump-ship',
          name: 'JUMP SHIP',
          text: 'Una carrera de oficina en la que el jugador puede cambiar de corredor a mitad de camino.',
        },
      ],
      facts: 'RTP: {back}. Premio máximo: ×{top}.',
      note: 'Rondas reales de la demostración, con dinero ficticio, elegidas para explicar cada juego. Las cifras las calcula el estudio: ningún juego está certificado.',
      play: 'Ver el vídeo',
      again: 'Ver otra vez',
      pause: 'Pausar',
      resume: 'Seguir',
      sound: 'Activar el sonido',
      mute: 'Quitar el sonido',
      large: 'Ver en grande',
      failed: 'El vídeo no se ha podido cargar.',
      cta: 'Pide esta demo',
      missing: '¿Buscas otra cosa? Dinos qué te falta',
    },
  },
  why: {
    id: 'por-que-thryxe',
    title: 'No te hace falta otro juego igual.',
    paragraphs: [
      'Se pierde entre los que ya tienes. Por eso preferimos pocos juegos, cada uno con identidad propia, a cientos de genéricos.',
      'Y antes de firmar lo tienes delante: el juego, su matemática y qué está certificado y qué no.',
    ],
  },
  contact: {
    id: 'contacto',
    title: 'Hablemos de tu catálogo.',
    lead: 'Cuéntanos qué buscas o qué echas en falta. El botón abre tu correo con el mensaje ya escrito, para que lo revises antes de enviarlo.',
    form: {
      role: 'Escribo como',
      roles: ['Operador', 'Plataforma o agregador', 'Posible socio', 'Otro'],
      name: 'Nombre',
      company: 'Empresa',
      optional: 'opcional',
      message: 'Qué buscas',
      submit: 'Preparar el correo',
      copy: 'Copiar el mensaje',
      copied: 'Mensaje copiado',
      errors: {
        name: 'Escribe tu nombre.',
        message: 'Cuéntanos qué buscas, aunque sea en una frase.',
      },
      opened: 'Tu correo se ha abierto con el mensaje. Si no lo ves, cópialo y envíalo a',
      missing: 'El correo de contacto no está configurado. Puedes copiar el mensaje.',
      subject: 'Contacto desde la web',
      /** The message starts written when the client comes from «Dinos qué te falta». */
      gap: 'Quiero hablar de lo que le falta a mi catálogo.',
      demo: 'Quiero probar la demo de {game}.',
    },
    direct: 'O escribe directamente a',
    handsAlt: 'Dos manos cromadas a punto de tocarse, con un triángulo azul de play entre los dedos.',
  },
  footer: {
    note: 'THRYXE desarrolla juegos para empresas. No operamos casinos ni aceptamos apuestas.',
    top: 'Volver arriba',
  },
  notFound: {
    title: 'Esta página no está en juego.',
    text: 'La dirección no existe o ha cambiado.',
    cta: 'Ir al inicio',
  },
};

export type Dictionary = typeof es;
