import type { Dictionary } from './es.ts';

/** English copy. Same facts and same voice as es.ts, written for international operators. */
export const en: Dictionary = {
  lang: 'en',
  meta: {
    title: 'Original games for online casinos',
    description:
      'We find what your catalogue is missing and design the game. Original games for casino operators, iGaming platforms and aggregators.',
    about:
      'Independent studio that designs, develops and tests original games for casino operators, iGaming platforms and aggregators.',
  },
  nav: {
    label: 'Main',
    skip: 'Skip to content',
    home: 'THRYXE STUDIOS, go to home',
    open: 'Menu',
    close: 'Close',
    links: [
      { id: 'what-you-get', text: 'What you get' },
      { id: 'method', text: 'Method' },
      { id: 'games', text: 'Games' },
      { id: 'why-thryxe', text: 'Why THRYXE' },
    ],
    contact: { id: 'contact', text: 'Contact' },
    language: {
      text: 'ES',
      label: 'Versión en español',
      lang: 'es',
      href: '/',
    },
  },
  hero: {
    title: ['The game', 'your casino', 'is missing.'],
    lead: 'We find the gap, design an original game, and you try it before you decide. For online casinos, platforms and aggregators.',
    cta: 'Talk about your catalogue',
    more: 'See what you get',
  },
  what: {
    id: 'what-you-get',
    title: 'You run the casino. We make the game.',
    lead: 'You add an original game to your catalogue without building a team to make it. And since we don’t run a casino, your players stay yours.',
    anatomy: {
      title: 'What each layer gives you',
      alt: 'A game taken apart into five layers: a glass screen with a blue play button, a chrome relief, a steel plate with the THRYXE emblem, a black board where steel balls form a probability distribution, and a finned technical block.',
      layers: [
        {
          name: 'Interface',
          text: 'Designed so your players understand the game the moment it opens, on mobile too.',
        },
        {
          name: 'Art and animation',
          text: 'A world of its own, so the game stands out in your catalogue at first glance.',
        },
        {
          name: 'Mechanics',
          text: 'One original idea: the reason to pick this game over another.',
        },
        {
          name: 'Maths',
          text: 'Every probability is defined, so your team can verify it.',
        },
        {
          name: 'Technology',
          text: 'Fast, stable and designed to integrate with your platform.',
        },
      ],
    },
    chain: {
      title: 'How it reaches you',
      text: 'Straight from the studio or through an aggregator. The game adds something at every step.',
      steps: [
        { name: 'THRYXE', text: 'Designs and develops the game' },
        { name: 'Aggregator', text: 'Adds something different to its catalogue' },
        { name: 'Casino', text: 'Offers a game unlike the rest' },
        { name: 'Player', text: 'Finds a reason to pick it' },
      ],
    },
    deals: {
      title: 'Choose the deal that suits you',
      text: 'We settle it game by game, based on your market, your distribution and the integration you need.',
      items: [
        {
          name: 'Licence',
          text: 'An agreed amount to buy the game or to use it. You know the cost before you start.',
        },
        {
          name: 'Revenue share',
          text: 'We take a share of the revenue defined in the contract. Our interest is the same as yours: a game that works.',
        },
        {
          name: 'Hybrid',
          text: 'An upfront payment, then a share of the revenue. We split the risk.',
        },
        {
          name: 'Aggregator',
          text: 'The game joins your catalogue and your operators have something new to offer.',
        },
      ],
    },
  },
  approach: {
    id: 'method',
    title: 'Your data shows what gets played. Not what’s missing.',
    lead: 'That is where we start. This is how we turn that gap into a game for your catalogue.',
    steps: [
      {
        name: 'We study',
        text: 'What gets played in your markets, what you offer, and why the games that work do work.',
      },
      {
        name: 'We find the gap',
        text: 'The experience your catalogue doesn’t offer.',
      },
      {
        name: 'We validate the mechanic',
        text: 'If the idea isn’t clear from playing it, it stays here. It never reaches your casino.',
      },
      {
        name: 'We build',
        text: 'Code, art, animation and testing. You deal with one studio.',
      },
      {
        name: 'We check',
        text: 'Maths, security and performance, before the game leaves the studio.',
      },
      {
        name: 'You try it',
        text: 'You get the game sheet and the demo, and decide with the game in front of you. Then we integrate it with your team.',
      },
    ],
  },
  projects: {
    id: 'games',
    title: 'Pick a game. The screen explains it.',
    lead: 'Each film is a real round, told in under half a minute. If one fits your catalogue, ask for the demo and play it yourself.',
    stand: {
      listLabel: 'Games',
      games: [
        {
          id: 'pick-or-perish',
          name: 'PICK OR PERISH',
          text: 'A minefield with a miner in it. Every clean slab raises the prize and the player decides when to stop.',
        },
        {
          id: 'pop-or-drop',
          name: 'POP OR DROP',
          text: 'A plinko with a decision. The player pops the ball when the prize looks good, or lets it fall.',
        },
        {
          id: 'jump-ship',
          name: 'JUMP SHIP',
          text: 'An office race in which the player can switch runners halfway through.',
        },
      ],
      facts: 'RTP: {back}. Top prize: ×{top}.',
      note: 'Real rounds of the demo, with play money, chosen to explain each game. The figures are worked out by the studio: no game is certified.',
      play: 'Watch the video',
      again: 'Watch again',
      pause: 'Pause',
      resume: 'Resume',
      sound: 'Turn the sound on',
      mute: 'Turn the sound off',
      large: 'Full screen',
      failed: 'The video could not be loaded.',
      cta: 'Ask for this demo',
      missing: 'Looking for something else? Tell us what’s missing',
    },
  },
  why: {
    id: 'why-thryxe',
    title: 'You don’t need one more of the same.',
    paragraphs: [
      'It gets lost among the games you already have. That’s why we prefer a few games, each with its own identity, to hundreds of generic ones.',
      'And before you sign, you have it in front of you: the game, its maths, and what is certified and what isn’t.',
    ],
  },
  contact: {
    id: 'contact',
    title: 'Let’s talk about your catalogue.',
    lead: 'Tell us what you’re looking for or what you feel is missing. The button opens your email with the message written, so you can review it before sending.',
    form: {
      role: 'I am writing as',
      roles: ['Operator', 'Platform or aggregator', 'Potential partner', 'Other'],
      name: 'Name',
      company: 'Company',
      optional: 'optional',
      message: 'What you are looking for',
      submit: 'Prepare the email',
      copy: 'Copy the message',
      copied: 'Message copied',
      errors: {
        name: 'Enter your name.',
        message: 'Tell us what you are looking for, even in one sentence.',
      },
      opened: 'Your email app has opened with the message. If you can’t see it, copy it and send it to',
      missing: 'The contact email isn’t set up. You can copy the message.',
      subject: 'Contact from the website',
      gap: 'I’d like to talk about what my catalogue is missing.',
      demo: 'I’d like to try the demo of {game}.',
    },
    direct: 'Or write directly to',
    handsAlt: 'Two chrome hands about to touch, with a blue play triangle between their fingertips.',
  },
  footer: {
    note: 'THRYXE develops games for companies. We don’t operate casinos or take bets.',
    top: 'Back to top',
  },
  notFound: {
    title: 'This page is not in play.',
    text: 'The address doesn’t exist or has changed.',
    cta: 'Go to home',
  },
};
