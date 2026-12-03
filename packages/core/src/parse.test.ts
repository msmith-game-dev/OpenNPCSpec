import { describe, expect, it } from 'vitest';
import { parseAndValidate, validateValue } from './index.js';

const MINIMAL = {
  opennpc: '0.1-draft',
  info: { title: 'Riverwood NPCs' },
  places: { counter: {} },
  npcs: { penny: { name: 'Penny', schedule: { blocks: [{ from: 8, activity: 'work', place: 'counter' }] } } },
};

describe('malformed input', () => {
  // The syntax layer has no conformance-corpus coverage and cannot have any:
  // an unparseable file cannot be a corpus case. These are the only tests
  // standing between core and a thrown exception on bad input.
  it.each([
    ['truncated object', '{ "opennpc": "0.1-draft"'],
    ['trailing comma', '{ "opennpc": "0.1-draft", }'],
    ['single quotes', "{ 'opennpc': '0.1-draft' }"],
    ['a comment, which JSON does not have', '{ // version\n "opennpc": "0.1-draft" }'],
    ['empty string', ''],
    ['not JSON at all', 'opennpc: 0.1-draft'],
  ])('reports %s as a diagnostic rather than throwing', (_label, text) => {
    const result = parseAndValidate(text, { file: 'npcs/broken.json' });

    expect(result.ok).toBe(false);
    expect(result.diagnostics).toHaveLength(1);
    expect(result.diagnostics[0]?.code).toBe('ONS0001');
    expect(result.diagnostics[0]?.layer).toBe('syntax');
  });

  it('does not attempt schema validation on unparseable input', () => {
    // Every later stage assumes a value to inspect. Reporting schema errors for
    // a document that is not JSON would be noise built on a guess.
    const result = parseAndValidate('{ nope', { file: 'npcs/broken.json' });

    expect(result.diagnostics.every((d) => d.layer === 'syntax')).toBe(true);
  });

  it('reports excessive nesting honestly rather than calling the document malformed', () => {
    // The parser is recursive-descent and runs out of stack before JSON does.
    // The document below is perfectly well-formed, so ONS0001 would be a lie --
    // and throwing would breach ADR-0007. It gets its own code.
    let extension = '1';
    for (let depth = 0; depth < 10_000; depth += 1) extension = `{"n":${extension}}`;

    const result = parseAndValidate(
      `{"opennpc":"0.1-draft","info":{"title":"Riverwood NPCs"},"x-deep":${extension},` +
        `"npcs":{"a":{"name":"A"}}}`,
      { file: 'npcs/deep.json' },
    );

    expect(result.ok).toBe(false);
    expect(result.diagnostics.map((d) => d.code)).toEqual(['ONS0007']);
    expect(result.diagnostics[0]?.layer).toBe('syntax');
  });

  it('names the file it failed on', () => {
    const result = parseAndValidate('{ nope', { file: 'npcs/riverwood.json' });

    expect(result.diagnostics[0]?.loc?.file).toBe('npcs/riverwood.json');
  });
});

describe('source positions', () => {
  it('reports line and column one-based, as editors do', () => {
    const text = [
      '{',
      '  "opennpc": "0.1-draft",',
      '  "info": { "title": "Riverwood NPCs" },',
      '  "npcs": {',
      '    "penny": {',
      '      "name": "Penny",',
      '      "mood": "calm",',
      '      "title": "Merchant"',
      '    }',
      '  }',
      '}',
    ].join('\n');

    const result = parseAndValidate(text, { file: 'npcs/riverwood.json' });
    const diagnostic = result.diagnostics[0];

    expect(diagnostic?.code).toBe('ONS0002');
    expect(diagnostic?.pointer).toBe('/npcs/penny/mood');
    // "mood" is on the seventh line, at the seventh column.
    expect(diagnostic?.loc).toEqual({
      line: 7,
      column: 7,
      file: 'npcs/riverwood.json',
    });
  });
});

describe('validateValue', () => {
  it('accepts an already-parsed document', () => {
    const result = validateValue(MINIMAL);

    expect(result.ok).toBe(true);
    expect(result.diagnostics).toEqual([]);
  });

  it('omits loc entirely, because there was no text to locate anything in', () => {
    const result = validateValue({ ...MINIMAL, mood: 'calm' });

    expect(result.ok).toBe(false);
    expect(result.diagnostics[0]?.pointer).toBe('/mood');
    expect(result.diagnostics[0]?.loc).toBeUndefined();
  });

  it.each([
    ['null', null],
    ['an array', []],
    ['a string', 'opennpc'],
    ['a number', 7],
  ])('rejects %s without throwing', (_label, value) => {
    const result = validateValue(value);

    expect(result.ok).toBe(false);
    expect(result.diagnostics.length).toBeGreaterThan(0);
  });
});
