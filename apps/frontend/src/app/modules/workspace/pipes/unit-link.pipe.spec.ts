import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { UnitLinkPipe } from './unit-link.pipe';

describe('UnitLinkPipe', () => {
  const pipe = new UnitLinkPipe();
  const url = (commands: unknown[]): string => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const router = TestBed.inject(Router);
    return router.serializeUrl(router.createUrlTree(commands));
  };

  it.each([
    [null, '/a/5/7/properties'],
    ['preview', '/a/5/7/(properties//secondary:preview)']
  ])('should lead to the unit\'s properties, with %s pinned beside them', (pinnedTab, expected) => {
    expect(url(pipe.transform(7, 5, pinnedTab))).toBe(expected);
  });
});
