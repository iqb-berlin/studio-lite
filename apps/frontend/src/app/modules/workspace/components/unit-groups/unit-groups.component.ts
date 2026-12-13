import {
  Component, Input
} from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { TranslateModule } from '@ngx-translate/core';
import { MatIcon } from '@angular/material/icon';
import { MatIconButton } from '@angular/material/button';
import { UpdateUnitsButtonComponent } from '../update-units-button/update-units-button.component';

@Component({
  selector: 'studio-lite-unit-groups',
  templateUrl: './unit-groups.component.html',
  styleUrls: ['./unit-groups.component.scss'],
  imports: [MatIconButton, MatIcon, TranslateModule, UpdateUnitsButtonComponent]
})
export class UnitGroupsComponent {
  @Input() expandedGroups !: number;
  @Input() numberOfGroups !: number;
  @Input() groupsInfo !: string;
  expandAll = new BehaviorSubject<boolean>(true);
}
