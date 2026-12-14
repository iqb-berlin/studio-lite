import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { folderSize } from './folder-size';

describe('folderSize', () => {
  let folder: string;

  beforeEach(() => {
    folder = fs.mkdtempSync(path.join(os.tmpdir(), 'folder-size-'));
  });

  afterEach(() => {
    fs.rmSync(folder, { recursive: true, force: true });
  });

  // a resource package keeps its zip beside the files it was unpacked to: only those are played
  it('should add up the files at every depth, but for those directly in it that are left out', async () => {
    fs.mkdirSync(path.join(folder, 'GeoGebra', 'css'), { recursive: true });
    fs.writeFileSync(path.join(folder, 'GeoGebra', 'deployggb.js'), 'x'.repeat(100));
    fs.writeFileSync(path.join(folder, 'GeoGebra', 'css', 'app.css'), 'x'.repeat(20));
    fs.writeFileSync(path.join(folder, 'GeoGebra.itcr.zip'), 'x'.repeat(5000));
    // the same name deeper down is a file of the package
    fs.writeFileSync(path.join(folder, 'GeoGebra', 'GeoGebra.itcr.zip'), 'x'.repeat(3));

    expect(await folderSize(folder, ['GeoGebra.itcr.zip'])).toBe(123);
  });

  // a package unpacked anew while it is counted: one file gone made the whole package unknown
  it('should count a file it cannot read as none', async () => {
    fs.writeFileSync(path.join(folder, 'kept.js'), 'x'.repeat(10));
    fs.writeFileSync(path.join(folder, 'gone.js'), 'x'.repeat(5));
    const stat = fs.promises.stat;
    const statSpy = jest.spyOn(fs.promises, 'stat').mockImplementation((file, options) => (
      String(file).endsWith('gone.js') ? Promise.reject(new Error('ENOENT')) : stat(file, options)
    ));

    try {
      expect(await folderSize(folder)).toBe(10);
    } finally {
      statSpy.mockRestore();
    }
  });

  it('should answer null for a folder that is not there', async () => {
    expect(await folderSize(path.join(folder, 'missing'))).toBeNull();
  });
});
