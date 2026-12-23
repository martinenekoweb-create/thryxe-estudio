import { mountSilk } from './silk/index.ts';

export async function mountHero(): Promise<void> {
  const hero = document.querySelector<HTMLElement>('[data-hero]');
  const canvas = hero?.querySelector('canvas');
  const copy = hero?.querySelector<HTMLElement>('[data-hero-copy]');
  if (!hero || !canvas || !copy) return;

  let away = 0;
  const mounted = await mountSilk(hero, canvas, (progress) => {
    const next = Math.min(1, Math.max(0, (progress - 0.08) / 0.28));
    if (next !== away) {
      away = next;
      copy.style.opacity = `${1 - away}`;
      copy.style.translate = `0 ${-2.5 * away}rem`;
      copy.inert = away > 0.9;
    }
    if (hero.dataset.tone !== 'light') hero.dataset.tone = 'light';
  });
  if (!mounted) hero.classList.add('is-static');
}
