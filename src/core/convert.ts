/**
 * Conversions for display, including those that need a material constant.
 * The density rule (owner's decision, docs/schema.md):
 *   extrapolated and computed values use the α″ density (computed from cited lattice parameters);
 *   measured values use only the paper's own sample density; otherwise nothing is converted.
 * μB per Fe applies only to values that describe pure α″ (extrapolated or computed).
 * Every constant used is reported in `used`, so the app can show its source.
 */
import { convertSameSystem, unitGroup } from './units.ts';
import type { Basis, Property } from './schema.ts';

/** A number plus a human-readable description of where it came from. */
export type Sourced = { value: number; label: string };

export interface ConversionContext {
  basis: Basis;
  sampleDensity?: Sourced; // g/cm³, reported by the paper for this sample
  alpha2Density?: Sourced; // g/cm³, for pure α″
  molarMass?: Sourced; // g/mol of Fe16N2
  avogadro?: Sourced; // 1/mol
  bohrMagneton?: Sourced; // J/T
}

export type Converted =
  | { ok: true; value: number; unit: string; used: string[] }
  | { ok: false; reason: 'needs-density' | 'needs-molar-mass' | 'missing-constant' | 'not-applicable'; message: string };

export function molarMassFe16N2(feMolar: number, nMolar: number): number {
  return 16 * feMolar + 2 * nMolar;
}

/** Density in g/cm³ of a tetragonal cell a×a×c (Å) holding one formula unit of the given molar mass. */
export function densityFromLattice(aAngstrom: number, cAngstrom: number, molarMass: number, avogadro: number): number {
  const volumeCm3 = aAngstrom * aAngstrom * cAngstrom * 1e-24;
  return molarMass / (avogadro * volumeCm3);
}

const FE_PER_FORMULA_UNIT = 16;

export function convertValue(value: number, property: Property, from: string, to: string, ctx: ConversionContext): Converted {
  if (!Number.isFinite(value)) return { ok: false, reason: 'not-applicable', message: 'The value is not a number.' };
  if (from === to) return { ok: true, value, unit: to, used: [] };

  const direct = convertSameSystem(value, property, from, to);
  if (direct.ok) return { ok: true, value: direct.value, unit: to, used: [] };

  const gFrom = unitGroup(property, from);
  const gTo = unitGroup(property, to);
  if (property !== 'Ms' || !gFrom || !gTo) return { ok: false, reason: 'not-applicable', message: direct.message };

  const used: string[] = [];

  // Bring the value to A m²/kg (the mass group's base).
  let sigma: number;
  if (gFrom === 'mass') {
    sigma = asBase(value, property, from);
  } else if (gFrom === 'moment') {
    const k = momentFactor(ctx, used);
    if (typeof k !== 'number') return k;
    sigma = value * k;
  } else {
    const rho = density(ctx, used);
    if (typeof rho !== 'number') return rho;
    sigma = asBase(value, property, from) / rho; // kA/m ÷ g/cm³ = A m²/kg
  }

  // Then from A m²/kg to the target unit.
  let out: number;
  if (gTo === 'mass') {
    out = fromBase(sigma, property, to);
  } else if (gTo === 'moment') {
    const k = momentFactor(ctx, used);
    if (typeof k !== 'number') return k;
    out = sigma / k;
  } else {
    const rho = density(ctx, used);
    if (typeof rho !== 'number') return rho;
    out = fromBase(sigma * rho, property, to); // A m²/kg × g/cm³ = kA/m
  }
  return { ok: true, value: out, unit: to, used };
}

function asBase(v: number, p: Property, unit: string): number {
  const base = unitGroup(p, unit) === 'mass' ? 'A m2/kg' : 'kA/m';
  const r = convertSameSystem(v, p, unit, base);
  if (!r.ok) throw new Error(r.message); // unreachable: unit and base share a group
  return r.value;
}

function fromBase(v: number, p: Property, unit: string): number {
  const base = unitGroup(p, unit) === 'mass' ? 'A m2/kg' : 'kA/m';
  const r = convertSameSystem(v, p, base, unit);
  if (!r.ok) throw new Error(r.message);
  return r.value;
}

/** The density allowed by the rule, or the reason there is none. */
function density(ctx: ConversionContext, used: string[]): number | Converted {
  if (ctx.basis === 'measured') {
    if (!ctx.sampleDensity) {
      return { ok: false, reason: 'needs-density', message: 'Measured on a possibly mixed sample, and the paper reports no density for it.' };
    }
    used.push(ctx.sampleDensity.label);
    return ctx.sampleDensity.value;
  }
  if (!ctx.alpha2Density) {
    return { ok: false, reason: 'missing-constant', message: 'The α″ density is not available in the dataset.' };
  }
  used.push(ctx.alpha2Density.label);
  return ctx.alpha2Density.value;
}

/** A m²/kg per (μB per Fe), or the reason it cannot be used. */
function momentFactor(ctx: ConversionContext, used: string[]): number | Converted {
  if (ctx.basis === 'measured') {
    return { ok: false, reason: 'not-applicable', message: 'μB per Fe is only meaningful for values describing pure α″.' };
  }
  const { molarMass, avogadro, bohrMagneton } = ctx;
  if (!molarMass || !avogadro || !bohrMagneton) {
    return { ok: false, reason: 'missing-constant', message: 'Molar mass, Avogadro constant or Bohr magneton missing.' };
  }
  used.push(molarMass.label, avogadro.label, bohrMagneton.label);
  // σ (A m²/kg) = μ (μB/Fe) × 16 Fe × N_A × μB (J/T = A m²) ÷ molar mass (kg/mol)
  return (FE_PER_FORMULA_UNIT * avogadro.value * bohrMagneton.value) / (molarMass.value / 1000);
}
