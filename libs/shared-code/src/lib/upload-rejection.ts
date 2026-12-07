/**
 * Why the API turned an uploaded Verona module or resource package away (#2318). The API sends it
 * beside its English message, under `custom.reason`, and the upload page names it in the language
 * of the interface: the message is written for logs, not for the page.
 */
export type UploadRejection =
  'module-type-not-accepted' |
  'module-metadata-invalid' |
  'package-file-name-ending' |
  'package-file-name-invalid' |
  // the type the browser reports for the file, not its content: that is 'package-not-zip' (#2332)
  'package-type-not-zip' |
  'package-not-zip' |
  'package-already-installed';
