/** True for unfilled CMS placeholders like "[Completar: dirección]" — never publish these as real data. */
export function isPlaceholder(value: string | undefined | null): boolean {
  return !value || value.trim().startsWith('[Completar');
}
