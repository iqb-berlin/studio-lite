import { Component, ElementRef, Input } from '@angular/core';
import { SplitterService } from '../../services/splitter.service';

@Component({
  selector: 'studio-lite-splitter-pane',
  templateUrl: './splitter-pane.component.html',
  styleUrls: ['./splitter-pane.component.scss'],
  standalone: true
})
export class SplitterPaneComponent {
  size: number = 0;
  index: number = 0;
  isLast: boolean = false;
  @Input() initialSize: number | 'auto' = 'auto';
  @Input() minSize: number = 0;
  @Input() maxSize!: number;

  constructor(public elementRef: ElementRef, private splitterService: SplitterService) {
  }

  init(index: number, isLast: boolean): void {
    this.index = index;
    this.isLast = isLast;
    this.elementRef.nativeElement.style.order = index;
    this.initSize();
  }

  private initSize(): void {
    const targetSize = this.getTargetSize();
    if (targetSize > 0 || this.isLast) {
      this.size = this.applyConstraints(targetSize);
      this.setStyle(this.size);
    } else {
      this.size = 0;
      this.shareFreeSpace();
    }
  }

  private getTargetSize(): number {
    const storedSize = this.splitterService.panelSizes[this.index];
    if (storedSize && !this.isLast) return storedSize;
    return this.initialSize === 'auto' ? 0 : this.initialSize;
  }

  private applyConstraints(targetSize: number): number {
    let constrainedSize = Math.max(targetSize, this.minSize);
    if (this.maxSize) {
      constrainedSize = Math.min(constrainedSize, this.maxSize);
    }
    return constrainedSize;
  }

  setStyle(paneSize: number): void {
    if (this.isLast) {
      this.shareFreeSpace();
      return;
    }
    this.elementRef.nativeElement.style.flexShrink = 0;
    this.elementRef.nativeElement.style.flexGrow = 0;
    this.elementRef.nativeElement.style.flexBasis = `${paneSize}px`;
  }

  /**
   * A pane without a width of its own -- the last one, or one sized 'auto' that has not been dragged -- takes an
   * equal part of the space the others leave, whatever it shows. Sized by its content, it would widen as soon as
   * more of the content loads, and the panes beside it would jump: a pane pinned beside a unit did so after every
   * unit opened, and the tab bars in both, measured anew, crashed Chrome's renderer.
   */
  private shareFreeSpace(): void {
    this.elementRef.nativeElement.style.flexShrink = 1;
    this.elementRef.nativeElement.style.flexGrow = 1;
    this.elementRef.nativeElement.style.flexBasis = '0px';
  }
}
