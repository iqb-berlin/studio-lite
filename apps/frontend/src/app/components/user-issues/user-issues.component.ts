import {
  afterNextRender, Component, ElementRef, inject, Input
} from '@angular/core';
import { PRIMARY_OUTLET, Router, RouterLink } from '@angular/router';
import { UserIssue } from '../../models/user-issue.interface';
import { isInView } from '../../utils/in-view.utils';

@Component({
  selector: 'studio-lite-user-issues',
  templateUrl: './user-issues.component.html',
  styleUrls: ['./user-issues.component.scss'],
  imports: [RouterLink]
})
export class UserIssuesComponent {
  @Input() issues!: UserIssue[];

  private router = inject(Router);
  private elementRef = inject(ElementRef<HTMLElement>);

  constructor() {
    // Back on the start page from a workspace, the list stands at that workspace rather than at the first
    // group. The page left is the navigation before this one, whether this one has ended yet or not.
    const navigation = this.router.currentNavigation() ?? this.router.lastSuccessfulNavigation();
    const segments = navigation?.previousNavigation?.finalUrl?.root.children[PRIMARY_OUTLET]?.segments ?? [];
    const leftLink = `/${segments.slice(0, 2).map(segment => segment.path).join('/')}`;
    afterNextRender(() => {
      const index = (this.issues ?? []).findIndex(issue => issue.link === leftLink);
      if (index < 0) return;
      const link = this.elementRef.nativeElement.querySelectorAll('a.issue-item')[index];
      // one in view already stays where it is: the page does not move for nothing
      if (link && !isInView(link)) link.scrollIntoView({ block: 'center' });
    });
  }
}
