import {
  ComponentFixture, fakeAsync, TestBed, tick
} from '@angular/core/testing';
import { computed, signal } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import {
  ActivatedRoute, convertToParamMap, ParamMap, Router
} from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { BehaviorSubject, of } from 'rxjs';
import { UnitInListDto, UnitMetadataReportDto } from '@studio-lite-lib/api-dto';
import { MetadataDiagramComponent } from './metadata-diagram.component';
import { MetadataService } from '../../../metadata/services/metadata.service';
import { WorkspaceService } from '../../services/workspace.service';
import { WorkspaceUnitListComponent } from '../workspace-unit-list/workspace-unit-list.component';

describe('MetadataDiagramComponent', () => {
  let fixture: ComponentFixture<MetadataDiagramComponent>;
  let params: BehaviorSubject<ParamMap>;
  let navigate: jest.Mock;
  let dialog: { open: jest.Mock };
  let metadataService: {
    loadProfileColumns: jest.Mock;
    createMetadataReport: jest.Mock;
    vocabularies: unknown[];
    unitProfileColumns: unknown[];
    itemProfileColumns: unknown;
  };
  const units = signal<Record<string, UnitInListDto[]>>({});
  const settingsLoaded = signal(false);
  const unitListLoaded = signal(false);
  const unitListFailed = signal(false);

  const de = (value: string) => [{ lang: 'de', value }];
  const yesNo = (id: string) => ({
    id, label: de(`Feld ${id}`), type: 'BOOLEAN', parameters: { trueLabel: de('ja'), falseLabel: de('nein') }
  });
  const answer = (id: string, raw: string) => ({ id, label: [], value: { raw } });
  const report = [{
    id: 1,
    key: 'U1',
    metadata: {
      profiles: [{ order: 0, entries: [answer('a', 'true'), answer('b', 'false')] }],
      items: [{ id: '01', profiles: [{ order: 0, entries: [answer('c', 'true')] }] }]
    }
  }, { id: 2, key: 'U2', metadata: { profiles: [{ order: 0, entries: [answer('a', 'true')] }] } }] as unknown;

  const find = (dataCy: string): HTMLElement[] => {
    fixture.detectChanges();
    return Array.from(fixture.nativeElement.querySelectorAll(`[data-cy="${dataCy}"]`));
  };
  const choose = (unitIds: number[] | null) => {
    fixture.componentRef.setInput('unitIds', unitIds);
    fixture.detectChanges();
  };
  const bubbles = () => find('diagram-bubble').map(bubble => bubble.getAttribute('aria-label'));
  const open = (query: Record<string, string> = {}, unitIds: number[] | null = [1, 2]) => {
    params.next(convertToParamMap(query));
    fixture = TestBed.createComponent(MetadataDiagramComponent);
    fixture.componentRef.setInput('unitIds', unitIds);
    fixture.detectChanges();
    tick();
    fixture.detectChanges();
  };
  const axes = () => [fixture.componentInstance.x()?.key, fixture.componentInstance.y()?.key];

  beforeEach(async () => {
    params = new BehaviorSubject(convertToParamMap({}));
    navigate = jest.fn();
    dialog = { open: jest.fn() };
    units.set({ '': [{ id: 1, key: 'U1', name: 'Eins' }, { id: 2, key: 'U2' }] as UnitInListDto[] });
    settingsLoaded.set(true);
    unitListLoaded.set(true);
    unitListFailed.set(false);
    metadataService = {
      loadProfileColumns: jest.fn().mockResolvedValue([]),
      createMetadataReport: jest.fn(() => of(report as UnitMetadataReportDto[])),
      vocabularies: [],
      unitProfileColumns: [{ entries: [yesNo('a')] }, { entries: [yesNo('b')] }],
      itemProfileColumns: { entries: [yesNo('c')] }
    };
    await TestBed.configureTestingModule({
      imports: [MetadataDiagramComponent, TranslateModule.forRoot()],
      providers: [
        { provide: MetadataService, useValue: metadataService },
        {
          provide: WorkspaceService,
          useValue: {
            selectedWorkspaceId: 5,
            pinnedTab: signal(null),
            units,
            settingsLoaded,
            unitListLoaded,
            unitListFailed,
            currentUnits: computed(() => (unitListLoaded() ? Object.values(units()).flat() : null)),
            metadataProfileIds: signal({ unit: 'unit-profile', item: 'item-profile' })
          }
        },
        { provide: Router, useValue: { navigate } },
        {
          provide: ActivatedRoute,
          useValue: {
            queryParamMap: params,
            get snapshot() {
              return { queryParamMap: params.value };
            }
          }
        },
        { provide: MatDialog, useValue: dialog }
      ]
    }).compileComponents();
  });

  it('should draw the units by two fields of their profile, from all its groups', fakeAsync(() => {
    open();

    expect(metadataService.loadProfileColumns).toHaveBeenCalledWith('unit-profile', 'item-profile');
    expect(metadataService.createMetadataReport).toHaveBeenCalledWith([1, 2]);
    expect(axes()).toEqual(['unit.a', 'unit.b']);
    expect(find('diagram-bubble').map(bubble => bubble.getAttribute('aria-label')))
      .toEqual(['ja, nein: 1', 'ja, metadata-diagram.no-value: 1']);
  }));

  // the axes are those of all units: U2 has no value for the second field, and alone would not have it chosen
  it('should draw the chosen units only, by the same fields and without asking again', fakeAsync(() => {
    open();

    choose([2]);
    expect(bubbles()).toEqual(['ja, metadata-diagram.no-value: 1']);
    expect(axes()).toEqual(['unit.a', 'unit.b']);

    choose([1]);
    expect(bubbles()).toEqual(['ja, nein: 1']);
    expect(metadataService.createMetadataReport).toHaveBeenCalledTimes(1);
  }));

  it('should keep the colour of a value when the units with another one are no longer chosen', fakeAsync(() => {
    const unit = (id: number, raw: string) => ({
      id, key: `U${id}`, metadata: { profiles: [{ order: 0, entries: [answer('a', raw)] }] }
    });
    metadataService.createMetadataReport.mockReturnValue(of([unit(1, 'true'), unit(2, 'false')]));
    open({ x: 'unit.a', y: 'none' });
    const ofNo = () => fixture.componentInstance.diagram()?.colors.find(({ id }) => id === 'false')?.fill;
    const before = ofNo();

    choose([2]);

    expect(fixture.componentInstance.diagram()?.colors).toHaveLength(1);
    expect(ofNo()).toBe(before);
  }));

  it('should say that no unit is chosen, or that those chosen have no items', fakeAsync(() => {
    open({ show: 'items' }, []);
    expect(find('diagram-nothing')[0].textContent).toContain('metadata-diagram.no-chosen-units');

    choose([2]);
    expect(find('diagram-nothing')[0].textContent).toContain('metadata-diagram.no-chosen-items');
  }));

  it('should not take a choice that is still loading for none', fakeAsync(() => {
    open({}, null);

    expect(find('diagram-nothing')).toEqual([]);
    expect(fixture.nativeElement.textContent).toContain('metadata-diagram.loading');
  }));

  it('should ask for nothing until the settings name the profiles', fakeAsync(() => {
    settingsLoaded.set(false);
    open();

    expect(metadataService.loadProfileColumns).not.toHaveBeenCalled();
  }));

  it('should not take the empty list a workspace is entered with for one without units', fakeAsync(() => {
    units.set({});
    unitListLoaded.set(false);
    open();

    expect(find('diagram-nothing')).toEqual([]);
    expect(fixture.nativeElement.textContent).toContain('metadata-diagram.loading');
  }));

  it('should keep the field of one axis when another is chosen for the other', fakeAsync(() => {
    open();
    fixture.componentInstance.chooseField('y', 'unit.a');

    expect(navigate.mock.calls[0][1].queryParams).toEqual({ x: 'unit.a', y: 'unit.a', yTerms: null });
  }));

  it('should show what the address names, and ask for nothing more when it changes', fakeAsync(() => {
    open({ show: 'items', x: 'unit.a', y: 'item.c' });

    expect(axes()).toEqual(['unit.a', 'item.c']);
    expect(find('diagram-bubble').map(bubble => bubble.getAttribute('aria-label'))).toEqual(['ja, ja: 1']);

    params.next(convertToParamMap({ show: 'units', x: 'unit.b' }));
    tick();

    expect(axes()).toEqual(['unit.b', 'unit.a']);
    expect(metadataService.createMetadataReport).toHaveBeenCalledTimes(1);
  }));

  it('should give way to a default for a field the profiles do not have', fakeAsync(() => {
    open({ show: 'units', x: 'item.c', y: 'unit.a' });

    expect(axes()).toEqual(['unit.b', 'unit.a']);
  }));

  it('should take a choice into the address, and the terms with the axes it swaps', fakeAsync(() => {
    open({ x: 'unit.b', y: 'unit.a', yTerms: '1' });

    find('diagram-swap')[0].click();

    expect(navigate).toHaveBeenCalledWith([], expect.objectContaining({
      queryParams: {
        x: 'unit.a', y: 'unit.b', xTerms: 1, yTerms: null
      },
      queryParamsHandling: 'merge',
      replaceUrl: true
    }));
  }));

  it.each([
    [{ type: 'points' }, 'points'],
    [{ type: 'bars' }, 'bars'],
    [{ type: 'pie' }, 'bubbles'],
    [{ type: 'unknown' }, 'bubbles'],
    [{ y: 'none' }, 'pie'],
    [{ y: 'none', type: 'points' }, 'pie'],
    [{ y: 'none', type: 'bars' }, 'bars']
  ])('should draw what the address %j and its fields allow: %s', fakeAsync((query: object, type: string) => {
    open(query as Record<string, string>);

    const drawn = ['bubbles', 'points', 'bars', 'pie']
      .filter(name => !!fixture.nativeElement.querySelector(`studio-lite-diagram-${name}`));
    expect(drawn).toEqual([type]);
  }));

  it('should choose the fields a type needs along with it', fakeAsync(() => {
    const chosen = () => navigate.mock.calls[navigate.mock.calls.length - 1][1].queryParams;
    open();
    fixture.componentInstance.chooseType('pie');
    expect(chosen()).toEqual({
      type: 'pie', x: 'unit.a', y: 'none', yTerms: null
    });

    fixture.componentInstance.chooseType('points');
    expect(chosen()).toEqual({ type: 'points' });

    open({ y: 'none' });
    fixture.componentInstance.chooseType('bars');
    expect(chosen()).toEqual({ type: 'bars' });

    fixture.componentInstance.chooseType('bubbles');
    expect(chosen()).toEqual({ type: 'bubbles', x: 'unit.a', y: null });
  }));

  it('should divide the units by one field in a pie', fakeAsync(() => {
    open({ x: 'unit.b', y: 'none' });

    expect(find('diagram-pie-value').map(value => value.textContent?.replace(/\s+/g, ' ').trim()))
      .toEqual([expect.stringContaining('nein'), expect.stringContaining('metadata-diagram.no-value')]);
    expect((find('diagram-swap')[0] as HTMLButtonElement).disabled).toBe(true);
  }));

  it('should say what the percentages of a pie refer to where a unit has several values', fakeAsync(() => {
    const term = (id: string) => ({ id, label: de(id) });
    metadataService.unitProfileColumns = [{ entries: [{ id: 'v', label: de('V'), type: 'VOCABULARY' }] }];
    metadataService.createMetadataReport.mockReturnValue(of([{
      id: 1,
      key: 'U1',
      metadata: { profiles: [{ order: 0, entries: [{ id: 'v', label: [], value: [term('one'), term('two')] }] }] }
    }]));
    open({ x: 'unit.v', y: 'none' });

    expect(fixture.componentInstance.diagram()?.several)
      .toEqual({ key: 'metadata-diagram.several-in-pie', params: { count: 1, total: 2 } });
  }));

  it('should list the units behind a bubble', fakeAsync(() => {
    open();

    find('diagram-bubble')[0].click();

    expect(dialog.open.mock.calls[0][0]).toBe(WorkspaceUnitListComponent);
    expect(dialog.open.mock.calls[0][1].data)
      .toEqual({ title: 'ja, nein: 1', units: [{ id: 1, key: 'U1', name: 'Eins' }] });
  }));

  const loadListAnew = (ids = [1, 2]) => {
    units.set({ '': ids.map(id => ({ id, key: `U${id}` } as UnitInListDto)) });
    fixture.detectChanges();
  };

  // a colleague may have changed the metadata of a unit meanwhile
  it('should take over the metadata as they are now when the unit list is loaded anew with the same units', fakeAsync(
    () => {
      open();
      metadataService.createMetadataReport.mockReturnValue(of((report as UnitMetadataReportDto[]).slice(1)));

      loadListAnew();
      expect(bubbles()).toHaveLength(2);
      tick();

      expect(bubbles()).toEqual(['ja, metadata-diagram.no-value: 1']);
      expect(metadataService.createMetadataReport.mock.calls).toEqual([[[1, 2]], [[1, 2]]]);
    }
  ));

  it.each([
    ['keep the diagram of the same units', [1, 2], 'loaded'],
    ['not keep the diagram of other units', [2, 3], 'failed']
  ])('should %s where its metadata cannot be loaded anew', fakeAsync((_: string, ids: number[], state: string) => {
    open();
    metadataService.createMetadataReport.mockReturnValue(of(false));

    loadListAnew(ids);
    tick();

    expect(fixture.componentInstance.state()).toBe(state);
    expect(bubbles()).toHaveLength(state === 'loaded' ? 2 : 0);
  }));

  it('should say why there is no diagram', fakeAsync(() => {
    metadataService.unitProfileColumns = [];
    metadataService.itemProfileColumns = {};
    open();
    expect(find('diagram-nothing')[0].textContent).toContain('metadata-diagram.no-fields');

    metadataService.itemProfileColumns = { entries: [yesNo('c')] };
    metadataService.createMetadataReport.mockReturnValue(of([]));
    open();
    expect(find('diagram-nothing')[0].textContent).toContain('metadata-diagram.no-items');
  }));

  it('should say that the metadata could not be loaded', fakeAsync(() => {
    metadataService.createMetadataReport.mockReturnValue(of(false));
    open();

    expect(fixture.nativeElement.textContent).toContain('metadata-diagram.not-loaded');
    expect(find('diagram-bubble')).toEqual([]);
  }));

  it.each([
    ['the same units', [1, 2]],
    ['other units', [1, 2, 3]]
  ])('should try again after a failure when the unit list is loaded anew with %s, and ask once', fakeAsync((
    _: string, ids: number[]
  ) => {
    metadataService.createMetadataReport.mockReturnValueOnce(of(false));
    open();

    loadListAnew(ids);
    expect(fixture.componentInstance.state()).toBe('loading');
    tick();

    expect(find('diagram-bubble').length).toBeGreaterThan(0);
    expect(metadataService.createMetadataReport.mock.calls).toEqual([[[1, 2]], [ids]]);
  }));

  // it would have been loading for good
  it('should say so as well where the units could not be loaded, until they are', fakeAsync(() => {
    unitListLoaded.set(false);
    unitListFailed.set(true);
    open();
    expect(fixture.nativeElement.textContent).toContain('metadata-diagram.not-loaded');

    unitListFailed.set(false);
    unitListLoaded.set(true);
    fixture.detectChanges();
    tick();

    expect(find('diagram-bubble').length).toBeGreaterThan(0);
    expect(metadataService.createMetadataReport).toHaveBeenCalledTimes(1);
  }));

  it('should name a profile that could not be loaded until it is, with the unit list loaded anew', fakeAsync(() => {
    metadataService.loadProfileColumns.mockResolvedValue(['item-profile']);
    open();

    expect(find('diagram-profile-not-loaded')).toHaveLength(1);

    metadataService.loadProfileColumns.mockResolvedValue([]);
    loadListAnew();
    tick();

    expect(find('diagram-profile-not-loaded')).toEqual([]);
  }));
});
