import { describe, expect, it } from 'vitest';
import { validateCatalogue, validateValue } from './index.js';

const doc = (extra: Record<string, unknown>): Record<string, unknown> => ({
  opennpc: '0.1-draft',
  info: { title: 't' },
  npcs: { a: { name: 'A' } },
  ...extra,
});

const source = (value: unknown, file: string): { text: string; file: string } => ({ text: JSON.stringify(value), file });

describe('a catalogue of several documents', () => {
  it('resolves a place defined in another document (SEM-1)', () => {
    const placesDoc = doc({ places: { pool: {} }, npcs: { b: { name: 'B' } } });
    const npcDoc = doc({ npcs: { a: { name: 'A', schedule: { blocks: [{ from: 0, activity: 'meeting', place: 'pool' }] } } } });

    expect(validateCatalogue([source(placesDoc, 'p.json'), source(npcDoc, 'n.json')]).ok).toBe(true);
    expect(validateCatalogue([source(npcDoc, 'n.json')]).ok).toBe(false);
  });

  it('rejects an id defined by two documents, in the second (SEM-4)', () => {
    const result = validateCatalogue([source(doc({}), 'one.json'), source(doc({}), 'two.json')]);
    expect(result.documents[0]?.diagnostics).toEqual([]);
    expect(result.documents[1]?.diagnostics.map((d) => [d.code, d.pointer])).toEqual([['ONS0011', '/npcs/a']]);
  });

  it('rejects a place defined twice', () => {
    const one = doc({ places: { pool: {} } });
    const two = doc({ places: { pool: {} }, npcs: { b: { name: 'B' } } });
    expect(validateCatalogue([source(one, 'one.json'), source(two, 'two.json')]).documents[1]?.diagnostics.map((d) => d.code)).toEqual(['ONS0011']);
  });

  it('resolves an npc-service reference into another document (SEM-3)', () => {
    const shop = doc({ npcs: { penny: { name: 'Penny', services: { shop: { type: 'merchant' } } } } });
    const user = doc({ npcs: { axel: { name: 'Axel', services: { storage: { type: 'storage', provides: ['npc-service:penny/shop'] } } } } });
    expect(validateCatalogue([source(shop, 's.json'), source(user, 'u.json')]).ok).toBe(true);
    expect(validateCatalogue([source(user, 'u.json')]).ok).toBe(false);
  });
});

describe('open and closed runs (OpenGameSpec ADR-0004 §5)', () => {
  const foreign = doc({
    places: { forge: { anchor: 'x-arcanus-anchor:forge/station' } },
    npcs: {
      ysolde: {
        name: 'Ysolde',
        speaker: 'speaker:zone2ysolde',
        dialog: 'dialog:zone2ysolde',
        home: 'x-arcanus-building:forge-house',
        services: { forge: { type: 'crafting', station: 'forge', provides: ['recipe:flame-wand', 'opaque-host-id'] } },
      },
    },
  });

  it('counts foreign family references as unchecked and passes an open run', () => {
    const result = validateValue(foreign);
    expect(result.ok).toBe(true);
    expect(result.unchecked.map((u) => [u.reference, u.kind, u.pointer])).toEqual([
      ['speaker:zone2ysolde', 'speaker', '/npcs/ysolde/speaker'],
      ['dialog:zone2ysolde', 'dialog', '/npcs/ysolde/dialog'],
      ['recipe:flame-wand', 'recipe', '/npcs/ysolde/services/forge/provides/0'],
    ]);
  });

  it('makes each unchecked reference an error in a closed run', () => {
    const result = validateValue(foreign, { closed: true });
    expect(result.ok).toBe(false);
    expect(result.diagnostics.map((d) => d.code)).toEqual(['ONS0012', 'ONS0012', 'ONS0012']);
  });
});

describe('rule details', () => {
  it('reports every block sharing an hour after the first, not the first itself (SEM-2)', () => {
    const result = validateValue(
      doc({
        places: { p: {} },
        npcs: { a: { name: 'A', schedule: { blocks: [1, 9, 1, 1].map((from) => ({ from, activity: 'home', place: 'p' })) } } },
      }),
    );
    expect(result.diagnostics.map((d) => d.pointer)).toEqual(['/npcs/a/schedule/blocks/2/from', '/npcs/a/schedule/blocks/3/from']);
  });

  it('treats 6.5 and 6.50 as the same hour', () => {
    const text = '{"opennpc":"0.1-draft","info":{"title":"t"},"places":{"p":{}},"npcs":{"a":{"name":"A","schedule":{"blocks":[{"from":6.5,"activity":"home","place":"p"},{"from":6.50,"activity":"work","place":"p"}]}}}}';
    expect(validateCatalogue([{ text }]).documents[0]?.diagnostics.map((d) => d.code)).toEqual(['ONS0009']);
  });

  it('does not resolve a place named after an Object.prototype member', () => {
    const result = validateValue(doc({ npcs: { a: { name: 'A', schedule: { blocks: [{ from: 1, activity: 'home', place: 'constructor' }] } } } }));
    expect(result.diagnostics.map((d) => d.code)).toEqual(['ONS0008']);
  });

  it('rejects an npc-service reference without a service segment (SEM-3)', () => {
    const result = validateValue(doc({ npcs: { a: { name: 'A', services: { s: { type: 't', provides: ['npc-service:a'] } } } } }));
    expect(result.diagnostics.map((d) => d.code)).toEqual(['ONS0010']);
  });

  it('strips a redundant place qualifier', () => {
    const result = validateValue(doc({ places: { p: {} }, npcs: { a: { name: 'A', schedule: { fallback: 'place:p', blocks: [{ from: 1, activity: 'home', place: 'place:p' }] } } } }));
    expect(result.ok).toBe(true);
    expect(result.document?.npcs[0]?.schedule).toMatchObject({ fallback: 'p', blocks: [{ place: 'p' }] });
  });
});
