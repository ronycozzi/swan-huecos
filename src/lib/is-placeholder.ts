/**
 * True for a value the salon has not filled in yet — never publish these.
 *
 * Two shapes, because the seed and the CMS use different conventions:
 *
 *   "[Completar: dirección]"          CMS defaults (lib/data/site-content.ts)
 *   "[Nombre profesional depilación]" seeded rows (prisma/seed.ts)
 *
 * The `[Completar` check alone let the second kind straight onto the public
 * landing: the Profesionales section listed a team member literally called
 * "[Nombre profesional depilación]", brackets and all, right under three
 * real names. The substring check stays for the CMS note that embeds the
 * marker mid-sentence ("Política de privacidad… — [Completar antes de
 * publicar]."), and the wrapped-in-brackets check covers everything the
 * seed writes. A real name, address or bio never arrives wrapped in square
 * brackets, so this cannot swallow legitimate content.
 */
export function isPlaceholder(value: string | undefined | null): boolean {
  if (!value) return true;
  const trimmed = value.trim();
  if (trimmed === '') return true;
  if (trimmed.includes('[Completar')) return true;
  return trimmed.startsWith('[') && trimmed.endsWith(']');
}
