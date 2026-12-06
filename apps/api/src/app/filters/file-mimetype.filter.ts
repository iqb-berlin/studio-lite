import { UnsupportedMediaTypeException } from '@nestjs/common';
import { UploadRejection } from '@studio-lite/shared-code';
import { uploadRejection } from '../exceptions/upload-rejection';

/**
 * A multer file filter that accepts an upload only if its mime type contains one of the given
 * strings, and answers 415 otherwise. Matching by substring rather than equality is what lets a
 * single `application/zip` cover the spellings browsers actually send (see `ZIP_MIME_TYPES`).
 *
 * The 415 carries `reason` beside its English message, for the upload page to name it in the
 * language of the interface; without it the page showed the English message (#2332).
 */
export function fileMimetypeFilter(reason: UploadRejection, ...mimetypes: string[]) {
  return (
    req: unknown,
    file: Express.Multer.File,
    callback: (error: Error | null, acceptFile: boolean) => void
  ) => {
    if (mimetypes.some(mimetype => file.mimetype.includes(mimetype))) {
      callback(null, true);
    } else {
      callback(
        new UnsupportedMediaTypeException(
          uploadRejection(reason, `File type is not matching: ${mimetypes.join(', ')}`)
        ),
        false
      );
    }
  };
}
