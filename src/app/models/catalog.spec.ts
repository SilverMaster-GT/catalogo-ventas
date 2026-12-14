import { CATALOG_TEMPLATES, normalizeCatalogTemplate } from './catalog';

describe('catalog templates', () => {
  it('provides the base style and exactly ten category variants', () => {
    expect(Object.keys(CATALOG_TEMPLATES)).toHaveLength(11);
    expect(CATALOG_TEMPLATES.base).toBe('Verde bosque');
    expect(CATALOG_TEMPLATES.alimentos).toBe('Tomate cítrico');
    expect(CATALOG_TEMPLATES.joyeria).toBe('Oro elegante');
  });

  it('uses the base style for missing or unknown Firestore values', () => {
    expect(normalizeCatalogTemplate(undefined)).toBe('base');
    expect(normalizeCatalogTemplate('not-a-template')).toBe('base');
  });

  it('preserves supported template values', () => {
    expect(normalizeCatalogTemplate('bebidas')).toBe('bebidas');
  });
});
