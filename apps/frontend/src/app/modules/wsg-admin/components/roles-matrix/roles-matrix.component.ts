import { Component } from '@angular/core';

import { MatIcon } from '@angular/material/icon';
import { TranslateModule } from '@ngx-translate/core';
import { MatTooltip } from '@angular/material/tooltip';
import { MatButton } from '@angular/material/button';
import {
  MatDialogActions, MatDialogClose, MatDialogContent, MatDialogTitle
} from '@angular/material/dialog';
import {
  MatCellDef,
  MatHeaderCellDef,
  MatHeaderRowDef,
  MatRowDef,
  MatTable,
  MatTableModule
} from '@angular/material/table';
import { AccessLevel } from '@studio-lite/shared-code';
import { ACCESS_LEVEL_ICONS, ACCESS_LEVELS } from '../../models/access-levels';

/**
 * A functionality, and the lowest of the offered levels that may use it: every level above may too.
 * Not necessarily the lowest step of the ladder -- the API lets `Maintainer`, which no panel offers,
 * manage reviews and unit groups as well.
 */
interface RoleAccess {
  functionality: string;
  minLevel: AccessLevel;
}

@Component({
  selector: 'studio-lite-roles-matrix',

  imports: [
    MatIcon, TranslateModule, MatTooltip, MatButton, MatDialogActions, MatDialogClose, MatDialogTitle, MatDialogContent,
    MatTable, MatTableModule, MatHeaderCellDef, MatCellDef, MatHeaderRowDef, MatRowDef
  ],
  templateUrl: './roles-matrix.component.html',
  styleUrl: './roles-matrix.component.scss'
})

export class RolesMatrixComponent {
  readonly accessLevels = ACCESS_LEVELS;
  readonly accessLevelIcons = ACCESS_LEVEL_ICONS;

  readonly dataSource: RoleAccess[] = [
    { functionality: 'unit-create', minLevel: AccessLevel.Developer },
    { functionality: 'unit-edit', minLevel: AccessLevel.Developer },
    { functionality: 'rich-note-edit', minLevel: AccessLevel.Developer },
    { functionality: 'unit-copy', minLevel: AccessLevel.Commenter },
    { functionality: 'unit-move', minLevel: AccessLevel.Super },
    { functionality: 'unit-delete', minLevel: AccessLevel.Super },
    { functionality: 'unit-export', minLevel: AccessLevel.Commenter },
    { functionality: 'unit-import', minLevel: AccessLevel.Super },
    { functionality: 'unit-copy-from', minLevel: AccessLevel.Super },
    { functionality: 'unit-submit', minLevel: AccessLevel.Commenter },
    { functionality: 'unit-return', minLevel: AccessLevel.Commenter },
    { functionality: 'review-create', minLevel: AccessLevel.Super },
    { functionality: 'review-delete', minLevel: AccessLevel.Super },
    { functionality: 'manage-unit-group', minLevel: AccessLevel.Super },
    { functionality: 'comment', minLevel: AccessLevel.Commenter },
    { functionality: 'reports-create', minLevel: AccessLevel.Commenter },
    { functionality: 'print-create', minLevel: AccessLevel.Commenter }
  ];

  readonly displayedColumns: string[] = ['functionality', ...ACCESS_LEVELS.map(level => `level-${level}`)];
}
