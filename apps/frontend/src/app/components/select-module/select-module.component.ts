import {
  Component, EventEmitter, Input, OnDestroy, Output, signal, ViewChild
} from '@angular/core';
import {
  UntypedFormBuilder, UntypedFormGroup, FormsModule, ReactiveFormsModule
} from '@angular/forms';
import { Subscription } from 'rxjs';
import { VeronaModuleFactory } from '@studio-lite/shared-code';
import { TranslateModule } from '@ngx-translate/core';
import { MATERIAL_ANIMATIONS, MatOption } from '@angular/material/core';
import { MatSelect } from '@angular/material/select';
import { MatFormField } from '@angular/material/form-field';

import { VeronaModuleClass } from '../../models/verona-module.class';
import { shortModuleList } from '../../utils/module-versions.utils';

/**
 * The chooser for a Verona module. It offers the stable modules by default, but keeps the one
 * already selected in the list even when it is not stable -- a unit must not silently lose the
 * module it was written with.
 *
 * As a short list it offers of each module only the newest versions, besides those it has to keep (see
 * `shortModuleList`), and below them an entry that shows all versions until the list is closed (#2289).
 */
@Component({
  selector: 'studio-lite-select-module',
  templateUrl: './select-module.component.html',
  styleUrls: ['./select-module.component.scss'],
  imports: [FormsModule, ReactiveFormsModule, MatFormField, MatSelect, MatOption, TranslateModule],
  // The entry that shows all versions closes the list, and it is opened again at once. Without the fade-out
  // the list is detached when it closes, and opened again before anything is painted.
  providers: [{ provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } }]
})
export class SelectModuleComponent implements OnDestroy {
  /** The value of the entry that shows all versions; it cannot be a module's key, which holds an `@` */
  readonly showAllVersions = 'show-all-versions';

  private allModules: VeronaModuleClass[] = [];
  @Input()
  set modules(value: { [key: string]: VeronaModuleClass }) {
    this.allModules = Object.keys(value).map(m => value[m]);
    this.keepVersionInField();
  }

  private _stableOnly = false;
  @Input()
  get stableOnly(): boolean {
    return this._stableOnly;
  }

  set stableOnly(value: boolean) {
    this._stableOnly = value;
    this.keepVersionInField();
  }

  @Input()
  get value(): string {
    return this.selectedModuleId;
  }

  // the unit properties set the module of the unit only after the list and stableOnly (#2001)
  set value(value: string) {
    this.selectedModuleId = value;
    this.showAllState.set(false);
    this.filterModules();
    this.setData();
  }

  private readonly isShortList = signal(false);
  @Input()
  set shortList(value: boolean) {
    this.isShortList.set(value);
    this.showList();
  }

  // The workspace's default: offered and marked, even where the workspace allows stable modules only. A
  // new default changes what is offered, not the version in the form, which may be chosen and not yet saved:
  // that one stays offered as well.
  private readonly defaultModuleKeyState = signal('');
  readonly defaultModuleKey = this.defaultModuleKeyState.asReadonly();
  @Input()
  set defaultKey(value: string) {
    this.defaultModuleKeyState.set(value || '');
    this.filterModules(this.chosenKey());
    this.hasListEntries = this.listedModules().length > 0;
    this.showList();
  }

  /** The versions offered: all of them, or, as a short list and until all are asked for, the newest. */
  moduleList: VeronaModuleClass[] = [];
  selectedModuleId!: string;
  /** A unit that is only read shows its modules without letting them be changed (#87). */
  @Input()
  set disabled(value: boolean) {
    if (value) {
      this.moduleForm.disable({ emitEvent: false });
    } else {
      this.moduleForm.enable({ emitEvent: false });
    }
  }

  @Input() moduleType = '?';
  @Output() selectionChanged = new EventEmitter();
  hasListEntries = false;
  moduleForm: UntypedFormGroup;
  isValid = false;
  isEmpty = false;
  moduleSubstitute = '';
  private moduleFormDataChangedSubscription: Subscription | undefined;
  /** Every version the list may offer, and the selected module is checked against */
  private readonly listedModules = signal<VeronaModuleClass[]>([]);
  private readonly substituteKey = signal('');
  /** The version the substitute stands in for: the unit's, or the one in the field that is no longer installed */
  private readonly replacedKeyState = signal('');
  readonly replacedKey = this.replacedKeyState.asReadonly();
  /** The version the form holds: the unit's, or the one chosen since */
  private readonly chosenKey = signal('');
  private readonly showAllState = signal(false);
  private readonly hiddenVersionsState = signal(false);
  /** Whether the short list leaves versions out, and so offers to show all */
  readonly hiddenVersions = this.hiddenVersionsState.asReadonly();
  /** Whether the list closes to be opened again with all versions */
  private readonly reopening = signal(false);
  @ViewChild(MatSelect) private select?: MatSelect;

  constructor(
    private fb: UntypedFormBuilder
  ) {
    this.moduleForm = this.fb.group({
      moduleSelector: this.fb.control('')
    });
  }

  /** The versions the list may offer: the stable ones or all, and always the unit's, the default and `alsoKeep` */
  private filterModules(alsoKeep = ''): void {
    this.listedModules.set(this.allModules.filter(m => m.metadata.isStable || !this.stableOnly ||
      [this.selectedModuleId, this.defaultModuleKey(), alsoKeep].includes(m.key)));
  }

  private showList(): void {
    const listed = this.listedModules();
    this.moduleList = this.isShortList() && !this.showAllState() ?
      shortModuleList(listed, [
        this.selectedModuleId, this.chosenKey(), this.substituteKey(), this.defaultModuleKey()
      ].filter(key => !!key)) :
      listed;
    this.hiddenVersionsState.set(this.moduleList.length < listed.length);
  }

  /**
   * A new list, or another choice of stable modules only, changes what is offered, not the version in the field.
   * That one may be chosen and not saved, or saved since: the unit properties set the unit's module only when a
   * unit is opened, and the form went back to it (#2328). Only where the field holds none is the unit's checked again.
   */
  private keepVersionInField(): void {
    this.filterModules(this.chosenKey());
    this.setData(this.chosenKey() || this.selectedModuleId);
  }

  /** Puts `key` into the form, or says why not: no module, none installed, or which one stands in for it */
  private setData(key = this.selectedModuleId): void {
    let newModuleSelectorValue = '';
    if (this.moduleFormDataChangedSubscription) this.moduleFormDataChangedSubscription.unsubscribe();
    this.hasListEntries = this.listedModules().length > 0;
    this.isValid = true;
    this.moduleSubstitute = '';
    this.substituteKey.set('');
    this.replacedKeyState.set('');
    this.isEmpty = !key;
    if (!this.isEmpty) {
      const allKeys = this.listedModules().map(m => m.key);
      const checkModuleId = VeronaModuleFactory.isValid(key, allKeys);
      if (checkModuleId === false) {
        this.isValid = false;
      } else if (checkModuleId === true) {
        newModuleSelectorValue = key;
      } else {
        const moduleSubstituteObjects = this.listedModules().filter(m => m.key === checkModuleId);
        this.substituteKey.set(checkModuleId);
        this.replacedKeyState.set(key);
        this.moduleSubstitute = moduleSubstituteObjects[0].nameAndVersion;
      }
    }
    this.chosenKey.set(newModuleSelectorValue);
    this.showList();
    this.moduleFormDataChangedSubscription = this.moduleForm.valueChanges
      .subscribe(() => this.formValueChanged());
    this.moduleForm.setValue({ moduleSelector: newModuleSelectorValue }, { emitEvent: false });
  }

  /**
   * A version chosen is passed on. The entry that shows all versions is no choice: the version before stays
   * in the form, and the list shows all versions -- opened again once it has closed after the click (not
   * where Tab left the list), or opened at once where an arrow key reached the entry in the closed list.
   */
  private formValueChanged(): void {
    const value = this.moduleForm.get('moduleSelector')?.value;
    if (value === this.showAllVersions) {
      this.showAllState.set(true);
      this.moduleForm.setValue({ moduleSelector: this.chosenKey() }, { emitEvent: false });
      this.showList();
      if (this.select?.panelOpen) {
        this.reopening.set(true);
      } else {
        // after the select has handled the key: opened during that, it closes again with the selection
        Promise.resolve().then(() => this.select?.open());
      }
      return;
    }
    this.chosenKey.set(value);
    // The hints are about the version in the field, and one chosen there is installed. They stood on until the unit
    // was opened again (#2336). substituteKey stays: it keeps the substitute in the short list.
    this.isValid = true;
    this.moduleSubstitute = '';
    this.replacedKeyState.set('');
    this.selectionChanged.emit(value);
    this.isEmpty = false;
  }

  /**
   * Once the list has closed: opened again with all versions, or short again for the next time it opens,
   * with the version chosen since.
   */
  listOpenedChange(open: boolean): void {
    if (open) return;
    if (this.reopening()) {
      this.reopening.set(false);
      // Tab picks the entry marked as well, and the list reports closing before the focus moves on. So it
      // is opened again only in the next frame, still before anything is painted, and only where the
      // select has kept the focus: after Tab it stays closed.
      requestAnimationFrame(() => {
        if (this.select?.focused) {
          this.select.open();
        } else {
          this.resetShowAll();
        }
      });
      return;
    }
    this.resetShowAll();
  }

  private resetShowAll(): void {
    this.showAllState.set(false);
    this.showList();
  }

  ngOnDestroy(): void {
    if (this.moduleFormDataChangedSubscription) this.moduleFormDataChangedSubscription.unsubscribe();
  }
}
