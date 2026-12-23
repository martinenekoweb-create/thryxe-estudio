/**
 * Regenerates the icons, from the emblem, and the picture shown when somebody shares the link, from
 * the opening of the site. Needs the dev server running: npm run dev
 *
 *   node scripts/brand-assets.ts
 */
import { readFile, writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { BLADES, EMBLEM_VIEWBOX, toPath } from '../src/lib/emblem.ts';
import { SLOGAN } from '../src/lib/slogan.ts';

const BLUE = '#00c8f0';
const blades = (fill: string): string =>
  BLADES.map((b) => `<path d="${toPath(b.points)}" fill="${b.id === 'triangle' ? BLUE : fill}"/>`).join('');

await writeFile(
  'public/favicon.svg',
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${EMBLEM_VIEWBOX}"><style>.b{fill:#000}@media(prefers-color-scheme:dark){.b{fill:#fff}}</style>${BLADES.map(
    (b) => `<path d="${toPath(b.points)}" ${b.id === 'triangle' ? `fill="${BLUE}"` : 'class="b"'}/>`,
  ).join('')}</svg>\n`,
);

const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'],
});

async function icon(size: number): Promise<Buffer> {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(
    `<body style="margin:0;background:#000;display:grid;place-items:center;height:100vh"><svg width="76%" viewBox="${EMBLEM_VIEWBOX}">${blades('#fff')}</svg>`,
  );
  const image = await page.screenshot();
  await page.close();
  return image;
}

await writeFile('public/apple-touch-icon.png', await icon(180));
await writeFile('public/icon-512.png', await icon(512));

// An .ico file is a 22-byte header followed by the PNG itself.
const small = await icon(32);
const header = Buffer.alloc(22);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(1, 4);
header.writeUInt8(32, 6);
header.writeUInt8(32, 7);
header.writeUInt16LE(1, 10);
header.writeUInt16LE(32, 12);
header.writeUInt32LE(small.length, 14);
header.writeUInt32LE(22, 18);
await writeFile('public/favicon.ico', Buffer.concat([header, small]));

// The opening without its texts, and the slogan that signs the page in their place, in two lines.
const share = await browser.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce' });
await share.goto('http://localhost:3250/');
await share.addStyleTag({
  content: `
    [data-hero-copy], .header { display: none !important }
    [data-hero-stage] { --at: 0.325 !important }
    [data-hero-stage] .slogan { --cap: 57px; position: absolute; inset: auto auto 46px 50%; color: #fff; translate: -50% }`,
});
const drawing = `data:image/webp;base64,${await readFile('tools/brand/slogan/share.webp', 'base64')}`;
await share.locator('[data-slogan]').evaluate(
  async (slogan: HTMLElement, { src, capital }) => {
    const image = new Image();
    image.src = src;
    await image.decode();
    slogan.dataset.slogan = src;
    slogan.style.setProperty('--across', String(image.naturalWidth / capital));
    slogan.style.setProperty('--down', String(image.naturalHeight / capital));
    document.querySelector('[data-hero-stage]')!.append(slogan);
  },
  { src: drawing, capital: SLOGAN.capital },
);
await share.locator('[data-slogan] canvas[data-ready]').waitFor();
await share.waitForFunction(() => document.querySelector<HTMLImageElement>('[data-cloth]')?.complete);
await share.waitForTimeout(500);
await writeFile('public/og.jpg', await share.screenshot({ type: 'jpeg', quality: 88 }));

await browser.close();
console.log('Icons and sharing image written.');
