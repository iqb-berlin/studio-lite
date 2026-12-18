import { WorkspaceReportDto } from '@studio-lite-lib/api-dto';
import { workspaceReportSheet } from './workspace-report.utils';

describe('workspaceReportSheet', () => {
  const translate = (key: string) => `[${key}]`;
  const workspace = (id: number, changes: Partial<WorkspaceReportDto> = {}): WorkspaceReportDto => ({
    groupId: 1,
    groupName: 'G1',
    workspaceId: id,
    workspaceName: `WS${id}`,
    lastChange: null,
    unitCount: 0,
    hiddenRoutes: [],
    editors: {},
    players: {},
    schemers: {},
    ...changes
  });

  // A column per module in use, by name within each kind, and the units without one counted under
  // "no editor" in the last column of the kind (#2288); a module a workspace does not use leaves its
  // cell empty.
  it('should give every module in use a column and every workspace a row', () => {
    const { columns, rows } = workspaceReportSheet([
      workspace(10, {
        unitCount: 3, editors: { '': 1, F: 2 }, players: { P: 3 }, schemers: { S: 3 }
      }),
      workspace(11, {
        unitCount: 2, editors: { e: 1, F: 1 }, players: { P: 2 }, schemers: { '': 2 }
      })
    ], translate, 'dd.MM.yyyy');

    expect(columns.map(column => column.header)).toEqual([
      '[workspace-report.group-name]', '[workspace-report.group-id]', '[workspace-report.workspace-name]',
      '[workspace-report.workspace-id]', '[workspace-report.last-change]', '[workspace-report.unit-count]',
      'e', 'F', '[workspace-report.no-editor]', 'P', 'S', '[workspace-report.no-schemer]'
    ]);
    expect(rows.map(row => columns.map(column => row[column.key]))).toEqual([
      ['G1', 1, 'WS10', 10, null, 3, undefined, 2, 1, 3, 3, undefined],
      ['G1', 1, 'WS11', 11, null, 2, 1, 1, undefined, 2, undefined, 2]
    ]);
  });

  // The day as the reader's, in the date format of the language (#2082, #2181)
  it('should write the latest change as a date in the format of the language', () => {
    const { columns, rows } = workspaceReportSheet(
      [workspace(10, { lastChange: '2026-10-29T23:30:00.000Z' })],
      translate,
      'dd/MM/yyyy'
    );

    expect(columns.find(column => column.key === 'lastChange')?.numFmt).toBe('dd/mm/yyyy');
    const [{ lastChange }] = rows;
    expect(lastChange).toEqual(new Date(Date.UTC(2026, 9, 30)));
  });
});
