/**
 * The guarantees core makes about ITSELF, asserted across hostile input
 * rather than chosen input.
 */

import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { parseAndValidate, validateValue } from './index.js';
import { DIAGNOSTIC_CATALOGUE } from './diagnostic.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const CORPUS_DIR = resolve(HERE, '../../schema/corpus');

const invalidCorpusFiles = readdirSync(resolve(CORPUS_DIR, 'invalid'))
  .filter((name) => name.endsWith('.json'))
  .map((name) => `invalid/${name}`);

describe('every diagnostic is actionable', () => {
  it.each(invalidCorpusFiles)('%s — pointer present, loc present, layer honest', (file) => {
    const result = parseAndValidate(readFileSync(resolve(CORPUS_DIR, file), 'utf8'), { file });

    expect(result.diagnostics.length).toBeGreaterThan(0);
    for (const diagnostic of result.diagnostics) {
      expect(typeof diagnostic.pointer).toBe('string');
      expect(diagnostic.loc, `${file}: ${diagnostic.code} has no loc`).toBeDefined();
      expect(diagnostic.loc?.file).toBe(file);
      expect(diagnostic.layer).toBe(DIAGNOSTIC_CATALOGUE[diagnostic.code].layer);
      expect(diagnostic.message.length).toBeGreaterThan(0);
      expect(diagnostic.message.endsWith('.')).toBe(false);
    }
  });
});

describe('core never throws for user input', () => {
  const hostile: [string, unknown][] = [
    ['null', null],
    ['undefined', undefined],
    ['a number', 7],
    ['a string', 'opennpc'],
    ['an empty array', []],
    ['a function', () => undefined],
    ['a prototype-shaped object', JSON.parse('{"__proto__":{"polluted":true}}')],
    ['npcs as an array', { opennpc: '0.1-draft', info: { title: 't' }, npcs: [] }],
    ['blocks as an object', { opennpc: '0.1-draft', info: { title: 't' }, npcs: { a: { name: 'A', schedule: { blocks: {} } } } }],
    ['a place named constructor', {
      opennpc: '0.1-draft', info: { title: 't' },
      npcs: { a: { name: 'A', schedule: { blocks: [{ from: 1, activity: 'home', place: 'constructor' }] } } },
    }],
  ];

  it.each(hostile)('returns diagnostics for %s', (_label, value) => {
    const result = validateValue(value);
    expect(result.ok).toBe(false);
    expect(result.diagnostics.length).toBeGreaterThan(0);
  });

  const hostileText: [string, string][] = [
    ['an empty string', ''],
    ['a byte-order mark', '﻿{"opennpc":"0.1-draft"}'],
    ['unbalanced braces', '{{{{{{'],
    ['a lone surrogate', '{"opennpc":"\\ud800"}'],
    ['deeply nested arrays', `${'['.repeat(20_000)}${']'.repeat(20_000)}`],
  ];

  it.each(hostileText)('returns diagnostics for %s', (_label, text) => {
    const result = parseAndValidate(text, { file: 'npcs/hostile.json' });
    expect(result.ok).toBe(false);
    expect(result.diagnostics.length).toBeGreaterThan(0);
  });

  it('validates a large document without incident', () => {
    const places: Record<string, unknown> = {};
    const npcs: Record<string, unknown> = {};
    for (let i = 0; i < 5_000; i += 1) {
      places[`p-${i}`] = {};
      npcs[`n-${i}`] = { name: `N${i}`, schedule: { blocks: [{ from: 8, activity: 'work', place: `p-${i}` }, { from: 20, activity: 'sleep', place: `p-${i}` }] } };
    }
    const result = validateValue({ opennpc: '0.1-draft', info: { title: 't' }, places, npcs });
    expect(result.ok).toBe(true);
    expect(result.document?.npcs).toHaveLength(5_000);
  });
});
