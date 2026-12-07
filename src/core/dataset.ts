/**
 * Turns the five CSV files into one list of chart points: each measurement joined to its sample and
 * its source, plus the debates that cite it. Also assembles the constants a point may use for unit
 * conversion (src/core/convert.ts), each labelled with its source so the app can show it.
 */
import { parseCsv } from './csv.ts';
import { type Result, ok, fail } from './result.ts';
import { validateData, formatIssue, type DataFiles } from './validate.ts';
import { densityFromLattice, molarMassFe16N2, type ConversionContext, type Sourced } from './convert.ts';
import type {
  Basis, ConstantRow, DebateRow, MeasurementRow, Metadata, Property, Qualifier, SampleRow, SourceRow, SourceType,
} from './schema.ts';

export interface Source {
  id: string;
  type: SourceType;
  identifier: string;
  authors: string;
  title: string;
  venue: string;
  year: number | null;
  volume: string;
  pages: string;
  versionRead: string;
  /** "Sugita 1991": first author's family name and year, for short labels. */
  short: string;
  url: string;
}

export interface Point {
  measurement: MeasurementRow;
  sample: SampleRow;
  source: Source;
  property: Property;
  qualifier: Qualifier;
  value: number;
  valueMax: number | null;
  uncMinus: number | null;
  uncPlus: number | null;
  unit: string;
  basis: Basis;
  year: number | null;
  debateIds: string[];
}

export interface Dataset {
  sources: Source[];
  points: Point[];
  debates: DebateRow[];
  constants: ConstantRow[];
  metadata: Metadata;
}

const num = (s: string): number | null => (s === '' ? null : Number(s));

function rows<T>(text: string): T[] {
  const r = parseCsv(text);
  if (!r.ok) throw new Error(r.message); // unreachable: the data check parsed the same text
  return r.value.rows as T[];
}

function sourceUrl(type: string, identifier: string): string {
  if (type === 'doi') return `https://doi.org/${identifier}`;
  if (type === 'standard') return identifier;
  const wo = /^WO\s?(\d{4})\/?(\d+)/.exec(identifier);
  if (type === 'patent' && wo) return `https://patentscope.wipo.int/search/en/detail.jsf?docId=WO${wo[1]}${wo[2]}`;
  return '';
}

function toSource(r: SourceRow): Source {
  const year = num(r.year);
  const family = r.authors.split(/[;,]/)[0].trim();
  return {
    id: r.source_id, type: r.source_type as SourceType, identifier: r.identifier, authors: r.authors, title: r.title,
    venue: r.venue, year, volume: r.volume, pages: r.pages, versionRead: r.version_read,
    short: `${family || r.source_id}${year !== null ? ` ${year}` : ''}`, url: sourceUrl(r.source_type, r.identifier),
  };
}

/** Builds the dataset, or refuses with the data check's messages if the files break the rules. */
export function buildDataset(files: DataFiles, metadata: Metadata): Result<Dataset> {
  const issues = validateData(files);
  if (issues.length > 0) return fail(`The data does not pass the data check:\n${issues.map(formatIssue).join('\n')}`);

  const sources = rows<SourceRow>(files.sources).map(toSource);
  const samples = rows<SampleRow>(files.samples);
  const measurements = rows<MeasurementRow>(files.measurements);
  const debates = rows<DebateRow>(files.debates);
  const constants = rows<ConstantRow>(files.constants);

  const sourceById = new Map(sources.map((s) => [s.id, s]));
  const sampleById = new Map(samples.map((s) => [s.sample_id, s]));
  const debatesByMeasurement = new Map<string, Set<string>>();
  for (const d of debates) {
    for (const id of d.measurement_ids.split(';').map((x) => x.trim()).filter(Boolean)) {
      if (!debatesByMeasurement.has(id)) debatesByMeasurement.set(id, new Set());
      debatesByMeasurement.get(id)!.add(d.debate_id);
    }
  }

  const points: Point[] = measurements.map((m) => {
    const sample = sampleById.get(m.sample_id)!; // the data check guarantees the references
    const source = sourceById.get(sample.source_id)!;
    return {
      measurement: m, sample, source,
      property: m.property as Property, qualifier: m.value_qualifier as Qualifier,
      value: Number(m.value), valueMax: num(m.value_max), uncMinus: num(m.uncertainty_minus), uncPlus: num(m.uncertainty_plus),
      unit: m.unit, basis: m.basis as Basis, year: source.year,
      debateIds: [...(debatesByMeasurement.get(m.measurement_id) ?? [])],
    };
  });
  return ok({ sources, points, debates, constants, metadata });
}

/** The constants this point may use for conversion, each labelled with its source. Absent → undefined. */
export function contextFor(p: Point, ds: Dataset): ConversionContext {
  const shortOf = (id: string) => ds.sources.find((s) => s.id === id)?.short ?? id;
  const constant = (name: string, unit: string): (Sourced & { raw: ConstantRow }) | undefined => {
    const c = ds.constants.find((x) => x.name === name);
    if (!c || c.unit !== unit) return undefined;
    return { value: Number(c.value), label: `${c.applies_to}: ${c.value} ${c.unit} (${shortOf(c.source_id)}, ${c.location})`, raw: c };
  };

  const ctx: ConversionContext = { basis: p.basis };
  const m = p.measurement;
  if (m.sample_density !== '') {
    ctx.sampleDensity = {
      value: Number(m.sample_density),
      label: `sample density reported by the paper: ${m.sample_density} ${m.sample_density_unit} (${p.source.short}, ${m.sample_density_location})`,
    };
  }

  const fe = constant('atomic_mass_Fe', 'g/mol');
  const n = constant('atomic_mass_N', 'g/mol');
  const na = constant('avogadro', '1/mol');
  const mub = constant('bohr_magneton', 'J/T');
  if (na) ctx.avogadro = { value: na.value, label: na.label };
  if (mub) ctx.bohrMagneton = { value: mub.value, label: mub.label };
  if (fe && n) {
    const M = molarMassFe16N2(fe.value, n.value);
    ctx.molarMass = { value: M, label: `molar mass of Fe16N2: ${M.toFixed(3)} g/mol = 16 × ${fe.label}; 2 × ${n.label}` };
    const a = constant('alpha2_lattice_a', 'Å');
    const c = constant('alpha2_lattice_c', 'Å');
    if (a && c && na) {
      const rho = densityFromLattice(a.value, c.value, M, na.value);
      ctx.alpha2Density = {
        value: rho,
        label:
          `α″ density ${rho.toFixed(4)} g/cm³, computed as M / (N_A · a² · c) for one Fe16N2 per cell, ` +
          `with a = ${a.raw.value} Å and c = ${c.raw.value} Å (${shortOf(a.raw.source_id)}, ${a.raw.location})`,
      };
    }
  }
  return ctx;
}

type Fetcher = (url: string) => Promise<{ ok: boolean; status: number; text: () => Promise<string> }>;

/** Browser: fetch the five CSV files and metadata.json from `baseUrl` (e.g. "data/") and build the dataset. */
export async function loadDataset(baseUrl: string, fetchFn: Fetcher = (u) => fetch(u)): Promise<Result<Dataset>> {
  const get = async (name: string) => {
    const res = await fetchFn(`${baseUrl}${name}`);
    if (!res.ok) throw new Error(`Could not load ${name} (HTTP ${res.status}).`);
    return res.text();
  };
  try {
    const [sources, samples, measurements, debates, constants, meta] = await Promise.all(
      ['sources.csv', 'samples.csv', 'measurements.csv', 'debates.csv', 'constants.csv', 'metadata.json'].map(get),
    );
    return buildDataset({ sources, samples, measurements, debates, constants }, JSON.parse(meta) as Metadata);
  } catch (e) {
    return fail(e instanceof Error ? e.message : String(e));
  }
}
