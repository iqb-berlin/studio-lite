import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TranslateService } from '@ngx-translate/core';
import { AnyExtension, Editor } from '@tiptap/core';
import { RichTextEditorDirective } from './rich-text-editor.directive';
import { IMAGE_MAX_BYTES } from '../utils/image-insert.utils';

class TestRichTextEditorDirective extends RichTextEditorDirective {
  extensions(): AnyExtension[] {
    return this.getExtensions();
  }
}

const mockEditor = {
  commands: {
    focus: jest.fn().mockReturnThis(),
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
} as unknown as Editor;

jest.mock('@tiptap/core', () => {
  const actual = jest.requireActual('@tiptap/core');
  return {
    ...actual,
    Editor: jest.fn().mockImplementation(() => mockEditor)
  };
});

describe('RichTextEditorDirective', () => {
  let directive: TestRichTextEditorDirective;

  const snackBar = { open: jest.fn() };

  beforeEach(() => {
    jest.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        { provide: MatSnackBar, useValue: snackBar },
        { provide: TranslateService, useValue: { instant: (key: string) => key } }
      ]
    });
    directive = TestBed.runInInjectionContext(() => new TestRichTextEditorDirective());
  });

  // A picked image went into the text however large it was (#2537)
  it('should leave out an image that stays too large, and say so', async () => {
    const large = new File([new Uint8Array(IMAGE_MAX_BYTES + 1)], 'large.gif', { type: 'image/gif' });
    const pick = jest.spyOn(HTMLInputElement.prototype, 'click')
      .mockImplementation(function pickImage(this: HTMLInputElement) {
        Object.defineProperty(this, 'files', { value: [large] });
        this.dispatchEvent(new Event('change'));
      });
    directive.ngOnInit();
    try {
      await directive.addImage();

      expect(snackBar.open).toHaveBeenCalledWith('comment-editor.image-too-large', 'error', { duration: 5000 });
      expect(mockEditor.commands.setImage).not.toHaveBeenCalled();
    } finally {
      pick.mockRestore();
    }
  });

  it('should register StarterKit before the formatting every editor shares', () => {
    directive.placeholder = 'Kommentar';

    const extensions = directive.extensions();

    expect(extensions.map(extension => extension.name)).toEqual([
      'starterKit', 'superscript', 'subscript', 'textStyle', 'color', 'image', 'placeholder', 'highlight'
    ]);
    expect(extensions[6].options).toEqual(expect.objectContaining({ placeholder: 'Kommentar' }));
  });

  it('should update color button styles', () => {
    directive.selectedFontColor = '#ff0000';
    directive.selectedHighlightColor = '#00ff00';
    (directive as unknown as { updateColorButtonStyles: () => void }).updateColorButtonStyles();
    expect(directive.fontColorButtonStyle).toContain('#ff0000');
    expect(directive.highlightColorButtonStyle).toContain('#00ff00');
  });

  it('should call destroy on editor in ngOnDestroy', () => {
    directive.ngOnInit();
    directive.ngOnDestroy();
    expect(mockEditor.destroy).toHaveBeenCalled();
  });
});
