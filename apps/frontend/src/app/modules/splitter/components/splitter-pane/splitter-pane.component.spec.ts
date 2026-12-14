import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SplitterPaneComponent } from './splitter-pane.component';

import { SplitterService } from '../../services/splitter.service';

describe('SplitterPaneComponent', () => {
  let component: SplitterPaneComponent;
  let fixture: ComponentFixture<SplitterPaneComponent>;

  const mockSplitterService = {
    panelSizes: [] as number[],
    update: jest.fn()
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SplitterPaneComponent],
      providers: [
        { provide: SplitterService, useValue: mockSplitterService }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(SplitterPaneComponent);
    component = fixture.componentInstance;
    mockSplitterService.panelSizes = []; // Reset sizes
    fixture.detectChanges();
  });

  describe('initSize', () => {
    it('should use stored size if available and not last pane', () => {
      mockSplitterService.panelSizes[0] = 200;
      component.isLast = false;
      component.index = 0;
      component.initialSize = 100;

      // eslint-disable-next-line @typescript-eslint/dot-notation
      component['initSize']();

      expect(component.size).toBe(200);
      expect(component.elementRef.nativeElement.style.flexBasis).toBe('200px');
    });

    it('should use initialSize if stored size not available', () => {
      component.isLast = false;
      component.index = 0;
      component.initialSize = 150;

      // eslint-disable-next-line @typescript-eslint/dot-notation
      component['initSize']();

      expect(component.size).toBe(150);
      expect(component.elementRef.nativeElement.style.flexBasis).toBe('150px');
    });

    // Sized by its content, a pane widened as soon as more of it loaded, and the panes beside it jumped. It
    // grows into its part, so a flex-basis of 0px does not collapse it.
    const expectShareOfFreeSpace = () => {
      const style = component.elementRef.nativeElement.style;
      expect([style.flexGrow, style.flexShrink, style.flexBasis]).toEqual(['1', '1', '0px']);
    };

    it('should let the last pane share the free space, whatever its content', () => {
      component.isLast = true;
      component.index = 1;

      // eslint-disable-next-line @typescript-eslint/dot-notation
      component['initSize']();

      expectShareOfFreeSpace();
    });

    it('should let a pane with an automatic initial size and no stored size share the free space', () => {
      component.initialSize = 'auto';

      component.init(0, false);

      expectShareOfFreeSpace();
      expect(component.size).toBe(0);
    });

    it('should respect minSize and maxSize', () => {
      component.minSize = 100;
      component.maxSize = 300;
      component.isLast = false;

      // Check min
      component.initialSize = 50;
      // eslint-disable-next-line @typescript-eslint/dot-notation
      component['initSize']();
      expect(component.size).toBe(100);

      // Check max
      component.initialSize = 400;
      // eslint-disable-next-line @typescript-eslint/dot-notation
      component['initSize']();
      expect(component.size).toBe(300);
    });
  });
});
