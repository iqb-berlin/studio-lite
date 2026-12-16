import {
  DiagramAxis, DiagramCategory, isNumberField, MAX_RANGES, NO_VALUE, OTHERS
} from './diagram-axis.utils';

/** A colour of a diagram, with that of the text on it. */
export interface DiagramColor {
  fill: string;
  ink: string;
}

export interface DiagramLegendEntry extends DiagramColor {
  id: string;
  text: string;
}

const DARK = '#0b0b0b';
const WHITE = '#ffffff';

// From few to many: each step is darker than the one before by about the same, so that the order also shows
// without the hues
const RAMP: DiagramColor[] = [
  { fill: '#c5e8a3', ink: DARK },
  { fill: '#93d6a0', ink: DARK },
  { fill: '#5cc1a8', ink: DARK },
  { fill: '#2fa8b3', ink: DARK },
  { fill: '#1f8bb3', ink: DARK },
  { fill: '#2370a8', ink: WHITE },
  { fill: '#2a5296', ink: WHITE },
  { fill: '#2b3479', ink: WHITE }
];

// For values without an order. Their own order is what keeps neighbours apart for the colour-blind as well: do not
// sort them, and do not add a ninth
const SERIES: DiagramColor[] = [
  { fill: '#257de0', ink: DARK },
  { fill: '#f47230', ink: DARK },
  { fill: '#00b894', ink: DARK },
  { fill: '#f2a600', ink: DARK },
  { fill: '#ee7fac', ink: DARK },
  { fill: '#008a17', ink: WHITE },
  { fill: '#6a4ce2', ink: WHITE },
  { fill: '#ec4647', ink: DARK }
];
const OTHERS_COLOR: DiagramColor = { fill: '#757575', ink: WHITE };
const NO_VALUE_COLOR: DiagramColor = { fill: '#d0d0d0', ink: DARK };

/** More bubble colours than this are hard to tell apart. */
const MAX_CLASSES = 5;

/** Colours from few to many, spread over the whole ramp. */
export function rampColors(count: number): DiagramColor[] {
  if (count === 1) return [RAMP[5]];
  return Array.from({ length: count }, (_, index) => RAMP[Math.round((index * (RAMP.length - 1)) / (count - 1))]);
}

/**
 * The colours of the values of an axis, in its order. Ranges of numbers go from light to dark; those without a value
 * and the values put together are grey, as they are no value of their own. Where only some units are shown,
 * `allUnits` is the axis of all of them: a value keeps its colour when another one is no longer shown.
 */
export function categoryColors(axis: DiagramAxis, allUnits = axis): DiagramLegendEntry[] {
  const valuesOf = ({ categories }: DiagramAxis) => categories.filter(({ id }) => id !== NO_VALUE && id !== OTHERS);
  const all = valuesOf(allUnits);
  // ranges of numbers are others for other units, and there may be more values than colours in all
  const colored = isNumberField(axis.field) || all.length > SERIES.length ? valuesOf(axis) : all;
  const colors = isNumberField(axis.field) && colored.length <= MAX_RANGES ? rampColors(colored.length) : SERIES;
  const colorOf = (category: DiagramCategory): DiagramColor => {
    if (category.id === NO_VALUE) return NO_VALUE_COLOR;
    return category.id === OTHERS ? OTHERS_COLOR : colors[colored.findIndex(({ id }) => id === category.id)];
  };
  return axis.categories.map(category => ({ ...category, ...colorOf(category) }));
}

export interface DiagramCountClass extends DiagramLegendEntry {
  /** the largest number of the class */
  upTo: number;
}

/** The colours of the bubbles by the number in them, up to the largest one. */
export function countClasses(largest: number): DiagramCountClass[] {
  const step = Math.max(1, Math.ceil(largest / MAX_CLASSES));
  const colors = rampColors(Math.max(1, Math.ceil(largest / step)));
  return colors.map((color, index) => {
    const from = index * step + 1;
    const upTo = Math.max(from, Math.min(largest, (index + 1) * step));
    return {
      ...color, id: String(from), text: from === upTo ? String(from) : `${from} – ${upTo}`, upTo
    };
  });
}
