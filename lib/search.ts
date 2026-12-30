export function tokenizeSearchQuery(query: string) {
  return query.toLocaleLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function searchTokenRegex(token: string) {
  const escaped = escapeRegex(token);
  const plural = token.length > 2 && !token.endsWith('s') ? '(s)?' : '';
  return `(^|[^[:alnum:]])${escaped}${plural}([^[:alnum:]]|$)`;
}

export function matchesSearchText(value: string, tokens: string[]) {
  const normalized = value.toLocaleLowerCase();
  return tokens.every((token) => {
    const plural = token.length > 2 && !token.endsWith('s') ? '(?:s)?' : '';
    return new RegExp(`(^|[^\\p{L}\\p{N}])${escapeRegex(token)}${plural}([^\\p{L}\\p{N}]|$)`, 'u').test(normalized);
  });
}
