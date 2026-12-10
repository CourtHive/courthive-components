import { tools } from 'competition-factory';

export function dateValidator(value) {
  return tools.dateTime.dateValidation.test(value);
}
