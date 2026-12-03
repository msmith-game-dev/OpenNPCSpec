/**
 * @opennpc/core — parse, validate and normalize OpenNPCSpec documents.
 *
 * PURE (ADR-0001, after OpenQuestSpec ADR-0007): no filesystem, no process, no
 * console, no network. Callers supply text or an already-parsed value.
 *
 * Validation is over a CATALOGUE — the documents validated together
 * (OpenGameSpec ADR-0004 §3, ADR-0002 here). Ids are unique per kind across it
 * and references resolve across it. A single document is a catalogue of one.
 *
 * Invalid input produces diagnostics, never exceptions.
 */

import { createDiagnostic, type Diagnostic } from './diagnostic.js';
import { normalize, type NpcDocument } from './normalize.js';
import { emptyPositionIndex, parseDocument, type PositionIndex } from './parse.js';
import { checkAgainstSchema } from './schema-check.js';
import { checkCatalogue, type UncheckedReference } from './semantic.js';

export type {
  Diagnostic,
  DiagnosticCode,
  DiagnosticLayer,
  DiagnosticSeverity,
  SourceLocation,
} from './diagnostic.js';
export { DIAGNOSTIC_CATALOGUE } from './diagnostic.js';
export type {
  Activity,
  Block,
  DocumentInfo,
  Extensions,
  Npc,
  NpcDocument,
  Place,
  Schedule,
  Service,
} from './normalize.js';
export type { OwnKind, Reference, ReferenceForm } from './references.js';
export { OWN_KINDS } from './references.js';
export type { UncheckedReference } from './semantic.js';

export interface DocumentSource {
  readonly text: string;
  readonly file?: string;
}

export interface CatalogueOptions {
  /**
   * A closed run: the catalogue is declared complete, so a reference this tool
   * cannot check is an error rather than a count (OpenGameSpec ADR-0004 §5).
   */
  readonly closed?: boolean;
}

export interface DocumentResult {
  readonly file?: string;
  /** The validated document, or null when this document — or the catalogue — is invalid. */
  readonly document: NpcDocument | null;
  readonly diagnostics: readonly Diagnostic[];
}

export interface CatalogueResult {
  /** True when every document is valid. */
  readonly ok: boolean;
  /** One per source, in input order. */
  readonly documents: readonly DocumentResult[];
  /** References to another specification's kinds. Errors only in a closed run. */
  readonly unchecked: readonly UncheckedReference[];
}

export type ValidationResult =
  | {
      readonly ok: true;
      readonly document: NpcDocument;
      readonly diagnostics: readonly Diagnostic[];
      readonly unchecked: readonly UncheckedReference[];
    }
  | {
      readonly ok: false;
      readonly document: null;
      readonly diagnostics: readonly Diagnostic[];
      readonly unchecked: readonly UncheckedReference[];
    };

export interface ParseOptions extends CatalogueOptions {
  /** Recorded on diagnostics so a caller can report which document failed. */
  readonly file?: string;
}

/** Validates one document's text as a catalogue of one. Diagnostics carry line and column. */
export function parseAndValidate(text: string, options: ParseOptions = {}): ValidationResult {
  const source: DocumentSource = options.file === undefined ? { text } : { text, file: options.file };
  return single(validateCatalogue([source], options));
}

/** Validates an already-parsed value. Diagnostics carry pointers but no location. */
export function validateValue(value: unknown, options: CatalogueOptions = {}): ValidationResult {
  return single(validateMembers([{ value, positions: emptyPositionIndex() }], options));
}

/** Validates documents together as one catalogue. */
export function validateCatalogue(sources: readonly DocumentSource[], options: CatalogueOptions = {}): CatalogueResult {
  const parsed = sources.map((source) => ({ source, outcome: parseDocument(source.text, source.file) }));

  // A document that is not JSON stops the catalogue: every later stage needs
  // every member, because references resolve across them.
  if (parsed.some(({ outcome }) => !outcome.ok)) {
    return {
      ok: false,
      unchecked: [],
      documents: parsed.map(({ source, outcome }) => ({
        ...fileOf(source.file),
        document: null,
        diagnostics: outcome.ok ? [] : [outcome.diagnostic],
      })),
    };
  }

  return validateMembers(
    parsed.map(({ source, outcome }) => {
      const ok = outcome as { value: unknown; positions: PositionIndex };
      return { value: ok.value, positions: ok.positions, file: source.file };
    }),
    options,
  );
}

interface Member {
  readonly value: unknown;
  readonly positions: PositionIndex;
  readonly file?: string | undefined;
}

function validateMembers(members: readonly Member[], options: CatalogueOptions): CatalogueResult {
  const schema = members.map((member) => checkAgainstSchema(member.value, member.positions));

  // Semantic rules assume structurally valid documents; running them after a
  // schema failure would guess at shapes the schema exists to guarantee.
  if (schema.some((diagnostics) => diagnostics.length > 0)) {
    return {
      ok: false,
      unchecked: [],
      documents: members.map((member, i) => ({ ...fileOf(member.file), document: null, diagnostics: schema[i] ?? [] })),
    };
  }

  const semantic = checkCatalogue(members);
  const diagnostics = semantic.diagnostics.map((list) => [...list]);

  if (options.closed === true) {
    for (const reference of semantic.unchecked) {
      const member = members[reference.document] as Member;
      const loc = member.positions.locate(reference.pointer);
      (diagnostics[reference.document] as Diagnostic[]).push(
        createDiagnostic({
          code: 'ONS0012',
          message: `${reference.reference} names a ${reference.kind}, which no document in this closed catalogue defines`,
          pointer: reference.pointer,
          ...(loc ? { loc } : {}),
          hint: 'Validate with the document that defines it, or drop --closed',
        }),
      );
    }
  }

  const ok = diagnostics.every((list) => list.length === 0);
  return {
    ok,
    unchecked: semantic.unchecked,
    documents: members.map((member, i) => ({
      ...fileOf(member.file),
      document: ok ? normalize(member.value) : null,
      diagnostics: diagnostics[i] ?? [],
    })),
  };
}

function single(result: CatalogueResult): ValidationResult {
  const [only] = result.documents;
  if (only === undefined) throw new Error('A catalogue of one returned no document');
  if (result.ok && only.document !== null) {
    return { ok: true, document: only.document, diagnostics: only.diagnostics, unchecked: result.unchecked };
  }
  return { ok: false, document: null, diagnostics: only.diagnostics, unchecked: result.unchecked };
}

function fileOf(file: string | undefined): { file?: string } {
  return file === undefined ? {} : { file };
}
