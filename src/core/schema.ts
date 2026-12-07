/**
 * The data schema: column names of each CSV file and the fixed lists (controlled
 * vocabularies) that some columns must use. Documented for contributors in docs/schema.md.
 * Every cell is stored as text; numbers are parsed later (src/core/dataset.ts).
 */

/** 'standard' is a standards body's published table (CIAAW, CODATA via NIST), identified by its URL. */
export const SOURCE_TYPES = ['doi', 'patent', 'standard'] as const;
export const VERSIONS_READ = ['published', 'accepted manuscript', 'repository copy', 'preprint'] as const;
export const CATEGORIES = ['experimental', 'computational', 'patent'] as const;
/** 'nanoparticles' is kept apart from 'powder' (micron-sized or crushed); wires count as 'bulk'. */
export const SAMPLE_FORMS = ['thin film', 'nanoparticles', 'powder', 'foil', 'bulk', 'computed', 'other'] as const;
/** Expected to grow as the literature is surveyed; each addition is a schema change (minor version). */
export const SYNTHESIS_ROUTES = [
  'gas nitriding (austenite, quench, temper)', 'gas nitriding (low-temperature, direct)', 'ion implantation',
  'sputtering', 'evaporation', 'MBE', 'strained wire', 'chemical synthesis', 'computed', 'other',
] as const;
export const PROPERTIES = ['Ms', 'Hc', 'BHmax', 'K1', 'Ku'] as const;
export const QUALIFIERS = ['=', '~', '>', '<', 'range'] as const;
export const FIELD_DIRECTIONS = ['in-plane', 'out-of-plane', 'easy axis', 'hard axis', 'n/a', 'not stated'] as const;
/** Magnetic measurement method. Expected to grow as the literature is surveyed. */
export const METHODS = ['VSM', 'SQUID', 'torque', 'PNR', 'PND', 'Mössbauer', 'XMCD', 'FMR', 'DFT', 'other'] as const;
export const BASES = ['measured', 'extrapolated', 'computed'] as const;
export const ENTRY_TYPES = ['claim', 'response'] as const;
/** How the α″ fraction is expressed; papers report volume or weight fractions. */
export const FRACTION_UNITS = ['vol%', 'wt%', 'not stated'] as const;
export const DENSITY_UNITS = ['g/cm3'] as const;

export type SourceType = (typeof SOURCE_TYPES)[number];
export type VersionRead = (typeof VERSIONS_READ)[number];
export type Category = (typeof CATEGORIES)[number];
export type SampleForm = (typeof SAMPLE_FORMS)[number];
export type SynthesisRoute = (typeof SYNTHESIS_ROUTES)[number];
export type Property = (typeof PROPERTIES)[number];
export type Qualifier = (typeof QUALIFIERS)[number];
export type FieldDirection = (typeof FIELD_DIRECTIONS)[number];
export type Method = (typeof METHODS)[number];
export type Basis = (typeof BASES)[number];
export type EntryType = (typeof ENTRY_TYPES)[number];
export type FractionUnit = (typeof FRACTION_UNITS)[number];

/**
 * Units accepted for each property, as reported. 'T' means μ0Ms for Ms and μ0Hc for Hc; 'kG' means 4πMs.
 * The SI unit is listed first: it is the default display unit (owner's decision, 2026-12-04).
 */
export const UNITS_BY_PROPERTY: Record<Property, readonly string[]> = {
  Ms: ['A m2/kg', 'emu/g', 'kA/m', 'emu/cm3', 'T', 'kG', 'muB/Fe'],
  Hc: ['kA/m', 'Oe', 'kOe', 'T'],
  BHmax: ['kJ/m3', 'MGOe'],
  K1: ['J/m3', 'MJ/m3', 'erg/cm3'],
  Ku: ['J/m3', 'MJ/m3', 'erg/cm3'],
};

/** Default display unit per property: SI throughout (owner's decision, 2026-12-04). */
export const DEFAULT_DISPLAY_UNIT: Record<Property, string> = {
  Ms: 'A m2/kg', Hc: 'kA/m', BHmax: 'kJ/m3', K1: 'J/m3', Ku: 'J/m3',
};

export const COLUMNS = {
  sources: [
    'source_id', 'source_type', 'identifier', 'authors', 'title', 'venue', 'year', 'volume', 'pages',
    'version_read',
  ],
  samples: [
    'sample_id', 'source_id', 'same_as_sample_id', 'category', 'sample_form', 'synthesis_route',
    'route_details', 'substrate_or_precursor', 'alpha2_fraction', 'alpha2_fraction_unit',
    'alpha2_fraction_method', 'alpha2_fraction_location', 'notes',
  ],
  measurements: [
    'measurement_id', 'sample_id', 'property', 'value_qualifier', 'value', 'value_max',
    'uncertainty_minus', 'uncertainty_plus', 'unit', 'sample_density', 'sample_density_unit',
    'sample_density_location', 'temperature_K', 'field_direction', 'method', 'basis', 'location',
    'digitised', 'notes',
  ],
  debates: [
    'debate_id', 'debate_topic', 'entry_order', 'entry_type', 'source_id', 'location', 'measurement_ids',
    'statement',
  ],
  constants: ['name', 'applies_to', 'value', 'unit', 'source_id', 'location', 'notes'],
} as const satisfies Record<string, readonly string[]>;

export type TableName = keyof typeof COLUMNS;

type Row<K extends TableName> = Record<(typeof COLUMNS)[K][number], string>;
export type SourceRow = Row<'sources'>;
export type SampleRow = Row<'samples'>;
export type MeasurementRow = Row<'measurements'>;
export type DebateRow = Row<'debates'>;
export type ConstantRow = Row<'constants'>;

export interface Metadata {
  data_version: string;
  last_updated: string;
  schema_version: string;
}
