/**
 * `sizes` of an illustration that takes `phone` vw on narrow screens and `desktop` vw on wide ones.
 *
 * Phones with three pixels per point get the same file as those with two: nobody can see the
 * difference, and it weighs twice as much.
 */
export function sizes(phone: number, desktop: number): string {
  const narrow = '(max-width: 56rem)';
  return `${narrow} and (min-resolution: 2.5dppx) ${Math.round((phone * 2) / 3)}vw, ${narrow} ${phone}vw, ${desktop}vw`;
}
