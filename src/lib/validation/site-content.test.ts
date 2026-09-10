import { describe, expect, it } from 'vitest';

import {
  MAX_CONTENT_PARAGRAPHS,
  validateContentParagraphs,
  validatePublicContact,
} from './site-content';

describe('site content validation', () => {
  it('rejects invalid public contact details before they can render broken links', () => {
    expect(validatePublicContact('sin teléfono', '@swan.estetica')).toContain('WhatsApp');
    expect(validatePublicContact('+54 9 11 1234 5678', 'Swan Estética Palermo')).toContain(
      'Instagram',
    );
    expect(validatePublicContact('+54 9 11 1234 5678', 'https://instagram.com/swan.estetica/')).toBeNull();
  });

  it('bounds paragraph count and aggregate content size', () => {
    expect(validateContentParagraphs(Array.from({ length: MAX_CONTENT_PARAGRAPHS }, () => 'Texto'))).toBeNull();
    expect(validateContentParagraphs(Array.from({ length: MAX_CONTENT_PARAGRAPHS + 1 }, () => 'Texto'))).toContain(
      'párrafos',
    );
    expect(validateContentParagraphs(['x'.repeat(12_001)])).toContain('caracteres');
  });
});
