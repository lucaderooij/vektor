import { fromKg, type WeightUnit } from '../../../shared/units.ts';

/**
 * A volume in whole units, its thousands apart by a thin space ("12 600"): a comma or a point
 * would mean something else in the other language.
 */
export function formatVolume(kg: number, unit: WeightUnit): string {
  return String(Math.round(fromKg(kg, unit))).replace(/\B(?=(\d{3})+$)/g, ' ');
}
