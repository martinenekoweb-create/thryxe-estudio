/** Everything that answers to scroll, apart from the header and the hero. */
import { mountFilm } from './sequence/index.ts';

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v: number): number => Math.min(1, Math.max(0, v));

/** Clipped elements have no visible area and never intersect, so their parent is watched. */
const waiting = new Map<Element, Element[]>();
const seen = new IntersectionObserver(
  (entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      for (const element of waiting.get(target) ?? []) element.classList.add('is-in');
      seen.unobserve(target);
    }
  },
  // Whatever is above the screen counts as seen: a fast scroll can jump over it between two frames.
  { rootMargin: '9999999px 0px -14% 0px' },
);
for (const element of document.querySelectorAll('[data-cut], [data-fade]')) {
  const parent = element.parentElement!;
  waiting.set(parent, [...(waiting.get(parent) ?? []), element]);
  seen.observe(parent);
}

type Update = (rect: DOMRect, viewport: number) => void;
const watched = new Map<Element, Update>();
const near = new Set<Element>();
let queued = false;

function run(): void {
  queued = false;
  for (const element of near) watched.get(element)!(element.getBoundingClientRect(), innerHeight);
}

function queue(): void {
  if (queued || near.size === 0) return;
  queued = true;
  requestAnimationFrame(run);
}

const proximity = new IntersectionObserver(
  (entries) => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting) near.add(target);
      else near.delete(target);
    }
    queue();
  },
  { rootMargin: '25% 0px' },
);

/** Runs `update` on scroll only while the element is close to the screen. */
function onScroll(element: Element | null, update: Update): void {
  if (!element) return;
  watched.set(element, update);
  proximity.observe(element);
}

const narrow = matchMedia('(max-width: 56rem)');
const film = (scene: Element | null): ((progress: number) => void) =>
  still ? () => {} : mountFilm(scene?.querySelector<HTMLElement>('[data-film]') ?? null);

const head = document.querySelector('[data-head]');
const moveHead = film(head);

if (!still) {
  const anatomy = document.querySelector<HTMLElement>('[data-anatomy]');
  const labels = [...document.querySelectorAll<HTMLElement>('[data-label]')];
  const pinned = matchMedia('(min-height: 34.01rem)');
  const moveAnatomy = film(anatomy);
  onScroll(anatomy, (rect, viewport) => {
    const p = clamp(-rect.top / (rect.height - viewport));
    // Without room to pin the scene, the still picture shows the game already open.
    let open = !pinned.matches;
    let closed = 0;
    if (pinned.matches && narrow.matches) {
      const at = clamp((p - 0.02) / 0.94);
      moveAnatomy(at);
      // Each text belongs to the layer in front. Same times as pose_tall() in teardown.py.
      const front = clamp(Math.floor((at - 0.345) / 0.165 + 1) / 4) * 4;
      labels.forEach((label, i) => label.classList.toggle('is-on', at > 0.08 && i === front));
    } else if (pinned.matches) {
      const at = clamp((p - 0.03) / 0.75);
      moveAnatomy(at);
      open = at === 1;
      closed = 1 - clamp((at - 0.15) / 0.5);
      // A text appears when its layer is about to stop.
      labels.forEach((label, i) => label.classList.toggle('is-on', at > 0.66 + i * 0.055));
    }
    anatomy!.style.setProperty('--closed', (closed * closed * (3 - 2 * closed)).toFixed(4));
    anatomy!.classList.toggle('is-open', open);
  });

  const chain = document.querySelector<HTMLElement>('[data-progress] .track');
  onScroll(chain, (rect, viewport) => {
    chain!.style.setProperty('--p', clamp((viewport * 0.8 - rect.top) / (viewport * 0.5)).toFixed(4));
  });

  const globe = document.querySelector<HTMLElement>('[data-drift]');
  const moveGlobe = film(globe);
  onScroll(globe, (rect, viewport) => {
    const p = clamp((viewport - rect.top) / (viewport + rect.height));
    globe!.style.setProperty('--p', p.toFixed(4));
    // The blue vein comes round while the text is being read.
    moveGlobe((p - 0.16) / 0.46);
  });

  const hands = document.querySelector<HTMLElement>('[data-hands]');
  const moveHands = film(hands);
  onScroll(hands, (rect, viewport) => {
    // Finished when the gap between the fingers reaches the middle of the screen.
    const middle = rect.top + rect.height / 2;
    const p = clamp((viewport * 1.25 - middle) / (viewport * 0.7));
    moveHands(p);
    hands!.style.setProperty('--lit', p > 0.96 ? '1' : '0');
  });
}

// On phones the picture comes after the steps, so it moves with its own passage.
onScroll(head, (rect, viewport) => {
  if (narrow.matches) moveHead((viewport * 0.88 - rect.top) / (viewport * 0.62));
});

const steps = [...document.querySelectorAll<HTMLElement>('[data-steps] li')];
onScroll(document.querySelector('[data-steps]'), (rect, viewport) => {
  const line = viewport * 0.62;
  if (!narrow.matches) moveHead((line - rect.top) / rect.height);
  const current = steps.findLastIndex((step) => step.getBoundingClientRect().top <= line);
  steps.forEach((step, i) => step.classList.toggle('is-current', i === Math.max(0, current)));
});

addEventListener('scroll', queue, { passive: true });
addEventListener('resize', queue);
