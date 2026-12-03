/**
 * The CLI is tested by running it.
 *
 * The layer rule says anything testable without spawning a process belongs in
 * `core`, so what is left here is exactly what needs a process: streams and
 * exit codes. Assertions are on stdout, stderr and the exit code, never on
 * internals.
 */

import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), '../../../..');
const BIN = resolve(REPO_ROOT, 'packages/cli/dist/bin.js');
const CORPUS = 'packages/schema/corpus';

/**
 * Node 20 emits an ExperimentalWarning for the JSON module import in `core`.
 * Node 22 -- which `engines` requires and CI runs -- does not; verified against
 * the CI logs. Filtering it keeps "stderr is otherwise silent" assertable on a
 * below-minimum local runtime without weakening them: any OTHER stderr output
 * still fails.
 */
const KNOWN_NODE_20_WARNING = /^.*(ExperimentalWarning: Importing JSON modules|--trace-warnings).*$\n?/gm;

interface CliResult {
  readonly stdout: string;
  readonly stderr: string;
  readonly code: number;
}

function opennpc(args: readonly string[], env: NodeJS.ProcessEnv = {}): CliResult {
  const run = spawnSync(process.execPath, [BIN, ...args], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    env: { ...process.env, NO_COLOR: '1', ...env },
  });

  return {
    stdout: run.stdout,
    stderr: run.stderr.replace(KNOWN_NODE_20_WARNING, ''),
    code: run.status ?? -1,
  };
}

let scratch: string;

beforeAll(() => {
  scratch = mkdtempSync(join(tmpdir(), 'opennpc-cli-'));
});

afterAll(() => {
  rmSync(scratch, { recursive: true, force: true });
});

describe('a valid document', () => {
  it('exits 0 and reports success', () => {
    const result = opennpc(['validate', 'examples/arcanus-legends.json']);

    expect(result.code).toBe(0);
    expect(result.stdout).toContain('examples/arcanus-legends.json');
    expect(result.stdout).toContain('1 document valid');
    expect(result.stderr).toBe('');
  });
});

describe('a document the schema accepts but the specification does not', () => {
  it('exits 1 and reports the SEM-1 failure with file, line and column', () => {
    // The whole reason this tool exists: a stock JSON Schema validator passes
    // this document.
    const result = opennpc(['validate', `${CORPUS}/invalid/block-place-dangling.json`]);

    expect(result.code).toBe(1);
    expect(result.stdout).toContain('ONS0008');
    expect(result.stdout).toContain('Place pool is not defined in the catalogue');
    expect(result.stdout).toContain('[semantic]');
    expect(result.stdout).toMatch(/\d+:\d+/);
  });

  it('reports a loop that never waits for the player', () => {
    const result = opennpc(['validate', `${CORPUS}/invalid/blocks-same-hour.json`]);

    expect(result.code).toBe(1);
    expect(result.stdout).toContain('ONS0009');
  });
});

describe('exit codes distinguish a bad document from a bad request', () => {
  it('exits 1 for malformed JSON — the document was read and is wrong', () => {
    const file = join(scratch, 'broken.json');
    writeFileSync(file, '{ "opennpc": "0.1-draft",', 'utf8');

    const result = opennpc(['validate', file]);

    expect(result.code).toBe(1);
    expect(result.stdout).toContain('ONS0001');
  });

  it('exits 2 for a path that does not exist', () => {
    const result = opennpc(['validate', join(scratch, 'absent.json')]);

    expect(result.code).toBe(2);
    expect(result.stdout).toContain('no such file');
  });

  it('exits 2 for a directory given where a file was expected', () => {
    const result = opennpc(['validate', scratch]);

    expect(result.code).toBe(2);
  });

  it('exits 2 for an unrecognised flag', () => {
    const result = opennpc(['validate', 'examples/arcanus-legends.json', '--bogus']);

    expect(result.code).toBe(2);
    expect(result.stderr).toContain('opennpc:');
    expect(result.stderr).toContain("Run 'opennpc --help'");
  });

  it('exits 2 for an unknown command', () => {
    const result = opennpc(['transmogrify', 'examples/arcanus-legends.json']);

    expect(result.code).toBe(2);
    expect(result.stderr).toContain('transmogrify');
  });

  it('exits 2 for validate with no files', () => {
    expect(opennpc(['validate']).code).toBe(2);
  });

  it('exits 2 for an unknown --format', () => {
    const result = opennpc(['validate', 'examples/arcanus-legends.json', '--format', 'xml']);

    expect(result.code).toBe(2);
    expect(result.stderr).toContain('xml');
  });
});

describe('several files', () => {
  it('validates every one and reports every problem, rather than stopping at the first', () => {
    const result = opennpc([
      'validate',
      `${CORPUS}/invalid/station-dangling.json`,
      'examples/arcanus-legends.json',
      `${CORPUS}/invalid/blocks-same-hour.json`,
    ]);

    expect(result.code).toBe(1);
    expect(result.stdout).toContain('ONS0008');
    expect(result.stdout).toContain('ONS0009');
    expect(result.stdout).toContain('3 documents checked, 2 invalid');
  });

  it('treats an unreadable path as a usage error even alongside valid documents', () => {
    // "You asked for something that is not there" outranks "your NPC document is
    // wrong": the user must fix the request before the rest is worth reading.
    const result = opennpc(['validate', 'examples/arcanus-legends.json', join(scratch, 'absent.json')]);

    expect(result.code).toBe(2);
  });
});

describe('--format json', () => {
  it('emits parseable JSON with every diagnostic field', () => {
    const result = opennpc([
      'validate',
      `${CORPUS}/invalid/block-place-dangling.json`,
      '--format',
      'json',
    ]);

    expect(result.code).toBe(1);

    const payload = JSON.parse(result.stdout);
    expect(payload.opennpcCli).toBe('1');
    expect(payload.summary).toEqual({ files: 1, valid: 0, invalid: 1, unreadable: 0, diagnostics: 1, unchecked: 0 });
    expect(payload.results[0].status).toBe('invalid');

    const diagnostic = payload.results[0].diagnostics[0];
    expect(diagnostic).toMatchObject({
      severity: 'error',
      layer: 'semantic',
      code: 'ONS0008',
      pointer: '/npcs/penny/schedule/blocks/0/place',
    });
    expect(diagnostic.loc).toMatchObject({ line: expect.any(Number), column: expect.any(Number) });
    expect(diagnostic.message.length).toBeGreaterThan(0);
  });

  it('reports a valid document as ok with no diagnostics', () => {
    const result = opennpc(['validate', 'examples/arcanus-legends.json', '--format', 'json']);
    const payload = JSON.parse(result.stdout);

    expect(result.code).toBe(0);
    expect(payload.results[0]).toMatchObject({ status: 'valid', ok: true, diagnostics: [] });
  });

  it('reports an unreadable file in the payload rather than only on the exit code', () => {
    const result = opennpc(['validate', join(scratch, 'absent.json'), '--format', 'json']);
    const payload = JSON.parse(result.stdout);

    expect(result.code).toBe(2);
    expect(payload.results[0]).toMatchObject({ status: 'unreadable', ok: false, unreadable: 'no such file' });
    expect(payload.summary.unreadable).toBe(1);
  });
});

describe('colour', () => {
  const ANSI = /\[\d+m/;

  it('emits no escape sequences when NO_COLOR is set', () => {
    const result = opennpc(['validate', 'examples/arcanus-legends.json'], { NO_COLOR: '1' });

    expect(result.stdout).not.toMatch(ANSI);
  });

  it('emits no escape sequences when OPENNPC_NO_COLOR is set', () => {
    const result = opennpc(['validate', `${CORPUS}/invalid/blocks-same-hour.json`], {
      NO_COLOR: '',
      OPENNPC_NO_COLOR: '1',
    });

    expect(result.stdout).not.toMatch(ANSI);
  });

  it('emits no escape sequences when stdout is not a terminal', () => {
    // spawnSync pipes stdout, so isTTY is false regardless of environment.
    const result = opennpc(['validate', 'examples/arcanus-legends.json'], {
      NO_COLOR: '',
      OPENNPC_NO_COLOR: '',
    });

    expect(result.stdout).not.toMatch(ANSI);
  });

  it('emits no escape sequences in json output', () => {
    const result = opennpc(['validate', 'examples/arcanus-legends.json', '--format', 'json']);

    expect(result.stdout).not.toMatch(ANSI);
  });
});

describe('help and version', () => {
  it('prints usage with no arguments, and exits 0', () => {
    const result = opennpc([]);

    expect(result.code).toBe(0);
    expect(result.stdout).toContain('opennpc validate');
  });

  it('documents the exit codes, which are the part a script depends on', () => {
    const result = opennpc(['--help']);

    expect(result.stdout).toContain('EXIT CODES');
    for (const code of ['0', '1', '2', '70']) {
      expect(result.stdout).toContain(code);
    }
  });

  it('warns that the specification is a draft', () => {
    expect(opennpc(['--help']).stdout).toMatch(/draft/i);
  });

  it('prints the version', () => {
    const result = opennpc(['--version']);

    expect(result.code).toBe(0);
    expect(result.stdout.trim()).toMatch(/^\d+\.\d+\.\d+/);
  });
});

describe('the JSON contract distinguishes the two ways a file can fail', () => {
  it('separates "could not read it" from "read it and it is wrong"', () => {
    // An earlier shape reported ok:false for both and made a consumer probe for
    // the PRESENCE of an `unreadable` key to tell them apart. Silent
    // mis-handling in someone else's error path is the failure that produces.
    const result = opennpc([
      'validate',
      `${CORPUS}/invalid/blocks-same-hour.json`,
      join(scratch, 'absent.json'),
      'examples/arcanus-legends.json',
      '--format',
      'json',
    ]);

    const payload = JSON.parse(result.stdout);
    const byStatus = Object.fromEntries(
      payload.results.map((r: { status: string; file: string }) => [r.status, r.file]),
    );

    expect(Object.keys(byStatus).sort()).toEqual(['invalid', 'unreadable', 'valid']);
    expect(result.code).toBe(2);
  });

  it('counts every path asked about, including unreadable ones', () => {
    // Reporting "files: 1" for two arguments reads as a bug in the tool.
    const result = opennpc([
      'validate',
      'examples/arcanus-legends.json',
      join(scratch, 'absent.json'),
      '--format',
      'json',
    ]);

    expect(JSON.parse(result.stdout).summary).toEqual({
      files: 2,
      valid: 1,
      invalid: 0,
      unreadable: 1,
      diagnostics: 0,
      unchecked: 33,
    });
  });
});

describe('generate', () => {
  const outDir = (name: string): string => join(scratch, name);

  it('validates, then writes the target files and exits 0', () => {
    const out = outDir('gen-ok');
    const result = opennpc(['generate', 'unity', 'examples/arcanus-legends.json', '--out', out]);

    expect(result.code).toBe(0);
    expect(result.stderr).toBe('');
    expect(result.stdout).toContain('wrote     Npcs/Zone1pennyNpc.cs');
    expect(result.stdout).toContain('14 files generated for unity');
    expect(existsSync(join(out, 'ScheduleRules.cs'))).toBe(true);
    expect(readFileSync(join(out, 'Npcs/Zone1pennyNpc.cs'), 'utf8')).toContain('namespace OpenNpc.Generated');
  });

  it('leaves files whose contents are unchanged untouched, so engines do not reimport them', () => {
    const out = outDir('gen-twice');
    opennpc(['generate', 'unity', 'examples/arcanus-legends.json', '--out', out]);
    const before = statSync(join(out, 'ScheduleRules.cs')).mtimeMs;

    const second = opennpc(['generate', 'unity', 'examples/arcanus-legends.json', '--out', out]);

    expect(second.code).toBe(0);
    expect(second.stdout).toContain('(0 written, 14 unchanged)');
    expect(statSync(join(out, 'ScheduleRules.cs')).mtimeMs).toBe(before);
  });

  it('honours --namespace', () => {
    const out = outDir('gen-ns');
    const result = opennpc(['generate', 'unity', 'examples/arcanus-legends.json', '--out', out, '--namespace', 'Arcanus.Npc.Generated']);

    expect(result.code).toBe(0);
    expect(readFileSync(join(out, 'NpcCatalog.cs'), 'utf8')).toContain('namespace Arcanus.Npc.Generated');
  });

  it('reports an invalid document as validate does, exits 1, and writes nothing', () => {
    const out = outDir('gen-invalid');
    const result = opennpc(['generate', 'unity', `${CORPUS}/invalid/block-place-dangling.json`, '--out', out]);

    expect(result.code).toBe(1);
    expect(result.stdout).toContain('ONS0008');
    expect(result.stdout).toContain('[semantic]');
    expect(existsSync(out)).toBe(false);
  });

  it('exits 2 for a document that does not exist, and writes nothing', () => {
    const out = outDir('gen-missing');
    const result = opennpc(['generate', 'unity', join(scratch, 'absent.json'), '--out', out]);

    expect(result.code).toBe(2);
    expect(result.stdout).toContain('no such file');
    expect(existsSync(out)).toBe(false);
  });

  it('exits 2 when the output directory cannot be written', () => {
    const blocker = join(scratch, 'gen-blocked');
    writeFileSync(blocker, 'a file where a directory should be', 'utf8');

    const result = opennpc(['generate', 'unity', 'examples/arcanus-legends.json', '--out', blocker]);

    expect(result.code).toBe(2);
    expect(result.stderr).toContain('cannot write');
  });

  it.each([
    [['generate'], 'needs a target'],
    [['generate', 'godot', 'examples/arcanus-legends.json', '--out', 'x'], "Unknown target 'godot'"],
    [['generate', 'unity', '--out', 'x'], 'needs a NPC document'],
    [['generate', 'unity', 'examples/arcanus-legends.json'], 'needs --out'],
    [['generate', 'unity', 'examples/arcanus-legends.json', 'examples/arcanus-legends.json', '--out', 'x'], 'exactly one'],
    [['generate', 'unity', 'examples/arcanus-legends.json', '--out', 'x', '--namespace', 'class'], 'not a valid C# namespace'],
    [['generate', 'unity', 'examples/arcanus-legends.json', '--out', 'x', '--format', 'json'], '--format applies to validate'],
    [['validate', 'examples/arcanus-legends.json', '--out', 'x'], 'apply to generate'],
  ])('exits 2 for %j', (args, message) => {
    const result = opennpc(args);

    expect(result.code).toBe(2);
    expect(result.stderr).toContain(message);
    expect(existsSync(join(REPO_ROOT, 'x'))).toBe(false);
  });

  it('is documented in --help', () => {
    const result = opennpc(['--help']);

    expect(result.stdout).toContain('opennpc generate <target> <file> --out <dir>');
    expect(result.stdout).toContain('unity');
  });
});

describe('catalogues and closed runs (OpenGameSpec ADR-0004)', () => {
  const HARNESS = 'packages/generators/test/dotnet/harness.npc.json';

  it('reports references to other specifications as unchecked in an open run, and exits 0', () => {
    const result = opennpc(['validate', HARNESS]);

    expect(result.code).toBe(0);
    expect(result.stdout).toContain('4 references to other specifications unchecked');
  });

  it('lists them in json output', () => {
    const payload = JSON.parse(opennpc(['validate', HARNESS, '--format', 'json']).stdout);

    expect(payload.summary.unchecked).toBe(4);
    expect(payload.unchecked[0]).toEqual({
      file: HARNESS,
      pointer: '/npcs/penny/speaker',
      reference: 'speaker:penny',
      kind: 'speaker',
    });
  });

  it('makes them errors with --closed, and exits 1', () => {
    const result = opennpc(['validate', HARNESS, '--closed']);

    expect(result.code).toBe(1);
    expect(result.stdout).toContain('ONS0012');
  });

  it('validates several files as one catalogue, so a shared id is an error', () => {
    const result = opennpc(['validate', HARNESS, HARNESS]);

    expect(result.code).toBe(1);
    expect(result.stdout).toContain('ONS0011');
  });

  it('refuses to generate from a closed catalogue with unchecked references', () => {
    const out = join(scratch, 'gen-closed');
    const result = opennpc(['generate', 'unity', HARNESS, '--out', out, '--closed']);

    expect(result.code).toBe(1);
    expect(existsSync(out)).toBe(false);
  });
});
