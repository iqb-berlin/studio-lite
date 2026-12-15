import { Component, Input } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { MatTooltip } from '@angular/material/tooltip';
import { MatIconAnchor } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';

@Component({
  selector: 'studio-lite-start-review-button',
  templateUrl: './start-review-button.component.html',
  styleUrls: ['./start-review-button.component.scss'],
  imports: [MatIconAnchor, MatIcon, MatTooltip, TranslateModule]
})
export class StartReviewButtonComponent {
  @Input() selectedReviewId!: number;
  @Input() unitCount!: number;
  locationOrigin!: string;
  constructor() {
    this.locationOrigin = window.location.origin;
  }
}
