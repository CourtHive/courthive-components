import { tools } from 'competition-factory';

export function numericValidator(value: string | number): boolean {
  return tools.isConvertableInteger(value) && parseInt(value.toString()) >= 0;
}
