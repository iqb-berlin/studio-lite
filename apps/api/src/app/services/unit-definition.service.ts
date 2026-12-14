import { BadRequestException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import {
  UnitDefinitionDto,
  UnitDefinitionFullDto,
  UnitDefinitionSummaryDto,
  UnitSchemeDto
} from '@studio-lite-lib/api-dto';
import {
  schemeWithVariables, toVariableInfoListV1, UnitDependency
} from '@studio-lite/shared-code';
import Unit from '../entities/unit.entity';
import UnitDefinition from '../entities/unit-definition.entity';
import { isCodingScheme } from '../utils/coding-scheme';
import { definitionColumns } from '../utils/definition-columns';
import { widgetTypes } from '../utils/unit-dependencies';

/** What the summary of a definition reads of it; no row without a stored definition. */
interface DefinitionSummaryRow {
  type: string | null;
  size: number | null;
  toPlay: UnitDependency[] | null;
  toEdit: UnitDependency[] | null;
}

/**
 * The size of a stored definition in bytes (UTF-8), for the unit check and the unit lists of the admin and of a
 * workspace group alike (#2197, #2285, #2309). PostgreSQL reads it from the stored value's header, so no
 * definition is unpacked: `length(data)` would unpack every one of them, and count characters rather than bytes.
 * For a query whose alias is `definition`.
 */
const DEFINITION_SIZE = 'octet_length(definition.data)';

/**
 * What a unit is played and coded from: its definition, written by the editor, and its coding
 * scheme, written by the schemer -- read for the modules and the export, saved from the modules,
 * the import and a unit copy.
 *
 * The two are kept in step where the definition changes: saving new variables renames their
 * codings in the stored scheme (see `patchDefinition`).
 */
export class UnitDefinitionService {
  private readonly logger = new Logger(UnitDefinitionService.name);

  constructor(
    @InjectRepository(Unit)
    private unitsRepository: Repository<Unit>,
    @InjectRepository(UnitDefinition)
    private unitDefinitionsRepository: Repository<UnitDefinition>
  ) {}

  async findUnitDefinitionByUnitId(unitId: number): Promise<UnitDefinitionFullDto> {
    return this.unitDefinitionsRepository.findOne({
      where: { unitId: unitId }
    });
  }

  async findOnesDefinition(unitId: number): Promise<UnitDefinitionDto> {
    const unit = await this.unitsRepository.findOne({
      where: { id: unitId }
    });
    this.logger.log(`Retrieving unit definition for unit with id ${unitId} and workspaceId ${unit.workspaceId}`);
    const returnUnit: UnitDefinitionDto = {
      variables: unit.variables, definition: ''
    };
    const unitDefinition = await this.findUnitDefinitionByUnitId(unitId);
    if (unitDefinition) {
      returnUnit.definition = unitDefinition.data;
      if (unitDefinition.type) returnUnit.definitionType = unitDefinition.type;
      returnUnit.dependenciesToPlay = unitDefinition.dependenciesToPlay ?? [];
      returnUnit.dependenciesToEdit = unitDefinition.dependenciesToEdit ?? [];
    }
    return returnUnit;
  }

  /**
   * Whether the unit has a definition, its format, its size and what it needs -- without the
   * definition, which embeds the unit's media (#2135, #2197, #2198). Its length in bytes is read from
   * the stored value's header, so the definition is never unpacked.
   */
  async findOnesDefinitionSummary(unitId: number): Promise<UnitDefinitionSummaryDto> {
    const definition = await this.unitDefinitionsRepository
      .createQueryBuilder('definition')
      .select('definition.type', 'type')
      .addSelect(DEFINITION_SIZE, 'size')
      .addSelect('definition.dependenciesToPlay', 'toPlay')
      .addSelect('definition.dependenciesToEdit', 'toEdit')
      .where('definition.unitId = :unitId', { unitId })
      .getRawOne<DefinitionSummaryRow>();
    const size = definition?.size ?? 0;
    return {
      hasDefinition: size > 0,
      size,
      ...(definition?.type && { definitionType: definition.type }),
      dependenciesToPlay: definition?.toPlay ?? [],
      dependenciesToEdit: definition?.toEdit ?? []
    };
  }

  /**
   * The size of every stored definition by its unit's id, without the definitions (#2285) -- or, given unit ids,
   * only theirs, as for the units of a workspace group (#2309).
   */
  async findAllDefinitionSizes(unitIds?: number[]): Promise<Map<number, number>> {
    const query = this.unitDefinitionsRepository
      .createQueryBuilder('definition')
      .select('definition.unitId', 'unitId')
      .addSelect(DEFINITION_SIZE, 'size');
    if (unitIds) query.where('definition.unitId = ANY(:unitIds)', { unitIds });
    const rows = await query.getRawMany<{ unitId: number, size: number }>();
    return new Map(rows.map(row => [row.unitId, row.size]));
  }

  /**
   * What each of the given units needs to be played, by its unit's id, without the definitions -- for what a review
   * of them brings along. A unit without a stored definition is absent.
   */
  async findAllPlayDependencies(unitIds: number[]): Promise<Map<number, UnitDependency[]>> {
    if (!unitIds.length) return new Map();
    const definitions = await this.unitDefinitionsRepository.find({
      where: { unitId: In(unitIds) },
      select: { unitId: true, dependenciesToPlay: true }
    });
    return new Map(definitions.map(definition => [definition.unitId, definition.dependenciesToPlay ?? []]));
  }

  /** Only the dependency lists, without the definition they belong to -- for the export's packages (#1602). */
  async findOnesDependencies(unitId: number): Promise<UnitDependency[]> {
    const unitDefinition = await this.unitDefinitionsRepository.findOne({
      where: { unitId },
      select: { dependenciesToPlay: true, dependenciesToEdit: true }
    });
    return [...(unitDefinition?.dependenciesToPlay ?? []), ...(unitDefinition?.dependenciesToEdit ?? [])];
  }

  /**
   * Of the given units, those that name a widget, in one query for all of them: the export dialog
   * offers the widgets only then (#2435), and asks in the words the export uses to collect them.
   */
  async findUnitIdsWithWidgets(unitIds: number[]): Promise<Set<number>> {
    if (!unitIds.length) return new Set();
    const definitions = await this.unitDefinitionsRepository.find({
      where: { unitId: In(unitIds) },
      select: { unitId: true, dependenciesToPlay: true, dependenciesToEdit: true }
    });
    return new Set(definitions
      .filter(definition => widgetTypes([
        ...(definition.dependenciesToPlay ?? []), ...(definition.dependenciesToEdit ?? [])
      ]).length > 0)
      .map(definition => definition.unitId));
  }

  /**
   * The scheme with the variables it codes. These go to the schemer, which still reads only the
   * VariableInfo 1.x spelling (iqb-berlin/coding-components#238), so a list stored in 2.x is handed
   * out in 1.x (#1708).
   */
  async findOnesScheme(unitId: number): Promise<UnitSchemeDto> {
    const unit = await this.unitsRepository.findOne({
      where: { id: unitId },
      select: { scheme: true, schemeType: true, variables: true }
    });
    return {
      variables: unit.variables && toVariableInfoListV1(unit.variables),
      scheme: unit.scheme,
      schemeType: unit.schemeType
    };
  }

  async patchDefinition(unitId: number,
                        unitDefinitionDto: UnitDefinitionDto,
                        userName: string | null,
                        definitionDate: Date | null): Promise<void> {
    const unitToUpdate = await this.unitsRepository.findOne({
      where: { id: unitId }
    });
    const unitDefinitionToUpdate = await this.findUnitDefinitionByUnitId(unitId);
    // Without a definition, sent as undefined or as null, only the variables changed: the data of the stored
    // definition is not touched, and a unit without one gets none. Its data cannot be empty (#2479).
    const definitionSent = unitDefinitionDto.definition !== undefined && unitDefinitionDto.definition !== null;
    const columns = definitionColumns(unitDefinitionDto);

    if (unitDefinitionToUpdate) {
      if (definitionSent) unitDefinitionToUpdate.data = unitDefinitionDto.definition;
      Object.assign(unitDefinitionToUpdate, columns);
      await this.unitDefinitionsRepository.save(unitDefinitionToUpdate);
    } else if (definitionSent) {
      const newUnitDefinition = this.unitDefinitionsRepository
        .create({
          data: unitDefinitionDto.definition, unitId, ...columns
        });
      await this.unitDefinitionsRepository.save(newUnitDefinition);
    }
    // When the definition was last changed, and by whom, is kept only for a unit that has one with content, as
    // the import keeps it and changeset jojohoch:5 left it (#2261). Variables sent alone do not date one (#2479).
    const hasDefinition = definitionSent ? unitDefinitionDto.definition !== '' : !!unitDefinitionToUpdate?.data;
    unitToUpdate.lastChangedDefinition = hasDefinition ? definitionDate : null;
    unitToUpdate.lastChangedDefinitionUser = hasDefinition ? userName : null;
    if (unitDefinitionDto.variables) {
      // Stored in the spelling the editor or the imported file used, VariableInfo 1.x or 2.x (#1708).
      // Readers that still need 1.x get it where the list leaves the studio (findOnesScheme, the
      // unit export). Saving from the editor and importing both come through this method.
      unitToUpdate.variables = unitDefinitionDto.variables;
      if (unitToUpdate.scheme) {
        unitToUpdate.scheme = schemeWithVariables(unitToUpdate.scheme, unitDefinitionDto.variables);
      }
    }
    await this.unitsRepository.save(unitToUpdate);
  }

  /**
   * The definition of a unit the import has just created (#2299): one statement for its row and one for the
   * unit, without reading either first. The unit has no definition yet, and no coding scheme its variables
   * would have to be written into -- the import stores the scheme after the definition.
   */
  async storeImportedDefinition(unitId: number,
                                unitDefinitionDto: UnitDefinitionDto,
                                definitionDate: Date | null): Promise<void> {
    await this.unitDefinitionsRepository.insert({
      unitId, data: unitDefinitionDto.definition, ...definitionColumns(unitDefinitionDto)
    });
    const unitColumns: Partial<Unit> = {
      lastChangedDefinition: definitionDate,
      lastChangedDefinitionUser: null,
      ...(unitDefinitionDto.variables && { variables: unitDefinitionDto.variables })
    };
    // the type of update() asks the variables for an index signature VariableInfo does not have
    await this.unitsRepository.update(unitId, unitColumns as QueryDeepPartialEntity<Unit>);
  }

  /**
   * The coding scheme of a unit the import has just created, with one statement (#2299). The import has asked
   * {@link isCodingScheme} before, as {@link patchScheme} does.
   */
  async storeImportedScheme(unitId: number, unitSchemeDto: UnitSchemeDto, schemeDate: Date | null): Promise<void> {
    await this.unitsRepository.update(unitId, {
      scheme: unitSchemeDto.scheme,
      schemeType: unitSchemeDto.schemeType,
      lastChangedScheme: schemeDate,
      lastChangedSchemeUser: null
    });
  }

  async patchScheme(unitId: number,
                    unitSchemeDto: UnitSchemeDto,
                    userName: string | null,
                    schemeDate: Date | null): Promise<void> {
    // Only a scheme with its list of variable codings is stored: schemeWithVariables parses it on every
    // later save of the definition, and the coding check in the preview reads the list.
    if (!isCodingScheme(unitSchemeDto.scheme)) {
      throw new BadRequestException('The coding scheme has no list of variable codings');
    }
    const unitToUpdate = await this.unitsRepository.findOne({
      where: { id: unitId }
    });
    unitToUpdate.scheme = unitSchemeDto.scheme;
    unitToUpdate.schemeType = unitSchemeDto.schemeType;
    unitToUpdate.lastChangedScheme = schemeDate;
    unitToUpdate.lastChangedSchemeUser = userName;
    await this.unitsRepository.save(unitToUpdate);
  }
}
