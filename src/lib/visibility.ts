/** Tells whether an element is on screen, now and every time it changes. */
export function watchVisibility(
  element: Element,
  onChange: (visible: boolean) => void,
  options?: IntersectionObserverInit,
): void {
  new IntersectionObserver((entries) => {
    // A busy browser delivers several changes at once, oldest first: only the last one is true now.
    onChange(entries.at(-1)!.isIntersecting);
  }, options).observe(element);
}
