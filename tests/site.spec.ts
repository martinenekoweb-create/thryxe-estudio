import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const PAGES = ['/', '/en/'];

/** Scrolls through the page the way a visitor would, so every entrance and lazy image runs. */
async function readThrough(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const step = innerHeight * 0.8;
    for (let y = 0; y < document.body.scrollHeight; y += step) {
      scrollTo({ top: y, behavior: 'instant' });
      await new Promise((done) => setTimeout(done, 70));
    }
  });
}

/** The colour of a piece of the page, as the reader sees it: the darkest and the average grey. */
async function greys(page: Page, clip: { x: number; y: number; width: number; height: number }) {
  const shot = await page.screenshot({ clip });
  return page.evaluate(async (data) => {
    const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
    const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d')!;
    context.drawImage(bitmap, 0, 0);
    const { data: bytes } = context.getImageData(0, 0, bitmap.width, bitmap.height);
    let darkest = 255;
    let sum = 0;
    for (let i = 1; i < bytes.length; i += 4) {
      darkest = Math.min(darkest, bytes[i]!);
      sum += bytes[i]!;
    }
    return { darkest, average: sum / (bytes.length / 4) };
  }, shot.toString('base64'));
}

for (const path of PAGES) {
  test(`${path} loads clean and fits the screen`, async ({ page }) => {
    const problems: string[] = [];
    page.on('console', (message) => {
      if (['error', 'warning'].includes(message.type())) problems.push(message.text());
    });
    page.on('pageerror', (error) => problems.push(error.message));
    page.on('response', (response) => {
      if (response.status() >= 400) problems.push(`${response.status()} ${response.url()}`);
    });
    await page.goto(path);
    await readThrough(page);
    expect(problems).toEqual([]);

    // Not innerWidth: on phones it grows with the overflow and hides it.
    const overflow = await page.evaluate(() => {
      const { scrollWidth, clientWidth } = document.documentElement;
      return scrollWidth - clientWidth;
    });
    expect(overflow).toBeLessThanOrEqual(0);
    // Every title must have been revealed.
    await expect(page.locator('[data-cut]:not(.is-in), [data-fade]:not(.is-in)')).toHaveCount(0);
    // Asked until it settles: on a busy computer the last pictures may still be on their way.
    const broken = () =>
      page.evaluate(() =>
        [...document.images]
          .filter((image) => image.offsetParent && image.naturalWidth === 0)
          .map((image) => image.src),
      );
    await expect.poll(broken).toEqual([]);
  });

  test(`${path} has no link or button without a purpose`, async ({ page, request }) => {
    await page.goto(path);
    const hrefs = await page.evaluate(() => [...document.querySelectorAll('a')].map((a) => a.getAttribute('href')));
    for (const href of new Set(hrefs)) {
      expect(href, 'link without destination').toBeTruthy();
      if (href!.startsWith('#')) await expect(page.locator(href!), href!).toHaveCount(1);
      else if (href!.startsWith('/')) expect((await request.get(href!)).status(), href!).toBe(200);
    }
  });

  test(`${path} is accessible`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(path);
    await readThrough(page);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual([]);
  });
}

// The voice of the site: what the studio does for the client today, never plans or wishes.
const PLANS = {
  '/': /queremos|querríamos|nuestro objetivo|en el futuro|próximamente|muy pronto|en desarrollo|estamos (construyendo|empezando|trabajando)/i,
  '/en/':
    /\b(we want|we aim|we plan|we hope|we will|we’ll|our goal|in the future|coming soon|in development|we are building)\b/i,
};
for (const [path, plans] of Object.entries(PLANS)) {
  test(`${path} speaks in the present`, async ({ page }) => {
    await page.goto(path);
    const words = await page.evaluate(() => {
      const description = document.querySelector<HTMLMetaElement>('meta[name=description]')!.content;
      return `${document.title} ${description} ${document.body.textContent}`;
    });
    expect(words.match(plans)?.[0]).toBeUndefined();
  });
}

test('the fabric of the opening moves and ends as the paper of the page', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.hero canvas[data-ready]')).toHaveCount(1);
  const tone = await page.evaluate(async () => {
    const hero = document.querySelector<HTMLElement>('[data-hero]')!;
    scrollTo({ top: hero.offsetHeight - innerHeight, behavior: 'instant' });
    await new Promise((done) => setTimeout(done, 700));
    return hero.dataset.tone;
  });
  expect(tone).toBe('light');
  const paper = await greys(page, { x: 5, y: 300, width: 4, height: 4 });
  expect(Math.abs(paper.average - 239)).toBeLessThanOrEqual(1);
});

test('the next title arrives with the light, so the screen is never empty', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.hero canvas[data-ready]')).toHaveCount(1);
  await page.evaluate(() => {
    const hero = document.querySelector<HTMLElement>('[data-hero]')!;
    scrollTo({ top: (hero.offsetHeight - innerHeight) * 0.88, behavior: 'instant' });
  });
  const title = page.locator('.what h2');
  await expect(title).toBeInViewport({ ratio: 0.9 });
  await expect(title).toHaveClass(/is-in/);
});

test('the hero title is read once and fits the screen before its font arrives', async ({ page }) => {
  await page.route('**/*.woff2', (route) => route.abort());
  await page.goto('/');
  const title = page.getByRole('heading', { level: 1, name: 'El juego que le falta a tu casino.', exact: true });
  await expect(title).toBeVisible();
  const end = await title.evaluate((element) => {
    const words = document.createRange();
    words.selectNodeContents(element);
    return words.getBoundingClientRect().right / innerWidth;
  });
  expect(end).toBeLessThan(1);
});

/** Where the film of the stand is, and whether it moves. */
const film = (page: Page) =>
  page.locator('[data-stage] > video').evaluate((video: HTMLVideoElement) => ({
    at: video.currentTime,
    paused: video.paused,
    src: video.currentSrc,
    muted: video.muted,
  }));

/** The screen and its buttons, as whoever is watching has them. */
const watch = (page: Page) =>
  page.evaluate(() =>
    scrollBy({ top: document.querySelector('[data-stage]')!.getBoundingClientRect().top - 100, behavior: 'instant' }),
  );

test('choosing a game plays its film on the screen, and it can be stopped', async ({ page }) => {
  await page.goto('/');
  const games = page.locator('[data-game]');
  await expect(games).toHaveCount(3);
  await watch(page);
  await games.nth(2).click();
  await expect(games.nth(2)).toHaveAttribute('aria-pressed', 'true');
  await expect(games.nth(0)).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(async () => (await film(page)).at, { timeout: 10_000 }).toBeGreaterThan(0.6);
  expect((await film(page)).src).toContain('jump-ship-es');
  expect((await film(page)).muted, 'nothing sounds until somebody asks for it').toBe(true);
  // What is said of it, and what it says.
  await expect(page.locator('.one.is-on h3')).toHaveText('JUMP SHIP');
  await expect(page.locator('.one.is-on')).toContainText('×500');
  await expect(page.locator('[data-caption]')).toHaveText('Apuestas por uno de los cinco.');
  const run = page.locator('[data-run]');
  await run.click();
  await expect(run).toHaveText('Seguir');
  const { at } = await film(page);
  await page.waitForTimeout(400);
  expect((await film(page)).at, 'stopped').toBe(at);
  await run.click();
  await expect.poll(async () => (await film(page)).at).toBeGreaterThan(at);
  await page.locator('[data-sound]').click();
  await expect(page.locator('[data-sound]')).toHaveText('Quitar el sonido');
  expect((await film(page)).muted).toBe(false);
});

test('the film waits out of sight, and on its own for whoever asks for less movement', async ({ page }) => {
  await page.goto('/');
  await watch(page);
  await expect.poll(async () => (await film(page)).paused, { timeout: 10_000 }).toBe(false);
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await expect.poll(async () => (await film(page)).paused).toBe(true);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await watch(page);
  await page.waitForTimeout(1200);
  expect(await film(page)).toMatchObject({ paused: true, at: 0 });
  await expect(page.locator('[data-stage]')).toHaveAttribute('data-state', 'still');
  await page.locator('[data-run]').click();
  await expect.poll(async () => (await film(page)).at, { timeout: 10_000 }).toBeGreaterThan(0.2);
});

test('being interrupted is not being stopped: the film goes on when the screen comes back', async ({ page }) => {
  // The first answer comes late, as on a slow line: by then nobody is looking any more.
  await page.addInitScript(() => {
    const { play } = HTMLMediaElement.prototype;
    let asked = 0;
    HTMLMediaElement.prototype.play = function () {
      return asked++ ? play.call(this) : Promise.reject(new DOMException('interrupted by a call to pause()', 'AbortError'));
    };
  });
  await page.goto('/');
  await watch(page);
  await page.waitForTimeout(500);
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await page.waitForTimeout(300);
  await watch(page);
  await expect.poll(async () => (await film(page)).at, { timeout: 10_000 }).toBeGreaterThan(0.2);
});

test('whoever saves data downloads no film without asking for it', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'connection', { value: Object.assign(new EventTarget(), { saveData: true }) }),
  );
  const films: string[] = [];
  page.on('request', (request) => {
    if (request.url().endsWith('.mp4')) films.push(request.url());
  });
  await page.goto('/');
  await watch(page);
  await page.locator('[data-game]').nth(1).click();
  await page.waitForTimeout(800);
  expect(films).toEqual([]);
  await expect(page.locator('[data-stage]')).toHaveAttribute('data-state', 'still');
  await page.locator('[data-run]').click();
  await expect.poll(async () => (await film(page)).at, { timeout: 10_000 }).toBeGreaterThan(0.2);
});

test('where the browser does not let it start, the triangle asks for it', async ({ page }) => {
  await page.addInitScript(() => {
    // Not `navigator.userActivation`: every question of the test counts there as somebody touching the page.
    let touched = false;
    addEventListener('click', () => (touched = true), true);
    const { play } = HTMLMediaElement.prototype;
    HTMLMediaElement.prototype.play = function () {
      return touched ? play.call(this) : Promise.reject(new DOMException('no', 'NotAllowedError'));
    };
  });
  await page.goto('/');
  await watch(page);
  await expect(page.locator('[data-stage]')).toHaveAttribute('data-state', 'still');
  await page.locator('[data-stage]').click();
  await expect(page.locator('[data-stage]')).toHaveAttribute('data-state', 'live');
  await expect.poll(async () => (await film(page)).at, { timeout: 10_000 }).toBeGreaterThan(0.2);
});

test('seeing it large also starts it', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await watch(page);
  await expect(page.locator('[data-stage]')).toHaveAttribute('data-state', 'still');
  await page.locator('[data-large]').click();
  await expect.poll(() => page.evaluate(() => document.fullscreenElement?.tagName)).toBe('VIDEO');
  await expect.poll(async () => (await film(page)).at, { timeout: 10_000 }).toBeGreaterThan(0.2);
});

test('each thing is in its place on the wall, on any window', async ({ page, isMobile }) => {
  for (const width of isMobile ? [320, 390, 430, 640] : [641, 820, 1024, 1440, 1920, 2560]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    const [screen, ...logos] = await page.evaluate(() =>
      ['[data-stage]', '[data-game]'].flatMap((what) =>
        [...document.querySelectorAll(what)].map((one) => {
          const { left, right, top, bottom } = one.getBoundingClientRect();
          return { left, right, top, bottom };
        }),
      ),
    );
    for (const logo of logos) {
      const apart = logo.right <= screen!.left || logo.top >= screen!.bottom;
      expect(apart, `${width}: a logo is over the screen`).toBe(true);
      expect(logo.left >= 0 && logo.right <= width, `${width}: a logo goes out`).toBe(true);
      expect(Math.min(logo.right - logo.left, logo.bottom - logo.top), `${width}: a logo is hard to press`).toBeGreaterThan(44);
    }
    expect((screen!.right - screen!.left) / (screen!.bottom - screen!.top)).toBeCloseTo(16 / 9, 1);
  }
});

test('the form asks for what is missing and never claims it sent something', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-tell]').click();
  await expect(page.locator('#message')).toHaveValue('Quiero hablar de lo que le falta a mi catálogo.');
  await page.locator('[data-contact] button[type=submit]').click();
  await expect(page.locator('#name-error')).toHaveText('Escribe tu nombre.');
  await expect(page.locator('#name')).toBeFocused();
  await page.locator('#name').fill('Prueba');
  await expect(page.locator('#name-error')).toBeEmpty();
});

test('the message starts with the game the client picked and never replaces their words', async ({ page }) => {
  await page.goto('/');
  const message = page.locator('#message');
  const demo = page.locator('[data-demo]');
  await demo.click();
  await expect(message).toHaveValue('Quiero probar la demo de PICK OR PERISH.');
  await page.locator('[data-game]').nth(1).click();
  await demo.click();
  await expect(message).toHaveValue('Quiero probar la demo de POP OR DROP.');
  await message.fill('Lo mío');
  await page.locator('[data-game]').nth(2).click();
  await demo.click();
  await expect(message).toHaveValue('Lo mío');
});

test('the message can be copied', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');
  await page.locator('#name').fill('Prueba');
  await page.locator('#company').fill('Empresa de prueba');
  await page.locator('#message').fill('Hola');
  await page.locator('[data-copy]').click();
  await expect(page.locator('[data-status]')).toContainText('Mensaje copiado');
  // Windows turns line breaks into CRLF.
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied.replaceAll('\r\n', '\n')).toBe(
    'Contacto desde la web: Operador\n\nHola\n\nPrueba\nEmpresa de prueba\nOperador',
  );
});

test('the page still reads without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL: 'http://localhost:3251' });
  const page = await context.newPage();
  await page.goto('/');
  for (const text of ['Tú pones el casino.', 'Tus datos dicen', 'Elige un juego.'])
    await expect(page.getByRole('heading', { name: text })).toBeVisible();
  await expect(page.locator('[data-cloth]')).toBeVisible();
  await context.close();
});

test('the slogan is printed in dots and stays written for whoever cannot see them', async ({ page }) => {
  await page.goto('/');
  const slogan = page.locator('[data-slogan]');
  await expect(slogan).toHaveText(/^\s*Original Games\. Built to Compete\.\s*$/);
  await slogan.evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await expect(slogan.locator('canvas')).toHaveAttribute('data-ready', '');
  await page.waitForTimeout(1500);
  const box = (await slogan.boundingBox())!;
  // The first letter is a ring: paper in the middle and ink around.
  const capital = box.height / 4.39;
  const spot = (x: number, y: number) => ({
    x: box.x + capital * x - 2,
    y: box.y + capital * y - 2,
    width: 4,
    height: 4,
  });
  expect((await greys(page, spot(0.52, 0.5))).average).toBeGreaterThan(200);
  expect((await greys(page, spot(0.14, 0.5))).average).toBeLessThan(40);
});

test('the slogan is still there when the browser cannot draw it', async ({ page }) => {
  await page.addInitScript(() => {
    const { getContext } = HTMLCanvasElement.prototype;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, options?: unknown) {
      return kind === 'webgl2' ? null : Reflect.apply(getContext, this, [kind, options]);
    } as typeof getContext;
  });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-dots', 'plain');
  await page.locator('[data-slogan]').scrollIntoViewIfNeeded();
  await expect(page.locator('[data-slogan] span').first()).toHaveCSS('opacity', '1');
  await expect(page.locator('[data-slogan] canvas')).toBeHidden();
});

test('an unknown address explains itself', async ({ page }) => {
  await page.goto('/404.html');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Esta página no está en juego.');
});

test('the menu opens, closes with Escape and gives the focus back', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'only on narrow screens');
  await page.goto('/');
  const toggle = page.locator('[data-menu-toggle]');
  await toggle.click();
  await expect(page.locator('#menu')).toBeVisible();
  await expect(toggle).toHaveText(/Cerrar/);
  await page.keyboard.press('Escape');
  await expect(page.locator('#menu')).toBeHidden();
  await expect(toggle).toBeFocused();
  await toggle.click();
  await page.locator('#menu a', { hasText: 'Por qué THRYXE' }).click();
  await expect(page.locator('#menu')).toBeHidden();
  await expect(page.locator('#por-que-thryxe')).toBeInViewport();
});

test('every menu link lands on the title of its section', async ({ page, isMobile }) => {
  await page.goto('/');
  const ids = ['que-recibes', 'metodo', 'juegos', 'por-que-thryxe', 'contacto'];
  // In both directions, so no section depends on having passed through the previous one.
  for (const id of [...ids, ...ids.toReversed()]) {
    await page.evaluate(() => (document.documentElement.style.scrollBehavior = 'auto'));
    if (isMobile) {
      await page.evaluate(() => scrollBy(0, -200));
      await page.locator('[data-menu-toggle]').click();
      await page.locator(`#menu a[href="#${id}"]`).click();
    } else {
      await page.locator('.links a').first().focus();
      await page.locator(`.links a[href="#${id}"]`).click();
    }
    // On phones the picture of this section comes before its title.
    const picture = isMobile && id === 'por-que-thryxe';
    const target = page.locator(picture ? `#${id} .figure` : `#${id} h2`);
    await expect(target, id).toBeInViewport({ ratio: 0.5 });
  }
});

test('with an address configured, the form opens an email already written', async ({ page }) => {
  // The address is empty until the studio has one, so the test fills it in on the fly.
  await page.route('/', async (route) => {
    const response = await route.fetch();
    const html = await response.text();
    const configured = html.replace(/data-email(="")?(?=[\s>])/, 'data-email="studio@example.com"');
    expect(configured).not.toBe(html);
    await route.fulfill({ response, body: configured });
  });
  const session = await page.context().newCDPSession(page);
  await session.send('Page.enable');
  const opened = new Promise<string>((done) => {
    session.on('Page.frameRequestedNavigation', ({ url }) => {
      if (url.startsWith('mailto:')) done(url);
    });
  });
  await page.goto('/');
  await page.locator('label', { hasText: 'Posible socio' }).click();
  await page.locator('#name').fill('Ana & Co');
  await page.locator('#message').fill('¿Hablamos?\nGracias.');
  await page.locator('[data-contact] button[type=submit]').click();
  const url = new URL(await opened);
  expect(url.pathname).toBe('studio@example.com');
  expect(url.searchParams.get('subject')).toBe('Contacto desde la web: Posible socio');
  expect(url.searchParams.get('body')).toBe('¿Hablamos?\nGracias.\n\nAna & Co\nPosible socio');
  await expect(page.locator('[data-status]')).toContainText('studio@example.com');
});

test('the fabric and the games keep playing when the browser reports several scroll changes at once', async ({
  page,
}) => {
  // A busy phone groups the notices, oldest first. Here every notice comes with all the previous ones.
  await page.addInitScript(() => {
    const Native = IntersectionObserver;
    window.IntersectionObserver = class extends Native {
      constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
        const past: IntersectionObserverEntry[] = [];
        super((entries, observer) => {
          past.push(...entries);
          callback([...past], observer);
        }, options);
      }
    };
  });
  // Reloading halfway down: the browser returns to the same place and the fabric starts out of sight.
  await page.goto('/');
  await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
  await page.reload();
  await expect(page.locator('.footer')).toBeInViewport();
  await page.waitForTimeout(500);

  const moves = async (selector: string) => {
    const canvas = page.locator(selector);
    await expect(canvas).toBeInViewport({ ratio: 0.5 });
    await page.waitForTimeout(900);
    const before = await canvas.screenshot();
    await page.waitForTimeout(400);
    return !before.equals(await canvas.screenshot());
  };
  await page.locator('.screen').evaluate((screen) => screen.scrollIntoView({ block: 'center', behavior: 'instant' }));
  expect.soft(await moves('.screen video'), 'games').toBe(true);
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  expect.soft(await moves('.hero canvas'), 'fabric').toBe(true);
});

test.describe('films that move with the page', () => {
  const picture = (page: Page) =>
    page.locator('[data-anatomy] [data-film] canvas').evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());

  /** Takes the scene of the open game to a point of its journey, from 0 to 1, and lets it settle. */
  async function open(page: Page, progress: number): Promise<void> {
    await page.evaluate((at) => {
      const scene = document.querySelector<HTMLElement>('[data-anatomy]')!;
      const top = scene.getBoundingClientRect().top + scrollY;
      scrollTo({ top: top + (scene.offsetHeight - innerHeight) * at, behavior: 'instant' });
    }, progress);
    await page.waitForTimeout(1800);
  }

  test('the game opens on the way down and closes on the way up', async ({ page }) => {
    await page.goto('/');
    await open(page, 0.2);
    await expect(page.locator('[data-anatomy] [data-film]')).toHaveClass(/is-ready/);
    const closed = await picture(page);
    await open(page, 0.6);
    expect(await picture(page)).not.toBe(closed);
    await open(page, 0.2);
    expect(await picture(page)).toBe(closed);
  });

  test('each layer has its text', async ({ page, isMobile }) => {
    await page.goto('/');
    const on = () =>
      page.locator('[data-label]').evaluateAll((all) => all.flatMap((e, i) => (e.matches('.is-on') ? [i] : [])));
    await open(page, 0.2);
    // On phones there is only room for the text of the layer in front.
    expect(await on()).toEqual(isMobile ? [0] : []);
    await open(page, 1);
    expect(await on()).toEqual(isMobile ? [4] : [0, 1, 2, 3, 4]);
  });

  test('the head, the globe and the hands are ready when they are seen', async ({ page }) => {
    await page.goto('/');
    for (const name of ['head', 'drift', 'hands']) {
      const scene = page.locator(`[data-${name}]`);
      await scene.evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await expect(scene.locator('[data-film]'), name).toHaveClass(/is-ready/, { timeout: 10_000 });
    }
  });

  test('nothing is downloaded before it is needed', async ({ page }) => {
    const films: string[] = [];
    page.on('request', (request) => {
      if (request.url().endsWith('.bin')) films.push(request.url());
    });
    await page.goto('/');
    await page.waitForTimeout(1500);
    expect(films).toEqual([]);
    // Only the first scene is close to the opening.
    await page.evaluate(() => scrollTo({ top: 4, behavior: 'instant' }));
    await expect.poll(() => films.length).toBe(1);
    expect(films[0]).toContain('anatomy');
  });

  for (const saving of ['motion', 'data'] as const) {
    test(`the still pictures stay for whoever saves ${saving}`, async ({ page }) => {
      const films: string[] = [];
      page.on('request', (request) => {
        if (request.url().endsWith('.bin')) films.push(request.url());
      });
      if (saving === 'motion') await page.emulateMedia({ reducedMotion: 'reduce' });
      else {
        await page.addInitScript(() => {
          Object.defineProperty(navigator, 'connection', {
            value: Object.assign(new EventTarget(), { saveData: true }),
          });
        });
      }
      await page.goto('/');
      await readThrough(page);
      expect(films).toEqual([]);
      const hidden = await page
        .locator('[data-film] img')
        .evaluateAll((all) => all.filter((image) => getComputedStyle(image).opacity !== '1').length);
      expect(hidden).toBe(0);
    });
  }
});

test.describe('the pattern behind the page', () => {
  /** Leaves a part of the page in the middle of the screen, with everything already at rest. */
  async function settle(page: Page, selector: string): Promise<void> {
    await page
      .locator(selector)
      .first()
      .evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await page.waitForTimeout(1600);
  }

  test('it is under every section but the opening', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-dots', 'live');
    const covered = await page
      .locator('main > section:not([data-hero]), footer')
      .evaluateAll((all) => all.filter((e) => getComputedStyle(e).backgroundColor !== 'rgba(0, 0, 0, 0)').length);
    expect(covered).toBe(0);
    for (const id of ['metodo', 'contacto']) {
      await settle(page, `#${id}`);
      const { width, height } = page.viewportSize()!;
      const { darkest, average } = await greys(page, { x: 0, y: 0, width, height });
      expect(darkest, id).toBeLessThan(12);
      expect(average, id).toBeGreaterThan(120);
    }
  });

  /** The lines of text on the screen that have something dark behind them. */
  async function stained(page: Page): Promise<string[]> {
    const veil = await page.addStyleTag({
      content: `
        .header { visibility: hidden !important }
        main *, footer * { color: transparent !important; border-color: transparent !important; transition: none !important }`,
    });
    const shot = await page.screenshot();
    const found = await page.evaluate(async (data) => {
      const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
      const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d')!;
      context.drawImage(bitmap, 0, 0);
      const scale = bitmap.width / innerWidth;
      const lines: string[] = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const { parentElement: owner, textContent } = walker.currentNode;
        if (!textContent!.trim() || !owner!.closest('main, footer')) continue;
        if (owner!.closest('[data-hero], [data-dark], .sr-only, .button')) continue;
        if (!owner!.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
        const range = document.createRange();
        range.selectNodeContents(walker.currentNode);
        for (const { x, y, width, height } of range.getClientRects()) {
          if (width < 4 || y < 0 || y + height > innerHeight || x < 0 || x + width > innerWidth) continue;
          // On phones the list goes under the screen of the games.
          if (document.elementFromPoint(x + width / 2, y + height / 2)?.closest('[data-dark]')) continue;
          const area = [x, y, width, height].map((value) => Math.round(value * scale)) as [
            number,
            number,
            number,
            number,
          ];
          const { data: bytes } = context.getImageData(...area);
          let darkest = 255;
          for (let k = 1; k < bytes.length; k += 4) darkest = Math.min(darkest, bytes[k]!);
          if (darkest < 195) lines.push(`${textContent!.trim().slice(0, 40)}: ${darkest}`);
        }
      }
      return lines;
    }, shot.toString('base64'));
    await veil.evaluate((style) => (style as HTMLStyleElement).remove());
    return found;
  }

  test('it is drawn while the page moves and rests afterwards', async ({ page }) => {
    await page.addInitScript(() => {
      const { prototype } = WebGL2RenderingContext;
      const { drawArrays } = prototype;
      prototype.drawArrays = function (...values: Parameters<typeof drawArrays>) {
        if ((this.canvas as HTMLCanvasElement).matches('[data-halftone]')) {
          document.documentElement.dataset.draws = String(Number(document.documentElement.dataset.draws ?? 0) + 1);
        }
        drawArrays.apply(this, values);
      };
    });
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-dots', 'live');
    const draws = () => page.evaluate(() => Number(document.documentElement.dataset.draws ?? 0));
    await page.waitForTimeout(1200);
    // The opening covers it.
    expect(await draws()).toBe(0);
    await page.evaluate(() => scrollTo({ top: document.body.scrollHeight / 2, behavior: 'instant' }));
    await expect.poll(draws).toBeGreaterThan(10);
    // The folds take a few seconds to settle after a jump like that.
    await page.waitForTimeout(5000);
    const settled = await draws();
    await page.waitForTimeout(1000);
    expect(await draws()).toBe(settled);
  });

  test('no dot gets behind the words', async ({ page }) => {
    await page.goto('/');
    await readThrough(page);
    const places = [
      '.what h2',
      '.chain',
      '.deals',
      '.approach h2',
      '.approach ol',
      '.showcase .below',
      '.why .text',
      '.contact form',
      'footer',
    ];
    for (const place of places) {
      await settle(page, place);
      expect.soft(await stained(page), place).toEqual([]);
    }
  });
});
