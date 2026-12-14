import * as fs from 'fs';
import * as path from 'path';

/**
 * The bytes of all files below a folder, at any depth -- but for the files directly in it that are named to be
 * left out. Null when the folder cannot be read; a file that cannot, as it was removed meanwhile, counts none.
 */
export async function folderSize(folder: string, leftOut: string[] = []): Promise<number | null> {
  try {
    const top = path.resolve(folder);
    const entries = await fs.promises.readdir(top, { recursive: true, withFileTypes: true });
    const files = entries
      .filter(entry => entry.isFile())
      .filter(entry => !(path.resolve(entry.parentPath) === top && leftOut.includes(entry.name)))
      .map(entry => path.join(entry.parentPath, entry.name));
    const sizes = await Promise.all(files.map(file => fs.promises.stat(file).then(stat => stat.size, () => 0)));
    return sizes.reduce((sum, size) => sum + size, 0);
  } catch {
    return null;
  }
}
