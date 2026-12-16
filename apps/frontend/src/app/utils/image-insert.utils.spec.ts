import { createMock } from '@golevelup/ts-jest';
import {
  fitImage, IMAGE_MAX_BYTES, imageInsertOf, scaleImage
} from './image-insert.utils';

const megabytes = (count: number) => count * 1024 * 1024;

// An image picked for a comment or a note went into its HTML unchanged, however large (#2537)
describe('image-insert utils', () => {
  describe('imageInsertOf', () => {
    it.each<[string, string, number, number | null, string]>([
      ['a photo larger than 1000 px', 'image/jpeg', megabytes(5), 3840, 'scale'],
      ['an image of 1000 px', 'image/png', megabytes(1), 1000, 'as-is'],
      ['a small image of more than 2 MB', 'image/png', megabytes(3), 800, 'too-large'],
      ['an image of exactly 2 MB', 'image/png', IMAGE_MAX_BYTES, 800, 'as-is'],
      ['a large GIF, which would stop moving', 'image/gif', megabytes(1), 3000, 'as-is'],
      ['a GIF of more than 2 MB', 'image/gif', megabytes(3), 3000, 'too-large'],
      ['an image whose size could not be read', 'image/tiff', megabytes(1), null, 'as-is']
    ])('should decide on %s', (_, type, bytes, longestSide, insert) => {
      expect(imageInsertOf(type, bytes, longestSide)).toBe(insert);
    });
  });

  describe('scaling', () => {
    const scaled = new Blob(['scaled'], { type: 'image/jpeg' });
    let toBlob: jest.SpyInstance;
    let canvasSize: number[];
    let context: CanvasRenderingContext2D;

    beforeEach(() => {
      context = createMock<CanvasRenderingContext2D>({ fillRect: jest.fn(), drawImage: jest.fn() });
      jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context);
      toBlob = jest.spyOn(HTMLCanvasElement.prototype, 'toBlob')
        .mockImplementation(function toBlobOf(this: HTMLCanvasElement, callback: BlobCallback) {
          canvasSize = [this.width, this.height];
          callback(scaled);
        });
    });

    afterEach(() => jest.restoreAllMocks());

    it.each<[string, number, number, string, number, number, string]>([
      ['a landscape photo to a JPEG', 3840, 2160, 'image/jpeg', 1000, 563, 'image/jpeg'],
      ['a portrait PNG to a PNG', 2000, 4000, 'image/png', 500, 1000, 'image/png'],
      ['a WebP to a JPEG', 1600, 1600, 'image/webp', 1000, 1000, 'image/jpeg'],
      ['a very narrow image to at least one pixel', 4000, 1, 'image/jpeg', 1000, 1, 'image/jpeg']
    ])('should scale %s', async (_, width, height, type, scaledWidth, scaledHeight, scaledType) => {
      expect(await scaleImage(createMock<ImageBitmap>({ width, height }), type)).toBe(scaled);

      expect(canvasSize).toEqual([scaledWidth, scaledHeight]);
      // without the bitmap, a createMock proxy, which compares wrongly in either place of an assertion
      const [, ...drawnAt] = (context.drawImage as jest.Mock).mock.calls[0];
      expect(drawnAt).toEqual([0, 0, scaledWidth, scaledHeight]);
      expect(toBlob).toHaveBeenCalledWith(expect.any(Function), scaledType, 0.85);
    });

    it('should put an image that becomes a JPEG on white, which keeps its transparent parts from turning black',
      async () => {
        await scaleImage(createMock<ImageBitmap>({ width: 2000, height: 1000 }), 'image/webp');

        expect(context.fillStyle).toBe('#ffffff');
        expect(context.fillRect).toHaveBeenCalledWith(0, 0, 1000, 500);
        expect((context.fillRect as jest.Mock).mock.invocationCallOrder[0])
          .toBeLessThan((context.drawImage as jest.Mock).mock.invocationCallOrder[0]);
      });

    it('should leave the transparency of a PNG as it is', async () => {
      await scaleImage(createMock<ImageBitmap>({ width: 2000, height: 1000 }), 'image/png');

      expect(context.fillRect).not.toHaveBeenCalled();
    });

    describe('fitImage', () => {
      const photo = new File([new Uint8Array(1000)], 'photo.jpg', { type: 'image/jpeg' });
      const readAs = (image: ImageBitmap | Error) => Object.defineProperty(globalThis, 'createImageBitmap', {
        value: () => (image instanceof Error ? Promise.reject(image) : Promise.resolve(image)),
        configurable: true
      });

      afterEach(() => {
        delete (globalThis as { createImageBitmap?: unknown }).createImageBitmap;
      });

      it('should put in a large photo scaled down', async () => {
        readAs(createMock<ImageBitmap>({ width: 3840, height: 2160 }));

        expect(await fitImage(photo)).toBe(scaled);
      });

      it('should leave out a photo that stays too large once scaled', async () => {
        readAs(createMock<ImageBitmap>({ width: 3840, height: 2160 }));
        const largePhoto = new File([new Uint8Array(megabytes(5))], 'photo.jpg', { type: 'image/jpeg' });
        const tooLarge = new Blob([new Uint8Array(IMAGE_MAX_BYTES + 1)]);
        toBlob.mockImplementation((callback: BlobCallback) => callback(tooLarge));

        expect(await fitImage(largePhoto)).toBeNull();
      });

      it('should put in a PNG that would come out larger drawn anew as it is, if it is small enough', async () => {
        readAs(createMock<ImageBitmap>({ width: 1200, height: 900 }));
        const png = new File([new Uint8Array(megabytes(1.5))], 'chart.png', { type: 'image/png' });
        const larger = new Blob([new Uint8Array(megabytes(2.5))]);
        toBlob.mockImplementation((callback: BlobCallback) => callback(larger));

        expect(await fitImage(png)).toBe(png);
      });

      it('should put in an image the browser cannot read as it is, if it is small enough', async () => {
        readAs(new Error('unreadable'));

        expect(await fitImage(photo)).toBe(photo);
      });
    });
  });
});
