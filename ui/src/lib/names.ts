// A name Flint keys things by (an alias, a key's or a credential's name) holds no
// space: the core takes 1-64 of letters, digits, '.', '_' and '-'. A space typed in
// one of those fields becomes '-' as it is typed (milestone 95, D-192), so
// `hola mundo` is `hola-mundo`; any other character still meets the core's rule.

export const NAME_SEPARATOR = '-';

export function typedName(value: string): string {
  return value.replace(/ /g, NAME_SEPARATOR);
}
