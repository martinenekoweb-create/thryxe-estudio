/**
 * Emblem and wordmark geometry, measured on the brand file (2560 x 1712).
 * Single source for the SVG logo, the 3D emblem, the favicon and the triangle field.
 */

export type Point = readonly [number, number];

export interface Blade {
  readonly id: 'top' | 'topRight' | 'triangle' | 'bottomRight' | 'bottomLeft' | 'tee';
  readonly points: readonly Point[];
}

/** Centre and circumradius of the six-blade iris, in brand-file pixels. */
export const EMBLEM_CENTER: Point = [537.5, 814.5];
export const EMBLEM_RADIUS = 200;

export const BLADES: readonly Blade[] = [
  {
    id: 'top',
    points: [
      [381.5, 707],
      [519.5, 629.5],
      [593, 707],
    ],
  },
  {
    id: 'topRight',
    points: [
      [551.5, 628.5],
      [703.5, 703],
      [709, 744.5],
      [683, 766.5],
    ],
  },
  {
    id: 'triangle',
    points: [
      [725.5, 763.5],
      [738, 871],
      [630, 844],
    ],
  },
  {
    id: 'bottomRight',
    points: [
      [604.5, 867],
      [718.5, 896],
      [569, 984.5],
      [527, 939.5],
    ],
  },
  {
    id: 'bottomLeft',
    points: [
      [381.5, 827.5],
      [548, 1000.5],
      [370, 914],
      [361.5, 841],
    ],
  },
  {
    id: 'tee',
    points: [
      [364.5, 725.5],
      [412.5, 739],
      [609.5, 739],
      [609.5, 779],
      [533.5, 779],
      [533.5, 898.5],
      [510.5, 919],
      [489, 898.5],
      [489, 779],
      [412.5, 779],
      [337, 823],
    ],
  },
];

export const toPath = (points: readonly Point[]): string => `M${points.map(([x, y]) => `${x} ${y}`).join('L')}Z`;

export const EMBLEM_VIEWBOX = '337 628.5 401 372';

/** THRYXE. The missing stroke of the R is part of the design. */
export const WORDMARK_PATHS: readonly string[] = [
  'M862 698.5H1047V728H972V853.5H936.5V728H862Z',
  'M1089.5 698.5H1125V759.5H1248.5V698.5H1284V853.5H1248.5V789H1125V853.5H1089.5Z',
  'M1343 698.5H1480C1514 698.5 1530 715 1530 747C1530 779 1513 795.5 1477 795.5L1536 853.5H1488L1429 795.5H1378V853.5H1343V769H1479C1490 769 1494.5 764 1494.5 755V742C1494.5 732.5 1490 728 1479 728H1343Z',
  'M1558 698.5H1603.5L1669 763.5L1734 698.5H1779L1686 789.5V853.5H1650.5V789.5Z',
  'M1807 698.5H1853L1909.5 754.5L1966 698.5H2012.5L1933.5 774.5L2015.5 853.5H1968.5L1909.5 795L1850.5 853.5H1804L1885.5 774.5Z',
  'M2061 698.5H2223.5V728H2095.5V761.5H2214.5V788.5H2095.5V824H2223.5V853.5H2061Z',
];

/** STUDIOS, as centre lines to be stroked. */
export const STUDIOS_PATHS: readonly string[] = [
  'M1145 917.5H1113Q1103.5 917.5 1103.5 927T1113 936.5H1133Q1142.5 936.5 1142.5 946T1133 955.5H1100',
  'M1244 917.5H1290M1267 917.5V959',
  'M1393.5 914V946Q1393.5 955.5 1403 955.5H1425Q1434.5 955.5 1434.5 946V914',
  'M1547.5 917.5H1580Q1590 917.5 1590 927V946Q1590 955.5 1580 955.5H1547.5Z',
  'M1702 914V959',
  'M1826 917.5H1849Q1859 917.5 1859 927V946Q1859 955.5 1849 955.5H1826Q1816 955.5 1816 946V927Q1816 917.5 1826 917.5Z',
  'M2011 917.5H1979Q1969.5 917.5 1969.5 927T1979 936.5H1999Q2008.5 936.5 2008.5 946T1999 955.5H1966',
];
