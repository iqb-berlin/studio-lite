import { isInView } from './in-view.utils';

describe('isInView', () => {
  let list: HTMLElement;
  let link: HTMLElement;

  // jsdom lays nothing out: each element is given the box it would have
  const place = (element: HTMLElement, top: number, bottom: number): void => {
    element.getBoundingClientRect = () => ({ top, bottom } as DOMRect);
  };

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
