import { UnitDefinitionDto, UnitDefinitionSummaryDto, UnitSchemeDto } from '@studio-lite-lib/api-dto';
import { VariableInfo } from '@iqbspecs/variable-info/variable-info.interface';
import {
  findVariableIdConflicts, hasCodingScheme, schemeWithVariables, toVariableInfoV1, UnitSizeLevels,
  VariableIdConflict, VeronaModuleFactory
} from '@studio-lite/shared-code';
import { BytesPipe } from '@studio-lite-lib/iqb-components';
import { playerRejectsDefinitionType } from './definition-type-match.utils';
import { schemeProblemFindings } from './scheme-problems.utils';
import { definitionSizeLevel } from './definition-size.utils';
import { InstalledDependencies } from './missing-dependencies.utils';
import { CheckedDependencies, checkDependencies, UnitDependencyList } from './dependency-check.utils';
import { hasUnusedProfiles, MetadataProfiles } from './metadata-profiles.utils';
import { ModuleVersion, newerModule } from './newer-module.utils';

export type ModuleType = 'editor' | 'player' | 'schemer';

/**
 * What the check asks of a definition: whether there is one, its format, and what it needs to be
 * played and edited (#2198). Its size is shown beside the check, not asked by it (#2197).
 */
export type DefinitionContent = Omit<UnitDefinitionSummaryDto, 'size'>;

/**
 * What the check needs to know of an installed module: its name and version, the formats it reads, and
 * whether a newer one is worth naming (#2199).
 */
export type InstalledModule = ModuleVersion;

export interface UnitCheckInput {
  /** The modules the unit names, as entered, saved or not; undefined: not loaded. */
  modules: Partial<Record<ModuleType, string>> | undefined;
  /** undefined: the lists of installed modules could not be loaded. */
  installed: Record<ModuleType, Record<string, InstalledModule>> | undefined;
  /** The packages and widgets the studio has (#2198); a list that could not be read is null. */
  installedDependencies: InstalledDependencies;
  /**
   * Whether there is content, and its format -- of the editor's definition where it is loaded, saved
   * or not, else as the server summarizes the stored one (#2135). undefined: not loaded (yet).
   */
  definition: DefinitionContent | undefined;
  /**
   * The base variables: the editor's list where its definition is loaded, saved or not, else the list
   * the scheme came with -- the definition itself is not loaded for the check (#2135).
   */
  variables: VariableInfo[] | undefined;
  scheme: UnitSchemeDto | undefined;
  /**
   * What is not saved yet. The save of changed variables renames and drops codings with them, in the
   * stored scheme and in one the schemer reported (#2135).
   */
  unsaved: { variables: boolean };
  /**
   * When the definition and the scheme were last saved (#2199): a newer module is named only where the
   * unit was saved with the older one after the newer was installed. Unsaved changes do not count.
   */
  lastChanged: { definition?: Date; scheme?: Date };
  /** undefined: not known (yet). */
  hasComments: boolean | undefined;
  hasRichNotes: boolean | undefined;
  hiddenRoutes: string[];
}

/**
 * How much a finding weighs, below an error -- something fails: the preview, the export, the test, the
 * save or the coding.
 * - warning: nothing fails, but the unit is not finished or most likely not what was meant: it has no
 *   content yet, has answers but no scheme, or a coding the coding gets through but whose result is
 *   unlikely to be the one meant -- a sum of one source, a copy of several. Or it cannot be edited: its
 *   editor or schemer, or what the editor needs, is missing (#2265).
 * - hint: worth knowing, nothing in the unit has to be changed: a unit key in an older format the
 *   testcenter takes, which the forms deliberately let through (#1842), an update to a newer module that
 *   is recommended (#2199), or what could not be checked -- not known is not failing.
 */
export type UnitCheckLevel = 'warning' | 'hint';

/** A finding: an i18n key and the values it is filled with. */
export interface UnitCheckFinding {
  key: string;
  params?: Record<string, string>;
  /** Without one, the finding is an error, see {@link UnitCheckLevel}. */
  level?: UnitCheckLevel;
}

export interface UnitCheckSection {
  /** The route of the tab, which also names it (`workspace.routes.<tab>`). */
  tab: 'properties' | 'metadata' | 'editor' | 'schemer' | 'comments' | 'notes';
  /** Problems first, as found, and hints among them. */
  findings: UnitCheckFinding[];
  /** Ids the export would write twice; listed apart, since the card shows how to resolve them. */
  variableIdConflicts: VariableIdConflict[];
  /**
   * What the section shows itself as, by its weightiest finding: an error where something fails -- an
   * error found, or an id written twice; else a warning; else something to know (hints, information);
   * else in order.
   */
  status: 'error' | 'warning' | 'info' | 'ok';
  /**
   * Not a finding: whether there are comments and rich notes, neither of which is required, or
   * that the unit has nothing to code.
   */
  info?: UnitCheckFinding;
  /**
   * Not a finding either: how large the definition is, and which level that is (#2197). It leaves
   * the status alone -- a large unit works all the same.
   */
  definitionSize?: UnitCheckFinding;
  /**
   * Where the unit has content: what it needs to be played and edited, and whether the studio has it
   * (#2198) -- under the editor, or what it needs to be played under the properties where the
   * workspace hides the editor. What is missing is among the findings.
   */
  dependencies?: UnitDependencyList[];
  /**
   * Not findings: when the parts shown in the section were last changed, and by whom (#2232). They
   * leave the status alone.
   */
  lastChanges?: UnitCheckFinding[];
  /**
   * Under the metadata: which profiles the workspace assigns, and of which others the unit keeps values
   * that are not used (#2235).
   */
  metadataProfiles?: MetadataProfiles;
}

/** The last change of each part, as it is shown: a key and its date and user. */
export interface LastChangeLines {
  metadata?: UnitCheckFinding;
  definition?: UnitCheckFinding;
  scheme?: UnitCheckFinding;
}

const MODULE_TYPES: ModuleType[] = ['editor', 'player', 'schemer'];

/** Whether the workspace shows a tab (#2135). */
export function isTabShown(hiddenRoutes: string[], tab: string): boolean {
  return !hiddenRoutes.includes(tab);
}

/**
 * Whether the unit reports nothing to code: every element is one without a value, as texts and
 * images are in an information unit (#2135). Neither not known (undefined) nor no elements at all --
 * a unit without content, or from an editor that reports none -- is such a unit. Audio and video
 * report how often they were played, a number, which the check cannot tell from an answer.
 */
export function hasNothingToCode(variables: VariableInfo[] | undefined): boolean {
  return !!variables?.length && variables.every(variable => toVariableInfoV1(variable).type === 'no-value');
}

/**
 * Whether the unit needs a coding: it has a scheme already, or something to code. Without the
 * scheme loaded, whether it has one is not known, and the coding counts as needed.
 */
function needsCoding(input: UnitCheckInput): boolean {
  return !input.scheme || hasCodingScheme(input.scheme.scheme) || !hasNothingToCode(input.variables);
}

/** The key of the installed module a unit's module key opens with: the key itself, or a later minor version. */
function installedKey(key: string | undefined, installed: Record<string, InstalledModule> | undefined): string {
  if (!key || !installed) return '';
  return VeronaModuleFactory.getBestMatch(key, Object.keys(installed));
}

/** The installed module a unit's module key opens with, see {@link installedKey}. */
function installedModule(
  key: string | undefined,
  installed: Record<string, InstalledModule> | undefined
): InstalledModule | undefined {
  return installed?.[installedKey(key, installed)];
}

/**
 * A newer version of a module than the unit is opened with, where the unit was saved with the older one
 * after the newer was installed (#2199). A hint: the unit works with the module it has.
 */
function newerModuleHint(
  moduleType: ModuleType,
  usedKey: string,
  input: UnitCheckInput,
  installed: Record<ModuleType, Record<string, InstalledModule>>
): UnitCheckFinding[] {
  const ofScheme = moduleType === 'schemer';
  const newer = newerModule({
    usedKey,
    installed: installed[moduleType],
    format: ofScheme ? input.scheme?.schemeType : input.definition?.definitionType,
    lastChanged: ofScheme ? input.lastChanged.scheme : input.lastChanged.definition,
    // what the editor writes, the unit's player has to read
    ...(moduleType === 'editor' && {
      players: { usedKey: installedKey(input.modules?.player, installed.player), installed: installed.player }
    }),
    // each schemer version carries on the one before it, on the same responses
    ...(ofScheme && { successive: true })
  });
  if (!newer) return [];
  return [{
    key: newer.player ? 'unit-check.newer-module-and-player' : 'unit-check.newer-module',
    params: {
      used: newer.used,
      newer: newer.newer,
      ...(newer.player && { usedPlayer: newer.player.used, player: newer.player.newer })
    },
    level: 'hint'
  }];
}

function checkProperties(input: UnitCheckInput): UnitCheckFinding[] {
  const modules = input.modules;
  if (!modules) return [{ key: 'unit-check.not-loaded', level: 'hint' }];
  const installed = input.installed;
  const codingNeeded = needsCoding(input);
  const findings = MODULE_TYPES
    // the editor and the schemer are opened in their tabs; one the workspace hides is not needed, and
    // neither is the schemer of a unit with nothing to code. The player stays: the export names it,
    // whether the preview is shown or not.
    .filter(moduleType => moduleType === 'player' ||
      (isTabShown(input.hiddenRoutes, moduleType) && (moduleType !== 'schemer' || codingNeeded)))
    .flatMap((moduleType): UnitCheckFinding[] => {
      // Without its editor or its schemer the unit or its coding cannot be edited -- a warning (#2265) --, but
      // it is previewed, exported, tested and coded all the same: the coding does without the schemer, and
      // the testcenter does not read it (#1990). Without its player nothing is shown.
      const level: Pick<UnitCheckFinding, 'level'> = moduleType === 'player' ? {} : { level: 'warning' };
      const key = modules[moduleType];
      // unit-check.no-editor, unit-check.no-player, unit-check.no-schemer
      if (!key) return [{ key: `unit-check.no-${moduleType}`, ...level }];
      // without the lists, whether a module is installed is not known
      if (!installed) return [];
      const usedKey = installedKey(key, installed[moduleType]);
      if (usedKey) return newerModuleHint(moduleType, usedKey, input, installed);
      // unit-check.not-installed-editor, unit-check.not-installed-player, unit-check.not-installed-schemer
      return [{ key: `unit-check.not-installed-${moduleType}`, params: { module: key }, ...level }];
    });
  return installed ? findings : [{ key: 'unit-check.modules-not-loaded', level: 'hint' }, ...findings];
}

/**
 * The summary of a definition the editor holds, as the server gives it for a stored one (#2135) --
 * without the size, which the check does not ask for.
 */
export function definitionSummary(definition: UnitDefinitionDto): DefinitionContent {
  return {
    hasDefinition: !!definition.definition,
    ...(definition.definitionType && { definitionType: definition.definitionType }),
    dependenciesToPlay: definition.dependenciesToPlay ?? [],
    dependenciesToEdit: definition.dependenciesToEdit ?? []
  };
}

/** What the unit needs, where it has content: without, nothing is reported for it (#2198). */
function checkUnitDependencies(
  input: UnitCheckInput,
  editorShown: boolean
): CheckedDependencies | undefined {
  if (!input.definition?.hasDefinition) return undefined;
  return checkDependencies(
    { toPlay: input.definition.dependenciesToPlay, toEdit: input.definition.dependenciesToEdit },
    input.installedDependencies,
    editorShown
  );
}

function checkEditor(input: UnitCheckInput): UnitCheckFinding[] {
  if (!input.definition) return [{ key: 'unit-check.definition-not-loaded', level: 'hint' }];
  // a unit not written yet is not finished, rather than broken
  if (!input.definition.hasDefinition) return [{ key: 'unit-check.no-definition', level: 'warning' }];
  const definitionType = input.definition.definitionType;
  // without the lists, what the player says it reads is not known: no finding would pass for a pass.
  // A unit that names no format is not asked, lists or not.
  if (!input.installed && input.modules?.player && definitionType) {
    return [{ key: 'unit-check.definition-type-not-checked', level: 'hint' }];
  }
  const player = installedModule(input.modules?.player, input.installed?.player);
  if (player && playerRejectsDefinitionType(definitionType, player)) {
    return [{
      key: 'workspace.definition-type-incompatible',
      params: { player: player.nameAndVersion, definitionType: definitionType || '' }
    }];
  }
  return [];
}

type Checked = Pick<UnitCheckSection, 'findings' | 'variableIdConflicts' | 'info'>;

/** The ids the export would write twice (#2119). */
function checkIdConflicts(input: UnitCheckInput): Checked {
  // without the scheme a conflict cannot be seen, and none found means nothing; the base variables
  // come with it, or from the editor
  if (!input.scheme) {
    return { findings: [{ key: 'unit-check.scheme-not-loaded', level: 'hint' }], variableIdConflicts: [] };
  }
  return {
    findings: [],
    variableIdConflicts: findVariableIdConflicts(input.variables, input.scheme.scheme)
  };
}

/** The coding's section, and what the schemer finds that is fixed in the editor. */
interface CheckedScheme {
  schemer: Checked;
  editor: UnitCheckFinding[];
}

function checkScheme(input: UnitCheckInput, editorShown: boolean): CheckedScheme {
  const idConflicts = checkIdConflicts(input);
  if (!input.scheme) return { schemer: idConflicts, editor: [] };
  // Without a scheme the schemer finds nothing, but the export writes the base variables all the same:
  // two elements of one internal id are written twice, as the export dialog says (#2119). A unit with
  // nothing to code, an information unit, needs no scheme.
  if (!hasCodingScheme(input.scheme.scheme)) {
    const variableIdConflicts = idConflicts.variableIdConflicts;
    return {
      schemer: needsCoding(input) ?
        { findings: [{ key: 'unit-check.no-scheme', level: 'warning' }], variableIdConflicts } :
        { findings: [], variableIdConflicts, info: { key: 'unit-check.nothing-to-code' } },
      editor: []
    };
  }
  // what the schemer finds wrong (#2135), against the variables the schemer is given
  const problems = schemeProblemFindings(
    input.variables,
    // as the next save will store it: an element renamed or deleted in the editor is so in the coding
    input.variables && input.unsaved.variables ?
      schemeWithVariables(input.scheme.scheme, input.variables) :
      input.scheme.scheme,
    editorShown
  );
  return {
    schemer: { ...idConflicts, findings: [...problems.schemer, ...idConflicts.findings] },
    editor: problems.editor
  };
}

/**
 * The state of the unit, tab by tab (#2135): whether its modules are assigned and installed, and newer
 * versions of them worth knowing of (#2199), whether it has content in a format its player reads, what
 * that content needs besides the modules and whether the studio has it (#2198), whether it has a coding
 * scheme, what the schemer finds wrong with it, and whether the export can write its variables without
 * writing an id twice, and whether it has comments and rich notes. What the schemer finds is asked only
 * where the coding is shown: it is fixed there, and unlike a doubled id it does not stop the export.
 * Where its cause is an element -- two of the same name -- it is named under the editor instead, if shown.
 *
 * A tab the workspace hides gets no section, and its module is not asked for. What the preview and
 * the export need all the same is asked under the properties instead: whether there is content, the
 * player can play it and the studio has what it needs to be played, where the editor is hidden, and
 * whether an id would be written twice, where the coding is -- a scheme may come with an import.
 * Having no scheme is no finding there.
 *
 * Each finding weighs as an error, a warning or a hint, see {@link UnitCheckLevel}; an update to a newer
 * module is a hint (#2199). A unit with nothing to code, an information unit, needs neither a scheme nor
 * a schemer.
 */
export function checkUnit(input: UnitCheckInput): UnitCheckSection[] {
  const section = (
    tab: UnitCheckSection['tab'],
    checked: Checked & Pick<UnitCheckSection, 'dependencies'>
  ): UnitCheckSection => withStatus({
    tab,
    ...checked
  });
  // unit-check.comments-present, unit-check.comments-absent, unit-check.notes-present, unit-check.notes-absent
  const infoSection = (tab: 'comments' | 'notes', present: boolean | undefined): UnitCheckSection => {
    const presence = present ? 'present' : 'absent';
    return section(tab, {
      findings: [],
      variableIdConflicts: [],
      info: { key: present === undefined ? 'unit-check.not-loaded' : `unit-check.${tab}-${presence}` }
    });
  };
  const shown = (tab: UnitCheckSection['tab']) => isTabShown(input.hiddenRoutes, tab);
  const dependencies = checkUnitDependencies(input, shown('editor'));
  const contentFindings = [...checkEditor(input), ...(dependencies?.findings ?? [])];
  const idConflicts = shown('schemer') ? undefined : checkIdConflicts(input);
  const scheme = shown('schemer') ? checkScheme(input, shown('editor')) : undefined;
  const sections: UnitCheckSection[] = [
    section('properties', {
      findings: [
        ...checkProperties(input),
        ...(shown('editor') ? [] : contentFindings),
        ...(idConflicts?.findings ?? [])
      ],
      variableIdConflicts: idConflicts?.variableIdConflicts ?? [],
      // with the editor hidden, what the unit needs to be played stands with its findings (#2198)
      ...(!shown('editor') && dependencies && { dependencies: dependencies.lists })
    })
  ];
  if (shown('editor')) {
    sections.push(section('editor', {
      findings: [...contentFindings, ...(scheme?.editor ?? [])],
      variableIdConflicts: [],
      ...(dependencies && { dependencies: dependencies.lists })
    }));
  }
  if (scheme) sections.push(section('schemer', scheme.schemer));
  if (shown('comments')) sections.push(infoSection('comments', input.hasComments));
  if (shown('notes')) sections.push(infoSection('notes', input.hasRichNotes));
  return sections;
}

/** A section with how it shows itself, see {@link UnitCheckSection.status}. */
function withStatus(entry: Omit<UnitCheckSection, 'status'>): UnitCheckSection {
  const fails = entry.findings.some(finding => !finding.level) || entry.variableIdConflicts.length > 0;
  let status: UnitCheckSection['status'] = 'ok';
  if (fails) status = 'error';
  else if (entry.findings.some(finding => finding.level === 'warning')) status = 'warning';
  else if (entry.info || entry.findings.length) status = 'info';
  return { ...entry, status };
}

/**
 * The sections with what is wrong with the key put first under the properties. The key is checked
 * apart from {@link checkUnit}: it changes with every keystroke, and the check parses the scheme.
 */
export function withKeyFindings(sections: UnitCheckSection[], keyFindings: UnitCheckFinding[]): UnitCheckSection[] {
  if (!keyFindings.length) return sections;
  return sections.map(entry => (entry.tab === 'properties' ?
    withStatus({ ...entry, findings: [...keyFindings, ...entry.findings] }) :
    entry));
}

const bytesPipe = new BytesPipe();

/**
 * The sections with the size of the definition and its level, where its findings stand: under the
 * editor, or under the properties where the workspace hides the editor (#2197). Added apart from
 * {@link checkUnit}, as the key is: the size changes with every keystroke in the editor. Without a
 * definition, or not known, there is no size to show -- the check says why.
 *
 * The levels begin where an administrator set them (#2229). Where they could not be read (null), the
 * size stands without a level: the defaults might name it otherwise than the levels that were set.
 */
export function withDefinitionSize(
  sections: UnitCheckSection[],
  bytes: number | undefined,
  levels: UnitSizeLevels | null
): UnitCheckSection[] {
  if (!bytes) return sections;
  const tab: UnitCheckSection['tab'] = sections.some(entry => entry.tab === 'editor') ? 'editor' : 'properties';
  const definitionSize: UnitCheckFinding = {
    // unit-check.definition-size.small, unit-check.definition-size.medium, unit-check.definition-size.large,
    // unit-check.definition-size.very-large, unit-check.definition-size.no-level
    key: `unit-check.definition-size.${levels ? definitionSizeLevel(bytes, levels) : 'no-level'}`,
    params: { size: bytesPipe.transform(bytes) }
  };
  return sections.map(entry => (entry.tab === tab ? { ...entry, definitionSize } : entry));
}

/**
 * The sections with when each part of the unit was last changed, in the section of the tab where the
 * part is edited: the properties, the definition under the editor and the scheme under the coding, and
 * under the properties where the workspace hides that tab, as their findings are (#2232). Added apart
 * from {@link checkUnit}, which they do not change.
 */
export function withLastChanges(sections: UnitCheckSection[], lines: LastChangeLines): UnitCheckSection[] {
  const shownOr = (tab: UnitCheckSection['tab']) => (sections.some(entry => entry.tab === tab) ? tab : 'properties');
  const placed: [UnitCheckSection['tab'], UnitCheckFinding | undefined][] = [
    ['properties', lines.metadata],
    [shownOr('editor'), lines.definition],
    [shownOr('schemer'), lines.scheme]
  ];
  return sections.map(entry => {
    const lastChanges = placed.flatMap(([tab, line]) => (tab === entry.tab && line ? [line] : []));
    return lastChanges.length ? { ...entry, lastChanges } : entry;
  });
}

/**
 * The sections with one for the metadata after the properties, in the order of the tabs (#2235): which
 * profiles the workspace assigns, and of which others the unit keeps values that are not used. These fail
 * nothing, they are there to be known. Added apart from {@link checkUnit}, as the key is: the metadata
 * change with every keystroke in their forms. A workspace that hides the tab gets no section, as for the
 * comments; metadata still on their way get none yet, and metadata the server did not deliver (null)
 * one that says so.
 */
export function withMetadataProfiles(
  sections: UnitCheckSection[],
  profiles: MetadataProfiles | null | undefined,
  hiddenRoutes: string[]
): UnitCheckSection[] {
  if (profiles === undefined || !isTabShown(hiddenRoutes, 'metadata')) return sections;
  const metadata: UnitCheckSection = profiles ?
    {
      tab: 'metadata',
      findings: [],
      variableIdConflicts: [],
      metadataProfiles: profiles,
      status: hasUnusedProfiles(profiles) ? 'info' : 'ok'
    } :
    withStatus({
      tab: 'metadata', findings: [], variableIdConflicts: [], info: { key: 'unit-check.not-loaded' }
    });
  return sections.flatMap(entry => (entry.tab === 'properties' ? [entry, metadata] : [entry]));
}
