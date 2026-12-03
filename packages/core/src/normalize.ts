/**
 * Turns a validated document into the NpcDocument view model.
 *
 * - Keyed maps (places, NPCs, services) become arrays SORTED BY ID, in
 *   codepoint order, so no generator can depend on encounter order.
 * - Schedule blocks are SORTED BY HOUR: array order carries no meaning
 *   (ADR-0006), and the which-block-applies rule reads them in hour order.
 * - `provides` keeps its order (it is how the author listed the offer).
 * - Defaults are applied once: `interruptible` true, `info.language` en.
 * - Typed place slots lose their redundant `place:` qualifier.
 * - `x-` values are copied untouched and never interpreted.
 */

import { bareId, readReference, type Reference } from './references.js';

export type Extensions = Readonly<Record<string, unknown>>;

export interface NpcDocument {
  readonly specVersion: string;
  readonly info: DocumentInfo;
  /** Sorted by id. */
  readonly places: readonly Place[];
  /** Sorted by id. */
  readonly npcs: readonly Npc[];
  readonly extensions: Extensions;
}

export interface DocumentInfo {
  readonly title: string;
  readonly version?: string;
  readonly description?: string;
  /** BCP 47; `en` when the document does not say. */
  readonly language: string;
}

export interface Place {
  readonly id: string;
  readonly name?: string;
  readonly description?: string;
  readonly anchor?: Reference;
  readonly extensions: Extensions;
}

export interface Npc {
  readonly id: string;
  readonly name: string;
  readonly title?: string;
  readonly description?: string;
  readonly speaker?: Reference;
  readonly dialog?: Reference;
  readonly home?: Reference;
  /** Sorted by id. */
  readonly services: readonly Service[];
  readonly schedule?: Schedule;
  readonly extensions: Extensions;
}

export interface Service {
  readonly id: string;
  readonly type: string;
  readonly name?: string;
  readonly description?: string;
  /** A place id, without qualifier. */
  readonly station?: string;
  readonly provides: readonly Reference[];
  readonly extensions: Extensions;
}

export type Activity = 'home' | 'work' | 'meeting' | 'wander' | 'sleep';

export interface Schedule {
  /** A place id, without qualifier. */
  readonly fallback?: string;
  /** Sorted by `from`. */
  readonly blocks: readonly Block[];
  readonly extensions: Extensions;
}

export interface Block {
  readonly from: number;
  /** One of the five activities, or a vendor value beginning `x-`. */
  readonly activity: string;
  /** A place id, without qualifier. */
  readonly place: string;
  readonly interruptible: boolean;
  readonly description?: string;
  readonly extensions: Extensions;
}

type Raw = Record<string, unknown>;

const EXTENSION_PREFIX = 'x-';

export function normalize(value: unknown): NpcDocument {
  const raw = value as Raw;
  const info = raw['info'] as Raw;

  return {
    specVersion: raw['opennpc'] as string,
    info: {
      title: info['title'] as string,
      ...optionalString('version', info),
      ...optionalString('description', info),
      language: typeof info['language'] === 'string' ? info['language'] : 'en',
    },
    places: byId((raw['places'] as Raw | undefined) ?? {}).map(([id, place]) => normalizePlace(id, place as Raw)),
    npcs: byId(raw['npcs'] as Raw).map(([id, npc]) => normalizeNpc(id, npc as Raw)),
    extensions: extensionsOf(raw),
  };
}

function normalizePlace(id: string, raw: Raw): Place {
  return {
    id,
    ...optionalString('name', raw),
    ...optionalString('description', raw),
    ...optionalReference('anchor', raw),
    extensions: extensionsOf(raw),
  };
}

function normalizeNpc(id: string, raw: Raw): Npc {
  const schedule = raw['schedule'] as Raw | undefined;
  return {
    id,
    name: raw['name'] as string,
    ...optionalString('title', raw),
    ...optionalString('description', raw),
    ...optionalReference('speaker', raw),
    ...optionalReference('dialog', raw),
    ...optionalReference('home', raw),
    services: byId((raw['services'] as Raw | undefined) ?? {}).map(([serviceId, service]) =>
      normalizeService(serviceId, service as Raw),
    ),
    ...(schedule !== undefined ? { schedule: normalizeSchedule(schedule) } : {}),
    extensions: extensionsOf(raw),
  };
}

function normalizeService(id: string, raw: Raw): Service {
  return {
    id,
    type: raw['type'] as string,
    ...optionalString('name', raw),
    ...optionalString('description', raw),
    ...(typeof raw['station'] === 'string' ? { station: bareId(raw['station']) } : {}),
    provides: ((raw['provides'] as string[] | undefined) ?? []).map(readReference),
    extensions: extensionsOf(raw),
  };
}

function normalizeSchedule(raw: Raw): Schedule {
  const blocks = (raw['blocks'] as Raw[]).map(
    (block): Block => ({
      from: block['from'] as number,
      activity: block['activity'] as string,
      place: bareId(block['place'] as string),
      interruptible: block['interruptible'] !== false,
      ...optionalString('description', block),
      extensions: extensionsOf(block),
    }),
  );
  return {
    ...(typeof raw['fallback'] === 'string' ? { fallback: bareId(raw['fallback']) } : {}),
    // SEM-2 guarantees distinct hours, so this order is total.
    blocks: blocks.sort((left, right) => left.from - right.from),
    extensions: extensionsOf(raw),
  };
}

/** Codepoint order, never locale order: output must not depend on the machine. */
export function compareIds(left: string, right: string): number {
  if (left < right) return -1;
  return left > right ? 1 : 0;
}

function byId(collection: Raw): [string, unknown][] {
  return Object.entries(collection).sort(([left], [right]) => compareIds(left, right));
}

function extensionsOf(raw: Raw): Extensions {
  return Object.fromEntries(
    Object.entries(raw)
      .filter(([key]) => key.startsWith(EXTENSION_PREFIX))
      .sort(([left], [right]) => compareIds(left, right)),
  );
}

function optionalString<K extends string>(key: K, raw: Raw): Record<K, string> | Record<string, never> {
  const value = raw[key];
  return typeof value === 'string' ? ({ [key]: value } as Record<K, string>) : {};
}

function optionalReference<K extends string>(key: K, raw: Raw): Record<K, Reference> | Record<string, never> {
  const value = raw[key];
  return typeof value === 'string' ? ({ [key]: readReference(value) } as Record<K, Reference>) : {};
}
