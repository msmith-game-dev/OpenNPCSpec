/**
 * NpcDocument → the typed view models the Unity templates render.
 *
 * Every decision about WHAT to emit is made here (ADR-0001, after
 * OpenQuestSpec ADR-0003); templates receive finished C# literals and lists.
 * Ordering is inherited from `core` (maps by id, blocks by hour). Foreign
 * references are emitted as `EntityRef(kind, id)` data, never another
 * generator's symbols (OpenGameSpec ADR-0004 §6). Place references become the
 * typed `NpcPlaces` constants, so a removed place is a compile error.
 */

import type { Block, Extensions, Npc, NpcDocument, Place, Reference, Schedule, Service } from '@opennpc/core';
import { canonicalJson, csBool, csDouble, csString, docLines } from './csharp.js';
import { npcClassName, placeConstName, serviceConstName } from './naming.js';

export interface HeaderView {
  readonly specVersion: string;
  readonly generatorVersion: string;
}

export interface ExtensionView {
  readonly keyLiteral: string;
  readonly jsonLiteral: string;
}

export interface PlaceView {
  readonly constName: string;
  readonly idLiteral: string;
  readonly nameLiteral: string;
  readonly descriptionLiteral: string;
  readonly anchorLiteral: string;
  readonly summaryLines: readonly string[];
  readonly extensions: readonly ExtensionView[];
}

export interface ServiceView {
  readonly constName: string;
  readonly idLiteral: string;
  readonly typeLiteral: string;
  readonly nameLiteral: string;
  readonly descriptionLiteral: string;
  readonly stationLiteral: string;
  readonly provides: readonly string[];
  readonly summaryLines: readonly string[];
  readonly extensions: readonly ExtensionView[];
}

export type ActivityKind = 'Home' | 'Work' | 'Meeting' | 'Wander' | 'Sleep' | 'Vendor';

export interface BlockView {
  readonly fromLiteral: string;
  readonly activityKind: ActivityKind;
  readonly activityLiteral: string;
  readonly placeLiteral: string;
  readonly interruptibleLiteral: string;
  readonly descriptionLiteral: string;
  readonly extensions: readonly ExtensionView[];
}

export interface ScheduleView {
  readonly fallbackLiteral: string;
  readonly blocks: readonly BlockView[];
  readonly extensions: readonly ExtensionView[];
}

export interface NpcView {
  readonly className: string;
  readonly idLiteral: string;
  readonly nameLiteral: string;
  readonly titleLiteral: string;
  readonly descriptionLiteral: string;
  readonly speakerLiteral: string;
  readonly dialogLiteral: string;
  readonly homeLiteral: string;
  readonly summaryLines: readonly string[];
  readonly services: readonly ServiceView[];
  /** Null when the NPC has no schedule: the template's one presence check. */
  readonly schedule: ScheduleView | null;
  readonly extensions: readonly ExtensionView[];
}

export interface CatalogView {
  readonly specVersionLiteral: string;
  readonly generatorVersionLiteral: string;
  readonly titleLiteral: string;
  readonly versionLiteral: string;
  readonly descriptionLiteral: string;
  readonly languageLiteral: string;
  readonly summaryLines: readonly string[];
  readonly extensions: readonly ExtensionView[];
  readonly npcs: readonly { readonly className: string }[];
}

export interface FileView {
  readonly header: HeaderView;
  readonly namespace: string;
}

export interface NpcFileView extends FileView {
  readonly npc: NpcView;
}

export interface CatalogFileView extends FileView {
  readonly catalog: CatalogView;
}

export interface PlacesFileView extends FileView {
  readonly places: readonly PlaceView[];
}

const ACTIVITY_KINDS: Readonly<Record<string, ActivityKind>> = {
  home: 'Home',
  work: 'Work',
  meeting: 'Meeting',
  wander: 'Wander',
  sleep: 'Sleep',
};

export function catalogView(document: NpcDocument, generatorVersion: string): CatalogView {
  return {
    specVersionLiteral: csString(document.specVersion),
    generatorVersionLiteral: csString(generatorVersion),
    titleLiteral: csString(document.info.title),
    versionLiteral: csString(document.info.version),
    descriptionLiteral: csString(document.info.description),
    languageLiteral: csString(document.info.language),
    summaryLines: docLines(document.info.title, document.info.description),
    extensions: extensionViews(document.extensions),
    npcs: document.npcs.map((npc) => ({ className: npcClassName(npc.id) })),
  };
}

export function placeView(place: Place): PlaceView {
  return {
    constName: placeConstName(place.id),
    idLiteral: csString(place.id),
    nameLiteral: csString(place.name),
    descriptionLiteral: csString(place.description),
    anchorLiteral: optionalRef(place.anchor),
    summaryLines: docLines(place.name ?? place.id, place.description),
    extensions: extensionViews(place.extensions),
  };
}

export function npcView(npc: Npc): NpcView {
  return {
    className: npcClassName(npc.id),
    idLiteral: csString(npc.id),
    nameLiteral: csString(npc.name),
    titleLiteral: csString(npc.title),
    descriptionLiteral: csString(npc.description),
    speakerLiteral: optionalRef(npc.speaker),
    dialogLiteral: optionalRef(npc.dialog),
    homeLiteral: optionalRef(npc.home),
    summaryLines: docLines(npc.title === undefined ? npc.name : `${npc.name}, ${npc.title}`, npc.description),
    services: npc.services.map(serviceView),
    schedule: npc.schedule === undefined ? null : scheduleView(npc.schedule),
    extensions: extensionViews(npc.extensions),
  };
}

function serviceView(service: Service): ServiceView {
  return {
    constName: serviceConstName(service.id),
    idLiteral: csString(service.id),
    typeLiteral: csString(service.type),
    nameLiteral: csString(service.name),
    descriptionLiteral: csString(service.description),
    stationLiteral: placeLiteral(service.station),
    provides: service.provides.map(entityRef),
    summaryLines: docLines(`${service.name ?? service.id} (${service.type})`, service.description),
    extensions: extensionViews(service.extensions),
  };
}

function scheduleView(schedule: Schedule): ScheduleView {
  return {
    fallbackLiteral: placeLiteral(schedule.fallback),
    blocks: schedule.blocks.map(blockView),
    extensions: extensionViews(schedule.extensions),
  };
}

export function blockView(block: Block): BlockView {
  return {
    fromLiteral: csDouble(block.from),
    activityKind: ACTIVITY_KINDS[block.activity] ?? 'Vendor',
    activityLiteral: csString(block.activity),
    placeLiteral: placeLiteral(block.place),
    interruptibleLiteral: csBool(block.interruptible),
    descriptionLiteral: csString(block.description),
    extensions: extensionViews(block.extensions),
  };
}

/** A place id as its typed constant on `NpcPlaces`. */
function placeLiteral(placeId: string | undefined): string {
  return placeId === undefined ? 'null' : `NpcPlaces.${placeConstName(placeId)}`;
}

export function entityRef(reference: Reference): string {
  return `new EntityRef(${csString(reference.kind ?? undefined)}, ${csString(reference.id)})`;
}

function optionalRef(reference: Reference | undefined): string {
  return reference === undefined ? 'null' : entityRef(reference);
}

export function extensionViews(extensions: Extensions): ExtensionView[] {
  return Object.entries(extensions)
    .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
    .map(([key, value]) => ({ keyLiteral: csString(key), jsonLiteral: csString(canonicalJson(value)) }));
}
