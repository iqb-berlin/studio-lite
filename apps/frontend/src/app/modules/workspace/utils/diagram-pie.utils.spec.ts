import { slicePath } from './diagram-pie.utils';

describe('slicePath', () => {
  it('should begin at the top and go clockwise', () => {
    expect(slicePath(0, 0.25, 10)).toBe('M 0 0 L 0.000 -10.000 A 10 10 0 0 1 10.000 -0.000 Z');
  });

  it('should go the long way round for more than half', () => {
    expect(slicePath(0, 0.75, 10)).toContain('A 10 10 0 1 1 -10.000');
  });

  it('should draw a whole circle, which a single arc cannot', () => {
    expect(slicePath(0, 1, 10).match(/A /g)).toHaveLength(2);
  });
});
