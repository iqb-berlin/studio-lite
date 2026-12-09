import {
  UnitDownloadSettingsDto, UnitExportConfigDto, UnitPropertiesDto, VeronaModuleFileDto, VeronaModuleInListDto
} from '@studio-lite-lib/api-dto';
// adm-zip is CommonJS with no statically detectable named exports -- see the note on the adm-zip
// import in workspace-import.service.ts.
import AdmZip from 'adm-zip';
import {
  VeronaModuleKeyCollection, byText, isResourcePackageName, widgetForType
} from '@studio-lite/shared-code';
import { UnitService } from '../services/unit.service';
import { UnitMetadataService } from '../services/unit-metadata.service';
import { UnitDefinitionService } from '../services/unit-definition.service';
import { ExportReportMessage } from './export-report.class';
import { EXPORT_REPORT_FILENAME } from '../interfaces/unit-json-specs.interface';
import { VeronaModulesService } from '../services/verona-modules.service';
import { SettingService } from '../services/setting.service';
import { UnitCommentService } from '../services/unit-comment.service';
import { UnitRichNoteService } from '../services/unit-rich-note.service';
import { ResourcePackageService } from '../services/resource-package.service';
import { BookletDownloadClass } from './booklet-download.class';
import { UnitJsonDownloadClass } from './unit-json-download.class';
import { UnitXmlDownloadClass } from './unit-xml-download.class';
import { eachWithLimit, UNITS_AT_ONCE } from '../utils/each-with-limit';
import { widgetTypes } from '../utils/unit-dependencies';

/**
 * The download of units: a zip with every unit in the chosen format, and beside them the resource
 * packages they name, on request their players and widgets, and -- for the testcenter, XML only -- a
 * booklet and its test takers. Each format is a class of its own; this one decides which of them to
 * ask and gathers what they write.
 */
export class UnitDownloadClass {
  static async get(
    workspaceId: number,
    unitService: UnitService,
    unitMetadataService: UnitMetadataService,
    unitDefinitionService: UnitDefinitionService,
    unitCommentService: UnitCommentService,
    veronaModuleService: VeronaModulesService,
    settingService: SettingService,
    unitRichNoteService: UnitRichNoteService,
    unitDownloadSettings: UnitDownloadSettingsDto,
    exportFormat: 'xml' | 'json' = 'xml',
    resourcePackageService?: ResourcePackageService
  ): Promise<Buffer> {
    const zip = new AdmZip();
    const unitsMetadata: UnitPropertiesDto[] = [];
    const usedPlayers: string[] = [];
    const exportReport: ExportReportMessage[] = [];
    const unitExportConfig = await UnitDownloadClass.getUnitExportConfig(settingService);

    // All units at once took every database connection, and others waited (#2340)
    await eachWithLimit(unitDownloadSettings.unitIdList, UNITS_AT_ONCE, async unitId => {
      if (exportFormat === 'json') {
        await UnitJsonDownloadClass.getUnitDataJSON(
          unitService,
          unitDefinitionService,
          unitCommentService,
          unitId,
          workspaceId,
          unitDownloadSettings,
          unitRichNoteService,
          unitsMetadata,
          usedPlayers,
          zip,
          exportReport
        );
      } else {
        await UnitXmlDownloadClass.getUnitData(
          unitService,
          unitMetadataService,
          unitDefinitionService,
          unitCommentService,
          unitId,
          workspaceId,
          unitDownloadSettings,
          unitExportConfig,
          unitRichNoteService,
          unitsMetadata,
          usedPlayers,
          zip
        );
      }
    });
    // The reads finish in any order; the booklet lists the units as they were chosen (#2351). Nothing
    // validates the settings, so their ids may come as text.
    const position = new Map(unitDownloadSettings.unitIdList.map((unitId, index) => [Number(unitId), index]));
    unitsMetadata.sort((a, b) => (position.get(Number(a.id)) ?? 0) - (position.get(Number(b.id)) ?? 0));

    if (unitDownloadSettings.addPlayers) {
      await UnitDownloadClass.addPlayers(veronaModuleService, zip, usedPlayers);
    }
    const namedWidgets = resourcePackageService ?
      await UnitDownloadClass.addDependencyFiles(
        unitDefinitionService,
        resourcePackageService,
        workspaceId,
        unitsMetadata,
        zip,
        // the XML export goes to the testcenter, which reports a missing file itself
        exportFormat === 'json' ? exportReport : undefined
      ) :
      [];
    if (unitDownloadSettings.addWidgets) {
      await UnitDownloadClass.addWidgets(veronaModuleService, zip, namedWidgets);
    }

    const loginCount =
      unitDownloadSettings.addTestTakersHot +
      unitDownloadSettings.addTestTakersMonitor +
      unitDownloadSettings.addTestTakersReview;
    // Booklet and test takers stay XML in both formats: a booklet names its units by id only (#2099).
    if (loginCount > 0) {
      BookletDownloadClass.addBooklet(
        unitExportConfig,
        unitDownloadSettings,
        unitsMetadata,
        zip
      );
      BookletDownloadClass.addTestTakers(
        unitExportConfig,
        unitDownloadSettings,
        loginCount,
        zip
      );
    }
    if (exportReport.length) {
      exportReport.sort(byText(message => message.unitKey));
      zip.addFile(EXPORT_REPORT_FILENAME, Buffer.from(JSON.stringify({ messages: exportReport }, null, 2)));
    }
    // Compressed off the main thread: toBuffer() held the API for 3.6 s with 200 units, in which it answered
    // no one (#2340)
    return zip.toBufferPromise();
  }

  static async getUnitExportConfig(
    settingService: SettingService
  ): Promise<UnitExportConfigDto> {
    const unitExportConfig = new UnitExportConfigDto();
    const unitExportConfigFromDB = await settingService.findUnitExportConfig();

    if (unitExportConfigFromDB) {
      if (unitExportConfigFromDB.unitXsdUrl) unitExportConfig.unitXsdUrl = unitExportConfigFromDB.unitXsdUrl;
      if (unitExportConfigFromDB.bookletXsdUrl) unitExportConfig.bookletXsdUrl = unitExportConfigFromDB.bookletXsdUrl;
      if (unitExportConfigFromDB.testTakersXsdUrl) {
        unitExportConfig.testTakersXsdUrl =
          unitExportConfigFromDB.testTakersXsdUrl;
      }
    }
    return unitExportConfig;
  }

  /**
   * Every file the exported units name as a dependency belongs beside the unit files: unit-index
   * names such a file "relative to the index file" (#1602). Of these files the studio keeps only
   * resource packages; the package that serves each in the workspace goes into the zip once, under
   * the name the units give (#1358). Any other file, and a package that nothing serves or whose zip
   * is not on disk, stays out and is reported.
   *
   * A widget is no such file: the unit names it by its type only (#1602). Read with the files, the
   * types are returned for the export to lay the widgets beside the units on request (#2435).
   */
  static async addDependencyFiles(
    unitDefinitionService: UnitDefinitionService,
    resourcePackageService: ResourcePackageService,
    workspaceId: number,
    units: UnitPropertiesDto[],
    zip: AdmZip,
    exportReport?: ExportReportMessage[]
  ): Promise<string[]> {
    // by the package name in lower case, as it is compared: one file however the units spell it
    const packages = new Map<string, { fileName: string; unitKeys: string[] }>();
    const widgets = new Set<string>();
    // as many units at once as their reads above (#2340)
    await eachWithLimit(units, UNITS_AT_ONCE, async unit => {
      const dependencies = await unitDefinitionService.findOnesDependencies(unit.id);
      widgetTypes(dependencies).forEach(widgetType => widgets.add(widgetType));
      const files = dependencies
        .filter(dependency => dependency.type !== 'WIDGET' && dependency.type !== 'SERVICE')
        .map(dependency => dependency.id);
      // a file in both lists is reported once
      [...new Set(files.filter(fileName => !isResourcePackageName(fileName)))]
        .forEach(fileName => exportReport?.push({
          unitKey: unit.key, objectKey: fileName, messageKey: 'dropped-content.dependency-file-not-exported'
        }));
      files
        .filter(isResourcePackageName)
        .forEach(fileName => {
          const entry = packages.get(fileName.toLowerCase()) ?? { fileName, unitKeys: [] };
          if (!entry.unitKeys.includes(unit.key)) entry.unitKeys.push(unit.key);
          packages.set(fileName.toLowerCase(), entry);
        });
    });
    await Promise.all([...packages.values()].map(async ({ fileName, unitKeys }) => {
      const zipped = await resourcePackageService.findZippedResourcePackage(fileName, workspaceId);
      if (zipped) {
        zip.addFile(zipped.fileName, zipped.file);
      } else {
        unitKeys.forEach(unitKey => exportReport?.push({
          unitKey, objectKey: fileName, messageKey: 'dropped-content.resource-package-not-exported'
        }));
      }
    }));
    return [...widgets];
  }

  /**
   * The widgets of the types the units name, each once (#2435): for each type the one the preview
   * opens, so that the testcenter plays what the studio showed. A type no widget is installed for
   * stays out without a message; the preview and the unit check name it already (#1602, #2198).
   */
  static async addWidgets(
    veronaModuleService: VeronaModulesService,
    zip: AdmZip,
    types: string[]
  ): Promise<void> {
    if (!types.length) return;
    const installed = await veronaModuleService.findAll('WIDGET');
    const keys = new Set(types
      .map(widgetType => widgetForType(installed, widgetType)?.key)
      .filter((key): key is string => !!key));
    await Promise.all([...keys].map(async key => {
      const widget: VeronaModuleFileDto = await veronaModuleService.findFileById(key);
      zip.addFile(widget.fileName, Buffer.from(widget.file));
    }));
  }

  static async addPlayers(
    veronaModuleService: VeronaModulesService,
    zip: AdmZip,
    usedPlayers: string[]
  ): Promise<void> {
    const allPlayers: VeronaModuleInListDto[] =
      await veronaModuleService.findAll('PLAYER');
    const veronaKeyList = new VeronaModuleKeyCollection(
      allPlayers.map(p => p.key)
    );
    const addedPlayers: string[] = [];
    await Promise.all(
      usedPlayers.map(async p => {
        if (addedPlayers.indexOf(p) < 0) {
          const bestMatch = veronaKeyList.getBestMatch(p);
          if (bestMatch && addedPlayers.indexOf(bestMatch) < 0) {
            const playerData: VeronaModuleFileDto =
              await veronaModuleService.findFileById(bestMatch);
            zip.addFile(playerData.fileName, Buffer.from(playerData.file));
            addedPlayers.push(bestMatch);
          }
        }
      })
    );
  }
}
