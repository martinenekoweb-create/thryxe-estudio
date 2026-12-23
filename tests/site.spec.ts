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

test('the emblem draws and the opening ends in the colour of the next section', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('canvas[data-ready]')).toHaveCount(1);
  const colours = await page.evaluate(async () => {
    const hero = document.querySelector<HTMLElement>('[data-hero]')!;
    scrollTo({ top: hero.offsetHeight - innerHeight, behavior: 'instant' });
    await new Promise((done) => setTimeout(done, 500));
    return { tone: hero.dataset.tone, next: getComputedStyle(document.querySelector('.what')!).backgroundColor };
  });
  expect(colours).toEqual({ tone: 'light', next: 'rgb(239, 239, 239)' });
  const shot = await page.screenshot({ clip: { x: 5, y: 300, width: 4, height: 4 } });
  const pixel = await page.evaluate(async (data) => {
    const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
    const canvas = new OffscreenCanvas(1, 1);
    const context = canvas.getContext('2d')!;
    context.drawImage(bitmap, 0, 0);
    return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3);
  }, shot.toString('base64'));
  for (const channel of pixel) expect(Math.abs(channel - 239)).toBeLessThanOrEqual(1);
});

test('the next title arrives with the light, so the screen is never empty', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('canvas[data-ready]')).toHaveCount(1);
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
  // The copies that draw the cut are not for screen readers.
  const title = page.getByRole('heading', { level: 1, name: 'El juego que le falta a tu casino.', exact: true });
  await expect(title).toBeVisible();
  const end = await title.evaluate((element) => {
    const words = document.createRange();
    words.selectNodeContents(element);
    return words.getBoundingClientRect().right / innerWidth;
  });
  expect(end).toBeLessThan(1);
});

test('choosing a line plays it, and it can be paused', async ({ page }) => {
  await page.goto('/');
  const lines = page.locator('[data-line]');
  await lines.nth(5).scrollIntoViewIfNeeded();
  await lines.nth(5).click();
  await expect(lines.nth(5)).toHaveAttribute('aria-pressed', 'true');
  await expect(lines.nth(0)).toHaveAttribute('aria-pressed', 'false');
  const pause = page.locator('[data-pause]');
  await pause.click();
  await expect(pause).toHaveText('Reanudar');
  const picture = () => page.locator('[data-field] canvas').evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());
  const before = await picture();
  await page.waitForTimeout(250);
  expect(await picture()).toBe(before);
  await pause.click();
  await page.waitForTimeout(250);
  expect(await picture()).not.toBe(before);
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

test('the message starts with the category the client picked and never replaces their words', async ({ page }) => {
  await page.goto('/');
  const message = page.locator('#message');
  const tell = page.locator('[data-tell]');
  await page.locator('[data-line]').nth(0).click();
  await tell.click();
  await expect(message).toHaveValue('Me interesa la categoría «Predicción» para mi catálogo.');
  await page.locator('[data-line]').nth(5).click();
  await tell.click();
  await expect(message).toHaveValue('Me interesa la categoría «Competitivos» para mi catálogo.');
  await message.fill('Lo mío');
  await page.locator('[data-line]').nth(2).click();
  await tell.click();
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
  for (const text of ['Tú pones el casino.', 'Tus datos dicen', 'Solo lo que puedes evaluar'])
    await expect(page.getByRole('heading', { name: text })).toBeVisible();
  await expect(page.locator('.still')).toBeVisible();
  await context.close();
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
  const ids = ['que-recibes', 'metodo', 'formas-de-jugar', 'por-que-thryxe', 'contacto'];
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

test('the emblem and the games keep playing when the browser reports several scroll changes at once', async ({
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
  // Reloading halfway down: the browser returns to the same place and the emblem starts out of sight.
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
  expect.soft(await moves('.screen canvas'), 'games').toBe(true);
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  expect.soft(await moves('.hero canvas'), 'emblem').toBe(true);
});
