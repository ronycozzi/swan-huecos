const DIACRITIC_MARK_RANGE_START = 0x0300;
const DIACRITIC_MARK_RANGE_END = 0x036f;

function stripDiacritics(input: string): string {
  return Array.from(input)
    .filter((char) => {
      const code = char.codePointAt(0) ?? 0;
      return code < DIACRITIC_MARK_RANGE_START || code > DIACRITIC_MARK_RANGE_END;
    })
    .join('');
}

export function slugify(input: string): string {
  return stripDiacritics(input.normalize('NFD'))
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Appends -2, -3, … until `taken` reports the candidate is free. */
export async function uniqueSlug(
  base: string,
  taken: (candidate: string) => Promise<boolean>,
): Promise<string> {
  const root = slugify(base) || 'item';
  let candidate = root;
  let suffix = 2;
  while (await taken(candidate)) {
    candidate = `${root}-${suffix}`;
    suffix += 1;
  }
  return candidate;
}
