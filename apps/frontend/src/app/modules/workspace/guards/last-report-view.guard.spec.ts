import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { WORKSPACE_ROUTES } from '../workspace.routes';
import { lastReportView } from './last-report-view.guard';

@Component({ template: '' })
class PageStubComponent {}

describe('lastReportView', () => {
  let harness: RouterTestingHarness;
  const shown = async (url: string) => {
    await harness.navigateByUrl(url);
    return TestBed.inject(Router).url;
  };
  const metadataRoute = WORKSPACE_ROUTES[0].children
    ?.find(route => route.path === 'reports')?.children
    ?.find(route => route.path === 'metadata');

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([{
        path: 'a/:ws',
        children: [
          { path: 'overview', component: PageStubComponent },
          // as the workspace has it: when the guard runs is part of what is tested
          { ...metadataRoute, component: PageStubComponent }
        ]
      }])]
    });
    harness = await RouterTestingHarness.create();
  });

  it('should guard the metadata report', () => {
    expect(metadataRoute?.canActivate).toEqual([lastReportView]);
  });

  it('should leave the report as it is where nothing was chosen yet', async () => {
    expect(await shown('/a/1/metadata')).toBe('/a/1/metadata');
  });

  it('should bring back what was chosen last on the page, after it was left', async () => {
    await shown('/a/1/metadata?view=diagram');
    await shown('/a/1/metadata?view=diagram&x=unit.b&y=none');
    await shown('/a/1/overview');

    expect(await shown('/a/1/metadata')).toBe('/a/1/metadata?view=diagram&x=unit.b&y=none');
  });

  it('should bring it back as well where the page is called again without being left', async () => {
    await shown('/a/1/metadata?view=diagram&x=unit.b');

    expect(await shown('/a/1/metadata')).toBe('/a/1/metadata?view=diagram&x=unit.b');
  });

  it('should keep each workspace to its own choice', async () => {
    await shown('/a/1/metadata?view=diagram&x=unit.b');

    expect(await shown('/a/2/metadata')).toBe('/a/2/metadata');
  });

  it('should show what a link names instead, and remember that', async () => {
    await shown('/a/1/metadata?view=diagram&x=unit.b');
    await shown('/a/1/overview');

    expect(await shown('/a/1/metadata?view=table')).toBe('/a/1/metadata?view=table');
    await shown('/a/1/overview');
    expect(await shown('/a/1/metadata')).toBe('/a/1/metadata?view=table');
  });
});
