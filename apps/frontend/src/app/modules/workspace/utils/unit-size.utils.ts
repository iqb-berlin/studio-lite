import { UnitInListDto, UnitOverviewDto } from '@studio-lite-lib/api-dto';
import { compareText, UnitSizeLevels } from '@studio-lite/shared-code';
import { BytesPipe } from '@studio-lite-lib/iqb-components';
import { DefinitionSizeLevel, definitionSizeLevel } from './definition-size.utils';

/** A stretch of the axis between two bounds, and how many units lie in it. */
export interface UnitSizeBand {
  /** the translation key of the level's name */
  level: string;
  count: number;
  /** where it begins and where its middle is, in % of the axis */
  from: number;
  center: number;
  veryLarge: boolean;
}

/** A size named under the axis, in % of it; the ends are aligned so that they stay inside. */
export interface UnitSizeTick {
  text: string;
  left: number;
  align: 'start' | 'center' | 'end';
}

/** A unit drawn as a point: where on the axis, in %, and in which of the rows of points, 0 on the axis. */
export interface UnitSizePoint {
  id: number;
  key: string;
  name?: string;
  size: string;
  /** key and size, for the tooltip and for whoever cannot see the point */
  label: string;
  left: number;
  row: number;
  veryLarge: boolean;
}

export interface UnitSizeCloud {
  units: number;
  /** the line above the cloud, with what its text names */
  summary: { key: string; params: { veryLarge: number; units: number; size: string } };
  bands: UnitSizeBand[];
  ticks: UnitSizeTick[];
  /** smallest first */
  points: UnitSizePoint[];
  /** how many rows the points take, at least one */
  rows: number;
  /** the very large units, largest first, and from which size on a unit is very large */
  veryLarge: UnitSizePoint[];
  veryLargeFrom: { size: string };
  /** the units without a definition, which have no place on the axis; null where there are none */
  withoutContent: { key: string; params: { count: number } } | null;
}

const KB = 1024;
// A point is 10 pixels wide, with a pixel to the next one in its row: in the narrowest cloud, 400 pixels, this part
// of the axis in %. A wider cloud only leaves more room between them.
const POINT_GAP = (11 / 400) * 100;
// In a workspace of a hundred units and more, many are about as large as others. The cloud grows as high as its
// densest place needs, up to these rows; where all of them are taken, the points take them in turn.
const MAX_ROWS = 12;
const bytesPipe = new BytesPipe();
const LEVELS: DefinitionSizeLevel[] = ['small', 'medium', 'large', 'very-large'];

/** the row of each point, smallest first: the first one in which it touches no other */
const rowsOf = (lefts: number[]): number[] => {
  const ends: number[] = [];
  let overflow = 0;
  return lefts.map(left => {
    let row = ends.findIndex(end => left - end >= POINT_GAP);
    if (row < 0 && ends.length < MAX_ROWS) row = ends.length;
    if (row < 0) {
      row = overflow % MAX_ROWS;
      overflow += 1;
    }
    ends[row] = left;
    return row;
  });
};

/**
 * How large the units of a workspace are, as a cloud of points on a logarithmic axis: a point per unit, the
 * bounds of the levels an administrator set (#2229) as lines, how many units lie between them. With the default
 * levels the axis runs from 10 KB to 20 MB; it reaches further down for a lower bound of `medium` and for a smaller
 * unit, down to 1 KB, and further up for a unit larger than that. A unit the overview does not know yet is left
 * out; it is asked for again when the list changes.
 */
export function unitSizeCloud(
  unitList: Record<string, UnitInListDto[]>,
  overview: UnitOverviewDto[],
  levels: UnitSizeLevels
): UnitSizeCloud {
  const sizeOf = new Map(overview.map(unit => [unit.id, unit.definitionSize]));
  const units = Object.values(unitList).flat().filter(unit => sizeOf.has(unit.id));
  // an empty definition is none, as in the lists of all units (#2285)
  const measured = units
    .map(unit => ({ unit, size: sizeOf.get(unit.id) || 0 }))
    .filter(({ size }) => size > 0)
    .sort((a, b) => a.size - b.size || compareText(a.unit.key, b.unit.key));
  const bounds = [levels.mediumFromKb * KB, levels.largeFromKb * KB, levels.veryLargeFromKb * KB];
  // Units smaller than the axis would all sit at its edge, as large as each other. Below a kilobyte, a definition
  // holds next to nothing, and how little makes no difference.
  const low = Math.min(10 * KB, bounds[0] / 2, Math.max(KB, measured.length ? measured[0].size : Infinity));
  const high = Math.max(bounds[2] * 4, measured.length ? measured[measured.length - 1].size : 0);
  const at = (bytes: number) => ((Math.log10(Math.max(bytes, low)) - Math.log10(low)) /
    (Math.log10(high) - Math.log10(low))) * 100;
  const edges = [low, ...bounds, high];

  const rows = rowsOf(measured.map(({ size }) => at(size)));
  const points = measured.map(({ unit, size }, index): UnitSizePoint => {
    const text = bytesPipe.transform(size);
    return {
      id: unit.id,
      key: unit.key,
      name: unit.name,
      size: text,
      label: `${unit.key}: ${text}`,
      left: at(size),
      row: rows[index],
      veryLarge: definitionSizeLevel(size, levels) === 'very-large'
    };
  });
  const pointOf = new Map(points.map(point => [point.id, point]));
  const levelOf = new Map(measured.map(({ unit, size }) => [unit.id, definitionSizeLevel(size, levels)]));
  // the largest first, units of the same size by key, as everywhere
  const veryLarge = [...measured]
    .sort((a, b) => b.size - a.size || compareText(a.unit.key, b.unit.key))
    .map(({ unit }) => pointOf.get(unit.id) as UnitSizePoint)
    .filter(point => point.veryLarge);
  const veryLargeFrom = bytesPipe.transform(bounds[2]);
  const withoutContent = units.length - measured.length;
  return {
    units: units.length,
    summary: {
      key: `workspace-overview.sizes-very-large${veryLarge.length === 1 ? '-one' : ''}`,
      params: { veryLarge: veryLarge.length, units: units.length, size: veryLargeFrom }
    },
    bands: LEVELS.map((level, index) => ({
      level: `workspace-overview.size-level.${level}`,
      count: points.filter(point => levelOf.get(point.id) === level).length,
      from: at(edges[index]),
      center: (at(edges[index]) + at(edges[index + 1])) / 2,
      veryLarge: level === 'very-large'
    })),
    ticks: edges.map((bytes, index) => ({
      text: bytesPipe.transform(bytes),
      left: at(bytes),
      align: ['start', 'center', 'center', 'center', 'end'][index] as UnitSizeTick['align']
    })),
    points,
    rows: Math.max(1, ...rows.map(row => row + 1)),
    veryLarge,
    veryLargeFrom: { size: veryLargeFrom },
    withoutContent: withoutContent ? {
      key: `workspace-overview.sizes-without-content${withoutContent === 1 ? '-one' : ''}`,
      params: { count: withoutContent }
    } : null
  };
}
