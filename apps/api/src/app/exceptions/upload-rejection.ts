import { UploadRejection } from '@studio-lite/shared-code';

/**
 * The answer to an upload the API turns away, for a Nest exception to carry: the message stays the
 * English sentence it was, and the reason goes beside it, so that `HttpExceptionFilter` passes both
 * on under `custom` and the upload page can name the reason in the language of the interface (#2318).
 */
export const uploadRejection = (
  reason: UploadRejection,
  message: string
): { message: string; reason: UploadRejection } => ({ message, reason });
