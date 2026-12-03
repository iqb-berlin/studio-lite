import { inChunks } from './in-chunks';

describe('inChunks', () => {
  it('should cut the rows into packages of the size, the last one with the rest', () => {
    expect(inChunks([1, 2, 3, 4, 5, 6, 7], 3)).toEqual([[1, 2, 3], [4, 5, 6], [7]]);
  });

  it('should give no package for no rows', () => {
    expect(inChunks([], 3)).toEqual([]);
  });
});
