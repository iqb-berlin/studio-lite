import { isInView, scrollToMiddle } from './in-view.utils';

// jsdom lays nothing out: each element is given the box it would have
const place = (element: Element, top: number, bottom: number): void => {
  element.getBoundingClientRect = () => ({ top, bottom, height: bottom - top } as DOMRect);
};

describe('isInView', () => {
  let list: HTMLElement;
  let link: HTMLElement;
  const windowHeight = window.innerHeight;

  beforeEach(() => {
    list = document.createElement('div');
    list.style.overflowY = 'auto';
    link = document.createElement('a');
    list.appendChild(link);
    document.body.appendChild(list);
    window.innerHeight = 900;
    place(list, 100, 700);
  });

  afterEach(() => {
    list.remove();
    window.innerHeight = windowHeight;
    document.body.style.overflowY = '';
    delete (document.body as Partial<HTMLElement>).getBoundingClientRect;
  });

  it('should hold for an element inside its scrolling container and the window', () => {
    place(link, 200, 240);

    expect(isInView(link)).toBe(true);
  });

  it('should not hold for an element below the visible part of its container', () => {
    place(link, 690, 730);

    expect(isInView(link)).toBe(false);
  });

  it('should not hold for an element above the visible part of its container', () => {
    place(link, 80, 120);

    expect(isInView(link)).toBe(false);
  });

  it('should not hold for an element below the window', () => {
    place(list, 100, 2000);
    place(link, 1200, 1240);

    expect(isInView(link)).toBe(false);
  });

  // the studio's body clips, but its overflow is the window's, and it is no higher than the header
  it('should leave out the body, whose overflow is the window\'s', () => {
    document.body.style.overflowY = 'hidden';
    place(document.body, 0, 64);
    place(link, 200, 240);

    expect(isInView(link)).toBe(true);
  });

  it('should leave out a container that lets its content overflow', () => {
    list.style.overflowY = 'visible';
    place(link, 750, 790);

    expect(isInView(link)).toBe(true);
  });
});

describe('scrollToMiddle', () => {
  let page: HTMLElement;
  let list: HTMLElement;
  let link: HTMLElement;

  // the heights and scroll positions jsdom does not compute, as a browser would give them
  const measure = (element: HTMLElement, clientTop: number, clientHeight: number): void => {
    Object.defineProperty(element, 'clientTop', { value: clientTop, configurable: true });
    Object.defineProperty(element, 'clientHeight', { value: clientHeight, configurable: true });
    Object.defineProperty(element, 'scrollTop', { value: 0, writable: true, configurable: true });
  };

  beforeEach(() => {
    page = document.createElement('div');
    page.style.overflowY = 'auto';
    list = document.createElement('div');
    list.style.overflowY = 'auto';
    link = document.createElement('a');
    list.appendChild(link);
    page.appendChild(list);
    document.body.appendChild(page);
    measure(page, 0, 800);
    measure(list, 0, 600);
    place(page, 0, 800);
    place(list, 100, 700);
  });

  afterEach(() => page.remove());

  it('should scroll the list so that the element stands in its middle', () => {
    place(link, 1000, 1040);

    scrollToMiddle(link);

    // the middle of the link, 1020, to the middle of the list, 400
    expect(list.scrollTop).toBe(620);
  });

  // the page around the list, with what stands above it, stays where it is
  it('should leave the containers further out as they are', () => {
    place(link, 1000, 1040);

    scrollToMiddle(link);

    expect(page.scrollTop).toBe(0);
  });

  // a box that only clips, for its rounded corners, cannot be scrolled: its content would leave it
  it('should pass over a container that only clips', () => {
    const card = document.createElement('div');
    card.style.overflowY = 'hidden';
    measure(card, 0, 40);
    list.appendChild(card);
    card.appendChild(link);
    place(link, 1000, 1040);

    scrollToMiddle(link);

    expect(card.scrollTop).toBe(0);
    expect(list.scrollTop).toBe(620);
  });

  it('should measure the middle within the border of the list', () => {
    measure(list, 2, 580);
    place(link, 1000, 1040);

    scrollToMiddle(link);

    // inside the border from 102, 580 high: its middle at 392
    expect(list.scrollTop).toBe(628);
  });

  it('should scroll the window when there is no container', () => {
    const loose = document.createElement('a');
    document.body.appendChild(loose);
    const scrollIntoView = jest.fn();
    loose.scrollIntoView = scrollIntoView;

    scrollToMiddle(loose);

    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'center' });
    loose.remove();
  });
});
