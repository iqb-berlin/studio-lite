import { createMock } from '@golevelup/ts-jest';
import { TranslateService } from '@ngx-translate/core';
import { AssignedWorkspaceDto } from '@studio-lite-lib/api-dto';
import { AccessLevel } from '@studio-lite/shared-code';
import { UserWorkspacesSummaryPipe, WORKSPACES_SHOWN } from './user-workspaces-summary.pipe';

describe('UserWorkspacesSummaryPipe', () => {
  const roles: Record<string, string> = {
    'access-rights.access-level-1': 'Kommentierer:in',
    'access-rights.access-level-2': 'Entwickler:in',
    'access-rights.access-level-4': 'Admin'
  };
  const translateService = createMock<TranslateService>();
  jest.spyOn(translateService, 'instant').mockImplementation((key: string | string[], params?: object) => (
    key === 'user.workspaces-more' ? `und ${(params as { count: number }).count} weitere` : roles[String(key)]
  ));
  const pipe = new UserWorkspacesSummaryPipe(translateService);

  const workspace = (groupName: string, name: string, accessLevel: AccessLevel): AssignedWorkspaceDto => ({
    id: 1, name, groupId: 1, groupName, accessLevel
  });

  it('should be unknown, not empty, while the workspaces are not loaded (#942)', () => {
    expect(pipe.transform(1, null)).toBeNull();
  });

  it('should count no workspace for a user the loaded list leaves out', () => {
    expect(pipe.transform(2, new Map([[1, [workspace('Mathe', 'Zahlen', AccessLevel.Developer)]]])))
      .toEqual({ count: 0, tooltip: '' });
  });

  it('should list each workspace with its group and the role in it, in the order received', () => {
    const summary = pipe.transform(1, new Map([[1, [
      workspace('Deutsch', 'Lesen', AccessLevel.Super),
      workspace('Mathe', 'Zahlen', AccessLevel.Commenter)
    ]]]));

    expect(summary).toEqual({
      count: 2,
      tooltip: 'Deutsch: Lesen – Admin\nMathe: Zahlen – Kommentierer:in'
    });
  });

  it('should list only the first ones and count the rest, which would outgrow the window', () => {
    const many = Array.from(
      { length: WORKSPACES_SHOWN + 3 },
      (_, i) => workspace('Mathe', `WS ${i}`, AccessLevel.Developer)
    );

    const summary = pipe.transform(1, new Map([[1, many]]));

    const lines = summary?.tooltip.split('\n');
    expect(summary?.count).toBe(WORKSPACES_SHOWN + 3);
    expect(lines).toHaveLength(WORKSPACES_SHOWN + 1);
    expect(lines?.[WORKSPACES_SHOWN - 1]).toBe(`Mathe: WS ${WORKSPACES_SHOWN - 1} – Entwickler:in`);
    expect(lines?.[WORKSPACES_SHOWN]).toBe('und 3 weitere');
  });
});
