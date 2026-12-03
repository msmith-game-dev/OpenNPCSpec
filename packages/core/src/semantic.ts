/**
 * The rules JSON Schema cannot express (SPECIFICATION.md, SEM-1 to SEM-4), run
 * over a catalogue: the set of documents validated together (OpenGameSpec
 * ADR-0004 §3). A single document is a catalogue of one.
 *
 * Runs only on documents that already validated structurally. NPC documents
 * nest to a fixed depth, so plain iteration suffices; nothing recurses over
 * document structure.
 */

import { createDiagnostic, joinPointer, type Diagnostic, type DiagnosticCode } from './diagnostic.js';
import type { PositionIndex } from './parse.js';
import { bareId, readReference, type OwnKind } from './references.js';

type Raw = Record<string, unknown>;

export interface CatalogueMember {
  readonly value: unknown;
  readonly positions: PositionIndex;
}

/** A reference to a family kind no document in this catalogue can define. */
export interface UncheckedReference {
  /** Index of the document in the catalogue. */
  readonly document: number;
  readonly pointer: string;
  readonly reference: string;
  readonly kind: string;
}

export interface CatalogueCheck {
  /** One list per member, in input order. */
  readonly diagnostics: readonly (readonly Diagnostic[])[];
  readonly unchecked: readonly UncheckedReference[];
}

export function checkCatalogue(members: readonly CatalogueMember[]): CatalogueCheck {
  const diagnostics: Diagnostic[][] = members.map(() => []);
  const unchecked: UncheckedReference[] = [];

  const report = (index: number, code: DiagnosticCode, pointer: string, message: string, hint?: string): void => {
    const member = members[index] as CatalogueMember;
    const loc = member.positions.locate(pointer);
    (diagnostics[index] as Diagnostic[]).push(
      createDiagnostic({ code, message, pointer, ...(loc ? { loc } : {}), ...(hint ? { hint } : {}) }),
    );
  };

  // SEM-4 first: the index every reference check resolves against.
  const places = new Set<string>();
  const npcs = new Map<string, Raw>();
  members.forEach((member, index) => {
    const document = member.value as Raw;
    for (const id of Object.keys((document['places'] as Raw | undefined) ?? {})) {
      if (places.has(id)) report(index, 'ONS0011', joinPointer('/places', id), `Place ${id} is defined by another document in the catalogue`);
      places.add(id);
    }
    for (const [id, npc] of Object.entries(document['npcs'] as Raw)) {
      if (npcs.has(id)) report(index, 'ONS0011', joinPointer('/npcs', id), `NPC ${id} is defined by another document in the catalogue`);
      npcs.set(id, npc as Raw);
    }
  });

  const resolves = (kind: OwnKind, id: string): boolean => {
    if (kind === 'place') return places.has(id);
    if (kind === 'npc') return npcs.has(id);
    const slash = id.indexOf('/');
    if (slash === -1 || id.indexOf('/', slash + 1) !== -1) return false;
    const services = npcs.get(id.slice(0, slash))?.['services'] as Raw | undefined;
    return services !== undefined && Object.hasOwn(services, id.slice(slash + 1));
  };

  members.forEach((member, index) => {
    const document = member.value as Raw;

    const placeSlot = (value: string, pointer: string): void => {
      const id = bareId(value);
      if (!places.has(id)) report(index, 'ONS0008', pointer, `Place ${id} is not defined in the catalogue`);
    };

    const openSlot = (value: unknown, pointer: string): void => {
      if (typeof value !== 'string') return;
      const reference = readReference(value);
      if (reference.form === 'own' && !resolves(reference.kind as OwnKind, reference.id)) {
        report(index, 'ONS0010', pointer, `${value} does not resolve to a ${reference.kind} in the catalogue`);
      }
      if (reference.form === 'foreign') {
        unchecked.push({ document: index, pointer, reference: value, kind: reference.kind as string });
      }
    };

    for (const [id, place] of Object.entries((document['places'] as Raw | undefined) ?? {})) {
      openSlot((place as Raw)['anchor'], joinPointer('/places', id, 'anchor'));
    }

    for (const [npcId, rawNpc] of Object.entries(document['npcs'] as Raw)) {
      const npc = rawNpc as Raw;
      const at = joinPointer('/npcs', npcId);

      for (const field of ['speaker', 'dialog', 'home']) openSlot(npc[field], joinPointer(at, field));

      for (const [serviceId, rawService] of Object.entries((npc['services'] as Raw | undefined) ?? {})) {
        const service = rawService as Raw;
        const serviceAt = joinPointer(at, 'services', serviceId);
        if (typeof service['station'] === 'string') placeSlot(service['station'], joinPointer(serviceAt, 'station'));
        ((service['provides'] as string[] | undefined) ?? []).forEach((value, i) =>
          openSlot(value, joinPointer(serviceAt, 'provides', i)),
        );
      }

      const schedule = npc['schedule'] as Raw | undefined;
      if (schedule === undefined) continue;
      const scheduleAt = joinPointer(at, 'schedule');
      if (typeof schedule['fallback'] === 'string') placeSlot(schedule['fallback'], joinPointer(scheduleAt, 'fallback'));

      const starts = new Map<number, number>();
      (schedule['blocks'] as Raw[]).forEach((block, i) => {
        const blockAt = joinPointer(scheduleAt, 'blocks', i);
        placeSlot(block['place'] as string, joinPointer(blockAt, 'place'));
        const from = block['from'] as number;
        const first = starts.get(from);
        if (first !== undefined) {
          report(
            index,
            'ONS0009',
            joinPointer(blockAt, 'from'),
            `Blocks ${first} and ${i} of NPC ${npcId} both start at hour ${from}`,
            'Each block lasts until the next one starts, so two blocks starting together leave one of them undefined',
          );
        } else {
          starts.set(from, i);
        }
      });
    }
  });

  return { diagnostics, unchecked };
}
