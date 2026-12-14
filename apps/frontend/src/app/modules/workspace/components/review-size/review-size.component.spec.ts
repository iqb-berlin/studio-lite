import {
  ComponentFixture, fakeAsync, TestBed, tick
} from '@angular/core/testing';
import { signal, WritableSignal } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { of } from 'rxjs';
import { UnitInListDto, UnitOverviewDto } from '@studio-lite-lib/api-dto';
import { ReviewSizeComponent } from './review-size.component';
import { WorkspaceBackendService } from '../../services/workspace-backend.service';
import { WorkspaceService } from '../../services/workspace.service';
import { ModuleService } from '../../../../services/module.service';
import { VeronaModuleClass } from '../../../../models/verona-module.class';

const overview = (id: number, definitionSize: number | null): UnitOverviewDto => ({
  id,
  editor: '',
  player: 'iqb-player-aspect@2.10',
  schemer: '',
  codingNeeded: false,
  definitionSize,
  dependenciesToPlay: id === 1 ? [{ id: 'GeoGebra.itcr.zip', type: 'FILE_TO_UNPACK' }] : []
});

const player = new VeronaModuleClass({
  key: 'iqb-player-aspect@2.10',
  sortKey: 'iqb-player-aspect@2.10',
  fileSize: 4096,
  metadata: { id: 'iqb-player-aspect', name: 'Aspect', version: '2.10' } as VeronaModuleClass['metadata']
});

describe('ReviewSizeComponent', () => {
  let fixture: ComponentFixture<ReviewSizeComponent>;
  let backend: { getUnitOverview: jest.Mock; getResourcePackageSizes: jest.Mock };
  let moduleService: {
    players: Record<string, VeronaModuleClass>;
    widgets: Record<string, VeronaModuleClass>;
    listLoaded: WritableSignal<boolean>;
    listVersion: WritableSignal<number>;
    loadList: jest.Mock;
    loadWidgets: jest.Mock;
  };

  const texts = (selector: string): string[] => {
    fixture.detectChanges();
    return Array.from<HTMLElement>(fixture.nativeElement.querySelectorAll(selector))
      .map(element => element.textContent?.replace(/\s+/g, ' ').trim() ?? '');
  };

  beforeEach(async () => {
    backend = {
      getUnitOverview: jest.fn().mockReturnValue(of([overview(1, 1024), overview(2, 2048)])),
      getResourcePackageSizes: jest.fn().mockReturnValue(of([
        { packageName: 'GeoGebra', name: 'GeoGebra-5.3', size: 8192 }
      ]))
    };
    moduleService = {
      players: { [player.key]: player },
      widgets: {},
      listLoaded: signal(true),
      listVersion: signal(1),
      loadList: jest.fn(),
      // not async: fakeAsync controls only the promises zone.js patches
      loadWidgets: jest.fn(() => Promise.resolve(true))
    };
    await TestBed.configureTestingModule({
      imports: [ReviewSizeComponent, TranslateModule.forRoot()],
      providers: [
        { provide: WorkspaceBackendService, useValue: backend },
        {
          provide: WorkspaceService,
          useValue: {
            selectedWorkspaceId: 7,
            units: signal<Record<string, UnitInListDto[]>>({
              A: [{ id: 1, key: 'U1' } as UnitInListDto], '': [{ id: 2, key: 'U2' } as UnitInListDto]
            })
          }
        },
        { provide: ModuleService, useValue: moduleService }
      ]
    }).compileComponents();
  });

  // not after the await above: there the zone is lost, and fakeAsync would not see the component's promises
  beforeEach(() => {
    fixture = TestBed.createComponent(ReviewSizeComponent);
  });

  // the units chosen, saved or not, in the order of the review, and what all of them need once
  it('should count the units it is handed, as read anew for the workspace', fakeAsync(() => {
    fixture.componentRef.setInput('unitIds', [2, 1]);
    fixture.detectChanges();
    tick();

    expect(backend.getUnitOverview).toHaveBeenCalledWith(7);
    expect(backend.getResourcePackageSizes).toHaveBeenCalledWith(7);
    expect(texts('[data-cy="review-size-unit"]')).toEqual(['1. U2', '2. U1']);
    expect(texts('[data-cy="review-size-part"]')).toEqual(['Aspect 2.10', 'GeoGebra-5.3']);
    expect(texts('[data-cy="review-size-total"]')).toEqual(['workspace.review-size-total: 15.0 KB']);
  }));

  // counted before, the player passed for not installed for a moment, and so did every player of the review
  it('should count only once the players are read', fakeAsync(() => {
    let listRead: () => void = () => undefined;
    moduleService.listLoaded.set(false);
    moduleService.loadList.mockReturnValue(new Promise<void>(resolve => {
      listRead = resolve;
    }));
    fixture.componentRef.setInput('unitIds', [1]);
    fixture.detectChanges();
    tick();
    expect(fixture.componentInstance.size()).toBeUndefined();

    moduleService.listLoaded.set(true);
    listRead();
    tick();

    expect(texts('[data-cy="review-size-part"]')).toEqual(['Aspect 2.10', 'GeoGebra-5.3']);
  }));

  it('should say so when the units could not be read', fakeAsync(() => {
    backend.getUnitOverview.mockReturnValue(of(null));
    fixture.detectChanges();
    tick();

    expect(texts('[data-cy="review-size-not-read"]')).toEqual(['workspace.review-size-not-read']);
    expect(texts('[data-cy="review-size"]')).toEqual([]);
  }));
});
