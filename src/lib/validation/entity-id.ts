const ENTITY_ID_PATTERN = /^[A-Za-z0-9_-]+$/;

export const MAX_ENTITY_ID_LENGTH = 64;

/** Bounds opaque database identifiers received by public Server Actions. */
export function isValidEntityId(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= MAX_ENTITY_ID_LENGTH &&
    ENTITY_ID_PATTERN.test(value)
  );
}

export function isValidOptionalEntityId(value: unknown): value is string | null {
  return value === null || isValidEntityId(value);
}
