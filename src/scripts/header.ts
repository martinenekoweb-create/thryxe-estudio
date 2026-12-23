/**
 * The header borrows the colours of the section it floats over, steps aside while
 * reading down and comes back on the way up.
 */
const header = document.querySelector<HTMLElement>('[data-header]')!;
const toggle = document.querySelector<HTMLButtonElement>('[data-menu-toggle]')!;
const menu = document.querySelector<HTMLElement>('[data-menu]')!;
const sections = [...document.querySelectorAll<HTMLElement>('[data-surface]')];
const links = [...header.querySelectorAll<HTMLAnchorElement>('nav a')];
const label = toggle.querySelector('span')!;
const openText = label.textContent;
const page = [...document.querySelectorAll<HTMLElement>('main, footer')];

let last = scrollY;
let queued = false;

function update(): void {
  queued = false;
  const probe = header.offsetHeight / 2;
  const current = sections.findLast((section) => section.getBoundingClientRect().top <= probe);
  if (!menu.hidden) return;

  if (current) {
    const style = getComputedStyle(current);
    // The hero paints its own backdrop, so the bar stays clear over it.
    const clear = current.dataset.surface === 'clear';
    header.style.setProperty('--surface', clear ? 'transparent' : style.getPropertyValue('--surface'));
    header.style.setProperty('--ink', style.getPropertyValue('--ink'));
    header.toggleAttribute('data-poster', clear && current.dataset.tone === 'dark');
  }
  const y = Math.max(0, scrollY);
  if (Math.abs(y - last) > 6) {
    header.toggleAttribute('data-hidden', y > last && y > innerHeight * 0.4);
    last = y;
  }
  const middle = sections.findLast((section) => section.getBoundingClientRect().top <= innerHeight * 0.45);
  for (const link of links) {
    if (middle?.id && link.hash === `#${middle.id}`) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  }
}

function queue(): void {
  if (queued) return;
  queued = true;
  requestAnimationFrame(update);
}

function setMenu(open: boolean): void {
  menu.hidden = !open;
  toggle.setAttribute('aria-expanded', String(open));
  label.textContent = open ? toggle.dataset.close! : openText;
  document.documentElement.style.overflow = open ? 'hidden' : '';
  for (const part of page) part.inert = open;
  if (open) {
    header.style.setProperty('--surface', '#000');
    header.style.setProperty('--ink', '#fff');
  } else update();
}

toggle.addEventListener('click', () => setMenu(menu.hidden === true));
menu.addEventListener('click', (event) => {
  if ((event.target as Element).closest('a')) setMenu(false);
});
addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || menu.hidden) return;
  setMenu(false);
  toggle.focus();
});
matchMedia('(min-width: 56.01rem)').addEventListener('change', () => setMenu(false));
addEventListener('scroll', queue, { passive: true });
addEventListener('resize', queue);
// The hero changes from fabric to paper while it is still on screen.
new MutationObserver(queue).observe(document.body, { attributeFilter: ['data-tone'], subtree: true });
update();

export {};
