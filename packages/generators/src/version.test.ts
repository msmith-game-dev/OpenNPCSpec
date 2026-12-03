import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GENERATOR_VERSION } from './version.js';

describe('GENERATOR_VERSION', () => {
  it('matches package.json, so emitted headers name the version that was published', () => {
    const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
      version: string;
    };
    expect(GENERATOR_VERSION).toBe(manifest.version);
  });
});
