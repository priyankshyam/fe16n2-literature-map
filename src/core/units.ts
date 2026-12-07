/**
 * Unit conversions that follow from exact definitions and need no material constant.
 * CGS to SI in magnetism:
 *   1 Oe = 1000/(4π) A/m;   B = μ0·H, so a field written in tesla is H = B/μ0;
 *   1 emu/cm³ = 1 kA/m;     4πM in gauss: 1 kG = 0.1 T;
 *   1 emu/g = 1 A m²/kg;    1 MGOe = 100/(4π) kJ/m³;   1 erg/cm³ = 0.1 J/m³.
 * Mass-based and volume-based magnetisation are in different groups: crossing between them
 * needs a density, and μB per Fe needs a molar mass (see convert.ts).
 */
import { type Result, ok, fail } from './result.ts';
import { UNITS_BY_PROPERTY, type Property } from './schema.ts';

export const MU0 = 4e-7 * Math.PI; // vacuum permeability in T·m/A (the pre-2019 exact value; error below 1e-9)

type Group = { name: string; toBase: Record<string, number> };

/** For each property: groups of units; within a group, value_in_base = value × toBase[unit]. */
const GROUPS: Record<Property, Group[]> = {
  Ms: [
    { name: 'mass', toBase: { 'A m2/kg': 1, 'emu/g': 1 } }, // base A m²/kg
    { name: 'volume', toBase: { 'kA/m': 1, 'emu/cm3': 1, T: 1 / (MU0 * 1000), kG: 0.1 / (MU0 * 1000) } }, // base kA/m
    { name: 'moment', toBase: { 'muB/Fe': 1 } },
  ],
  Hc: [{ name: 'field', toBase: { 'kA/m': 1, Oe: 1 / (4 * Math.PI), kOe: 1000 / (4 * Math.PI), T: 1 / (MU0 * 1000) } }],
  BHmax: [{ name: 'energy', toBase: { 'kJ/m3': 1, MGOe: 100 / (4 * Math.PI) } }],
  K1: [{ name: 'energy', toBase: { 'J/m3': 1, 'MJ/m3': 1e6, 'erg/cm3': 0.1 } }],
  Ku: [{ name: 'energy', toBase: { 'J/m3': 1, 'MJ/m3': 1e6, 'erg/cm3': 0.1 } }],
};

/** The name of the unit's group ('mass', 'volume', 'moment', ...), or null if the unit is not allowed. */
export function unitGroup(property: Property, unit: string): string | null {
  if (!UNITS_BY_PROPERTY[property].includes(unit)) return null;
  return GROUPS[property].find((g) => unit in g.toBase)?.name ?? null;
}

export function convertSameSystem(value: number, property: Property, from: string, to: string): Result<number> {
  const gFrom = GROUPS[property].find((g) => from in g.toBase);
  const gTo = GROUPS[property].find((g) => to in g.toBase);
  if (!gFrom || !UNITS_BY_PROPERTY[property].includes(from)) return fail(`"${from}" is not a unit for ${property}.`);
  if (!gTo || !UNITS_BY_PROPERTY[property].includes(to)) return fail(`"${to}" is not a unit for ${property}.`);
  if (gFrom !== gTo) {
    const why = gFrom.name === 'moment' || gTo.name === 'moment' ? 'needs-molar-mass' : 'needs-density';
    return fail(`${why}: ${from} to ${to} cannot be converted by definitions alone.`);
  }
  return ok((value * gFrom.toBase[from]) / gTo.toBase[to]);
}
