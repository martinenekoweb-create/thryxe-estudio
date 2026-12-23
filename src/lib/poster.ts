/**
 * Geometry of the brand poster (704 x 1024), measured on the file. The opening screen is that
 * poster, so its lettering, its fabric and its veils share these pixels as the unit.
 */

/** Middle of the lettering: the point of the poster that the page keeps in place. */
export const POSTER_CENTER = { x: 362.5, y: 495.9 } as const;

/** The three crops of the fabric made by tools/brand/fabric.py, from the corner of the poster. */
export const CLOTH = {
  wide: { x: -288, y: 0, width: 1280, height: 1024 },
  mid: { x: -173.5, y: 245.9, width: 1072, height: 592 },
  tall: { x: -98, y: -110, width: 900, height: 1600 },
} as const;

/** The box that holds the word, its triangle and STUDIOS. */
export const LETTERING = { x: 28, y: 410, width: 668, height: 250 } as const;

/** What is seen through the letters, which hang behind some of the veils. */
export const VEIL = { x: 28, y: 410, width: 640, height: 172 } as const;

export const THRYXE_PATH = [
  'M49.1 434.9H142.9V454.7H109V556.9H86.1V454.7H49.1Z',
  'M148.7 434.9H170.7V483H221.1V434.9H243.9V556.9H221.1V503.1H170.7V556.9H148.7Z',
  'M256.1 434.9H307.2C330 434.9 344.4 449.6 344.4 471.6C344.4 487.6 335.6 500.4 321.1 506.1L352.6 556.9H326.4L298.3 508.1H278V556.9H256.1ZM278 453.9V490.6H304.2C315.4 490.6 321.7 483.6 321.7 472.2S315.4 453.9 304.2 453.9Z',
  'M342.6 434.9H367.9L396 484.4L424.1 434.9H448.2L406.3 508V556.9H384V508Z',
  'M440.3 434.9H465L490.6 475L517.1 434.9H541L504.3 494.4L542.9 556.9H519.1L490.3 510.6L462 556.9H437.1L476.4 494Z',
  'M549.1 434.9H627.6V454.7H571.3V484H622V503H571.3V537.7H627.9V556.9H549.1Z',
].join('');

/** The full stop. It is the only blue in the page, and always a triangle. */
export const TRIANGLE_PATH = 'M656.7 527.3L674 556.9H639.4Z';

/** STUDIOS, as centre lines to be stroked. */
export const POSTER_STUDIOS_PATH = [
  'M225 632C224 630.3 222.4 629.4 220.3 629.4C217.5 629.4 215.7 630.9 215.7 632.9C215.7 637.4 225.6 635 225.6 639.4C225.6 641.8 223.5 643.3 220.5 643.3C218 643.3 216 642.2 215 640.3',
  'M258.3 629.4H270.7M264.5 629.4V644',
  'M303 628.7V637.4C303 641.2 305.3 643.3 309 643.3S315 641.2 315 637.4V628.7',
  'M349.7 629.4H354C358.9 629.4 361.8 632.1 361.8 636.4S358.9 643.3 354 643.3H349.7Z',
  'M395.7 628.7V644',
  'M430.5 636.4A7 7 0 1 1 444.5 636.4A7 7 0 1 1 430.5 636.4Z',
  'M489 632C488 630.3 486.4 629.4 484.3 629.4C481.5 629.4 479.7 630.9 479.7 632.9C479.7 637.4 489.6 635 489.6 639.4C489.6 641.8 487.5 643.3 484.5 643.3C482 643.3 480 642.2 479 640.3',
].join('');
