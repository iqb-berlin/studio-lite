import { ResourcePackageSizeDto, UnitInListDto, UnitOverviewDto } from '@studio-lite-lib/api-dto';
import {
  compareText, namesResourcePackage, UnitDependency, VeronaModuleFactory, widgetForType
} from '@studio-lite/shared-code';
import { VeronaModuleClass } from '../../../models/verona-module.class';
import { checkDependency, InstalledDependencies } from './missing-dependencies.utils';

/** What a review brings along once for all its units, beside their definitions. */
export type ReviewSizePartKind = 'player' | 'package' | 'widget';

/**
 * Whether the studio has such a part: installed, with its size; not installed, so that it cannot be played; or not
 * known, where the list it is looked up in could not be read -- unknown is not missing.
 */
export type ReviewSizePartState = 'installed' | 'missing' | 'unknown';

export interface ReviewSizeUnit {
  id: number;
  key: string;
  name: string;
  /** the bytes of its definition, which embeds its media; null without content */
  size: number | null;
}

export interface ReviewSizePart {
  kind: ReviewSizePartKind;
  /** the installed module by name and version, or the installed package; what the units name where neither is */
  label: string;
  state: ReviewSizePartState;
  /** the bytes it brings along, 0 where it is not installed */
  size: number;
  /** how many of the units need it */
  units: number;
}

export interface ReviewSize {
  /** in the order of the review */
  units: ReviewSizeUnit[];
  unitsSize: number;
  /** players, packages and widgets, each once */
  parts: ReviewSizePart[];
  partsSize: number;
  total: number;
  /** the largest definition or part, at least 1: what a bar of the whole width stands for */
  largest: number;
  /**
   * The units with content that name nothing they need beside their player: they need nothing, or were not saved
   * since 23.0.0, when the studio began to keep what the editor reports -- which of the two, nothing tells.
   */
  namingNothing: number;
}

/** What the size of a review is counted from; a list that could not be read is null. */
export interface ReviewSizeSources {
  /** the units of the review, in its order, saved or not */
  unitIds: number[];
  /** the units of the workspace, for their keys and names */
  units: UnitInListDto[];
  overview: UnitOverviewDto[];
  players: Record<string, VeronaModuleClass> | null;
  widgets: VeronaModuleClass[] | null;
  packages: ResourcePackageSizeDto[] | null;
}

const KIND_ORDER: ReviewSizePartKind[] = ['player', 'package', 'widget'];

/** A part one unit needs, and what makes two units need the same one. */
interface NeededPart {
  identity: string;
  part: Omit<ReviewSizePart, 'units'>;
}

function needed(
  kind: ReviewSizePartKind,
  identity: string,
  label: string,
  state: ReviewSizePartState,
  size = 0
): NeededPart {
  return {
    identity: `${kind}\u0000${identity}`,
    part: {
      kind, label, state, size
    }
  };
}

/** The player a unit opens with, as the unit check finds it: its own key or a later minor version (`getBestMatch`). */
function playerOf(key: string, players: Record<string, VeronaModuleClass> | null): NeededPart | null {
  if (!key) return null;
  if (!players) return needed('player', key, key, 'unknown');
  const installedKey = VeronaModuleFactory.getBestMatch(key, Object.keys(players));
  const player = installedKey ? players[installedKey] : undefined;
  return player ?
    needed('player', player.key, player.nameAndVersion, 'installed', player.fileSize) :
    needed('player', key, key, 'missing');
}

/**
 * A package or widget a unit needs, as the preview and the unit check tell whether the studio has it: a package by
 * the one serving its name in the workspace, however the unit spells it; a widget by the one the preview opens for
 * its type. Another file the studio does not provide and a service it does not run bring nothing along.
 */
function dependencyOf(dependency: UnitDependency, sources: ReviewSizeSources): NeededPart | null {
  const installed: InstalledDependencies = {
    packages: sources.packages?.map(entry => entry.packageName) ?? null,
    widgets: sources.widgets?.map(widget => widget.metadata.model) ?? null
  };
  const { kind, state } = checkDependency(dependency, installed);
  if (kind === 'package') {
    const served = sources.packages?.find(entry => namesResourcePackage(dependency.id, entry.packageName));
    return served && state === 'installed' ?
      needed('package', served.name, served.name, 'installed', served.size) :
      needed('package', dependency.id.toLowerCase(), dependency.id, state === 'unknown' ? 'unknown' : 'missing');
  }
  if (kind === 'widget') {
    const widget = state === 'installed' ? widgetForType(sources.widgets ?? [], dependency.id) : undefined;
    return widget ?
      needed('widget', widget.key, widget.nameAndVersion, 'installed', widget.fileSize) :
      needed('widget', dependency.id, dependency.id, state === 'unknown' ? 'unknown' : 'missing');
  }
  return null;
}

/**
 * What playing the units of a review brings along: each definition, and each player, resource package and widget
 * once, however many units need it. Nothing is weighed: a review has no limit.
 */
export function reviewSize(sources: ReviewSizeSources): ReviewSize {
  const unitsById = new Map(sources.units.map(unit => [unit.id, unit]));
  const overviewById = new Map(sources.overview.map(unit => [unit.id, unit]));
  const units: ReviewSizeUnit[] = sources.unitIds.flatMap(id => {
    const unit = unitsById.get(id);
    return unit ? [{
      id, key: unit.key, name: unit.name ?? '', size: overviewById.get(id)?.definitionSize ?? null
    }] : [];
  });
  const parts = new Map<string, ReviewSizePart>();
  units.forEach(unit => {
    const overview = overviewById.get(unit.id);
    const ofUnit = [
      playerOf(overview?.player ?? '', sources.players),
      ...(overview?.dependenciesToPlay ?? []).map(dependency => dependencyOf(dependency, sources))
    ];
    // a part counts a unit once, whichever of its names the unit gives, and however often
    new Map(ofUnit.flatMap(part => (part ? [[part.identity, part.part] as const] : []))).forEach((part, identity) => {
      parts.set(identity, { ...part, units: (parts.get(identity)?.units ?? 0) + 1 });
    });
  });
  const unitsSize = units.reduce((sum, unit) => sum + (unit.size ?? 0), 0);
  const partsSize = [...parts.values()].reduce((sum, part) => sum + part.size, 0);
  return {
    units,
    unitsSize,
    parts: [...parts.values()].sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) ||
      compareText(a.label, b.label)),
    partsSize,
    total: unitsSize + partsSize,
    largest: Math.max(1, ...units.map(unit => unit.size ?? 0), ...[...parts.values()].map(part => part.size)),
    namingNothing: units
      .filter(unit => unit.size !== null && !overviewById.get(unit.id)?.dependenciesToPlay.length)
      .length
  };
}
