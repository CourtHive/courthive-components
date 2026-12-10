import { genderConstants } from 'competition-factory';

// constants and types
import type { Person } from '../../types';

const { MALE, FEMALE } = genderConstants;

/** The gender colour token for a person's sex, which the factory records as a full name or its one-letter form. */
export function sexColor(sex?: Person['sex']): string {
  if (sex === MALE || sex === 'M') return 'var(--chc-gender-male)';
  if (sex === FEMALE || sex === 'F') return 'var(--chc-gender-female)';
  return '';
}
