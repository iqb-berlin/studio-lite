const SCROLLING = ['auto', 'scroll'];
const CLIPPING = [...SCROLLING, 'hidden', 'clip'];

// the element and those around it whose overflow is one of these, the innermost first. Not the body
// and what is around it: their overflow is the window's, and the studio's body is no higher than
// its header, with the page placed absolutely below it.
function ancestors(element: Element | null, overflow: string[]): Element[] {
  if (!element || element === element.ownerDocument.body) return [];
  const rest = ancestors(element.parentElement, overflow);
  return overflow.includes(getComputedStyle(element).overflowY) ? [element, ...rest] : rest;
}

/**
 * Whether an element can be seen from top to bottom: inside the window and inside every container
 * around it that scrolls or clips. One that is already in view need not be scrolled to.
 */
export function isInView(element: Element): boolean {
  const box = element.getBoundingClientRect();
  const windowHeight = element.ownerDocument.defaultView?.innerHeight ?? 0;
  return box.top >= 0 && box.bottom <= windowHeight &&
    ancestors(element.parentElement, CLIPPING).every(ancestor => {
      const frame = ancestor.getBoundingClientRect();
      return box.top >= frame.top && box.bottom <= frame.bottom;
    });
}

/**
 * Scrolls the innermost container around an element that scrolls so that the element stands in its
 * middle, and nothing further out: the page around the list stays where it is, with what stands above
 * the list. One that only clips, such as a box with rounded corners, is passed over: its content
 * would be pushed out of it. Without a scrolling container, the window scrolls.
 *
 * Only that one container moves. Where it lies outside the window or an outer container itself, the
 * element stays out of view, and isInView still says so; the start page's list stands fixed below
 * its header and is always in view.
 */
export function scrollToMiddle(element: Element): void {
  const [container] = ancestors(element.parentElement, SCROLLING);
  if (!container) {
    element.scrollIntoView({ block: 'center' });
    return;
  }
  const box = element.getBoundingClientRect();
  // the part of the container its content shows in: within its border, above a horizontal scrollbar
  const top = container.getBoundingClientRect().top + container.clientTop;
  container.scrollTop += (box.top + box.height / 2) - (top + container.clientHeight / 2);
}
