/**
 * Images picked for a rich text -- a comment or a note -- are stored in its HTML as data URLs. They
 * are shown at most 500 px wide, and a photo straight from a camera made the text several megabytes
 * large (#2537).
 */

/**
 * The longest side a scaled image gets. A landscape image gets twice the 500 px it is shown at, sharp
 * on high-resolution screens.
 */
export const IMAGE_MAX_SIDE = 1000;

/** The file size an image may have when it goes into the text, scaled down or not. */
export const IMAGE_MAX_BYTES = 2 * 1024 * 1024;

// On a canvas an animated GIF would stand still and an SVG would lose its vectors. An animated WebP
// or PNG cannot be told by its type and keeps its first picture when it is scaled.
const NOT_SCALED = ['image/gif', 'image/svg+xml'];

export type ImageInsert = 'as-is' | 'scale' | 'too-large';

/** `longestSide` is `null` for an image whose size is not read: a GIF, an SVG, or one the browser cannot read. */
export function imageInsertOf(type: string, bytes: number, longestSide: number | null): ImageInsert {
  if (!NOT_SCALED.includes(type) && longestSide !== null && longestSide > IMAGE_MAX_SIDE) return 'scale';
  return bytes > IMAGE_MAX_BYTES ? 'too-large' : 'as-is';
}

/**
 * Draws the image with its longest side at {@link IMAGE_MAX_SIDE}. A PNG stays a PNG, which keeps its
 * transparency; anything else becomes a JPEG, on white: a JPEG has no transparency, and what was
 * transparent would turn black.
 */
export function scaleImage(image: ImageBitmap, type: string): Promise<Blob | null> {
  const scale = IMAGE_MAX_SIDE / Math.max(image.width, image.height);
  const scaledType = type === 'image/png' ? 'image/png' : 'image/jpeg';
  const canvas = document.createElement('canvas');
  // A very narrow image would round to no pixels at all, which no browser makes a file of.
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext('2d');
  if (context && scaledType === 'image/jpeg') {
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  context?.drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise(resolve => {
    canvas.toBlob(resolve, scaledType, 0.85);
  });
}

// `null` where the browser cannot read the image, or cannot read images this way at all.
async function readImage(file: File): Promise<ImageBitmap | null> {
  try {
    return await createImageBitmap(file);
  } catch {
    return null;
  }
}

/** The image as it is put into the text, or `null` for one that stays too large. */
export async function fitImage(file: File): Promise<Blob | null> {
  const image = NOT_SCALED.includes(file.type) ? null : await readImage(file);
  const longestSide = image ? Math.max(image.width, image.height) : null;
  const insert = imageInsertOf(file.type, file.size, longestSide);
  if (insert !== 'scale' || !image) {
    image?.close();
    return insert === 'as-is' ? file : null;
  }
  const scaled = await scaleImage(image, file.type);
  image.close();
  // Drawn anew, a well compressed PNG can come out larger than its file; the smaller of the two goes in.
  const smaller = scaled && scaled.size < file.size ? scaled : file;
  return smaller.size <= IMAGE_MAX_BYTES ? smaller : null;
}

export function readAsDataUrl(image: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(image);
  });
}
