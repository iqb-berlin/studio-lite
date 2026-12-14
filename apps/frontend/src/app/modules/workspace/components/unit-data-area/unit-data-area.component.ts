import {
  Component, EventEmitter, Input, Output
} from '@angular/core';
import { MatTabNav, MatTabLink, MatTabNavPanel } from '@angular/material/tabs';
import {
  ActivatedRoute, Router, RouterLinkActive, RouterLink, RouterOutlet
} from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { MatIcon } from '@angular/material/icon';
import { MatIconAnchor } from '@angular/material/button';
import { AsyncPipe } from '@angular/common';
import { NamedRouterLinkPipe } from '../../pipes/named-router-link.pipe';
import { WorkspaceService } from '../../services/workspace.service';

/**
 * A tab bar over a router outlet. Beside the unit list it shows the tabs of the unit open, or those of the
 * workspace while no unit is; the second one holds the tab pinned beside the unit's.
 */
@Component({
  selector: 'studio-lite-unit-data-area',
  templateUrl: './unit-data-area.component.html',
  styleUrls: ['./unit-data-area.component.scss'],

  imports: [
    MatTabNav, MatTabLink, RouterLinkActive, RouterLink, MatIconAnchor, MatIcon, MatTabNavPanel, RouterOutlet,
    AsyncPipe, TranslateModule, NamedRouterLinkPipe
  ]
})
export class UnitDataAreaComponent {
  @Input() disabledRouterLink!: string;
  @Input() navTabs!: { name: string; duplicable: boolean }[];
  @Input() routingOutlet: string = 'primary'; // angular default
  @Input() secondaryRoutingOutlet!: string;
  @Input() pinIcon!: string;
  /** The route the tabs lead from: the unit's for its tabs, the workspace's for its own. */
  @Input() linkBase: ActivatedRoute | undefined;
  /** Tabs of a unit, which have nothing to show while none is open; the workspace's always have. */
  @Input() unitTabs = true;
  /**
   * The name of the tab chosen. Its place among the tabs shown would point at another one in the list of all
   * tabs, which the next unit opens with, once a tab before it is hidden (#2518).
   */
  @Output() selectedTabChange: EventEmitter<string> = new EventEmitter<string>();

  constructor(public workspaceService: WorkspaceService,
              private router: Router,
              public route: ActivatedRoute) { }

  onActiveRouterLinkChange(isActive: boolean, tab: string): void {
    if (isActive) {
      setTimeout(() => this.selectedTabChange.emit(tab));
    }
  }

  togglePinnedTab(link: string[] | null): void {
    this.router
      .navigate(
        [{ outlets: { [this.secondaryRoutingOutlet]: link } }],
        { relativeTo: this.linkBase ?? this.route }
      );
  }
}
