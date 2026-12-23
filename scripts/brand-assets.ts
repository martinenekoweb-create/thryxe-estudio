/**
 * Regenerates the images derived from the emblem: icons, sharing image and the still
 * picture used without WebGL. Needs the dev server running: npm run dev
 *
 *   node scripts/brand-assets.ts
 */
import { writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { site } from '../src/config/site.ts';
import { BLADES, EMBLEM_VIEWBOX, STUDIOS_PATHS, WORDMARK_PATHS, toPath } from '../src/lib/emblem.ts';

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

// The emblem at rest, straight from the page. Same numbers as layout() in aperture/index.ts.
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 2,
  reducedMotion: 'reduce',
});
await page.goto('http://localhost:3250/');
await page.waitForSelector('canvas[data-ready]');
await page.addStyleTag({ content: '[data-hero-copy], header { visibility: hidden }' });
await page.waitForTimeout(400);
const radius = 1440 * 0.216;
const half = radius * 1.12;
const still = await page.screenshot({
  type: 'jpeg',
  quality: 94,
  clip: { x: 1440 - 72 - radius - half, y: 900 * 0.465 - half, width: half * 2, height: half * 2 },
});
await writeFile('src/assets/brand/emblem.jpg', still);

const share = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await share.goto('http://localhost:3250/');
await share.setContent(`
  <body style="margin:0;width:1200px;height:630px;background:#000;color:#fff;position:relative;overflow:hidden">
    <img src="data:image/jpeg;base64,${still.toString('base64')}" style="position:absolute;right:10px;top:5px;width:620px">
    <svg viewBox="862 690 1362 275" style="position:absolute;left:72px;top:232px;width:480px" fill="#fff">
      ${WORDMARK_PATHS.map((d) => `<path d="${d}"/>`).join('')}
      <g fill="none" stroke="#fff" stroke-width="7.4">${STUDIOS_PATHS.map((d) => `<path d="${d}"/>`).join('')}</g>
    </svg>
    <style>
      @font-face { font-family: Hubot; src: url(/src/assets/hubot-sans.woff2); font-weight: 200 900; font-stretch: 75% 125% }
      p { position: absolute; left: 72px; top: 366px; margin: 0; font: 900 35px/1 Hubot; font-stretch: 75%; letter-spacing: 0.004em; text-transform: uppercase; white-space: nowrap }
    </style>
    <p>${site.tagline}</p>`);
await share.evaluate(() => document.fonts.load('900 35px Hubot'));
await share.waitForTimeout(300);
await writeFile('public/og.jpg', await share.screenshot({ type: 'jpeg', quality: 88 }));

await browser.close();
console.log('Icons, sharing image and still emblem written.');
