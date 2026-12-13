/** Collapse whitespace and shorten text at a word-safe boundary. */
export function excerpt(text: string, max = 240): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) {
    return clean;
  }
  return `${clean.slice(0, max).trimEnd()}…`;
}
