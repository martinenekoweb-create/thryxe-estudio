import { watchVisibility } from '../../lib/visibility.ts';
import { createPlayer, type Player } from './player.ts';

/** Same width as the layouts: phones have their own films. */
const narrow = matchMedia('(max-width: 56rem)');

interface Connection extends EventTarget {
  saveData?: boolean;
  effectiveType?: string;
}

/** The films are an extra. Whoever saves data or has a slow connection keeps the still pictures. */
function affordable(): boolean {
  const connection = (navigator as Navigator & { connection?: Connection }).connection;
  return !connection?.saveData && !/2g|3g/.test(connection?.effectiveType ?? '');
}

/**
 * Prepares the film of an element with `data-film`, downloads it when the reader comes close and
 * adds `is-ready` when it can take the place of the still picture. Returns how to move it.
 */
export function mountFilm(element: HTMLElement | null): (progress: number) => void {
  if (!element || !affordable()) return () => {};
  const canvas = element.querySelector('canvas')!;
  let player: Player | null = null;
  let near = false;
  let moved = scrollY > 0;
  let progress = 0;

  function start(): void {
    const { wide, narrow: small } = element!.dataset;
    player = createPlayer(canvas, (narrow.matches ? small : wide)!, () => element!.classList.add('is-ready'));
    player.seek(progress);
  }

  watchVisibility(
    element,
    (visible) => {
      near = visible;
      if (!near) player?.rest();
      else if (player) player.seek(progress);
      else if (moved) start();
    },
    { rootMargin: '130% 0px' },
  );
  // The first scene is close to the opening: whoever does not go down does not pay for it.
  addEventListener(
    'scroll',
    () => {
      moved = true;
      if (near && !player) start();
    },
    { once: true, passive: true },
  );
  narrow.addEventListener('change', () => {
    if (!player) return;
    player.stop();
    element.classList.remove('is-ready');
    player = null;
    if (near) start();
  });

  return (next) => {
    progress = next;
    if (near) player?.seek(progress);
  };
}
