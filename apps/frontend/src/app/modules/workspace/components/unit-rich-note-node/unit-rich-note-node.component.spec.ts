import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslateModule } from '@ngx-translate/core';
import { UnitRichNoteNodeComponent } from './unit-rich-note-node.component';

describe('UnitRichNoteNodeComponent', () => {
  let component: UnitRichNoteNodeComponent;
  let fixture: ComponentFixture<UnitRichNoteNodeComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        UnitRichNoteNodeComponent,
        TranslateModule.forRoot()
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(UnitRichNoteNodeComponent);
    component = fixture.componentInstance;
    component.node = {
      tagId: 'test',
      label: [{ lang: 'de', value: 'Test' }],
      notes: [],
      children: []
    };
    fixture.detectChanges();
  });

  // #2359
  it.each([
    ['show', 'unassigned', 1],
    ['not show', 'test', 0]
  ])('should %s the former tag of a note under the tag %s', (_, tagId, shown) => {
    component.node = {
      tagId,
      label: [{ lang: 'de', value: 'Test' }],
      notes: [{
        id: 1,
        unitId: 1,
        tagId: 'elsewhere',
        tagLabel: 'Hinweis',
        content: '<p>Notiz</p>',
        createdAt: new Date(),
        changedAt: new Date()
      }],
      children: []
    };
    fixture.detectChanges();

    const formerTags = fixture.nativeElement.querySelectorAll('[data-cy="rich-note-former-tag"]');
    expect(formerTags.length).toBe(shown);
  });
});
