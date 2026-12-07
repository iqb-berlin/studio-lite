import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  ConfigDto, AppLogoDto, EffectsDto, UnitExportConfigDto, MissingsProfilesDto,
  ProfilesRegistryDto, EmailTemplateDto, UnitRichNoteTagDto, TopConcept, UnitValidationDto
} from '@studio-lite-lib/api-dto';
import {
  areValidUnitSizeLevels, LOCALIZED_CONFIG_TEXTS, LOCALIZED_EMAIL_TEMPLATE_TEXTS, ResourcePackageChoice,
  toLocalizedText
} from '@studio-lite/shared-code';

import Setting from '../entities/setting.entity';
import WorkspaceGroup from '../entities/workspace-group.entity';
import { UsersService } from './users.service';
import { MetadataVocabularyService } from './metadata-vocabulary.service';
import { GroupChange, keepRichNoteTagLabelsInGroups } from '../utils/rich-note-tag-labels';

/**
 * The settings key the missings profiles are stored under. Written out once because reading and
 * writing used two spellings of it -- the update looked under `missings-profiles-…` while
 * everything else used `missings-profile-…`, so the update never found a row and always took the
 * insert branch. That worked only because `key` is the primary key and `save` upserts.
 */
const MISSINGS_PROFILES_KEY = 'missings-profile-iqb-standard';

/** The settings key of the default resource package per plain name (#1358). */
export const RESOURCE_PACKAGE_DEFAULTS_KEY = 'resource-package-defaults';

/**
 * A stored setting with its texts as one per language. Read and written alike: a text stored before
 * the texts had languages, or sent by a frontend from before them, is a plain string and counts as
 * the German one -- so no stored setting needs converting (#2186).
 */
function withLocalizedTexts<T extends object>(setting: T, keys: readonly (keyof T & string)[]): T {
  return {
    ...setting,
    ...Object.fromEntries(keys.map(key => [key, toLocalizedText(setting[key])]))
  };
}

/** The rich note tags as configured: a list of tags, or the URL or URLs of vocabularies that hold them. */
type RichNoteTagsConfig = string[] | UnitRichNoteTagDto[] | string | null;

/** Whether a group names tags of its own; one that names none, or an empty list, has the global ones. */
function hasOwnRichNoteTags(groupSettings: unknown): boolean {
  const tags = (groupSettings as { richNoteTags?: unknown } | null | undefined)?.richNoteTags;
  return !!tags && (typeof tags === 'string' || (Array.isArray(tags) && tags.length > 0));
}

/**
 * The installation-wide settings, all of them rows of {@link Setting} whose content is JSON kept as
 * text: the config, the logo, the effects, the unit validation, the export configuration, the profile
 * registry, the mail template, the missings profiles, the rich-note tags.
 *
 * The rich-note tags are the one setting that is not simply read back: they may be configured as a
 * vocabulary URL, and are then resolved through {@link MetadataVocabularyService} into the tags a
 * workspace group actually offers.
 */
@Injectable()
export class SettingService {
  private readonly logger = new Logger(SettingService.name);
  private readonly DEFAULT_RICH_NOTE_TAGS_URL = 'https://w3id.org/iqb/v05/r1/index.json';

  constructor(
    @InjectRepository(Setting)
    private settingsRepository: Repository<Setting>,
    @InjectRepository(WorkspaceGroup)
    private workspaceGroupRepository: Repository<WorkspaceGroup>,
    private usersService: UsersService,
    private metadataVocabularyService: MetadataVocabularyService
  ) {}

  async findConfig(): Promise<ConfigDto> {
    this.logger.log('Returning settings config.');
    const setting = await this.settingsRepository.findOne({ where: { key: 'config' } });
    const hasUsers = await this.usersService.hasUsers();
    if (setting) {
      const settings = withLocalizedTexts(JSON.parse(setting.content) as ConfigDto, LOCALIZED_CONFIG_TEXTS);
      settings.hasUsers = hasUsers;
      return settings;
    }
    // The title is a name. The start page and the imprint are for an administrator to write, in each
    // language; the API has no text of its own in any language (#132, #2186).
    return <ConfigDto> {
      appTitle: toLocalizedText('IQB-Studio'),
      introHtml: {},
      imprintHtml: {},
      globalWarningText: {},
      hasUsers: hasUsers
    };
    // TODO: Exception anstatt des Templates
  }

  // TODO: ist das in diesem Fall ein PUT?
  async patchConfig(settingContent: ConfigDto): Promise<void> {
    this.logger.log('Updating settings config.');
    const content = JSON.stringify(withLocalizedTexts(settingContent, LOCALIZED_CONFIG_TEXTS));
    const settingToUpdate = await this.settingsRepository.findOne({ where: { key: 'config' } });
    if (settingToUpdate) {
      settingToUpdate.content = content;
      await this.settingsRepository.save(settingToUpdate);
    } else {
      const newSetting = this.settingsRepository.create({
        key: 'config',
        content
      });
      await this.settingsRepository.save(newSetting);
    }
  }

  // TODO: Kein null als Rückgabe sondern exception. Frontend muss damit umgehen
  async findAppLogo(): Promise<AppLogoDto | null> {
    this.logger.log('Returning settings app logo.');
    const appLogo = await this.settingsRepository.findOne({ where: { key: 'app-logo' } });
    return appLogo ? JSON.parse(appLogo.content) : null;
  }

  // TODO: ist das in diesem Fall ein PUT?
  async patchAppLogo(newLogo: AppLogoDto): Promise<void> {
    this.logger.log('Updating settings app logo.');
    const settingToUpdate = await this.settingsRepository.findOne({ where: { key: 'app-logo' } });
    if (settingToUpdate) {
      settingToUpdate.content = JSON.stringify(newLogo);
      await this.settingsRepository.save(settingToUpdate);
    } else {
      const newSetting = this.settingsRepository.create({
        key: 'app-logo',
        content: JSON.stringify(newLogo)
      });
      await this.settingsRepository.save(newSetting);
    }
  }

  async findEffects(): Promise<EffectsDto> {
    this.logger.log('Returning settings effects.');
    const effects = await this.settingsRepository.findOne({ where: { key: 'effects' } });
    return effects ? JSON.parse(effects.content) : new EffectsDto();
  }

  // Only what the DTO names is stored: no ValidationPipe strips what else a request carries.
  async patchEffects(newEffects: EffectsDto): Promise<void> {
    this.logger.log('Updating settings effects.');
    const content = JSON.stringify({ snowfall: newEffects.snowfall === true });
    const settingToUpdate = await this.settingsRepository.findOne({ where: { key: 'effects' } });
    if (settingToUpdate) {
      settingToUpdate.content = content;
      await this.settingsRepository.save(settingToUpdate);
    } else {
      const newSetting = this.settingsRepository.create({ key: 'effects', content });
      await this.settingsRepository.save(newSetting);
    }
  }

  /**
   * What an administrator set for the technical validation, else the defaults (#2229) -- also for
   * what a later version adds and the stored setting does not hold yet.
   */
  async findUnitValidation(): Promise<UnitValidationDto> {
    this.logger.log('Returning settings unit validation.');
    const setting = await this.settingsRepository.findOne({ where: { key: 'unit-validation' } });
    return { ...new UnitValidationDto(), ...(setting ? JSON.parse(setting.content) : {}) };
  }

  /**
   * Stores the levels of a unit's size, and nothing else a request carries: no ValidationPipe strips
   * it. Bounds that do not rise are refused, the form refusing them as well (#2229): stored, they
   * would name the size of every unit by a level nobody set.
   */
  async patchUnitValidation(newValidation: UnitValidationDto): Promise<void> {
    this.logger.log('Updating settings unit validation.');
    const sizeLevels = newValidation?.sizeLevels;
    if (!areValidUnitSizeLevels(sizeLevels)) {
      throw new BadRequestException('The size levels must be whole numbers of KB above 0, each above the one before.');
    }
    const content = JSON.stringify({
      sizeLevels: {
        mediumFromKb: sizeLevels.mediumFromKb,
        largeFromKb: sizeLevels.largeFromKb,
        veryLargeFromKb: sizeLevels.veryLargeFromKb
      }
    });
    const settingToUpdate = await this.settingsRepository.findOne({ where: { key: 'unit-validation' } });
    if (settingToUpdate) {
      settingToUpdate.content = content;
      await this.settingsRepository.save(settingToUpdate);
    } else {
      await this.settingsRepository.save(this.settingsRepository.create({ key: 'unit-validation', content }));
    }
  }

  async findUnitExportConfig(): Promise<UnitExportConfigDto | null> {
    this.logger.log('Returning settings unit export config.');
    const unitExportConfig = await this.settingsRepository.findOne({ where: { key: 'unit-export-config' } });
    return unitExportConfig ? JSON.parse(unitExportConfig.content) : new UnitExportConfigDto();
  }

  async patchUnitExportConfig(newUnitExportConfig: UnitExportConfigDto): Promise<void> {
    this.logger.log('Updating settings unit export config.');
    const settingToUpdate = await this.settingsRepository.findOne({ where: { key: 'unit-export-config' } });
    if (settingToUpdate) {
      settingToUpdate.content = JSON.stringify(newUnitExportConfig);
      await this.settingsRepository.save(settingToUpdate);
    } else {
      const newSetting = this.settingsRepository.create({
        key: 'unit-export-config',
        content: JSON.stringify(newUnitExportConfig)
      });
      await this.settingsRepository.save(newSetting);
    }
  }

  async findMissingsProfiles(): Promise<MissingsProfilesDto[] | null> {
    this.logger.log('Returning settings missings profiles config.');
    const missingsProfiles = await this.settingsRepository.findOne({ where: { key: MISSINGS_PROFILES_KEY } });
    return missingsProfiles ? JSON.parse(missingsProfiles.content) : [];
  }

  async patchMissingsProfiles(newMissingsProfiles: MissingsProfilesDto): Promise<void> {
    this.logger.log('Updating settings missings profiles config.');
    const settingToUpdate = await this.settingsRepository.findOne({ where: { key: MISSINGS_PROFILES_KEY } });
    if (settingToUpdate) {
      settingToUpdate.content = JSON.stringify(newMissingsProfiles);
      await this.settingsRepository.save(settingToUpdate);
    } else {
      const newSetting = this.settingsRepository.create({
        key: MISSINGS_PROFILES_KEY,
        content: JSON.stringify(newMissingsProfiles)
      });
      await this.settingsRepository.save(newSetting);
    }
  }

  /**
   * The package an administrator set as default per plain name, `{ GeoGebra: 'GeoGebra-5.0.791' }`
   * (#1358); none set is an empty object. Whether a default is valid is the business of
   * `ResourcePackageService`, which alone writes it.
   */
  async findResourcePackageDefaults(): Promise<ResourcePackageChoice> {
    const setting = await this.settingsRepository.findOne({ where: { key: RESOURCE_PACKAGE_DEFAULTS_KEY } });
    return setting ? JSON.parse(setting.content) : {};
  }

  async patchResourcePackageDefaults(defaults: ResourcePackageChoice): Promise<void> {
    this.logger.log('Updating the resource package defaults.');
    // `key` is the primary key, so `save` inserts the row or updates it
    await this.settingsRepository.save({ key: RESOURCE_PACKAGE_DEFAULTS_KEY, content: JSON.stringify(defaults) });
  }

  async findUnitProfilesRegistry(): Promise<ProfilesRegistryDto> {
    this.logger.log('Returning settings profiles registry.');
    const profilesRegistry = await this.settingsRepository.findOne({ where: { key: 'profiles-registry' } });
    return profilesRegistry ? JSON.parse(profilesRegistry.content) : new ProfilesRegistryDto();
  }

  async patchProfilesRegistry(newProfilesRegistry: ProfilesRegistryDto) {
    this.logger.log('Updating settings profiles registry.');
    const settingToUpdate = await this.settingsRepository.findOne({ where: { key: 'profiles-registry' } });
    if (settingToUpdate) {
      settingToUpdate.content = JSON.stringify(newProfilesRegistry);
      await this.settingsRepository.save(settingToUpdate);
    } else {
      const newSetting = this.settingsRepository.create({
        key: 'profiles-registry',
        content: JSON.stringify(newProfilesRegistry)
      });
      await this.settingsRepository.save(newSetting);
    }
  }

  async findEmailTemplate(): Promise<EmailTemplateDto> {
    this.logger.log('Returning email template settings');
    const emailTemplate = await this.settingsRepository.findOne({ where: { key: 'email-template' } });
    return emailTemplate ?
      withLocalizedTexts(JSON.parse(emailTemplate.content) as EmailTemplateDto, LOCALIZED_EMAIL_TEMPLATE_TEXTS) :
      new EmailTemplateDto();
  }

  async patchEmailTemplate(emailTemplateDto: EmailTemplateDto) {
    this.logger.log('Updating email template settings.');
    const content = JSON.stringify(withLocalizedTexts(emailTemplateDto, LOCALIZED_EMAIL_TEMPLATE_TEXTS));
    const settingToUpdate = await this.settingsRepository.findOne({ where: { key: 'email-template' } });
    if (settingToUpdate) {
      settingToUpdate.content = content;
      await this.settingsRepository.save(settingToUpdate);
    } else {
      const newSetting = this.settingsRepository.create({
        key: 'email-template',
        content
      });
      await this.settingsRepository.save(newSetting);
    }
  }

  /**
   * The tags a unit's notes may be filed under, resolved through three sources in order: what the
   * workspace group configures, the global setting, and failing both the IQB vocabulary this
   * service falls back to.
   *
   * Whatever the source, it may be a list of tags or one or more vocabulary URLs; a URL is looked
   * up through {@link MetadataVocabularyService} and its top concepts become the tags. A vocabulary
   * that cannot be resolved yields no tags rather than an error -- notes stay readable, they just
   * lose the names of their tags.
   */
  async findUnitRichNoteTags(workspaceGroupId?: number): Promise<UnitRichNoteTagDto[]> {
    this.logger.log(`Returning unit rich note tags settings${
      workspaceGroupId ? ` for group ${workspaceGroupId}` : ''}`);
    const group = workspaceGroupId ?
      await this.workspaceGroupRepository.findOneBy({ id: workspaceGroupId }) :
      null;
    return this.findUnitRichNoteTagsFor(group?.settings);
  }

  /**
   * The tags of a group with these settings, as {@link findUnitRichNoteTags} resolves them: its own, else the
   * global ones, else the IQB vocabulary. Asked with the settings a group is about to get, it says which tags the
   * group will have (#2368).
   */
  async findUnitRichNoteTagsFor(groupSettings?: unknown): Promise<UnitRichNoteTagDto[]> {
    if (hasOwnRichNoteTags(groupSettings)) {
      return this.resolveRichNoteTags((groupSettings as { richNoteTags: RichNoteTagsConfig }).richNoteTags);
    }
    return this.resolveRichNoteTags(await this.findGlobalRichNoteTags());
  }

  /** The global setting as stored, or the IQB vocabulary where there is none or it cannot be read. */
  private async findGlobalRichNoteTags(): Promise<RichNoteTagsConfig> {
    const setting = await this.settingsRepository.findOne({ where: { key: 'unit-rich-note-tags' } });
    if (setting) {
      try {
        return JSON.parse(setting.content);
      } catch (e) {
        this.logger.error('Could not parse global unit-rich-note-tags setting', e);
      }
    }
    return this.DEFAULT_RICH_NOTE_TAGS_URL;
  }

  /** The tags a configuration names: the tags themselves, or the top concepts of the vocabularies at its URLs. */
  private async resolveRichNoteTags(urlOrTags: RichNoteTagsConfig): Promise<UnitRichNoteTagDto[]> {
    if (!urlOrTags) return [];
    try {
      if (Array.isArray(urlOrTags) && urlOrTags.length > 0 && typeof urlOrTags[0] === 'string') {
        const allTags: UnitRichNoteTagDto[] = [];
        await Promise.all((urlOrTags as string[]).map(async url => {
          if (url.startsWith('http')) {
            const vocabulary = await this.metadataVocabularyService.getStoredMetadataVocabularyById(url);
            if (vocabulary && vocabulary.hasTopConcept) {
              allTags.push(...vocabulary.hasTopConcept.map(concept => this.mapConceptToTag(concept, vocabulary.id)));
            }
          }
        }));
        return allTags;
      }
      if (typeof urlOrTags === 'string' && urlOrTags.startsWith('http')) {
        const vocabulary = await this.metadataVocabularyService.getStoredMetadataVocabularyById(urlOrTags);
        if (vocabulary && vocabulary.hasTopConcept) {
          return vocabulary.hasTopConcept.map(concept => this.mapConceptToTag(concept, vocabulary.id));
        }
      }
      return Array.isArray(urlOrTags) ? urlOrTags as UnitRichNoteTagDto[] : [];
    } catch (e) {
      this.logger.error('Could not fetch vocabulary for unit-rich-note-tags', e);
    }
    return [];
  }

  async findUnitRichNoteTagsConfig(): Promise<UnitRichNoteTagDto[] | string[]> {
    const setting = await this.settingsRepository.findOne({ where: { key: 'unit-rich-note-tags' } });
    if (setting) {
      try {
        const parsed = JSON.parse(setting.content);
        if (Array.isArray(parsed)) {
          return parsed as UnitRichNoteTagDto[] | string[];
        }
        if (typeof parsed === 'string') {
          return [parsed];
        }
      } catch (e) {
        this.logger.error('Could not parse global unit-rich-note-tags setting', e);
      }
    }
    return [this.DEFAULT_RICH_NOTE_TAGS_URL];
  }

  /**
   * Saves the global tags. The notes of every group without tags of its own keep the names of the tags that go, as
   * they do when their unit moves into another group (#2368).
   */
  async patchUnitRichNoteTags(tags: UnitRichNoteTagDto[] | string) {
    this.logger.log('Updating unit rich note tags settings.');
    const change: GroupChange = {
      sourceTags: await this.findUnitRichNoteTagsFor(),
      targetTags: await this.resolveRichNoteTags(tags)
    };
    const groups = await this.workspaceGroupRepository.find({ select: { id: true, settings: true } });
    const groupIds = groups.filter(group => !hasOwnRichNoteTags(group.settings)).map(group => group.id);
    await this.settingsRepository.manager.transaction(async manager => {
      await keepRichNoteTagLabelsInGroups(manager, groupIds, change);
      await manager.save(Setting, { key: 'unit-rich-note-tags', content: JSON.stringify(tags) });
    });
  }

  private mapConceptToTag(concept: TopConcept, baseUri?: string): UnitRichNoteTagDto {
    const label = concept.prefLabel ?
      Object.entries(concept.prefLabel).map(([lang, value]) => ({ lang, value: value as string })) :
      [{ lang: 'de', value: concept.id }];

    let id = concept.id;
    if (baseUri && !id.startsWith('http')) {
      id = `${baseUri}#${id}`;
    }

    return {
      id,
      label,
      children: concept.narrower ?
        concept.narrower.map((child: TopConcept) => this.mapConceptToTag(child, baseUri)) : []
    };
  }
}
