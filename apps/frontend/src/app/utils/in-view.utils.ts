const CLIPPING = ['auto', 'scroll', 'hidden', 'clip'];

// the element and those around it that clip what overflows them, the innermost first. Not the body
// and what is around it: their overflow is the window's, and the studio's body is no higher than
// its header, with the page placed absolutely below it.
function clippingAncestors(element: Element | null): Element[] {
  if (!element || element === element.ownerDocument.body) return [];
  const rest = clippingAncestors(element.parentElement);
  return CLIPPING.includes(getComputedStyle(element).overflowY) ? [element, ...rest] : rest;
}

/**
 * Whether an element can be seen from top to bottom: inside the window and inside every container
 * around it that scrolls or clips. One that is already in view need not be scrolled to.
 */
export function isInView(element: Element): boolean {
  const box = element.getBoundingClientRect();
  const windowHeight = element.ownerDocument.defaultView?.innerHeight ?? 0;
  return box.top >= 0 && box.bottom <= windowHeight &&
    clippingAncestors(element.parentElement).every(ancestor => {
      const frame = ancestor.getBoundingClientRect();
      return box.top >= frame.top && box.bottom <= frame.bottom;
    });
}
