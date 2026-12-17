import {
  Injectable, Logger, NotAcceptableException, StreamableFile
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import {
  VeronaModuleFileDto, VeronaModuleInListDto, VeronaModuleMetadataDto, VeronaModuleType
} from '@studio-lite-lib/api-dto';
import * as cheerio from 'cheerio';
import {
  VeronaModuleKeyCollection, compareText, isModuleHelpAddress, veronaModuleTypesMatch
} from '@studio-lite/shared-code';
import type { Response } from 'express';
import VeronaModule from '../entities/verona-module.entity';
import { AdminVeronaModulesNotFoundException } from '../exceptions/admin-verona-modules-not-found.exception';
import { VeronaModuleNewerInstalledException } from '../exceptions/verona-module-newer-installed.exception';
import { isLowerVersion } from '../utils/module-version';
import { uploadRejection } from '../exceptions/upload-rejection';

/**
 * The installed Verona modules: listing them by type, handing out a module's file, and taking a
 * new one in.
 *
 * An upload is an HTML file carrying its own metadata as JSON-LD, so the upload path reads the
 * document (cheerio) for the module's key and type rather than believing the caller. The types the
 * caller names are only the set the module's own type has to fall into; a module that declares
 * something else is refused with 406, and one older than the version installed under its key with 409.
 */
@Injectable()
export class VeronaModulesService {
  private readonly logger = new Logger(VeronaModulesService.name);

  constructor(
    @InjectRepository(VeronaModule)
    private veronaModulesRepository: Repository<VeronaModule>
  ) {}

  async getVeronaModule(key: string, res: Response, download: boolean): Promise<StreamableFile | VeronaModuleFileDto> {
    if (download) {
      return this.downloadModuleById(key, res);
    }
    return this.findFileById(key);
  }

  private async downloadModuleById(key: string, res: Response): Promise<StreamableFile> {
    const fileData = await this.findFileById(key);
    res.set({
      'Content-Type': 'text/html',
      'Content-Disposition': `attachment; filename="${fileData.fileName}"`
    });
    return new StreamableFile(Buffer.from(fileData.file, 'utf8') as unknown as Uint8Array);
  }

  async findFileById(key: string): Promise<VeronaModuleFileDto> {
    this.logger.log(`Returning verona module with key: ${key}`);
    const file = await this.veronaModulesRepository.findOne({
      where: { key: key },
      select: { file: true, key: true, metadata: true }
    });
    if (file) {
      return <VeronaModuleFileDto>{
        key: file.key,
        name: file.metadata.name,
        fileName: `${file.metadata.id}-${file.metadata.version}.html`,
        file: file.file.toString()
      };
    }
    throw new AdminVeronaModulesNotFoundException(key, 'GET');
  }

  async findAll(type?: string): Promise<VeronaModuleInListDto[]> {
    this.logger.log('Returning verona modules.');
    const veronaModules = (await this.veronaModulesRepository.find({
      select: {
        key: true, metadata: true, fileSize: true, fileDateTime: true, helpUrl: true
      }
    })) ?? [];
    return veronaModules
      .filter(vm => !type || veronaModuleTypesMatch(vm.metadata?.type, type))
      .map(vm => <VeronaModuleInListDto>{
        key: vm.key,
        sortKey: VeronaModuleKeyCollection.getSortKey(vm.key),
        metadata: vm.metadata,
        fileSize: vm.fileSize,
        fileDateTime: vm.fileDateTime as unknown,
        helpUrl: vm.helpUrl
      })
      // By name, then by version. Compared as one joined string, a name that begins another one
      // could land behind it, and the module table would move on the first click on "Name" (#1872).
      .sort((
        a: VeronaModuleInListDto,
        b: VeronaModuleInListDto
      ) => compareText(a.metadata.name, b.metadata.name) || compareText(a.sortKey, b.sortKey));
  }

  async upload(fileData: Buffer, allowedTypes?: VeronaModuleType[]) {
    const fileAsString = fileData.toString('utf8');
    // htmlparser2 instead of cheerio's default parse5: it finds the same script, but builds a 4 MB module in
    // about 20 ms instead of 300 to 500, time in which the API answers nobody else (#2268). text() reads the
    // script as it stands, as contents().toString() did before, without rendering it back to HTML.
    const htmlDocument = cheerio.load(fileAsString, { xml: { xmlMode: false } });
    const firstScriptElement = htmlDocument('script[type="application/ld+json"]').first();
    // cheerio's first() is an object also when there is no such script, and a script may hold no JSON:
    // both are invalid metadata, not a server error (#1985)
    const scriptContentAsJson = firstScriptElement.length > 0 ?
      VeronaModulesService.parseJson(firstScriptElement.text()) :
      undefined;
    if (scriptContentAsJson && typeof scriptContentAsJson === 'object') {
      const veronaModuleMetadata = VeronaModuleMetadataDto.getFromJsonLd(
        scriptContentAsJson as Parameters<typeof VeronaModuleMetadataDto.getFromJsonLd>[0]
      );
      if (veronaModuleMetadata) {
        if (allowedTypes &&
          !allowedTypes.some(t => veronaModuleTypesMatch(t, veronaModuleMetadata.type))) {
          throw new NotAcceptableException(
            uploadRejection('module-type-not-accepted', 'verona module type not accepted')
          );
        }
        await this.install(
          VeronaModuleMetadataDto.getKey(veronaModuleMetadata),
          veronaModuleMetadata,
          fileData,
          fileAsString.length
        );
        return;
      }
    }
    throw new NotAcceptableException(uploadRejection('module-metadata-invalid', 'verona module metadata invalid'));
  }

  /**
   * Stores a module under its key unless a higher version is installed there: every patch version of a
   * minor version shares one key, and the highest of them stays, in whatever order the files arrive (#2268).
   *
   * Uploads of the same key wait for each other on a lock held to the end of the transaction, so that the
   * version read here is still the installed one when the file is written. A lock on the row would not do:
   * two first uploads of a key both find no row, and the second failed on the primary key with a 500.
   * TypeORM offers no advisory lock, hence the one raw statement. An upload waiting for the lock holds a
   * connection of the pool; the upload pages send at most six files at once (`ModulesDirective`), fewer than
   * the pool has.
   */
  private async install(
    key: string,
    metadata: VeronaModuleMetadataDto,
    fileData: Buffer,
    fileSize: number
  ): Promise<void> {
    await this.veronaModulesRepository.manager.transaction(async manager => {
      await manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', [key]);
      const installed = await manager.findOne(VeronaModule, {
        where: { key },
        select: { key: true, metadata: true }
      });
      const installedVersion = installed?.metadata?.version;
      if (isLowerVersion(metadata.version, installedVersion)) {
        throw new VeronaModuleNewerInstalledException(key, metadata.version, installedVersion);
      }
      // the address of the help stays with its key; a new key takes it from the same module (#2526)
      const helpUrl = installed ? undefined : await VeronaModulesService.helpUrlOfModule(manager, metadata.id);
      await manager.upsert(VeronaModule, {
        key,
        metadata,
        file: fileData as unknown as Uint8Array,
        fileSize,
        fileDateTime: new Date(),
        ...(helpUrl && { helpUrl })
      }, ['key']);
    });
  }

  /**
   * The address of the help that the highest installed version of a module has, if it has one: an address removed from
   * it on purpose does not come back from a lower version.
   */
  private static async helpUrlOfModule(manager: EntityManager, id: string): Promise<string | undefined> {
    if (!id) return undefined;
    const installed = await manager.find(VeronaModule, {
      select: { key: true, metadata: true, helpUrl: true }
    });
    return installed
      .filter(module => module.metadata?.id === id)
      .reduce<VeronaModule | undefined>((highest, module) => (
        !highest || isLowerVersion(highest.metadata.version, module.metadata.version) ? module : highest
      ), undefined)
      ?.helpUrl ?? undefined;
  }

  /**
   * Sets the address of a module's help (#2526), or removes it when the address is empty. Only an `https:` address
   * is taken (`isModuleHelpAddress`): the frontend shows the page in a sandboxed frame of the studio.
   */
  async setHelpUrl(key: string, helpUrl: unknown): Promise<void> {
    if (helpUrl !== null && typeof helpUrl !== 'string') {
      throw new NotAcceptableException('The address of a module\'s help is a text or null.');
    }
    const address = typeof helpUrl === 'string' ? helpUrl.trim() || null : null;
    if (address && !isModuleHelpAddress(address)) {
      throw new NotAcceptableException('The address of a module\'s help has to be an https: address.');
    }
    const result = await this.veronaModulesRepository.update({ key }, { helpUrl: address });
    if (!result.affected) throw new AdminVeronaModulesNotFoundException(key, 'PATCH');
  }

  private static parseJson(text: string): unknown {
    try {
      return JSON.parse(text);
    } catch {
      return undefined;
    }
  }

  async remove(key: string | string[]): Promise<void> {
    this.logger.log(`Deleting verona module with key: ${key}`);
    await this.veronaModulesRepository.delete(key);
  }
}
