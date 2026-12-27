/**
 * The games of the stand: their shorts and what their mathematics say. The files are made in the
 * project of the games (`node kit/tools/site.mjs`), so the page never says something they do not do.
 */
import figures from '../assets/shorts/figures.json';
import type { Locale } from '../i18n/index.ts';

const files = import.meta.glob<string>('../assets/shorts/*.{mp4,webp,vtt}', {
  query: '?url',
  import: 'default',
  eager: true,
});

type Game = keyof typeof figures;

export interface Short {
  film: string;
  poster: string;
  /** What it explains, as subtitles. */
  words: string;
}

export function shortOf(game: Game, locale: Locale): Short {
  const file = (kind: string): string => {
    const url = files[`../assets/shorts/${game}-${locale}.${kind}`];
    if (!url) throw new Error(`The short of ${game} has no ${kind} in ${locale}.`);
    return url;
  };
  return { film: file('mp4'), poster: file('webp'), words: file('vtt') };
}

/** "97 %" and "9.852", written the way each language does. When it depends on how it is played, both ends. */
export function factsOf(game: Game, locale: Locale): { back: string; top: string } {
  const { back, top } = figures[game];
  const share = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 });
  const [least, most] = back.map((part) => share.format(part!));
  return {
    back: least === most ? most! : `${least} – ${most}`,
    // Never more than what can be won.
    top: new Intl.NumberFormat(locale, { maximumFractionDigits: 2, useGrouping: 'always' }).format(top > 100 ? Math.floor(top) : top),
  };
}
