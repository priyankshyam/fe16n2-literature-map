/**
 * Filters as plain functions: a point is shown only if every active filter accepts it.
 * A hidden point is classified by why it is hidden, so the app can say how many points and papers
 * are out of a chosen range and how many simply do not report the value (owner's request, 2026-12-07).
 */
import type { Point } from './dataset.ts';
import type { Basis, Category, FieldDirection, Method, SampleForm, SynthesisRoute } from './schema.ts';

export type FractionUnitChoice = 'either' | 'vol%' | 'wt%';

export interface FilterState {
  forms: SampleForm[]; // empty array = no restriction (same for every list below)
  routes: SynthesisRoute[];
  yearMin: number | null;
  yearMax: number | null;
  bases: Basis[];
  categories: Category[];
  tempMinK: number | null;
  tempMaxK: number | null;
  methods: Method[];
  fieldDirections: FieldDirection[];
  /** α″ fraction range in %. With 'either', vol% and wt% values are compared as numbers; the app says so. */
  alpha2Min: number | null;
  alpha2Max: number | null;
  /** Which kind of fraction the range applies to; a sample reporting the other kind counts as "no data". */
  alpha2Unit: FractionUnitChoice;
  excludeDigitised: boolean;
  showTheory: boolean;
}

export const DEFAULT_FILTERS: FilterState = {
  forms: [], routes: [], yearMin: null, yearMax: null, bases: [], categories: [], tempMinK: null, tempMaxK: null,
  methods: [], fieldDirections: [], alpha2Min: null, alpha2Max: null, alpha2Unit: 'either',
  excludeDigitised: false, showTheory: false,
};

export type Visibility = 'shown' | 'outOfRange' | 'noData' | 'otherFilters';

const inList = <T extends string>(list: T[], v: string) => list.length === 0 || (list as string[]).includes(v);
const n = (s: string) => (s === '' ? null : Number(s));

type RangeCheck = 'pass' | 'outOfRange' | 'noData';
function range(v: number | null, min: number | null, max: number | null): RangeCheck {
  if (min === null && max === null) return 'pass';
  if (v === null) return 'noData';
  return (min === null || v >= min) && (max === null || v <= max) ? 'pass' : 'outOfRange';
}

/**
 * Why a point is shown or hidden. A point failing a list filter (form, route, method, …), the
 * digitised switch or the theory switch is 'otherFilters'. Otherwise, among the range filters,
 * a missing value wins ('noData': we cannot place it), then 'outOfRange'.
 */
export function visibility(p: Point, f: FilterState): Visibility {
  const s = p.sample;
  const m = p.measurement;
  if (!f.showTheory && (p.basis === 'computed' || s.category === 'computational')) return 'otherFilters';
  const listsPass =
    inList(f.forms, s.sample_form) && inList(f.routes, s.synthesis_route) && inList(f.bases, p.basis) &&
    inList(f.categories, s.category) && inList(f.methods, m.method) && inList(f.fieldDirections, m.field_direction) &&
    !(f.excludeDigitised && m.digitised === 'true');
  if (!listsPass) return 'otherFilters';

  const fractionMatches = f.alpha2Unit === 'either' || s.alpha2_fraction_unit === f.alpha2Unit;
  const checks: RangeCheck[] = [
    range(p.year, f.yearMin, f.yearMax),
    range(n(m.temperature_K), f.tempMinK, f.tempMaxK),
    range(fractionMatches ? n(s.alpha2_fraction) : null, f.alpha2Min, f.alpha2Max),
  ];
  if (checks.includes('noData')) return 'noData';
  if (checks.includes('outOfRange')) return 'outOfRange';
  return 'shown';
}

export function applyFilters(points: Point[], f: FilterState): Point[] {
  return points.filter((p) => visibility(p, f) === 'shown');
}

export type Counts = { total: number; shown: number; outOfRange: number; noData: number; otherFilters: number };
export interface FilterSummary {
  points: Counts;
  /** A paper counts as shown if any of its points is shown; otherwise by its points' best status:
   *  out of range (it has data, outside the range), then no data, then other filters. */
  papers: Counts;
}

const RANK: Visibility[] = ['shown', 'outOfRange', 'noData', 'otherFilters'];

export function filterSummary(points: Point[], f: FilterState): FilterSummary {
  const empty = (): Counts => ({ total: 0, shown: 0, outOfRange: 0, noData: 0, otherFilters: 0 });
  const pts = empty();
  const best = new Map<string, Visibility>();
  for (const p of points) {
    const v = visibility(p, f);
    pts.total++;
    pts[v]++;
    const prev = best.get(p.source.id);
    if (prev === undefined || RANK.indexOf(v) < RANK.indexOf(prev)) best.set(p.source.id, v);
  }
  const papers = empty();
  for (const v of best.values()) {
    papers.total++;
    papers[v]++;
  }
  return { points: pts, papers };
}
