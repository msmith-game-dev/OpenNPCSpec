/**
 * Argument parsing, on `node:util.parseArgs`.
 *
 * No dependency: the runtime `engines` already requires provides this, and the
 * surface is two commands and a handful of flags. Hand-written help is the
 * accepted cost. All parsing lives in this file, so adopting a library later is
 * a single-file change rather than a refactor.
 */

import { parseArgs } from 'node:util';
import { DEFAULT_UNITY_NAMESPACE, isTarget, isValidNamespace, TARGETS, type Target } from '@opennpc/generators';

export type OutputFormat = 'text' | 'json';

export interface ValidateCommand {
  readonly kind: 'validate';
  readonly files: readonly string[];
  readonly format: OutputFormat;
  /** A closed catalogue: references this tool cannot check are errors (OpenGameSpec ADR-0004 §5). */
  readonly closed: boolean;
  readonly color: boolean;
}

export interface GenerateCommand {
  readonly kind: 'generate';
  readonly target: Target;
  readonly file: string;
  readonly outDir: string;
  readonly namespace: string;
  readonly closed: boolean;
  readonly color: boolean;
}

/**
 * One literal per member. A single interface with `kind: 'help' | 'version'`
 * reads more compactly and does not narrow: checking both literals separately
 * still leaves the union member in play, so the caller cannot reach
 * `ValidateCommand` by elimination.
 */
export interface HelpCommand {
  readonly kind: 'help';
}

export interface VersionCommand {
  readonly kind: 'version';
}

export interface UsageError {
  readonly kind: 'usage-error';
  readonly message: string;
}

export type Command = ValidateCommand | GenerateCommand | HelpCommand | VersionCommand | UsageError;

export interface Environment {
  readonly NO_COLOR?: string | undefined;
  readonly OPENNPC_NO_COLOR?: string | undefined;
}

/**
 * Colour is off when either variable is set to anything at all — the NO_COLOR
 * convention is presence-based, not value-based, so `NO_COLOR=0` still means no
 * colour. Also off when stdout is not a terminal, because nobody wants escape
 * codes in a redirected file.
 */
export function shouldUseColor(env: Environment, isTty: boolean): boolean {
  if (env.NO_COLOR !== undefined || env.OPENNPC_NO_COLOR !== undefined) return false;
  return isTty;
}

export function parseCommand(argv: readonly string[], env: Environment, isTty: boolean): Command {
  if (argv.length === 0) return { kind: 'help' };

  let parsed;
  try {
    parsed = parseArgs({
      args: [...argv],
      allowPositionals: true,
      strict: true,
      options: {
        format: { type: 'string' },
        out: { type: 'string' },
        namespace: { type: 'string' },
        closed: { type: 'boolean' },
        help: { type: 'boolean', short: 'h' },
        version: { type: 'boolean', short: 'v' },
        'no-color': { type: 'boolean' },
      },
    });
  } catch (error) {
    // parseArgs throws for an unknown option with a terse message. A raw Node
    // error is not a usable CLI error, so it is re-reported as a usage error.
    return { kind: 'usage-error', message: error instanceof Error ? error.message : String(error) };
  }

  const { values, positionals } = parsed;

  if (values.help === true) return { kind: 'help' };
  if (values.version === true) return { kind: 'version' };

  const [command, ...rest] = positionals;
  const color = values['no-color'] === true ? false : shouldUseColor(env, isTty);
  const closed = values.closed === true;

  if (command === undefined) return { kind: 'help' };

  if (command === 'validate') {
    if (values.out !== undefined || values.namespace !== undefined) {
      return usage('--out and --namespace apply to generate, not validate');
    }
    if (rest.length === 0) return usage('validate needs at least one file');

    const format = values.format ?? 'text';
    if (format !== 'text' && format !== 'json') {
      return usage(`Unknown format '${format}' — expected 'text' or 'json'`);
    }
    return { kind: 'validate', files: rest, format, closed, color };
  }

  if (command === 'generate') {
    const [target, file, ...extra] = rest;
    if (values.format !== undefined) return usage('--format applies to validate, not generate');
    if (target === undefined) return usage(`generate needs a target: ${TARGETS.join(', ')}`);
    if (!isTarget(target)) return usage(`Unknown target '${target}' — expected one of: ${TARGETS.join(', ')}`);
    if (file === undefined) return usage('generate needs a NPC document');
    if (extra.length > 0) {
      // 0.1-draft emits one catalogue per document; merging several into one
      // generated catalogue is deferred (ADR-0002).
      return usage('generate takes exactly one NPC document');
    }
    if (values.out === undefined || values.out.length === 0) return usage('generate needs --out <dir>');

    const namespace = values.namespace ?? DEFAULT_UNITY_NAMESPACE;
    if (!isValidNamespace(namespace)) {
      return usage(`'${namespace}' is not a valid C# namespace`);
    }
    return { kind: 'generate', target, file, outDir: values.out, namespace, closed, color };
  }

  return usage(`Unknown command '${command}'`);
}

function usage(message: string): UsageError {
  return { kind: 'usage-error', message };
}

export const HELP_TEXT = `opennpc — validate OpenNPCSpec NPC documents and generate code from them

USAGE
  opennpc validate <file...> [options]
  opennpc generate <target> <file> --out <dir> [options]

COMMANDS
  validate   Check documents against the specification. Several files are
             validated together as one catalogue: ids are unique across them
             and references resolve across them
  generate   Validate one document, then write generated code for a target.
             Nothing is written unless the document is valid. Files whose
             contents are unchanged are left untouched; files from earlier
             runs that are no longer generated are NOT deleted.

TARGETS
  unity      Self-contained C# (Unity 2021.2+): NPC, service and place data,
             typed ids, and ScheduleRules (which block applies at an hour).
             No runtime package

OPTIONS
  --format <text|json>  validate: output format. Default: text
  --out <dir>           generate: output directory (required)
  --namespace <ns>      generate: C# namespace. Default: ${DEFAULT_UNITY_NAMESPACE}
  --closed              The documents given are the whole catalogue: a
                        reference to another specification's kind (speaker:,
                        recipe:) that cannot be checked is an error, not a count
  --no-color            Disable ANSI colour. NO_COLOR and OPENNPC_NO_COLOR
                        are also honoured, and colour is off when stdout is
                        not a terminal
  -h, --help            Show this help
  -v, --version         Show the version

EXIT CODES
  0   Every document is valid (and, for generate, the code was written)
  1   A document was read and has validation errors
  2   Usage error — a bad flag, a missing file, an unreadable or unwritable path
  70  Internal error — please report this, it is a defect and not your document

NOTES
  Four rules cannot be expressed in JSON Schema and a stock schema validator
  will not catch them (SPECIFICATION.md, SEM-1 to SEM-4): place references
  resolve, schedule blocks start at distinct hours, references to NPCs,
  services and places resolve, ids are unique across the catalogue. Both
  commands check all.

  The specification is a DRAFT. No compatibility is promised between draft
  versions. See https://github.com/msmith-game-dev/OpenNPCSpec
`;
