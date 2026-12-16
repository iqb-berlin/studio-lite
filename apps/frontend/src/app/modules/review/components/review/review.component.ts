import { Component, inject, OnInit } from '@angular/core';
import { ActivatedRoute, RouterOutlet } from '@angular/router';
import { ReviewService } from '../../services/review.service';
import { AppService } from '../../../../services/app.service';
import { LanguageService } from '../../../../services/language.service';
import { AddCommentButtonComponent } from '../add-comment-button/add-comment-button.component';
import { UnitNavComponent } from '../unit-nav/unit-nav.component';

@Component({
  selector: 'studio-lite-review',
  templateUrl: './review.component.html',
  styleUrls: ['./review.component.scss'],
  imports: [UnitNavComponent, AddCommentButtonComponent, RouterOutlet]
})
export class ReviewComponent implements OnInit {
  /**
   * The app's header shows at its right edge the help button (#2524) and, with more than one language, the language
   * menu (#2256). The review's header lies over it and leaves them room.
   */
  readonly besideLanguageMenu = inject(LanguageService).languages.length > 1;

  constructor(
    public appService: AppService,
    private route: ActivatedRoute,
    public reviewService: ReviewService
  ) {}

  ngOnInit(): void {
    setTimeout(() => {
      // eslint-disable-next-line @typescript-eslint/dot-notation
      const newReviewId = parseInt(this.route.snapshot.params['review'], 10);
      if (this.reviewService.reviewId !== newReviewId && newReviewId > 0) {
        this.reviewService.reviewId = newReviewId;
        this.reviewService.units = [];
      }
    });
  }
}
