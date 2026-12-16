import {
  DiagramAxis, isNumberField, NO_VALUE, numberOf, numberText, numberTicks
} from './diagram-axis.utils';
import { DiagramSubject } from './diagram-fields.utils';

export interface DiagramTick {
  id: string;
  text: string;
  /** the middle of the value, in pixels from the left or the top */
  at: number;
}

export interface DiagramPoint {
  id: number;
  unitId: number;
  label: string;
  left: number;
  top: number;
}

export interface DiagramPoints {
  width: number;
  height: number;
  xTicks: DiagramTick[];
  yTicks: DiagramTick[];
  /** where values end: between two terms, and at each number of an axis of numbers */
  xLines: number[];
  yLines: number[];
  /** the room a name has beside the axis */
  xBand: number;
  yBand: number;
  points: DiagramPoint[];
  /** how many have no place, for a number they do not have */
  leftOut: number;
}

const POINT = 12;
const X_LENGTH = 720;
const Y_LENGTH = 400;
/** A point at the end of an axis of numbers keeps at least this much room. */
const MIN_MARGIN = 16;
/** Points that share both numbers are spread no further than this, as they would seem to have other numbers. */
const MAX_NUMBER_SPREAD = 40;
const MIN_BAND = 64;
const MAX_BAND = 160;
const SPREAD = 7;
// the angle of the seeds of a sunflower, which fills a circle evenly with any number of points
const ANGLE = Math.PI * (3 - Math.sqrt(5));

interface Scale {
  length: number;
  ticks: DiagramTick[];
  lines: number[];
  band: number;
  placesOf: (subject: DiagramSubject) => { at: number; text: string }[];
}

const numberScale = (
  axis: DiagramAxis, subjects: DiagramSubject[], language: string, upright: boolean, margin: number
): Scale => {
  const field = axis.field!;
  const valueOf = (subject: DiagramSubject) => numberOf(subject.entries[field.key]);
  const ticks = numberTicks(subjects.map(valueOf).filter((value): value is number => value !== undefined), field);
  const length = upright ? Y_LENGTH : X_LENGTH;
  const [first, last] = [ticks[0], ticks[ticks.length - 1]];
  const at = (value: number) => {
    const along = margin + ((value - first) / (last - first)) * (length - 2 * margin);
    return upright ? length - along : along;
  };
  return {
    length,
    ticks: ticks.map(value => ({ id: String(value), text: numberText(value, field, language), at: at(value) })),
    lines: ticks.map(at),
    band: (length - 2 * margin) / Math.max(1, ticks.length - 1),
    placesOf: subject => {
      const value = valueOf(subject);
      return value === undefined ? [] : [{ at: at(value), text: numberText(value, field, language) }];
    }
  };
};

const categoryScale = (axis: DiagramAxis, band: number, upright: boolean): Scale => {
  const withValue = axis.categories.filter(({ id }) => id !== NO_VALUE);
  // from the top down, the highest value comes first, and those without one below the lowest
  const inOrder = upright ?
    [...withValue.reverse(), ...axis.categories.filter(({ id }) => id === NO_VALUE)] :
    axis.categories;
  const ticks = inOrder.map(({ id, text }, index) => ({ id, text, at: (index + 0.5) * band }));
  const places = new Map(ticks.map(({ id, text, at }) => [id, { at, text }]));
  return {
    length: band * ticks.length,
    ticks,
    lines: Array.from({ length: ticks.length + 1 }, (_, index) => index * band),
    band,
    placesOf: subject => axis.placesOf(subject).flatMap(id => places.get(id) ?? [])
  };
};

/**
 * A point for each unit or item. Numbers stand at their exact place, terms side by side. Those that share a place are
 * spread around it, so that each can be seen and opened: between two axes of terms, or two of numbers, in a circle;
 * beside one axis of numbers only across it, so that the number stays right.
 */
export function diagramPoints(
  subjects: DiagramSubject[], x: DiagramAxis, y: DiagramAxis, language: string
): DiagramPoints {
  const [xIsNumber, yIsNumber] = [isNumberField(x.field), isNumberField(y.field)];
  const scalesWith = (band: number, margin: number) => ({
    xScale: xIsNumber ? numberScale(x, subjects, language, false, margin) : categoryScale(x, band, false),
    yScale: yIsNumber ? numberScale(y, subjects, language, true, margin) : categoryScale(y, band, true)
  });
  const clustersOf = ({ xScale, yScale }: { xScale: Scale; yScale: Scale }) => {
    const clusters = new Map<string, { left: number; top: number; label: string; subjects: DiagramSubject[] }>();
    subjects.forEach(subject => xScale.placesOf(subject).forEach(column => yScale.placesOf(subject).forEach(row => {
      const key = `${column.at} ${row.at}`;
      const cluster = clusters.get(key) ?? {
        left: column.at, top: row.at, label: `${column.text}, ${row.text}`, subjects: []
      };
      cluster.subjects.push(subject);
      clusters.set(key, cluster);
    })));
    return [...clusters.values()];
  };
  // how many share a place does not depend on how wide the places are
  const fullest = Math.max(1, ...clustersOf(scalesWith(MAX_BAND, MIN_MARGIN)).map(cluster => cluster.subjects.length));
  const oneIsNumber = xIsNumber !== yIsNumber;
  const band = Math.ceil(Math.max(MIN_BAND, oneIsNumber ?
    Math.min(MAX_BAND, (fullest + 1) * POINT) :
    2 * (SPREAD * Math.sqrt(fullest) + POINT)));
  const spreadOf = (count: number) => {
    const spread = SPREAD * Math.sqrt(count);
    return xIsNumber && yIsNumber ? Math.min(MAX_NUMBER_SPREAD, spread) : spread;
  };
  // the points at the lowest numbers would otherwise lie under the names of the axes
  const margin = xIsNumber && yIsNumber ? Math.max(MIN_MARGIN, spreadOf(fullest) + POINT / 2) : MIN_MARGIN;
  const scales = scalesWith(band, margin);
  const across = (index: number, count: number) => (
    (index - (count - 1) / 2) * Math.min(POINT, (band - 2 * POINT) / Math.max(1, count - 1))
  );
  const offsetOf = (index: number, count: number): [number, number] => {
    if (oneIsNumber) return xIsNumber ? [0, across(index, count)] : [across(index, count), 0];
    const distance = spreadOf(count) * Math.sqrt(index / count);
    return [distance * Math.cos(index * ANGLE), distance * Math.sin(index * ANGLE)];
  };
  const points = clustersOf(scales).flatMap(cluster => cluster.subjects.map((subject, index) => {
    const [right, down] = offsetOf(index, cluster.subjects.length);
    const name = [subject.unitKey, subject.itemId].filter(Boolean).join(' ');
    return {
      unitId: subject.unitId, label: `${name}: ${cluster.label}`, left: cluster.left + right, top: cluster.top + down
    };
  }));
  return {
    width: scales.xScale.length,
    height: scales.yScale.length,
    xTicks: scales.xScale.ticks,
    yTicks: scales.yScale.ticks,
    xLines: scales.xScale.lines,
    yLines: scales.yScale.lines,
    xBand: scales.xScale.band,
    yBand: scales.yScale.band,
    points: points.map((point, id) => ({ ...point, id })),
    leftOut: subjects
      .filter(subject => !scales.xScale.placesOf(subject).length || !scales.yScale.placesOf(subject).length).length
  };
}
