import { Component } from '@angular/core';
import {
  ComponentFixture, fakeAsync, TestBed, tick
} from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';

import { UserIssuesComponent } from './user-issues.component';
import { isInView } from '../../utils/in-view.utils';

jest.mock('../../utils/in-view.utils', () => ({ isInView: jest.fn() }));

@Component({ template: '' })
class PageComponent {}

describe('UserIssuesComponent', () => {
  let fixture: ComponentFixture<UserIssuesComponent>;
  let scrollIntoView: jest.Mock;
  // what the start page waits for before it is entered
  let gate: Promise<boolean>;
  const issues = [
    { link: '/a/1', name: 'Arbeitsbereich 1' },
    { link: '/a/2', name: 'Arbeitsbereich 2' }
  ];

  const create = (): void => {
    fixture = TestBed.createComponent(UserIssuesComponent);
    fixture.componentInstance.issues = issues;
    fixture.detectChanges();
  };

  const visit = (...urls: string[]): void => {
    const router = TestBed.inject(Router);
    urls.forEach(url => {
      router.navigateByUrl(url);
      tick();
    });
  };

  beforeEach(async () => {
    // jsdom lays nothing out and has no scrollIntoView
    scrollIntoView = jest.fn();
    gate = Promise.resolve(true);
    jest.mocked(isInView).mockReset().mockReturnValue(false);
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
      value: scrollIntoView, configurable: true, writable: true
    });
    await TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'home', component: PageComponent, canActivate: [() => gate] },
          { path: 'about', component: PageComponent },
          { path: 'a/:ws/:unit/:tab', component: PageComponent }
        ])
      ]
    }).compileComponents();
  });

  afterEach(() => {
    delete (HTMLElement.prototype as Partial<HTMLElement>).scrollIntoView;
  });

  // Home answers its own auth-data request with new, equal objects; a click on a link being
  // replaced in that moment went nowhere (#1822)
  it('should keep its links when the same issues arrive as new objects', () => {
    create();
    const linkBefore = fixture.nativeElement.querySelector('a.issue-item');

    fixture.componentInstance.issues = issues.map(issue => ({ ...issue }));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('a.issue-item')).toBe(linkBefore);
  });

  it('should scroll to the workspace the user comes back from, from any of its pages', fakeAsync(() => {
    visit('/a/2/273/properties', '/home');
    create();

    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(scrollIntoView.mock.contexts[0]).toBe(fixture.nativeElement.querySelectorAll('a.issue-item')[1]);
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'center' });
  }));

  // the list may be built before the navigation to the start page has ended
  it('should scroll to the workspace while the way to the start page is still under way', fakeAsync(() => {
    visit('/a/2/273/properties');
    let arrive!: (pass: boolean) => void;
    gate = new Promise<boolean>(resolve => { arrive = resolve; });
    TestBed.inject(Router).navigateByUrl('/home');
    tick();
    create();

    expect(scrollIntoView.mock.contexts[0]).toBe(fixture.nativeElement.querySelectorAll('a.issue-item')[1]);
    arrive(true);
    tick();
  }));

  it('should leave the list as it is when the workspace is in view already', fakeAsync(() => {
    jest.mocked(isInView).mockReturnValue(true);
    visit('/a/2/273/properties', '/home');
    create();

    expect(isInView).toHaveBeenCalledWith(fixture.nativeElement.querySelectorAll('a.issue-item')[1]);
    expect(scrollIntoView).not.toHaveBeenCalled();
  }));

  it('should stay at the top when the page before was no workspace', fakeAsync(() => {
    visit('/a/2/273/properties', '/about', '/home');
    create();

    expect(scrollIntoView).not.toHaveBeenCalled();
  }));
});
