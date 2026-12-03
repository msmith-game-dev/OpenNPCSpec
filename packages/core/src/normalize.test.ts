import { describe, expect, it } from 'vitest';
import { validateValue, type NpcDocument } from './index.js';

function normalized(value: unknown): NpcDocument {
  const result = validateValue(value);
  if (!result.ok) throw new Error(JSON.stringify(result.diagnostics));
  return result.document;
}

const DOCUMENT = {
  opennpc: '0.1-draft',
  info: { title: 'Riverwood' },
  'x-b': 2,
  'x-a': 1,
  places: { pool: { anchor: 'x-arcanus-anchor:village/pool' }, counter: { name: 'Counter' } },
  npcs: {
    zed: { name: 'Zed' },
    penny: {
      name: 'Penny',
      title: 'Merchant',
      speaker: 'speaker:penny',
      home: 'x-arcanus-building:merchant-house',
      services: { trade: { type: 'merchant', station: 'place:counter', provides: ['item:b', 'item:a'] }, appraise: { type: 'x-appraisal' } },
      schedule: {
        blocks: [
          { from: 21, activity: 'sleep', place: 'pool', interruptible: false },
          { from: 8, activity: 'work', place: 'counter' },
          { from: 12.5, activity: 'meeting', place: 'pool', 'x-note': 'lunch' },
        ],
      },
    },
  },
};

describe('normalize', () => {
  const document = normalized(DOCUMENT);
  const penny = document.npcs[0];

  it('sorts keyed maps by id', () => {
    expect(document.places.map((p) => p.id)).toEqual(['counter', 'pool']);
    expect(document.npcs.map((n) => n.id)).toEqual(['penny', 'zed']);
    expect(penny?.services.map((s) => s.id)).toEqual(['appraise', 'trade']);
  });

  it('sorts schedule blocks by hour, whatever their array order', () => {
    expect(penny?.schedule?.blocks.map((b) => b.from)).toEqual([8, 12.5, 21]);
  });

  it('keeps provides in authored order', () => {
    expect(penny?.services[1]?.provides.map((r) => r.raw)).toEqual(['item:b', 'item:a']);
  });

  it('applies defaults and strips place qualifiers', () => {
    expect(document.info.language).toBe('en');
    expect(penny?.schedule?.blocks.map((b) => b.interruptible)).toEqual([true, true, false]);
    expect(penny?.services[1]?.station).toBe('counter');
    expect(penny?.schedule?.fallback).toBeUndefined();
    expect(document.npcs[1]?.schedule).toBeUndefined();
    expect(document.npcs[1]?.services).toEqual([]);
  });

  it('reads references into their ADR-0004 forms', () => {
    expect(penny?.speaker).toEqual({ raw: 'speaker:penny', form: 'foreign', kind: 'speaker', id: 'penny' });
    expect(penny?.home).toEqual({ raw: 'x-arcanus-building:merchant-house', form: 'vendor', kind: 'x-arcanus-building', id: 'merchant-house' });
    expect(document.places[1]?.anchor?.form).toBe('vendor');
  });

  it('carries extensions sorted', () => {
    expect(Object.keys(document.extensions)).toEqual(['x-a', 'x-b']);
    expect(penny?.schedule?.blocks[1]?.extensions).toEqual({ 'x-note': 'lunch' });
  });
});
