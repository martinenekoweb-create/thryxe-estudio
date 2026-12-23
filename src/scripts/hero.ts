import { mountAperture } from './aperture/index.ts';

export async function mountHero(): Promise<void> {
  const hero = document.querySelector<HTMLElement>('[data-hero]');
  const canvas = hero?.querySelector('canvas');
  const copy = hero?.querySelector<HTMLElement>('[data-hero-copy]');
  if (!hero || !canvas || !copy) return;

  const title = copy.querySelector('h1')!;
  let away = 0;
  const mounted = await mountAperture(hero, canvas, (progress) => {
    const next = Math.min(1, Math.max(0, (progress - 0.02) / 0.24));
    if (next !== away) {
      away = next;
      // Set where it is used: a variable on the whole copy would restyle everything inside it.
      copy.style.opacity = `${1 - away}`;
      copy.style.translate = `0 ${-2.5 * away}rem`;
      title.style.setProperty('--away', away.toFixed(3));
      copy.inert = away > 0.9;
    }
    const tone = progress > 0.8 ? 'light' : 'dark';
    if (hero.dataset.tone !== tone) hero.dataset.tone = tone;
  });
  if (!mounted) hero.classList.add('is-static');
}
