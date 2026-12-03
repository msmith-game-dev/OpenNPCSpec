/**
 * Authored ids → C# identifiers.
 *
 * The conversion is INJECTIVE by construction (OpenQuestSpec's rule, reused):
 * an id is `^[a-z0-9]+(-[a-z0-9]+)*$`; a segment starting with a letter has it
 * upper-cased, a segment starting with a digit gets a `_` prefix. Each
 * upper-case letter or `_` marks exactly one segment boundary, so the id can be
 * read back and two ids never meet. No result is a C# keyword: keywords are
 * lowercase, every result starts with an upper-case letter or `_`.
 *
 * Suffixes keep the generated families apart from each other and from the
 * runtime types: NPC classes end in `Npc`, service constants in `Service`,
 * place constants in `Place`.
 */

export function pascalFromId(id: string): string {
  return id
    .split('-')
    .map((segment) => (/^[0-9]/.test(segment) ? `_${segment}` : segment.charAt(0).toUpperCase() + segment.slice(1)))
    .join('');
}

/** `zone1penny` → `Zone1pennyNpc`. No runtime type ends in `Npc`. */
export function npcClassName(npcId: string): string {
  return `${pascalFromId(npcId)}Npc`;
}

/** `shop` → `ShopService`, a constant on its NPC's class, clear of `Id` and `Data`. */
export function serviceConstName(serviceId: string): string {
  return `${pascalFromId(serviceId)}Service`;
}

/** `merchant-counter` → `MerchantCounterPlace`, a constant on `NpcPlaces`, clear of `All` and `Find`. */
export function placeConstName(placeId: string): string {
  return `${pascalFromId(placeId)}Place`;
}

export const DEFAULT_UNITY_NAMESPACE = 'OpenNpc.Generated';

const IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]*$/;

/** Reserved C# keywords. Contextual keywords are legal identifiers and are not listed. */
const CSHARP_KEYWORDS = new Set([
  'abstract', 'as', 'base', 'bool', 'break', 'byte', 'case', 'catch', 'char', 'checked', 'class',
  'const', 'continue', 'decimal', 'default', 'delegate', 'do', 'double', 'else', 'enum', 'event',
  'explicit', 'extern', 'false', 'finally', 'fixed', 'float', 'for', 'foreach', 'goto', 'if',
  'implicit', 'in', 'int', 'interface', 'internal', 'is', 'lock', 'long', 'namespace', 'new', 'null',
  'object', 'operator', 'out', 'override', 'params', 'private', 'protected', 'public', 'readonly',
  'ref', 'return', 'sbyte', 'sealed', 'short', 'sizeof', 'stackalloc', 'static', 'string', 'struct',
  'switch', 'this', 'throw', 'true', 'try', 'typeof', 'uint', 'ulong', 'unchecked', 'unsafe',
  'ushort', 'using', 'virtual', 'void', 'volatile', 'while',
]);

/** A dotted C# namespace: identifier segments, none of them a keyword. ASCII only. */
export function isValidNamespace(namespace: string): boolean {
  const segments = namespace.split('.');
  return segments.every((segment) => IDENTIFIER.test(segment) && !CSHARP_KEYWORDS.has(segment));
}
