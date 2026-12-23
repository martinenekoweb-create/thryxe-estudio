/**
 * Where a picture is cut, it breaks up into dots like those of the paper behind it. This makes the
 * mask: a strip that repeats sideways, with rows of dots that shrink towards the end of the picture.
 */
const ROWS = 16;
/** The rows are closer than the dots of a row, as in the pattern. */
const STEP = 0.866;
/** From this size on, in distances between dots, they touch and leave no gap. */
const CLOSED = 0.6;

function strip(up: boolean): string {
  let path = '';
  // One row more than what is seen, to close the gaps of the last one.
  for (let row = 0; row <= ROWS; row++) {
    const r = CLOSED * Math.min(1, (row + 0.6) / ROWS) ** 0.85;
    const y = (up ? row + 0.5 : ROWS - row - 0.5) * STEP;
    for (const x of row % 2 ? [0.5] : [0, 1]) {
      path += `M${(x - r).toFixed(3)} ${y.toFixed(3)}a${r.toFixed(3)} ${r.toFixed(3)} 0 1 0 ${(r * 2).toFixed(3)} 0a${r.toFixed(3)} ${r.toFixed(3)} 0 1 0 ${(-r * 2).toFixed(3)} 0`;
    }
  }
  const height = (ROWS * STEP).toFixed(3);
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1 ${height}' preserveAspectRatio='none'><path d='${path}'/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/** Custom properties for the page. `.dissolve` in global.css uses them. */
export const DISSOLVE = `--dots-up:${strip(true)};--dots-down:${strip(false)};--dots-rows:${(ROWS * STEP).toFixed(3)}`;
