// eslint-disable-next-line max-classes-per-file
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslateModule } from '@ngx-translate/core';
import { By } from '@angular/platform-browser';
import {
  Component, Input, Pipe, PipeTransform
} from '@angular/core';
import { TiptapEditorDirective } from 'ngx-tiptap';
import { UnitItemDto } from '@studio-lite-lib/api-dto';
import { CommentEditorComponent } from './comment-editor.component';

const mockEditor = {
  commands: {
    focus: jest.fn().mockReturnThis(),
    clearContent: jest.fn().mockReturnThis(),
    setImage: jest.fn().mockReturnThis(),
    toggleStrike: jest.fn().mockReturnThis()
  },
  chain: jest.fn().mockReturnValue({
    toggleBold: jest.fn().mockReturnThis(),
    toggleItalic: jest.fn().mockReturnThis(),
    toggleUnderline: jest.fn().mockReturnThis(),
    toggleSuperscript: jest.fn().mockReturnThis(),
    toggleSubscript: jest.fn().mockReturnThis(),
    toggleBulletList: jest.fn().mockReturnThis(),
    setColor: jest.fn().mockReturnThis(),
    toggleHighlight: jest.fn().mockReturnThis(),
    focus: jest.fn().mockReturnThis(),
    run: jest.fn().mockReturnThis()
  }),
  on: jest.fn(),
  getHTML: jest.fn().mockReturnValue('<p>test</p>'),
  isActive: jest.fn().mockReturnValue(false),
  setOptions: jest.fn().mockReturnThis(),
  options: {
    element: document.createElement('div')
  },
  destroy: jest.fn()
};

jest.mock('@tiptap/core', () => {
  const actual = jest.requireActual('@tiptap/core');
  return {
    ...actual,
    Editor: jest.fn().mockImplementation(() => mockEditor)
  };
});
@Component({
  selector: 'studio-lite-wrapped-icon',
  template: '',
  standalone: true
})
class MockWrappedIconComponent {
  @Input() icon!: string;
}

@Component({
  selector: 'studio-lite-item-selection',
  template: '',
  standalone: true
})
class MockItemSelectionComponent {
  @Input() selectedItems: string[] = [];
  @Input() unitItems: UnitItemDto[] = [];
  @Input() label: string = '';
  @Input() disabled: boolean = false;
}

describe('CommentEditorComponent', () => {
  let component: CommentEditorComponent;
  let fixture: ComponentFixture<CommentEditorComponent>;

  class ClipboardDataMock {
    getData: jest.Mock<string, [string]>;
    setData: jest.Mock<void, [string, string]>;

    constructor() {
      this.getData = jest.fn();
      this.setData = jest.fn();
    }
  }

  class ClipboardEventMock extends Event {
    clipboardData: ClipboardDataMock;

    constructor(type: string, options?: EventInit) {
      super(type, options);
      this.clipboardData = new ClipboardDataMock();
    }
  }

  class DataTransferMock {
    data: { [key: string]: string };

    constructor() {
      this.data = {};
    }

    setData(format: string, data: string): void {
      this.data[format] = data;
    }

    getData(format: string): string {
      return this.data[format] || '';
    }
  }

  class DragEventMock extends Event {
    dataTransfer: DataTransferMock;

    constructor(type: string, options?: EventInit) {
      super(type, options);
      this.dataTransfer = new DataTransferMock();
    }
  }

  @Pipe({
    name: 'isCommentCommittable',
    standalone: true
  })
  class MockIsCommentCommittablePipe implements PipeTransform {
    // eslint-disable-next-line class-methods-use-this
    transform(editorHTML: string): boolean {
      return !!editorHTML && editorHTML !== '<p></p>';
    }
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        TranslateModule.forRoot(),
        TiptapEditorDirective,
        CommentEditorComponent,
        MockIsCommentCommittablePipe,
        MockWrappedIconComponent,
        MockItemSelectionComponent
      ]
    }).compileComponents();

    Object.defineProperty(window, 'ClipboardEvent', {
      writable: true,
      value: ClipboardEventMock
    });
    Object.defineProperty(window, 'DragEvent', {
      writable: true,
      value: DragEventMock
    });

    fixture = TestBed.createComponent(CommentEditorComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('autoFocus (#1785)', () => {
    // The fixture has already been through ngAfterViewInit once
    beforeEach(() => {
      jest.clearAllMocks();
    });

    it('should take the focus on appearing by default, and follow the text', () => {
      component.ngAfterViewInit();

      expect(mockEditor.commands.focus).toHaveBeenCalled();
      expect(mockEditor.on).toHaveBeenCalledWith('update', expect.any(Function));
    });

    it('should leave the focus where it is when switched off, and still follow the text', () => {
      component.autoFocus = false;

      component.ngAfterViewInit();

      expect(mockEditor.commands.focus).not.toHaveBeenCalled();
      expect(mockEditor.on).toHaveBeenCalledWith('update', expect.any(Function));
    });
  });

  describe('submitDisabled (#1797)', () => {
    const getSubmitButton = (): HTMLButtonElement => fixture.nativeElement.querySelector('.submit-button');

    beforeEach(() => {
      component.editorHTML = '<p>test</p>';
    });

    it('should let a written comment be sent by default', () => {
      fixture.detectChanges();

      expect(getSubmitButton().disabled).toBe(false);
    });

    it('should keep a written comment from being sent when switched on', () => {
      fixture.componentRef.setInput('submitDisabled', true);
      fixture.detectChanges();

      expect(getSubmitButton().disabled).toBe(true);
    });

    it('should keep the written comment when switched on and off again', () => {
      fixture.componentRef.setInput('submitDisabled', true);
      fixture.detectChanges();
      fixture.componentRef.setInput('submitDisabled', false);
      fixture.detectChanges();

      expect(getSubmitButton().disabled).toBe(false);
      expect(component.editorHTML).toBe('<p>test</p>');
      expect(mockEditor.commands.clearContent).not.toHaveBeenCalled();
    });
  });

  // #2387: while another session edits the unit, the server refuses to change the items of a comment
  it('should keep the items from being chosen, and say why, while they are kept as they are', () => {
    fixture.componentRef.setInput('itemsDisabled', true);
    fixture.detectChanges();

    const itemSelection = fixture.debugElement.query(By.css('studio-lite-item-selection')).componentInstance;
    expect(itemSelection.disabled).toBe(true);
    expect(itemSelection.label).toBe('comment-editor.items-locked');
  });

  it('should emit handleSubmit and clear content onSubmit if content is not empty', () => {
    const submitSpy = jest.spyOn(component.handleSubmit, 'emit');
    mockEditor.getHTML.mockReturnValue('<p>content</p>');
    component.selectedItems = ['item1'];

    component.onSubmit();

    expect(submitSpy).toHaveBeenCalledWith({ text: '<p>content</p>', items: ['item1'] });
    expect(mockEditor.commands.clearContent).toHaveBeenCalledWith(true);
    expect(mockEditor.commands.focus).toHaveBeenCalled();
    expect(component.selectedItems).toEqual([]);
  });

  it('should emit handleCancel if onSubmit is called with empty content', () => {
    const cancelSpy = jest.spyOn(component.handleCancel, 'emit');
    mockEditor.getHTML.mockReturnValue('<p></p>');

    component.onSubmit();

    expect(cancelSpy).toHaveBeenCalled();
    expect(mockEditor.commands.clearContent).toHaveBeenCalledWith(true);
  });

  it('should update editorHTML onSelectedItemChange if content is not empty', () => {
    mockEditor.getHTML.mockReturnValue('<p>some content</p>');
    component.onSelectedItemChange();
    expect(component.editorHTML).toBe('<p>some content</p>');
  });

  it('should not update editorHTML onSelectedItemChange if content is empty', () => {
    mockEditor.getHTML.mockReturnValue('<p></p>');
    component.editorHTML = 'initial';
    component.onSelectedItemChange();
    expect(component.editorHTML).toBe('initial');
  });
});
