/**
 * The screen of the stand. The game that is chosen plays by itself while it can be seen, without
 * sound, and can always be stopped. Whoever asks for less movement or saves data decides when it starts.
 */
import { affordable } from '../lib/connection.ts';
import { watchVisibility } from '../lib/visibility.ts';

const root = document.querySelector<HTMLElement>('[data-shorts]');
if (root) mount(root);

/** The reflection on the floor does not need more than this, in milliseconds between pictures. */
const REFLECTION = 90;

type Film = HTMLVideoElement & { webkitEnterFullscreen?: () => void };

function mount(root: HTMLElement): void {
  const find = <T extends HTMLElement>(what: string): T => root.querySelector<T>(what)!;
  const logos = [...root.querySelectorAll<HTMLButtonElement>('[data-game]')];
  const stage = find('[data-stage]');
  const film = find<Film>('video');
  const caption = find('[data-caption]');
  const run = find<HTMLButtonElement>('[data-run]');
  const sound = find<HTMLButtonElement>('[data-sound]');
  const floor = find<HTMLCanvasElement>('canvas');
  const brush = floor.getContext('2d');
  const [play, on] = [run.textContent!, sound.textContent!];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  /** Nothing starts until somebody asks for it. */
  const still = calm || !affordable();
  let current = -1;
  let visible = false;
  /** Whether it has to be playing as soon as it can be seen. */
  let wanted = !still;
  let reflected = 0;

  function follow(): void {
    if (!wanted || !visible || document.hidden) film.pause();
    else {
      film.play().catch((error: unknown) => {
        // Leaving in a hurry or choosing another game also interrupts it, and that is not a no.
        if (!(error instanceof DOMException) || error.name !== 'NotAllowedError') return;
        wanted = false;
        label();
      });
    }
  }

  /** Whoever presses something wants to see the screen. On a phone it may have stayed above. */
  function bring(): void {
    const { top, bottom, height } = stage.getBoundingClientRect();
    const seen = Math.min(bottom, innerHeight) - Math.max(top, 0);
    if (seen < height * 0.6) stage.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
  }

  function label(): void {
    const { again, pause, resume } = run.dataset;
    run.textContent = (film.ended ? again : !film.paused ? pause : film.currentTime > 0 ? resume : play)!;
    // Out of sight it is only waiting: nobody has stopped it.
    stage.dataset.state = film.paused && !wanted ? 'still' : 'live';
  }

  function reflect(): void {
    if (film.readyState > 1) brush?.drawImage(film, 0, 0, floor.width, floor.height);
    reflected = performance.now();
  }

  function shine(): void {
    if (performance.now() - reflected > REFLECTION) reflect();
    if (!film.paused) film.requestVideoFrameCallback?.(shine);
  }

  function subtitle(url: string): void {
    film.querySelector('track')?.remove();
    const track = document.createElement('track');
    track.kind = 'captions';
    track.srclang = document.documentElement.lang;
    track.src = url;
    film.append(track);
    // They are written on the floor, large enough to be read on a phone.
    track.track.mode = 'hidden';
    track.track.addEventListener('cuechange', () => {
      const cue = track.track.activeCues?.[0];
      if (cue) caption.textContent = (cue as VTTCue).text;
    });
  }

  function choose(next: number): void {
    const { game, film: url, poster, words } = logos[next]!.dataset;
    if (next === current) film.currentTime = 0;
    else {
      current = next;
      caption.textContent = '';
      brush?.clearRect(0, 0, floor.width, floor.height);
      film.poster = poster!;
      film.src = url!;
      film.setAttribute('aria-label', logos[next]!.querySelector('img')!.alt);
      subtitle(words!);
    }
    logos.forEach((logo, i) => logo.setAttribute('aria-pressed', String(i === next)));
    for (const text of root.querySelectorAll<HTMLElement>('[data-about]')) {
      text.classList.toggle('is-on', text.dataset.about === game);
    }
    label();
    follow();
  }

  logos.forEach((logo, i) =>
    logo.addEventListener('click', () => {
      wanted = !still;
      choose(i);
      bring();
    }),
  );

  function toggle(): void {
    wanted = film.paused;
    if (wanted) {
      visible = true;
      bring();
    }
    follow();
    label();
  }
  run.addEventListener('click', toggle);
  stage.addEventListener('click', toggle);

  sound.addEventListener('click', () => {
    film.muted = !film.muted;
    sound.textContent = film.muted ? on : sound.dataset.mute!;
  });

  // On its own it has the controls of the browser, and the words go on the film.
  find('[data-large]').addEventListener('click', () => {
    // Whoever wants it large wants to see it.
    if (film.paused) toggle();
    if (film.requestFullscreen) film.requestFullscreen().catch(() => {});
    // An iPhone can only do it once it knows the size of the film.
    else if (film.readyState > 0) film.webkitEnterFullscreen?.();
  });
  film.addEventListener('fullscreenchange', () => {
    const alone = document.fullscreenElement === film;
    film.controls = alone;
    for (const track of film.textTracks) track.mode = alone ? 'showing' : 'hidden';
  });

  for (const event of ['play', 'pause', 'ended', 'seeked']) film.addEventListener(event, label);
  for (const event of ['loadeddata', 'seeked', 'pause']) film.addEventListener(event, reflect);
  film.addEventListener('playing', shine);
  // It stays on its last picture until somebody asks for it again.
  film.addEventListener('ended', () => {
    wanted = false;
    label();
  });
  film.addEventListener('error', () => (caption.textContent = caption.dataset.failed!));

  // Nothing is asked for until the section is about to be seen.
  const approach = new IntersectionObserver(
    (entries) => {
      if (!entries.at(-1)!.isIntersecting) return;
      approach.disconnect();
      if (current < 0) choose(0);
    },
    { rootMargin: '100% 0px' },
  );
  approach.observe(root);
  watchVisibility(
    film,
    (now) => {
      visible = now;
      follow();
    },
    { threshold: 0.25 },
  );
  document.addEventListener('visibilitychange', follow);
}
