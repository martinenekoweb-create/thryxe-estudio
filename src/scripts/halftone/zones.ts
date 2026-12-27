/**
 * Knows where the words are, so the dots can step aside. It keeps a small picture of the window and
 * its surroundings: red where there is something to read, green where a black screen melts into the
 * pattern.
 */
export interface Zones {
  /** The picture, two bytes for each cell, and its size in cells. */
  readonly data: Uint8Array;
  readonly columns: number;
  readonly rows: number;
  /** How much it goes beyond the window on each side, in CSS pixels. */
  readonly margin: readonly [x: number, y: number];
  /** Looks again at how wide each text is. After a change of size, of font or of content. */
  measure(): void;
  /** Paints what is in the window now. */
  paint(width: number, height: number): void;
}

interface Zone {
  element: Element;
  ink: boolean;
  /** What the words leave free at each side of their box. */
  left: number;
  right: number;
  /** Something that comes and goes: the dots only step aside while it can be seen. */
  host: Element | null;
}

const FIELDS = 'input:not([type=radio]), textarea';
/** Elements that count whole. */
const BLOCKS = `[data-quiet], [data-ink], a, button, ${FIELDS}`;
/** The opening has its own picture and the games their own screen. */
const APART = '[data-hero], [data-dark], [data-quiet] *, .sr-only, script, style, noscript';
/** Cells of the picture beyond the window: what is about to come in already counts. */
const BEYOND = 7;

/** Every element that holds words of its own. */
function speakers(root: Element): Set<Element> {
  const found = new Set<Element>();
  for (const block of root.querySelectorAll(`[data-quiet], ${FIELDS}`)) if (!block.closest(APART)) found.add(block);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const { parentElement, textContent } = walker.currentNode;
    if (!textContent!.trim() || parentElement!.closest(APART)) continue;
    found.add(parentElement!.closest('a, button') ?? parentElement!);
  }
  return found;
}

/** Spreads each value over its neighbours, along the rows or along the columns. */
function blur(from: Float32Array, to: Float32Array, lines: number, line: number, cells: number, cell: number): void {
  const reach = 2;
  for (let l = 0; l < lines; l++) {
    for (let c = 0; c < cells; c++) {
      let sum = 0;
      for (let k = -reach; k <= reach; k++) {
        sum += from[l * line + Math.min(cells - 1, Math.max(0, c + k)) * cell]!;
      }
      to[l * line + c * cell] = sum / (reach * 2 + 1);
    }
  }
}

/** Which part of a box is behind another one, from 0 to 1. */
function covered(box: DOMRect, by: DOMRect): number {
  const width = Math.min(box.right, by.right) - Math.max(box.left, by.left);
  const height = Math.min(box.bottom, by.bottom) - Math.max(box.top, by.top);
  return width > 0 && height > 0 ? (width * height) / (box.width * box.height) : 0;
}

const smooth = (v: number): number => {
  const t = Math.min(1, Math.max(0, v));
  return t * t * (3 - 2 * t);
};

export function createZones(onChange: () => void): Zones {
  const zones: Zone[] = [];
  const add = (element: Element, ink: boolean): void => {
    zones.push({ element, ink, left: 0, right: 0, host: element.closest('[data-label], [data-fade]') });
  };
  for (const root of document.querySelectorAll('main, footer')) {
    for (const element of speakers(root)) add(element, false);
    for (const element of root.querySelectorAll('[data-ink]')) add(element, true);
  }

  /** On phones they stay in sight and the list goes by behind them. */
  const screens = [...document.querySelectorAll('[data-dark]')];

  let columns = 1;
  let rows = 1;
  let quiet = new Float32Array(1);
  let spare = new Float32Array(1);
  let ink = new Float32Array(1);
  let data = new Uint8Array(4);
  let margin: [number, number] = [0, 0];

  return {
    get data() {
      return data;
    },
    get columns() {
      return columns;
    },
    get rows() {
      return rows;
    },
    get margin() {
      return margin;
    },
    measure() {
      const range = document.createRange();
      for (const zone of zones) {
        if (zone.element.matches(BLOCKS)) continue;
        const box = zone.element.getBoundingClientRect();
        range.selectNodeContents(zone.element);
        const words = range.getBoundingClientRect();
        if (!words.width) continue;
        zone.left = Math.max(0, words.left - box.left);
        zone.right = Math.max(0, box.right - words.right);
      }
      onChange();
    },
    paint(width, height) {
      const cell = Math.min(20, Math.max(9, width / 80));
      const across = Math.ceil(width / cell);
      const down = Math.ceil(height / cell);
      const stepX = width / across;
      const stepY = height / down;
      if (across + BEYOND * 2 !== columns || down + BEYOND * 2 !== rows) {
        columns = across + BEYOND * 2;
        rows = down + BEYOND * 2;
        quiet = new Float32Array(columns * rows);
        spare = new Float32Array(columns * rows);
        ink = new Float32Array(columns * rows);
        data = new Uint8Array(columns * rows * 2);
      } else {
        quiet.fill(0);
        ink.fill(0);
      }
      margin = [BEYOND * stepX, BEYOND * stepY];

      // Everything in cells from here on.
      const grow = 2.1;
      const melt = width < 900 ? 6 : 8;
      const fronts = screens.map((screen) => screen.getBoundingClientRect());
      for (const zone of zones) {
        const box = zone.element.getBoundingClientRect();
        if (box.height < 2 || box.bottom < -margin[1] || box.top > height + margin[1]) continue;
        let strength = zone.host ? Number(getComputedStyle(zone.host).opacity) : 1;
        if (!zone.ink) for (const front of fronts) strength *= 1 - covered(box, front);
        if (strength < 0.01) continue;
        const extra = zone.ink ? melt : grow;
        const x0 = (box.left + zone.left) / stepX + BEYOND - (zone.ink ? 0 : extra);
        const x1 = (box.right - zone.right) / stepX + BEYOND + (zone.ink ? 0 : extra);
        const y0 = box.top / stepY + BEYOND - (zone.ink ? 0 : extra);
        const y1 = box.bottom / stepY + BEYOND + (zone.ink ? 0 : extra);
        const room = zone.ink ? melt : 1;
        const fromX = Math.max(0, Math.floor(x0 - room));
        const toX = Math.min(columns - 1, Math.ceil(x1 + room));
        const fromY = Math.max(0, Math.floor(y0 - room));
        const toY = Math.min(rows - 1, Math.ceil(y1 + room));
        for (let row = fromY; row <= toY; row++) {
          for (let column = fromX; column <= toX; column++) {
            const i = row * columns + column;
            if (zone.ink) {
              const dx = Math.max(x0 - column - 0.5, 0, column + 0.5 - x1);
              const dy = Math.max(y0 - row - 0.5, 0, row + 0.5 - y1);
              ink[i] = Math.max(ink[i]!, 1 - Math.hypot(dx, dy) / melt);
            } else {
              // How much of the cell is covered, so nothing jumps from one to the next.
              const w = Math.min(x1, column + 1) - Math.max(x0, column);
              const h = Math.min(y1, row + 1) - Math.max(y0, row);
              if (w > 0 && h > 0) quiet[i] = Math.min(1, quiet[i]! + w * h * strength);
            }
          }
        }
      }
      // Blurred, neighbours join and corners go round: one clearing for each group of texts.
      for (let pass = 0; pass < 2; pass++) {
        blur(quiet, spare, rows, columns, columns, 1);
        blur(spare, quiet, columns, 1, rows, columns);
      }
      for (let i = 0; i < quiet.length; i++) {
        data[i * 2] = 255 * smooth((quiet[i]! - 0.1) / 0.62);
        data[i * 2 + 1] = 255 * Math.max(0, ink[i]!);
      }
    },
  };
}
