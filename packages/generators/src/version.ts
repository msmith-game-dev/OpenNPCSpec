/**
 * The version of this package, as written into every emitted file header.
 *
 * A constant rather than a read of package.json: generation stays pure (no file
 * access beyond bundled templates), and `version.test.ts` fails the moment the
 * two disagree, so a release cannot ship a header naming the wrong version.
 */
export const GENERATOR_VERSION = '0.1.0-draft.0';
