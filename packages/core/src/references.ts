/**
 * References, per OpenGameSpec ADR-0004 (adopted by ADR-0002).
 *
 * - Reading a reference string: `[kind ":"] id-path`. The schema has already
 *   checked the grammar, so this only splits it.
 * - Knowing which kinds this specification defines. That comes from the
 *   published exports declaration, imported rather than restated, so the
 *   declaration is exercised by every validation run.
 */

import exportsDeclaration from '@opennpc/schema/0.1-draft/exports' with { type: 'json' };

/** The kinds this specification defines. */
export type OwnKind = 'npc' | 'npc-service' | 'place';

interface ExportsDeclaration {
  readonly kinds: Readonly<Record<string, { readonly maps: readonly string[] }>>;
}

const DECLARATION = exportsDeclaration as ExportsDeclaration;

export const OWN_KINDS: readonly OwnKind[] = Object.keys(DECLARATION.kinds).sort() as OwnKind[];

export function isOwnKind(kind: string): kind is OwnKind {
  return (OWN_KINDS as readonly string[]).includes(kind);
}

/** The pointer template of a kind's map, e.g. `/dialogs/{dialog}/nodes`. */
export function mapOf(kind: OwnKind): string {
  const maps = DECLARATION.kinds[kind]?.maps ?? [];
  const [pointer] = maps;
  if (maps.length !== 1 || pointer === undefined) {
    throw new Error(`Exports declaration for '${kind}' does not name exactly one map`);
  }
  return pointer;
}

/** A typed slot's value with its (schema-checked) redundant qualifier removed. */
export function bareId(value: string): string {
  const colon = value.indexOf(':');
  return colon === -1 ? value : value.slice(colon + 1);
}

/**
 * How an open-slot value is treated (OpenGameSpec ADR-0004 §1, §5):
 *
 * - `opaque`  — no qualifier: host data no family tool interprets
 * - `vendor`  — `x-<vendor>-<kind>:`: never resolved by family tools
 * - `own`     — a kind this specification defines: resolved in the catalogue (SEM-7)
 * - `foreign` — any other family kind: unchecked (an error only in a closed run)
 */
export type ReferenceForm = 'opaque' | 'vendor' | 'own' | 'foreign';

export interface Reference {
  readonly raw: string;
  readonly form: ReferenceForm;
  /** Null for an unqualified (opaque) reference. */
  readonly kind: string | null;
  /** The id-path; the whole string for an opaque reference. */
  readonly id: string;
}

export function readReference(raw: string): Reference {
  const colon = raw.indexOf(':');
  if (colon === -1) return { raw, form: 'opaque', kind: null, id: raw };

  const kind = raw.slice(0, colon);
  const id = raw.slice(colon + 1);
  if (kind.startsWith('x-')) return { raw, form: 'vendor', kind, id };
  if (isOwnKind(kind)) return { raw, form: 'own', kind, id };
  return { raw, form: 'foreign', kind, id };
}
