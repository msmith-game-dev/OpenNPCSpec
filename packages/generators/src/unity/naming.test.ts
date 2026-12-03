import { describe, expect, it } from 'vitest';
import { isValidNamespace, npcClassName, pascalFromId, placeConstName, serviceConstName } from './naming.js';

describe('pascalFromId', () => {
  it.each([
    ['zone1penny', 'Zone1penny'],
    ['merchant-counter', 'MerchantCounter'],
    ['act-2', 'Act_2'],
    ['a-1', 'A_1'],
  ])('%s → %s', (id, name) => {
    expect(pascalFromId(id)).toBe(name);
  });
});

describe('suffixes keep generated families apart', () => {
  it('names NPCs, services and places', () => {
    expect(npcClassName('zone1penny')).toBe('Zone1pennyNpc');
    expect(serviceConstName('shop')).toBe('ShopService');
    expect(placeConstName('merchant-counter')).toBe('MerchantCounterPlace');
  });

  it('never collides with a class member', () => {
    expect(serviceConstName('id')).toBe('IdService');
    expect(placeConstName('all')).toBe('AllPlace');
    expect(placeConstName('find')).toBe('FindPlace');
  });
});

describe('isValidNamespace', () => {
  it.each(['OpenNpc.Generated', 'Arcanus.Npc.Generated'])('accepts %s', (ns) => expect(isValidNamespace(ns)).toBe(true));
  it.each(['', 'a b', 'class', '1a'])('rejects %s', (ns) => expect(isValidNamespace(ns)).toBe(false));
});
