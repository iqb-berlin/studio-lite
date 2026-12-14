import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { createMock, DeepMocked } from '@golevelup/ts-jest';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { VariableInfo } from '@iqbspecs/variable-info/variable-info.interface';
import { UnitDefinitionDto, UnitMetadataValues, UnitSchemeDto } from '@studio-lite-lib/api-dto';
import { UnitDependency } from '@studio-lite/shared-code';
import { UnitDefinitionService } from './unit-definition.service';
import Unit from '../entities/unit.entity';
import UnitDefinition from '../entities/unit-definition.entity';

describe('UnitDefinitionService', () => {
  let service: UnitDefinitionService;
  let unitsRepository: DeepMocked<Repository<Unit>>;
  let unitDefinitionsRepository: DeepMocked<Repository<UnitDefinition>>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UnitDefinitionService,
        {
          provide: getRepositoryToken(Unit),
          useValue: createMock<Repository<Unit>>()
        },
        {
          provide: getRepositoryToken(UnitDefinition),
          useValue: createMock<Repository<UnitDefinition>>()
        }
      ]
    }).compile();

    service = module.get<UnitDefinitionService>(UnitDefinitionService);
    unitsRepository = module.get(getRepositoryToken(Unit));
    unitDefinitionsRepository = module.get(getRepositoryToken(UnitDefinition));
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('findOnesDefinition', () => {
    it('should return definition', async () => {
      unitsRepository.findOne.mockResolvedValue({ id: 1, workspaceId: 1 } as Unit);
      unitDefinitionsRepository.findOne.mockResolvedValue({ data: 'xml' } as UnitDefinition);

      const result = await service.findOnesDefinition(1);
      expect(result.definition).toBe('xml');
    });

    it('should return the stored definition type', async () => {
      unitsRepository.findOne.mockResolvedValue({ id: 1, workspaceId: 1 } as Unit);
      unitDefinitionsRepository.findOne.mockResolvedValue(
        { data: 'xml', type: 'aspect-unit-definition@4.12.0' } as UnitDefinition
      );

      const result = await service.findOnesDefinition(1);
      expect(result.definitionType).toBe('aspect-unit-definition@4.12.0');
    });

    it('should leave the definition type out when none is stored', async () => {
      unitsRepository.findOne.mockResolvedValue({ id: 1, workspaceId: 1 } as Unit);
      unitDefinitionsRepository.findOne.mockResolvedValue({ data: 'xml', type: null } as UnitDefinition);

      const result = await service.findOnesDefinition(1);
      expect(result).not.toHaveProperty('definitionType');
    });

    it('should hand out the stored dependency lists (#1602)', async () => {
      const geogebra = { id: 'GeoGebra.itcr.zip', type: 'FILE_TO_UNPACK' as const };
      unitsRepository.findOne.mockResolvedValue({ id: 1, workspaceId: 1 } as Unit);
      unitDefinitionsRepository.findOne.mockResolvedValue(
        { data: 'xml', dependenciesToPlay: [geogebra], dependenciesToEdit: [] } as UnitDefinition
      );

      const result = await service.findOnesDefinition(1);

      expect(result.dependenciesToPlay).toEqual([geogebra]);
      expect(result.dependenciesToEdit).toEqual([]);
    });

    it('should hand out both dependency lists as one, and none for a unit without a definition', async () => {
      const geogebra = { id: 'GeoGebra.itcr.zip', type: 'FILE_TO_UNPACK' as const };
      const calc = { id: 'CALC', type: 'WIDGET' as const };
      unitDefinitionsRepository.findOne.mockResolvedValueOnce(
        { dependenciesToPlay: [calc], dependenciesToEdit: [geogebra] } as UnitDefinition
      );
      unitDefinitionsRepository.findOne.mockResolvedValueOnce(null);

      expect(await service.findOnesDependencies(1)).toEqual([calc, geogebra]);
      expect(await service.findOnesDependencies(2)).toEqual([]);
    });

    it('should give a unit without a stored definition an empty one', async () => {
      unitsRepository.findOne.mockResolvedValue({ id: 1, workspaceId: 1 } as Unit);
      unitDefinitionsRepository.findOne.mockResolvedValue(null);

      expect((await service.findOnesDefinition(1)).definition).toBe('');
    });
  });

  // the export dialog offers the widgets only for units that name one (#2435)
  describe('findUnitIdsWithWidgets', () => {
    it('should name the units with a widget to play or to edit, not those with files alone', async () => {
      const definition = (unitId: number, toPlay: UnitDependency[], toEdit: UnitDependency[]) => (
        { unitId, dependenciesToPlay: toPlay, dependenciesToEdit: toEdit } as UnitDefinition
      );
      const widget: UnitDependency = { id: 'CALC', type: 'WIDGET' };
      const file: UnitDependency = { id: 'sheet.pdf', type: 'FILE' };
      unitDefinitionsRepository.find.mockResolvedValue([
        definition(1, [file, widget], []),
        definition(2, [], [widget]),
        definition(3, [file], [file]),
        definition(4, null, null)
      ]);

      expect(await service.findUnitIdsWithWidgets([1, 2, 3, 4])).toEqual(new Set([1, 2]));
    });

    it('should not ask the database for no units', async () => {
      expect(await service.findUnitIdsWithWidgets([])).toEqual(new Set());
      expect(unitDefinitionsRepository.find).not.toHaveBeenCalled();
    });
  });

  describe('findOnesScheme', () => {
    // The schemer reads the variables from here and knows only the 1.x spelling (#1708).
    it('should hand out a variable list stored in 2.x in the 1.x spelling', async () => {
      const storedIn2x = {
        id: 'geo1',
        type: 'STRING',
        format: 'GGB_FILE',
        multiple: false,
        nullable: false,
        values: [],
        valuePositionLabels: []
      } as unknown as VariableInfo;
      unitsRepository.findOne.mockResolvedValue({ scheme: '{}', variables: [storedIn2x] } as Unit);

      const result = await service.findOnesScheme(1);

      expect(result.variables).toEqual([{
        ...storedIn2x, type: 'string', format: 'ggb-file', page: ''
      }]);
    });

    it('should keep a missing variable list missing', async () => {
      unitsRepository.findOne.mockResolvedValue({ scheme: '{}', variables: null } as Unit);
      const result = await service.findOnesScheme(1);
      expect(result.variables).toBeNull();
    });
  });

  describe('patchDefinition', () => {
    // Saving from the editor and importing both end up here. The list is stored in the spelling it
    // came in; readers that know only 1.x get it converted on the way out (#1708).
    it('should store a variable list in the spelling it was sent in', async () => {
      unitsRepository.findOne.mockResolvedValue({ id: 1 } as Unit);
      unitDefinitionsRepository.findOne.mockResolvedValue({ id: 1 } as UnitDefinition);
      const sentByA20Editor = {
        id: 'geo1',
        alias: 'geo1',
        type: 'STRING',
        format: 'GGB_FILE',
        multiple: false,
        nullable: false,
        values: [],
        valuePositionLabels: []
      } as unknown as VariableInfo;

      await service.patchDefinition(1, { definition: 'xml', variables: [sentByA20Editor] }, 'user', new Date());

      const stored = unitsRepository.save.mock.calls[0][0] as Unit;
      expect(stored.variables).toEqual([sentByA20Editor]);
    });

    // The frontend brings the items in line with the variables when it saves (#1361). The definition
    // names only the base variables, so an item of a derived variable lost it here (#1853).
    it('should leave the items in the stored metadata alone', async () => {
      const metadata = {
        items: [{ uuid: 'u-1', variableReadOnlyId: 'sum', variableId: 'Summe' }]
      } as unknown as UnitMetadataValues;
      unitsRepository.findOne.mockResolvedValue({ id: 1, metadata: structuredClone(metadata) } as Unit);
      unitDefinitionsRepository.findOne.mockResolvedValue({ id: 1 } as UnitDefinition);

      await service.patchDefinition(
        1,
        { definition: 'xml', variables: [{ id: 'text_1', alias: 'Antwort' } as VariableInfo] },
        'user',
        new Date()
      );

      const stored = unitsRepository.save.mock.calls[0][0] as Unit;
      expect(stored.metadata).toEqual(metadata);
    });

    // Without a definition stored or sent, a row with empty data failed with 500 and the variables were lost (#2479).
    // Nor is there a change of a definition to date: changeset jojohoch:5 emptied such dates (#2261).
    it.each([undefined, null])('should store the variables of a unit without a definition, sent as %p, create none',
      async definition => {
        unitsRepository.findOne.mockResolvedValue({ id: 1 } as Unit);
        unitDefinitionsRepository.findOne.mockResolvedValue(null);

        await service.patchDefinition(1, { definition, variables: [{ id: 'v1' } as VariableInfo] }, 'user', new Date());

        expect(unitDefinitionsRepository.save).not.toHaveBeenCalled();
        const stored = unitsRepository.save.mock.calls[0][0] as Unit;
        expect(stored.variables).toEqual([{ id: 'v1' }]);
        expect(stored.lastChangedDefinition).toBeNull();
        expect(stored.lastChangedDefinitionUser).toBeNull();
      });

    // A definition sent as null emptied the stored one and failed with 500 (#2479). Sent as null or left out, the
    // variables of a unit with a definition change it, as they always did.
    it.each([undefined, null])('should leave a stored definition alone when it is sent as %p, and date the change',
      async definition => {
        const date = new Date();
        unitsRepository.findOne.mockResolvedValue({ id: 1 } as Unit);
        unitDefinitionsRepository.findOne.mockResolvedValue({ id: 1, data: 'xml' } as UnitDefinition);

        await service.patchDefinition(1, { definition, variables: [{ id: 'v1' } as VariableInfo] }, 'user', date);

        expect((unitDefinitionsRepository.save.mock.calls[0][0] as UnitDefinition).data).toBe('xml');
        const stored = unitsRepository.save.mock.calls[0][0] as Unit;
        expect(stored.lastChangedDefinition).toBe(date);
        expect(stored.lastChangedDefinitionUser).toBe('user');
      });

    // An empty definition is none, for its date as for the import (#2261).
    it('should store an empty definition without a date', async () => {
      unitsRepository.findOne.mockResolvedValue({ id: 1 } as Unit);
      unitDefinitionsRepository.findOne.mockResolvedValue(null);
      unitDefinitionsRepository.create.mockImplementation(entity => entity as UnitDefinition);

      await service.patchDefinition(1, { definition: '' }, 'user', new Date());

      expect((unitDefinitionsRepository.save.mock.calls[0][0] as UnitDefinition).data).toBe('');
      const stored = unitsRepository.save.mock.calls[0][0] as Unit;
      expect(stored.lastChangedDefinition).toBeNull();
      expect(stored.lastChangedDefinitionUser).toBeNull();
    });

    // The coding scheme follows the variables a saved definition brings along.
    describe('with a coding scheme', () => {
      const patchVariables = async (scheme: string | undefined, variables: Partial<VariableInfo>[]) => {
        unitsRepository.findOne.mockResolvedValue({ id: 1, scheme } as Unit);
        unitDefinitionsRepository.findOne.mockResolvedValue({ id: 1 } as UnitDefinition);
        await service.patchDefinition(1, { definition: 'xml', variables: variables as VariableInfo[] }, 'user', null);
        return unitsRepository.save.mock.calls[0][0] as Unit;
      };

      // A coding of a variable without value has nothing to code once the variable is gone; a base
      // coding stays, so that the schemer shows it as orphaned.
      it('should drop the codings of variables without value that are gone and update the aliases', async () => {
        const scheme = JSON.stringify({
          variableCodings: [
            { id: 'kept-no-value', sourceType: 'BASE_NO_VALUE', alias: 'old' },
            { id: 'gone-no-value', sourceType: 'BASE_NO_VALUE', alias: 'old' },
            { id: 'kept-base', sourceType: 'BASE', alias: 'old' },
            { id: 'gone-base', sourceType: 'BASE', alias: 'stays' },
            { id: 'derived', sourceType: 'SUM_CODE', alias: 'stays' }
          ]
        });

        const unit = await patchVariables(scheme, [{ id: 'kept-no-value', alias: 'neu' }, { id: 'kept-base' }]);

        expect(JSON.parse(unit.scheme).variableCodings.map(({ id, alias }) => ({ id, alias }))).toEqual([
          { id: 'kept-no-value', alias: 'neu' },
          { id: 'kept-base', alias: 'kept-base' },
          { id: 'gone-base', alias: 'stays' },
          { id: 'derived', alias: 'stays' }
        ]);
      });

      it('should leave a scheme without a list of codings as it is', async () => {
        const unit = await patchVariables('{"version":"3.0"}', [{ id: 'v1' }]);

        expect(unit.scheme).toBe('{"version":"3.0"}');
      });

      // A scheme stored before 9.3.0 may be no JSON object at all; saving the definition then failed
      // and stored the definition without its variables (#2057)
      it.each(['{broken', 'null'])('should store the variables and leave the scheme %s as it is', async scheme => {
        const unit = await patchVariables(scheme, [{ id: 'v1' }]);

        expect(unit.variables).toEqual([{ id: 'v1' }]);
        expect(unit.scheme).toBe(scheme);
      });

      it('should store the variables of a unit that has no scheme yet', async () => {
        const unit = await patchVariables(undefined, [{ id: 'v1' }]);

        expect(unit.variables).toEqual([{ id: 'v1' }]);
        expect(unit.scheme).toBeUndefined();
      });
    });

    // The type belongs to the definition it came with (#1368).
    describe('with a definition type', () => {
      const savedDefinition = () => unitDefinitionsRepository.save.mock.calls[0][0] as UnitDefinition;

      beforeEach(() => {
        unitsRepository.findOne.mockResolvedValue({ id: 1 } as Unit);
      });

      it('should clear the stored type when a definition comes without one', async () => {
        unitDefinitionsRepository.findOne.mockResolvedValue(
          { id: 1, type: 'aspect-unit-definition@4.11.0' } as UnitDefinition
        );

        await service.patchDefinition(1, { definition: 'xml' }, 'user', new Date());

        expect(savedDefinition().type).toBeNull();
      });

      it('should leave the stored type alone when only the variables change', async () => {
        unitDefinitionsRepository.findOne.mockResolvedValue(
          { id: 1, type: 'aspect-unit-definition@4.11.0' } as UnitDefinition
        );

        await service.patchDefinition(
          1,
          { variables: [], definitionType: 'aspect-unit-definition@4.12.0' },
          'user',
          new Date()
        );

        expect(savedDefinition().type).toBe('aspect-unit-definition@4.11.0');
      });

      it('should store the type on a definition created by this call', async () => {
        unitDefinitionsRepository.findOne.mockResolvedValue(null);
        unitDefinitionsRepository.create.mockImplementation(entity => entity as UnitDefinition);

        await service.patchDefinition(
          1,
          { definition: 'xml', definitionType: 'aspect-unit-definition@4.12.0' },
          'user',
          new Date()
        );

        expect(unitDefinitionsRepository.create).toHaveBeenCalledWith(
          expect.objectContaining({ type: 'aspect-unit-definition@4.12.0', unitId: 1 })
        );
      });
    });

    // What the unit needs to be played and edited, as the editor reports it (#1602).
    describe('with dependencies', () => {
      const geogebra = { id: 'GeoGebra.itcr.zip', type: 'FILE_TO_UNPACK' as const };
      const stored = { id: 1, dependenciesToPlay: [geogebra], dependenciesToEdit: [geogebra] };
      const savedDefinition = () => unitDefinitionsRepository.save.mock.calls[0][0] as UnitDefinition;

      beforeEach(() => {
        unitsRepository.findOne.mockResolvedValue({ id: 1 } as Unit);
      });

      it('should store lists sent without a definition', async () => {
        unitDefinitionsRepository.findOne.mockResolvedValue({ id: 1 } as UnitDefinition);

        await service.patchDefinition(1, { dependenciesToPlay: [geogebra] }, 'user', null);

        expect(savedDefinition().dependenciesToPlay).toEqual([geogebra]);
      });

      it('should leave the stored lists alone when none are sent', async () => {
        unitDefinitionsRepository.findOne.mockResolvedValue({ ...stored } as UnitDefinition);

        await service.patchDefinition(1, { definition: 'xml' }, 'user', null);

        expect(savedDefinition().dependenciesToPlay).toEqual([geogebra]);
        expect(savedDefinition().dependenciesToEdit).toEqual([geogebra]);
      });
    });
  });

  // #2299: the import read the unit and its definition before it wrote either
  describe('for an import', () => {
    it('should insert the definition and write the variables and the date into the unit, reading neither', async () => {
      const variables = [{ id: 'v1' }] as VariableInfo[];
      const date = new Date('2025-12-19T19:13:44.574Z');
      const dependenciesToPlay = [
        { id: 'PERIODIC_TABLE', type: 'WIDGET' },
        { id: 'x', type: 'ARCHIVE' }
      ] as UnitDefinitionDto['dependenciesToPlay'];

      await service.storeImportedDefinition(1, { definition: 'xml', variables, dependenciesToPlay }, date);

      expect(unitDefinitionsRepository.insert).toHaveBeenCalledWith({
        unitId: 1, data: 'xml', type: null, dependenciesToPlay: [{ id: 'PERIODIC_TABLE', type: 'WIDGET' }]
      });
      expect(unitsRepository.update).toHaveBeenCalledWith(1, {
        lastChangedDefinition: date, lastChangedDefinitionUser: null, variables
      });
      expect(unitsRepository.findOne).not.toHaveBeenCalled();
      expect(unitDefinitionsRepository.findOne).not.toHaveBeenCalled();
    });
  });

  describe('patchScheme', () => {
    it('should save scheme', async () => {
      unitsRepository.findOne.mockResolvedValue({ id: 1 } as Unit);
      await service.patchScheme(
        1,
        { scheme: '{"variableCodings": []}', schemeType: 't' } as UnitSchemeDto,
        'user',
        new Date()
      );
      expect(unitsRepository.save).toHaveBeenCalled();
    });

    // what counts as a scheme is tested in utils/coding-scheme.spec.ts
    it('should refuse a scheme without a list of codings', async () => {
      await expect(service.patchScheme(1, { scheme: '{}', schemeType: 't' }, 'user', new Date()))
        .rejects.toThrow(BadRequestException);
      expect(unitsRepository.save).not.toHaveBeenCalled();
    });
  });
});
