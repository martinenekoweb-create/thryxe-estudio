import { mountFabric } from './fabric/index.ts';

const ramp = (v: number, from: number, to: number): number => Math.min(1, Math.max(0, (v - from) / (to - from)));

const smooth = (v: number): number => v * v * (3 - 2 * v);

export async function mountHero(): Promise<void> {
  const hero = document.querySelector<HTMLElement>('[data-hero]');
  // The poster is already on screen. Whoever asks for less movement keeps it as it is.
  if (!hero || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const copy = hero.querySelector<HTMLElement>('[data-hero-copy]')!;
  const shades = hero.querySelectorAll<HTMLElement | SVGElement>('[data-hero-shade]');
  const stop = hero.querySelector<SVGElement>('[data-hero-stop]')!;
  const parts = {
    hero,
    stage: hero.querySelector<HTMLElement>('[data-hero-stage]')!,
    canvas: hero.querySelector('canvas')!,
    cloth: hero.querySelector<HTMLImageElement>('[data-cloth]')!,
    word: hero.querySelector<SVGSVGElement>('[data-word]')!,
  };

  const mounted = await mountFabric(
    parts,
    (progress) => {
      const away = ramp(progress, 0.02, 0.24);
      copy.style.opacity = `${1 - away}`;
      copy.style.translate = `0 ${-2.5 * away}rem`;
      copy.inert = away > 0.9;
      for (const element of shades) element.style.opacity = `${1 - away}`;
      // Alone in the light, the missing piece turns to "play" before it leaves.
      stop.style.rotate = `${90 * smooth(ramp(progress, 0.62, 0.78))}deg`;
      stop.style.scale = `${1 - smooth(ramp(progress, 0.84, 0.94))}`;
      const tone = progress > 0.3 ? 'light' : 'dark';
      if (hero.dataset.tone !== tone) hero.dataset.tone = tone;
    },
    (progress) => ramp(progress, 0.02, 0.88),
  );
  if (!mounted) hero.classList.add('is-static');
}
