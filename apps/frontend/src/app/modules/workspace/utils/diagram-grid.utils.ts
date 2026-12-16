import { DiagramAxis, DiagramCategory, NO_VALUE } from './diagram-axis.utils';
import { DiagramSubject } from './diagram-fields.utils';
import { UnitLink } from '../models/unit-link.interface';

/** Where a value of one axis meets one of the other, and who stands there. */
export interface DiagramCell {
  column: DiagramCategory;
  row: DiagramCategory;
  subjects: DiagramSubject[];
  /** both values and the number, for whoever cannot see the place in the diagram */
  label: string;
  /** the share of the fullest cell, from 0 to 1, which the area of a bubble shows */
  share: number;
}

export interface DiagramGrid {
  columns: DiagramCategory[];
  /** from the top down: the highest value first, as on an axis, and those without a value below the lowest */
  rows: { category: DiagramCategory; cells: DiagramCell[] }[];
  /** how many stand at more than one place, for several terms in a field */
  several: number;
}

/** How the units or items are spread over the values of two fields. One with several terms counts for each. */
export function diagramGrid(subjects: DiagramSubject[], x: DiagramAxis, y: DiagramAxis): DiagramGrid {
  const cells = new Map<string, DiagramSubject[]>();
  const keyOf = (column: string, row: string) => JSON.stringify([column, row]);
  let several = 0;
  subjects.forEach(subject => {
    const places = x.placesOf(subject).flatMap(column => y.placesOf(subject).map(row => keyOf(column, row)));
    if (places.length > 1) several += 1;
    places.forEach(place => cells.set(place, [...(cells.get(place) ?? []), subject]));
  });
  const fullest = Math.max(1, ...[...cells.values()].map(({ length }) => length));
  const withValue = y.categories.filter(({ id }) => id !== NO_VALUE);
  const rows = [...withValue.reverse(), ...y.categories.filter(({ id }) => id === NO_VALUE)];
  return {
    columns: x.categories,
    rows: rows.map(row => ({
      category: row,
      cells: x.categories.map(column => {
        const here = cells.get(keyOf(column.id, row.id)) ?? [];
        return {
          column,
          row,
          subjects: here,
          label: `${[column.text, row.text].filter(Boolean).join(', ')}: ${here.length}`,
          share: here.length / fullest
        };
      })
    })),
    several
  };
}

/** The units of some subjects, each once; for items, with the ids of those of them that are meant. */
export function unitLinksOf(subjects: DiagramSubject[], withoutId: string): UnitLink[] {
  const links = new Map<number, UnitLink>();
  subjects.forEach(({
    unitId, unitKey, unitName, itemId
  }) => {
    const item = itemId === null ? undefined : itemId || withoutId;
    const items = [links.get(unitId)?.items, item].filter(Boolean).join(', ');
    links.set(unitId, {
      id: unitId, key: unitKey, name: unitName, ...(items && { items })
    });
  });
  return [...links.values()];
}
