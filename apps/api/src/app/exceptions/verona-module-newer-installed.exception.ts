import { ConflictException } from '@nestjs/common';

/**
 * An uploaded module is older than the one installed under its key: one key holds every patch version
 * of a minor version, and the highest of them stays (#2268). The installed version goes with the answer,
 * so the upload can say which one it was held back by.
 */
export class VeronaModuleNewerInstalledException extends ConflictException {
  constructor(key: string, version: string, installedVersion: string) {
    const description = `Verona module ${key}: version ${installedVersion} is installed, ${version} is older`;
    const objectOrError = {
      id: key, controller: 'verona-modules', method: 'POST', description, installedVersion
    };
    super(objectOrError);
  }
}
