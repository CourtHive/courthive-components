import { describe, expect, it } from 'vitest';
import { sexColor } from '../sexColor';

describe('sexColor', () => {
  it('colours both forms of the factory sex values', () => {
    expect(sexColor('MALE')).toBe('var(--chc-gender-male)');
    expect(sexColor('M')).toBe('var(--chc-gender-male)');
    expect(sexColor('FEMALE')).toBe('var(--chc-gender-female)');
    expect(sexColor('F')).toBe('var(--chc-gender-female)');
  });

  it('CONTROL — no colour for OTHER, its one-letter form, or no sex', () => {
    expect(sexColor('OTHER')).toBe('');
    expect(sexColor('O')).toBe('');
    expect(sexColor(undefined)).toBe('');
  });
});
