import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, Logger } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { EntityManager, In, Repository } from 'typeorm';
import { createMock, DeepMocked } from '@golevelup/ts-jest';
import {
  ConfigDto, AppLogoDto, EffectsDto, UnitExportConfigDto, MissingsProfilesDto,
  ProfilesRegistryDto, EmailTemplateDto, UnitRichNoteTagDto, MetadataVocabularyDto, UnitValidationDto
} from '@studio-lite-lib/api-dto';
import Setting from '../entities/setting.entity';
import WorkspaceGroup from '../entities/workspace-group.entity';
import Workspace from '../entities/workspace.entity';
import Unit from '../entities/unit.entity';
import UnitRichNote from '../entities/unit-rich-note.entity';
import { UsersService } from './users.service';
import { SettingService } from './setting.service';
import { MetadataVocabularyService } from './metadata-vocabulary.service';

describe('SettingService', () => {
  let service: SettingService;
  let settingsRepository: DeepMocked<Repository<Setting>>;
  let workspaceGroupRepository: DeepMocked<Repository<WorkspaceGroup>>;
  let usersService: DeepMocked<UsersService>;
  let metadataVocabularyService: DeepMocked<MetadataVocabularyService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SettingService,
        {
          provide: getRepositoryToken(Setting),
          useValue: createMock<Repository<Setting>>()
        },
        {
          provide: getRepositoryToken(WorkspaceGroup),
          useValue: createMock<Repository<WorkspaceGroup>>()
        },
        {
          provide: UsersService,
          useValue: createMock<UsersService>()
        },
        {
          provide: MetadataVocabularyService,
          useValue: createMock<MetadataVocabularyService>()
        }
      ]
    }).compile();

    service = module.get<SettingService>(SettingService);
    settingsRepository = module.get(getRepositoryToken(Setting));
    workspaceGroupRepository = module.get(getRepositoryToken(WorkspaceGroup));
    usersService = module.get(UsersService);
    metadataVocabularyService = module.get(MetadataVocabularyService);
    metadataVocabularyService.getStoredMetadataVocabularyById.mockResolvedValue(null);
  });

  describe('findConfig', () => {
    it('should return config if setting exists', async () => {
      const config: Partial<ConfigDto> = { appTitle: { de: 'Test', en: 'Test EN' }, hasUsers: true };
      const setting = { key: 'config', content: JSON.stringify(config) } as Setting;
      settingsRepository.findOne.mockResolvedValue(setting);
      usersService.hasUsers.mockResolvedValue(true);

      const result = await service.findConfig();
      expect(result.appTitle).toEqual({ de: 'Test', en: 'Test EN' });
      expect(result.hasUsers).toBe(true);
    });

    // Stored before the texts had languages: each text is a plain string and counts as German (#2186)
    it('should read the texts of a config stored as plain strings as the German ones', async () => {
      const setting = {
        key: 'config',
        content: JSON.stringify({
          appTitle: 'Studio', introHtml: '<p>Willkommen</p>', globalWarningText: '', globalWarningExpiredHour: 3
        })
      } as Setting;
      settingsRepository.findOne.mockResolvedValue(setting);

      const result = await service.findConfig();
      expect(result.appTitle).toEqual({ de: 'Studio' });
      expect(result.introHtml).toEqual({ de: '<p>Willkommen</p>' });
      expect(result.imprintHtml).toEqual({});
      expect(result.globalWarningText).toEqual({ de: '' });
      expect(result.globalWarningExpiredHour).toBe(3);
    });

    // The API has no text of its own for the start page and the imprint, in any language (#132, #2186)
    it('should return the title and no texts if setting does not exist', async () => {
      settingsRepository.findOne.mockResolvedValue(null);
      usersService.hasUsers.mockResolvedValue(false);

      const result = await service.findConfig();
      expect(result.appTitle).toEqual({ de: 'IQB-Studio' });
      expect(result.introHtml).toEqual({});
      expect(result.imprintHtml).toEqual({});
      expect(result.hasUsers).toBe(false);
    });
  });

  describe('patchConfig', () => {
    it('should update existing config', async () => {
      const setting = { key: 'config', content: '{}' } as Setting;
      settingsRepository.findOne.mockResolvedValue(setting);

      await service.patchConfig({ appTitle: { de: 'Neu', en: 'New' } } as unknown as ConfigDto);
      expect(settingsRepository.save).toHaveBeenCalled();
      expect(JSON.parse(setting.content).appTitle).toEqual({ de: 'Neu', en: 'New' });
    });

    // A frontend from before #2186, still open after the update, sends plain strings
    it('should store a text sent as a plain string as the German one', async () => {
      settingsRepository.findOne.mockResolvedValue(null);
      settingsRepository.create.mockImplementation(entity => entity as Setting);

      await service.patchConfig({ appTitle: 'New', globalWarningText: 'Achtung' } as unknown as ConfigDto);
      expect(settingsRepository.create).toHaveBeenCalled();
      const saved = settingsRepository.save.mock.calls[0][0] as Setting;
      expect(JSON.parse(saved.content)).toEqual(expect.objectContaining({
        appTitle: { de: 'New' }, globalWarningText: { de: 'Achtung' }, introHtml: {}
      }));
    });
  });

  describe('findAppLogo', () => {
    it('should return null if not found', async () => {
      settingsRepository.findOne.mockResolvedValue(null);
      expect(await service.findAppLogo()).toBeNull();
    });

    it('should return parsed logo', async () => {
      const setting = { key: 'app-logo', content: JSON.stringify({ data: 'logo' }) } as Setting;
      settingsRepository.findOne.mockResolvedValue(setting);
      const result = await service.findAppLogo();
      expect(result).toEqual({ data: 'logo' });
    });
  });

  describe('patchAppLogo', () => {
    it('should update logo', async () => {
      const setting = { key: 'app-logo', content: '{}' } as Setting;
      settingsRepository.findOne.mockResolvedValue(setting);
      await service.patchAppLogo({} as AppLogoDto);
      expect(settingsRepository.save).toHaveBeenCalled();
    });

    it('should create logo', async () => {
      settingsRepository.findOne.mockResolvedValue(null);
      settingsRepository.create.mockReturnValue({} as Setting);
      await service.patchAppLogo({} as AppLogoDto);
      expect(settingsRepository.create).toHaveBeenCalled();
      expect(settingsRepository.save).toHaveBeenCalled();
    });
  });

  describe('findEffects', () => {
    it('should answer no snow while no effects are stored (#2221)', async () => {
      settingsRepository.findOne.mockResolvedValue(null);
      expect(await service.findEffects()).toEqual({ snowfall: false });
    });
  });

  describe('patchEffects', () => {
    it('should store the snow switch and nothing else a request carries (#2221)', async () => {
      const setting = { key: 'effects', content: '{"snowfall":false}' } as Setting;
      settingsRepository.findOne.mockResolvedValue(setting);
      await service.patchEffects(Object.assign(new EffectsDto(), { snowfall: true, data: 'logo' }));
      expect(settingsRepository.save).toHaveBeenCalledWith(setting);
      expect(JSON.parse(setting.content)).toEqual({ snowfall: true });
    });
  });

  describe('findUnitValidation', () => {
    it('should answer the default size levels while none are stored (#2229)', async () => {
      settingsRepository.findOne.mockResolvedValue(null);
      expect(await service.findUnitValidation())
        .toEqual({ sizeLevels: { mediumFromKb: 200, largeFromKb: 1024, veryLargeFromKb: 5120 } });
    });
  });

  describe('patchUnitValidation', () => {
    const sizeLevels = { mediumFromKb: 100, largeFromKb: 500, veryLargeFromKb: 2000 };

    it('should store the size levels and nothing else a request carries (#2229)', async () => {
      const setting = { key: 'unit-validation', content: '{}' } as Setting;
      settingsRepository.findOne.mockResolvedValue(setting);
      await service.patchUnitValidation(
        { sizeLevels: { ...sizeLevels, smallFromKb: 1 }, logo: 'x' } as unknown as UnitValidationDto
      );
      expect(settingsRepository.save).toHaveBeenCalledWith(setting);
      expect(JSON.parse(setting.content)).toEqual({ sizeLevels });
    });

    // stored, they would name the size of every unit by a level nobody set
    it('should refuse size levels that do not rise, and store nothing (#2229)', async () => {
      await expect(service.patchUnitValidation({ sizeLevels: { ...sizeLevels, largeFromKb: 100 } }))
        .rejects.toBeInstanceOf(BadRequestException);
      await expect(service.patchUnitValidation({} as UnitValidationDto))
        .rejects.toBeInstanceOf(BadRequestException);
      expect(settingsRepository.save).not.toHaveBeenCalled();
    });
  });

  describe('findUnitExportConfig', () => {
    it('should return default if not found', async () => {
      settingsRepository.findOne.mockResolvedValue(null);
      const result = await service.findUnitExportConfig();
      expect(result).toBeInstanceOf(UnitExportConfigDto);
    });
  });

  describe('patchUnitExportConfig', () => {
    it('should update config', async () => {
      settingsRepository.findOne.mockResolvedValue({} as Setting);
      await service.patchUnitExportConfig({} as UnitExportConfigDto);
      expect(settingsRepository.save).toHaveBeenCalled();
    });
  });

  describe('findResourcePackageDefaults', () => {
    it('should answer no defaults while none are stored (#1358)', async () => {
      settingsRepository.findOne.mockResolvedValue(null);
      expect(await service.findResourcePackageDefaults()).toEqual({});
    });
  });

  describe('findMissingsProfiles', () => {
    it('should return empty array if not found', async () => {
      settingsRepository.findOne.mockResolvedValue(null);
      const result = await service.findMissingsProfiles();
      expect(result).toEqual([]);
    });
  });

  describe('patchMissingsProfiles', () => {
    it('should update profiles', async () => {
      settingsRepository.findOne.mockResolvedValue({} as Setting);
      await service.patchMissingsProfiles({} as MissingsProfilesDto);
      expect(settingsRepository.save).toHaveBeenCalled();
    });
  });

  describe('findUnitProfilesRegistry', () => {
    it('should return new dto if not found', async () => {
      settingsRepository.findOne.mockResolvedValue(null);
      const result = await service.findUnitProfilesRegistry();
      expect(result).toBeInstanceOf(ProfilesRegistryDto);
    });

    // Pins the default: it is the w3id permanent identifier of the registry, not
    // the redirect target, and changeset 7 of the 19.0.0 migration moves stored
    // settings onto exactly this value (#1570).
    it('defaults to the canonical w3id registry url', async () => {
      settingsRepository.findOne.mockResolvedValue(null);
      const result = await service.findUnitProfilesRegistry();
      expect(result.csvUrl).toBe('https://w3id.org/iqb/metadata-registry');
    });
  });

  describe('patchProfilesRegistry', () => {
    it('should update registry', async () => {
      settingsRepository.findOne.mockResolvedValue({} as Setting);
      await service.patchProfilesRegistry({} as ProfilesRegistryDto);
      expect(settingsRepository.save).toHaveBeenCalled();
    });
  });

  describe('findEmailTemplate', () => {
    it('should return new dto if not found', async () => {
      settingsRepository.findOne.mockResolvedValue(null);
      const result = await service.findEmailTemplate();
      expect(result).toBeInstanceOf(EmailTemplateDto);
    });

    it('should read a template stored as plain strings as the German one (#2186)', async () => {
      settingsRepository.findOne.mockResolvedValue({
        key: 'email-template',
        content: JSON.stringify({ emailSubject: 'Willkommen', emailBody: 'Hallo {{user}}' })
      } as Setting);
      const result = await service.findEmailTemplate();
      expect(result).toEqual({ emailSubject: { de: 'Willkommen' }, emailBody: { de: 'Hallo {{user}}' } });
    });
  });

  describe('patchEmailTemplate', () => {
    it('should store the template per language (#2186)', async () => {
      const setting = { key: 'email-template', content: '{}' } as Setting;
      settingsRepository.findOne.mockResolvedValue(setting);
      await service.patchEmailTemplate({
        emailSubject: { de: 'Willkommen', en: 'Welcome' },
        emailBody: 'Hallo'
      } as unknown as EmailTemplateDto);
      expect(settingsRepository.save).toHaveBeenCalled();
      expect(JSON.parse(setting.content)).toEqual({
        emailSubject: { de: 'Willkommen', en: 'Welcome' }, emailBody: { de: 'Hallo' }
      });
    });
  });

  describe('findUnitRichNoteTags', () => {
    it('should return empty array if not found', async () => {
      settingsRepository.findOne.mockResolvedValue(null);
      const result = await service.findUnitRichNoteTags();
      expect(result).toEqual([]);
    });

    it('should return parsed tags', async () => {
      const tags = [{ id: 't1', label: [] }];
      const setting = { key: 'unit-rich-note-tags', content: JSON.stringify(tags) } as Setting;
      settingsRepository.findOne.mockResolvedValue(setting);
      const result = await service.findUnitRichNoteTags();
      expect(result).toEqual(tags);
    });

    it('should return group-specific tags if workspaceGroupId is provided', async () => {
      const groupTags = ['http://example.com/vocab'];
      const group = { id: 1, settings: { richNoteTags: groupTags } } as unknown as WorkspaceGroup;
      workspaceGroupRepository.findOneBy.mockResolvedValue(group);

      const vocabulary = {
        id: 'vocab1',
        hasTopConcept: [{ id: 'c1', prefLabel: { de: 'Concept 1' } }]
      };
      metadataVocabularyService.getStoredMetadataVocabularyById.mockResolvedValue(
        vocabulary as unknown as MetadataVocabularyDto
      );

      const result = await service.findUnitRichNoteTags(1);
      expect(result.length).toBe(1);
      expect(result[0].id).toBe('vocab1#c1');
    });

    it('should fall back to global settings if group has empty tags configured', async () => {
      const group = { id: 1, settings: { richNoteTags: [] } } as unknown as WorkspaceGroup;
      workspaceGroupRepository.findOneBy.mockResolvedValue(group);

      const globalTags = [{ id: 'global1', label: [] }];
      const setting = { key: 'unit-rich-note-tags', content: JSON.stringify(globalTags) } as Setting;
      settingsRepository.findOne.mockResolvedValue(setting);

      const result = await service.findUnitRichNoteTags(1);
      expect(result).toEqual(globalTags);
      expect(settingsRepository.findOne).toHaveBeenCalled();
    });

    it('should return empty array and not fall back to default if global has explicitly empty tags configured',
      async () => {
        workspaceGroupRepository.findOneBy.mockResolvedValue(null);
        const setting = { key: 'unit-rich-note-tags', content: '[]' } as Setting;
        settingsRepository.findOne.mockResolvedValue(setting);

        const result = await service.findUnitRichNoteTags();
        expect(result).toEqual([]);
        expect(metadataVocabularyService.getStoredMetadataVocabularyById).not.toHaveBeenCalled();
      });
  });

  // A configuration is a list of tags, or one or more vocabulary URLs whose top concepts become the tags.
  describe('tags from vocabularies', () => {
    const vocabulary = (id: string, conceptId: string) => ({
      id, hasTopConcept: [{ id: conceptId, prefLabel: { de: conceptId } }]
    }) as unknown as MetadataVocabularyDto;
    const globalSetting = (content: unknown) => settingsRepository.findOne
      .mockResolvedValue({ key: 'unit-rich-note-tags', content: JSON.stringify(content) } as Setting);

    // One vocabulary that cannot be used must not cost the tags of the others.
    it('should gather the tags of every vocabulary with concepts, skipping what is no web address', async () => {
      globalSetting(['https://a.org/v', 'https://b.org/v', 'https://c.org/v', 'urn:x']);
      metadataVocabularyService.getStoredMetadataVocabularyById.mockImplementation(async url => ({
        'https://a.org/v': vocabulary(url, 'c1'),
        'https://b.org/v': { id: url } as MetadataVocabularyDto
      })[url] ?? null);

      const tags = await service.findUnitRichNoteTags();

      expect(tags.map(tag => tag.id)).toEqual(['https://a.org/v#c1']);
      expect(metadataVocabularyService.getStoredMetadataVocabularyById).not.toHaveBeenCalledWith('urn:x');
    });

    it.each([
      ['one URL stored as text', () => globalSetting('https://v.org/')],
      ['the URL of a group, stored as text', () => {
        settingsRepository.findOne.mockResolvedValue(null);
        workspaceGroupRepository.findOneBy.mockResolvedValue(
          { id: 1, settings: { richNoteTags: 'https://v.org/' } } as unknown as WorkspaceGroup
        );
      }]
    ])('should take the tags of %s', async (_, given) => {
      given();
      metadataVocabularyService.getStoredMetadataVocabularyById.mockImplementation(
        async url => (url === 'https://v.org/' ? vocabulary(url, 'c1') : null)
      );

      expect((await service.findUnitRichNoteTags(1)).map(tag => tag.id)).toEqual(['https://v.org/#c1']);
    });

    it('should take the tags of the default vocabulary without any setting', async () => {
      settingsRepository.findOne.mockResolvedValue(null);
      metadataVocabularyService.getStoredMetadataVocabularyById.mockImplementation(async url => vocabulary(url, 'c1'));

      const tags = await service.findUnitRichNoteTags();

      expect(tags).toHaveLength(1);
      expect(tags[0].id).toMatch(/^https:.*#c1$/);
    });

    it('should name a concept without label by its id, keep an absolute id, nest the narrower ones', async () => {
      globalSetting('https://v.org/');
      metadataVocabularyService.getStoredMetadataVocabularyById.mockResolvedValue({
        id: 'https://v.org/',
        hasTopConcept: [
          { id: 'c1' },
          {
            id: 'https://other.org/c2',
            prefLabel: { de: 'Zwei', en: 'Two' },
            narrower: [{ id: 'c3', prefLabel: { de: 'Drei' } }]
          }
        ]
      } as unknown as MetadataVocabularyDto);

      expect(await service.findUnitRichNoteTags()).toEqual([
        { id: 'https://v.org/#c1', label: [{ lang: 'de', value: 'c1' }], children: [] },
        {
          id: 'https://other.org/c2',
          label: [{ lang: 'de', value: 'Zwei' }, { lang: 'en', value: 'Two' }],
          children: [{ id: 'https://v.org/#c3', label: [{ lang: 'de', value: 'Drei' }], children: [] }]
        }
      ]);
    });
  });

  // What the admin form shows; it edits a list of URLs or tags.
  describe('findUnitRichNoteTagsConfig', () => {
    const stored = (content: string) => settingsRepository.findOne
      .mockResolvedValue({ key: 'unit-rich-note-tags', content } as Setting);

    it.each([
      ['a list as it is stored', '["https://a.org/v","https://b.org/v"]', ['https://a.org/v', 'https://b.org/v']],
      ['a single URL as a list', '"https://a.org/v"', ['https://a.org/v']]
    ])('should give %s', async (_, content, expected) => {
      stored(content);

      expect(await service.findUnitRichNoteTagsConfig()).toEqual(expected);
    });

    it('should give the default vocabulary for a setting that is missing or cannot be read', async () => {
      const logError = jest.spyOn(Logger.prototype, 'error').mockImplementation();
      try {
        settingsRepository.findOne.mockResolvedValue(null);
        const withoutSetting = await service.findUnitRichNoteTagsConfig();
        stored('{kaputt');

        expect(await service.findUnitRichNoteTagsConfig()).toEqual(withoutSetting);
        expect(withoutSetting).toEqual([expect.stringMatching(/^https:/)]);
      } finally {
        logError.mockRestore();
      }
    });
  });

  describe('patchUnitRichNoteTags', () => {
    const tag = (id: string, value: string) => ({ id, label: [{ lang: 'de', value }] }) as UnitRichNoteTagDto;
    let manager: DeepMocked<EntityManager>;
    let notesRepository: DeepMocked<Repository<UnitRichNote>>;

    beforeEach(() => {
      manager = createMock<EntityManager>();
      manager.find.mockResolvedValue([]);
      notesRepository = createMock<Repository<UnitRichNote>>();
      notesRepository.find.mockResolvedValue([]);
      manager.getRepository.mockReturnValue(notesRepository as unknown as Repository<never>);
      Object.defineProperty(settingsRepository, 'manager', {
        value: {
          transaction: jest.fn().mockImplementation(
            (work: (entityManager: EntityManager) => Promise<void>) => work(manager)
          )
        },
        configurable: true
      });
      workspaceGroupRepository.find.mockResolvedValue([]);
    });

    it('should save the tags', async () => {
      await service.patchUnitRichNoteTags([tag('new', 'New')]);

      expect(manager.save).toHaveBeenCalledWith(
        Setting,
        { key: 'unit-rich-note-tags', content: JSON.stringify([tag('new', 'New')]) }
      );
    });

    // #2368: the notes stood under "unassigned", with nothing to say what their tag had been
    it('should give the notes of the groups without tags of their own the names of the tags that go', async () => {
      settingsRepository.findOne
        .mockResolvedValue({ key: 'unit-rich-note-tags', content: JSON.stringify([tag('old', 'Old')]) } as Setting);
      workspaceGroupRepository.find.mockResolvedValue([
        { id: 1, settings: {} },
        { id: 2, settings: { richNoteTags: [tag('own', 'Own')] } },
        { id: 3, settings: { richNoteTags: [] } }
      ] as unknown as WorkspaceGroup[]);
      // workspace 4 of the groups 1 and 3, with unit 40 and its note 41
      manager.find
        .mockResolvedValueOnce([{ id: 4 }] as Workspace[])
        .mockResolvedValueOnce([{ id: 40 }] as Unit[]);
      notesRepository.find.mockResolvedValueOnce([{ id: 41, tagId: 'old', tagLabel: null }] as UnitRichNote[]);

      await service.patchUnitRichNoteTags([tag('new', 'New')]);

      expect(manager.find).toHaveBeenCalledWith(Workspace, { where: { groupId: In([1, 3]) }, select: { id: true } });
      expect(notesRepository.update).toHaveBeenCalledWith({ id: In([41]) }, { tagLabel: 'Old' });
    });
  });
});
