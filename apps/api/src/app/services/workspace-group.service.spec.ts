import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { EntityManager, In, Repository } from 'typeorm';
import { createMock, DeepMocked } from '@golevelup/ts-jest';
import {
  CreateWorkspaceGroupDto, UnitRichNoteTagDto, WorkspaceGroupFullDto, WorkspaceGroupSettingsDto
} from '@studio-lite-lib/api-dto';
import { WorkspaceGroupService } from './workspace-group.service';
import WorkspaceGroup from '../entities/workspace-group.entity';
import WorkspaceGroupAdmin from '../entities/workspace-group-admin.entity';
import Workspace from '../entities/workspace.entity';
import Unit from '../entities/unit.entity';
import UnitRichNote from '../entities/unit-rich-note.entity';
import { SettingService } from './setting.service';

describe('WorkspaceGroupService', () => {
  let service: WorkspaceGroupService;
  let groupRepository: Repository<WorkspaceGroup>;
  let groupAdminRepository: Repository<WorkspaceGroupAdmin>;
  let settingService: DeepMocked<SettingService>;

  const mockRepository = {
    find: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    delete: jest.fn(),
    manager: { transaction: jest.fn() }
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WorkspaceGroupService,
        {
          provide: getRepositoryToken(WorkspaceGroup),
          useValue: mockRepository
        },
        {
          provide: getRepositoryToken(WorkspaceGroupAdmin),
          useValue: mockRepository
        },
        {
          provide: SettingService,
          useValue: createMock<SettingService>()
        }
      ]
    }).compile();

    service = module.get<WorkspaceGroupService>(WorkspaceGroupService);
    groupRepository = module.get<Repository<WorkspaceGroup>>(getRepositoryToken(WorkspaceGroup));
    groupAdminRepository = module.get<Repository<WorkspaceGroupAdmin>>(getRepositoryToken(WorkspaceGroupAdmin));
    settingService = module.get(SettingService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('findAll', () => {
    it('should return all groups if no user provided', async () => {
      const groups = [{ id: 1, name: 'g1' }] as WorkspaceGroup[];
      mockRepository.find.mockResolvedValue(groups);

      const result = await service.findAll();
      expect(result).toHaveLength(1);
    });

    it('should sort the groups as a dictionary does (#1872)', async () => {
      mockRepository.find
        .mockResolvedValue([{ id: 1, name: 'Zebra' }, { id: 2, name: 'apfel' }, { id: 3, name: 'Ärger' }]);

      const result = await service.findAll();

      expect(result.map(group => group.name)).toEqual(['apfel', 'Ärger', 'Zebra']);
    });

    it('should filter by user access', async () => {
      const userId = 1;
      const adminEntries = [{ workspaceGroupId: 1 }] as WorkspaceGroupAdmin[];
      const groups = [{ id: 1, name: 'g1' }, { id: 2, name: 'g2' }] as WorkspaceGroup[];

      // Mock for groupAdminRepository.find
      mockRepository.find.mockImplementation(args => {
        if (args && args.where && args.where.userId) return Promise.resolve(adminEntries);
        return Promise.resolve(groups);
      });

      const result = await service.findAll(userId);
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe(1);
    });

    // An empty selection must not fall through to "all groups".
    it('should return no group to a user who administers none', async () => {
      mockRepository.find.mockImplementation(args => Promise.resolve(
        args?.where?.userId ? [] : [{ id: 1, name: 'g1' }] as WorkspaceGroup[]
      ));

      expect(await service.findAll(1)).toEqual([]);
    });
  });

  describe('findOne', () => {
    it('should return group', async () => {
      const group = { id: 1, name: 'g1' } as WorkspaceGroup;
      mockRepository.findOne.mockResolvedValue(group);

      const result = await service.findOne(1);
      expect(result.id).toBe(1);
    });

    it('should throw if not found', async () => {
      mockRepository.findOne.mockResolvedValue(null);
      await expect(service.findOne(1)).rejects.toThrow();
    });
  });

  describe('create', () => {
    // #1570: a group can be created with a profile selection in the same request,
    // so this path must canonicalize just like patch does.
    it('canonicalizes the profile selection ids of a new group', async () => {
      mockRepository.create.mockImplementation(group => group as WorkspaceGroup);
      mockRepository.save.mockResolvedValue({ id: 7 } as WorkspaceGroup);

      await service.create({
        name: 'neu',
        settings: {
          profiles: [
            { id: 'https://raw.githubusercontent.com/iqb-vocabs/p11/master/unit.json', label: 'MA unit' },
            { id: 'https://example.org/own/profile.json', label: 'eigenes' }
          ]
        }
      } as CreateWorkspaceGroupDto);

      expect(groupRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          settings: expect.objectContaining({
            profiles: [
              { id: 'https://w3id.org/iqb/p11/unit/', label: 'MA unit' },
              { id: 'https://example.org/own/profile.json', label: 'eigenes' }
            ]
          })
        })
      );
    });

    // Nothing validates the body: an id sent along had save overwrite that group (#2030)
    it('should take nothing from the body but the name and the settings', async () => {
      mockRepository.create.mockImplementation(group => group as WorkspaceGroup);
      mockRepository.save.mockResolvedValue({ id: 7 } as WorkspaceGroup);
      const body: CreateWorkspaceGroupDto & { id: number } = { name: 'neu', settings: {}, id: 99 };

      await service.create(body);

      expect(mockRepository.create.mock.calls[0][0]).toEqual({ name: 'neu', settings: {} });
    });

    // #2091: the migrations on the settings column take them for an object; the body is mistyped on purpose
    it.each([[['a']], ['text'], [null]])('should refuse settings that are no object: %j', async settings => {
      await expect(service.create({ name: 'neu', settings } as CreateWorkspaceGroupDto))
        .rejects.toThrow(BadRequestException);
      expect(mockRepository.save).not.toHaveBeenCalled();
    });
  });

  describe('patch', () => {
    it('should update group', async () => {
      const group = { id: 1, name: 'old' } as WorkspaceGroup;
      mockRepository.findOne.mockResolvedValue(group);

      const settings: WorkspaceGroupSettingsDto = { defaultEditor: 'e', defaultPlayer: 'p', defaultSchemer: 's' };
      const dto: WorkspaceGroupFullDto = { id: 1, name: 'new', settings };

      await service.patch(1, dto);
      expect(group.name).toBe('new');
      expect(groupRepository.save).toHaveBeenCalled();
    });

    // #1570: the group's profile selection feeds every workspace's profile pick,
    // and those are compared exactly.
    it('canonicalizes the profile selection ids before storing them', async () => {
      const group = { id: 1, name: 'g' } as WorkspaceGroup;
      mockRepository.findOne.mockResolvedValue(group);

      const settings: WorkspaceGroupSettingsDto = {
        defaultEditor: '',
        defaultPlayer: '',
        defaultSchemer: '',
        profiles: [
          { id: 'https://raw.githubusercontent.com/iqb-vocabs/p11/master/unit.json', label: 'MA unit' },
          { id: 'https://w3id.org/iqb/p11/item', label: 'MA item' },
          { id: 'https://example.org/own/profile.json', label: 'eigenes' }
        ]
      };

      await service.patch(1, { id: 1, name: 'g', settings } as WorkspaceGroupFullDto);

      expect((group.settings as WorkspaceGroupSettingsDto).profiles).toEqual([
        { id: 'https://w3id.org/iqb/p11/unit/', label: 'MA unit' },
        { id: 'https://w3id.org/iqb/p11/item/', label: 'MA item' },
        { id: 'https://example.org/own/profile.json', label: 'eigenes' }
      ]);
    });

    it('leaves settings without a profile selection untouched', async () => {
      const group = { id: 1, name: 'g' } as WorkspaceGroup;
      mockRepository.findOne.mockResolvedValue(group);

      const settings: WorkspaceGroupSettingsDto = {
        defaultEditor: 'e', defaultPlayer: 'p', defaultSchemer: 's'
      };

      await service.patch(1, { id: 1, name: 'g', settings } as WorkspaceGroupFullDto);

      expect(group.settings).toMatchObject({ defaultEditor: 'e' });
    });

    // A rename and a change of the settings are sent on their own; neither may reset the other (#1960).
    it('should keep the name when only settings are sent, and add them to the stored ones', async () => {
      const group = { id: 1, name: 'g', settings: { defaultEditor: 'e' } } as WorkspaceGroup;
      mockRepository.findOne.mockResolvedValue(group);

      await service.patch(1, { id: 1, settings: { defaultPlayer: 'p' } } as WorkspaceGroupFullDto);

      expect(group.name).toBe('g');
      expect(group.settings).toEqual({ defaultEditor: 'e', defaultPlayer: 'p' });
    });

    it('should keep the settings when only the name is sent', async () => {
      const group = { id: 1, name: 'g', settings: { defaultEditor: 'e' } } as WorkspaceGroup;
      mockRepository.findOne.mockResolvedValue(group);

      await service.patch(1, { id: 1, name: 'neu' } as WorkspaceGroupFullDto);

      expect(group.name).toBe('neu');
      expect(group.settings).toEqual({ defaultEditor: 'e' });
    });

    // #2091: spread into the stored settings, a list or a text left keys "0", "1", ... there. The body is
    // mistyped on purpose, and it is refused before the group is read, so a missing group answers 400 as well.
    it.each([[['a']], ['text'], [null]])('should refuse settings that are no object: %j', async settings => {
      mockRepository.findOne.mockResolvedValue(null);

      await expect(service.patch(1, { id: 1, name: 'g', settings } as unknown as WorkspaceGroupFullDto))
        .rejects.toThrow(BadRequestException);
      expect(mockRepository.save).not.toHaveBeenCalled();
    });

    // #2092: the interface trips over these: the unit list and the states page over states, the settings
    // dialogs over profiles, the tags form over a list that mixes texts with anything else
    it.each([
      [{ states: 'x' }], [{ states: [null] }], [{ states: [{ label: 'a' }] }], [{ states: [{ id: 'abc' }] }],
      [{ profiles: 5 }], [{ profiles: ['id'] }], [{ profiles: [{ id: 5 }] }],
      [{ lastStateId: 'abc' }], [{ richNoteTags: ['https://a.example', 5] }],
      // #1358: a package per package name
      [{ chosenResourcePackages: ['GeoGebra-5.3'] }], [{ chosenResourcePackages: { GeoGebra: 5 } }]
    ])('should refuse malformed fields in the settings: %j', async settings => {
      mockRepository.findOne.mockResolvedValue({ id: 1, name: 'g', settings: {} });

      await expect(service.patch(1, { id: 1, settings } as unknown as WorkspaceGroupFullDto))
        .rejects.toThrow(BadRequestException);
      expect(mockRepository.save).not.toHaveBeenCalled();
    });

    // #2092: older data holds state ids as text, rich note tags may name a vocabulary by its URL,
    // and every reader takes null for none
    it('should take state ids as text, a vocabulary URL as tags, and null', async () => {
      const group = { id: 1, name: 'g', settings: {} } as WorkspaceGroup;
      mockRepository.findOne.mockResolvedValue(group);
      const settings = {
        states: [{ id: '3', label: 'alt' }],
        profiles: null,
        lastStateId: null,
        richNoteTags: 'https://example.org/vocabulary',
        chosenResourcePackages: { GeoGebra: 'GeoGebra-5.3' }
      };

      await service.patch(1, { id: 1, settings } as unknown as WorkspaceGroupFullDto);

      expect(group.settings).toEqual(settings);
    });

    // #2368: the notes stood under "unassigned", with nothing to say what their tag had been
    describe('a change of the rich note tags', () => {
      const tag = (id: string, value: string) => ({ id, label: [{ lang: 'de', value }] }) as UnitRichNoteTagDto;
      const groupWithOwnTag = () => ({ id: 1, name: 'g', settings: { richNoteTags: [tag('own', 'Own')] } }) as
        unknown as WorkspaceGroup;
      let manager: DeepMocked<EntityManager>;
      let notesRepository: DeepMocked<Repository<UnitRichNote>>;

      beforeEach(() => {
        manager = createMock<EntityManager>();
        // workspace 3 of the group, with unit 30 and its note 31 under the group's own tag
        manager.find
          .mockResolvedValueOnce([{ id: 3 }] as Workspace[])
          .mockResolvedValueOnce([{ id: 30 }] as Unit[]);
        notesRepository = createMock<Repository<UnitRichNote>>();
        notesRepository.find.mockResolvedValue([{ id: 31, tagId: 'own', tagLabel: null }] as UnitRichNote[]);
        manager.getRepository.mockReturnValue(notesRepository as unknown as Repository<never>);
        mockRepository.manager.transaction.mockImplementation(
          async (work: (entityManager: EntityManager) => Promise<unknown>) => work(manager)
        );
        // a group without tags of its own has the global ones
        settingService.findUnitRichNoteTagsFor.mockImplementation(async settings => {
          const own = (settings as WorkspaceGroupSettingsDto)?.richNoteTags as UnitRichNoteTagDto[];
          return own?.length ? own : [tag('global', 'Global')];
        });
      });

      it.each([
        ['other tags', [tag('new', 'New')]],
        ['none, so that the global ones apply', []]
      ])('should give the notes of the group the names of the tags that go, for %s', async (_, richNoteTags) => {
        const group = groupWithOwnTag();
        mockRepository.findOne.mockResolvedValue(group);

        await service.patch(1, { id: 1, settings: { richNoteTags } } as unknown as WorkspaceGroupFullDto);

        expect(manager.find).toHaveBeenCalledWith(Workspace, { where: { groupId: In([1]) }, select: { id: true } });
        expect(notesRepository.update).toHaveBeenCalledWith({ id: In([31]) }, { tagLabel: 'Own' });
        expect(manager.save).toHaveBeenCalledWith(WorkspaceGroup, group);
        expect((group.settings as WorkspaceGroupSettingsDto).richNoteTags).toEqual(richNoteTags);
      });

      it('should read no notes when the form sends the tags as they are', async () => {
        const group = groupWithOwnTag();
        mockRepository.findOne.mockResolvedValue(group);

        await service.patch(1, {
          id: 1, settings: { richNoteTags: [tag('own', 'Own')], states: [{ id: 1, label: 'neu' }] }
        } as unknown as WorkspaceGroupFullDto);

        expect(mockRepository.manager.transaction).not.toHaveBeenCalled();
        expect(settingService.findUnitRichNoteTagsFor).not.toHaveBeenCalled();
        expect(mockRepository.save).toHaveBeenCalledWith(group);
      });
    });
  });

  describe('setWorkspaceGroupAdminsByUser', () => {
    it('should update group admins', async () => {
      const userId = 1;
      const groups = [10];
      mockRepository.delete.mockResolvedValue({ affected: 1 });

      await service.setWorkspaceGroupAdminsByUser(userId, groups);

      expect(groupAdminRepository.delete).toHaveBeenCalledWith({ userId });
      expect(groupAdminRepository.save).toHaveBeenCalled();
    });
  });
});
