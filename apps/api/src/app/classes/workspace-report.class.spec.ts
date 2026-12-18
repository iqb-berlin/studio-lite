import { createMock } from '@golevelup/ts-jest';
import { WorkspaceGroupDto } from '@studio-lite-lib/api-dto';
import type { UnitService, WorkspaceUnitSummary } from '../services/unit.service';
import type { WorkspaceService } from '../services/workspace.service';
import { WorkspaceReportClass } from './workspace-report.class';

describe('WorkspaceReportClass', () => {
  const workspaceService = createMock<WorkspaceService>();
  const unitService = createMock<UnitService>();
  const summary: WorkspaceUnitSummary = {
    unitCount: 4,
    lastChange: new Date(Date.UTC(2026, 9, 30, 12)),
    editors: { E: 2, '': 2 },
    players: { P: 4 },
    schemers: { S: 4 }
  };

  beforeEach(() => {
    workspaceService.findAllGroupwise.mockResolvedValue([
      {
        id: 1,
        name: 'G1',
        workspaces: [
          { id: 10, name: 'WS10', settings: { hiddenRoutes: ['schemer', 'editor'] } },
          { id: 11, name: 'WS11', settings: {} }
        ]
      },
      { id: 2, name: 'G2', workspaces: [{ id: 20, name: 'WS20' }] }
    ] as unknown as WorkspaceGroupDto[]);
    unitService.summarizeByWorkspace.mockResolvedValue(new Map([[10, summary]]));
  });

  // The database counts only the units of the group asked for (#2288).
  it('should report the workspaces of the group with the numbers of their units', async () => {
    expect(await WorkspaceReportClass.build(workspaceService, unitService, 1)).toEqual([
      {
        groupId: 1,
        groupName: 'G1',
        workspaceId: 10,
        workspaceName: 'WS10',
        lastChange: '2026-10-30T12:00:00.000Z',
        unitCount: 4,
        hiddenRoutes: ['schemer', 'editor'],
        editors: { E: 2, '': 2 },
        players: { P: 4 },
        schemers: { S: 4 }
      },
      {
        groupId: 1,
        groupName: 'G1',
        workspaceId: 11,
        workspaceName: 'WS11',
        lastChange: null,
        unitCount: 0,
        hiddenRoutes: [],
        editors: {},
        players: {},
        schemers: {}
      }
    ]);
    expect(unitService.summarizeByWorkspace).toHaveBeenCalledWith([10, 11]);
  });

  it('should report every group when none is chosen', async () => {
    const rows = await WorkspaceReportClass.build(workspaceService, unitService, 0);

    expect(rows.map(row => row.workspaceId)).toEqual([10, 11, 20]);
    expect(unitService.summarizeByWorkspace).toHaveBeenCalledWith([10, 11, 20]);
  });
});
