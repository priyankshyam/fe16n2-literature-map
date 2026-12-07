// A small invented dataset for dataset and filter tests. TEST DATA ONLY: no row comes from a real paper,
// and the "sources" below do not exist (DOIs under 10.9999 are reserved for examples here).
import { row, type Rows } from './build.ts';

export function datasetRows(): Rows {
  const src = (id: string, identifier: string, year: string, authors: string, type = 'doi') =>
    row('sources', { source_id: id, source_type: type, identifier, authors, title: `Test source ${id}`, venue: 'Test Journal', year, version_read: 'published' });
  return {
    sources: [
      src('film2099', '10.9999/film', '2099', 'Filmer, A.; Other, B.'),
      src('pow2098', '10.9999/powder', '2098', 'Powders, C.'),
      src('theo2097', '10.9999/theory', '2097', 'Theorist, D.'),
      src('pat2096', 'WO 2015/193295 A1', '2096', 'Inventor, E.', 'patent'),
      src('lat2095', '10.9999/lattice', '2095', 'Crystal, F. G.'),
    ],
    samples: [
      row('samples', { sample_id: 'f1', source_id: 'film2099', category: 'experimental', sample_form: 'thin film', synthesis_route: 'sputtering', alpha2_fraction: '80', alpha2_fraction_unit: 'vol%', alpha2_fraction_method: 'XRD', alpha2_fraction_location: 'p. 3' }),
      row('samples', { sample_id: 'p1', source_id: 'pow2098', category: 'experimental', sample_form: 'powder', synthesis_route: 'gas nitriding (low-temperature, direct)', alpha2_fraction: '50', alpha2_fraction_unit: 'wt%', alpha2_fraction_method: 'XRD', alpha2_fraction_location: 'Table 1' }),
      row('samples', { sample_id: 't1', source_id: 'theo2097', category: 'computational', sample_form: 'computed', synthesis_route: 'computed' }),
    ],
    measurements: [
      row('measurements', { measurement_id: 'm1', sample_id: 'f1', property: 'Ms', value_qualifier: '=', value: '2.5', uncertainty_minus: '0.1', uncertainty_plus: '0.2', unit: 'T', temperature_K: '300', field_direction: 'in-plane', method: 'VSM', basis: 'measured', location: 'Fig. 2', digitised: 'false' }),
      row('measurements', { measurement_id: 'm2', sample_id: 'f1', property: 'Hc', value_qualifier: 'range', value: '0.5', value_max: '0.8', unit: 'kOe', field_direction: 'out-of-plane', method: 'VSM', basis: 'measured', location: 'p. 4', digitised: 'true' }),
      row('measurements', { measurement_id: 'm3', sample_id: 'p1', property: 'Ms', value_qualifier: '=', value: '200', unit: 'A m2/kg', sample_density: '7.0', sample_density_unit: 'g/cm3', sample_density_location: 'p. 2', temperature_K: '5', field_direction: 'not stated', method: 'SQUID', basis: 'measured', location: 'Table 2', digitised: 'false' }),
      row('measurements', { measurement_id: 'm4', sample_id: 'p1', property: 'Ms', value_qualifier: '~', value: '230', unit: 'emu/g', temperature_K: '300', field_direction: 'not stated', method: 'VSM', basis: 'extrapolated', location: 'p. 5', digitised: 'false' }),
      row('measurements', { measurement_id: 'm5', sample_id: 't1', property: 'Ms', value_qualifier: '=', value: '2.6', unit: 'muB/Fe', field_direction: 'n/a', method: 'DFT', basis: 'computed', location: 'Table I', digitised: 'false' }),
    ],
    debates: [
      row('debates', { debate_id: 'd1', debate_topic: 'Test debate', entry_order: '1', entry_type: 'claim', source_id: 'film2099', location: 'p. 1', measurement_ids: 'm1', statement: 'Reported a value.' }),
      row('debates', { debate_id: 'd1', debate_topic: 'Test debate', entry_order: '2', entry_type: 'response', source_id: 'pow2098', location: 'p. 6', measurement_ids: 'm3;m4', statement: 'Reported another value.' }),
    ],
    constants: [
      row('constants', { name: 'alpha2_lattice_a', applies_to: 'α″-Fe16N2 lattice parameter a', value: '5.72', unit: 'Å', source_id: 'lat2095', location: 'p. 216' }),
      row('constants', { name: 'alpha2_lattice_c', applies_to: 'α″-Fe16N2 lattice parameter c', value: '6.29', unit: 'Å', source_id: 'lat2095', location: 'p. 216' }),
      row('constants', { name: 'atomic_mass_Fe', applies_to: 'iron', value: '55.845', unit: 'g/mol', source_id: 'lat2095', location: 'table' }),
      row('constants', { name: 'atomic_mass_N', applies_to: 'nitrogen', value: '14.007', unit: 'g/mol', source_id: 'lat2095', location: 'table' }),
      row('constants', { name: 'avogadro', applies_to: 'Avogadro constant', value: '6.02214076e23', unit: '1/mol', source_id: 'lat2095', location: 'table' }),
      row('constants', { name: 'bohr_magneton', applies_to: 'Bohr magneton', value: '9.2740100657e-24', unit: 'J/T', source_id: 'lat2095', location: 'table' }),
    ],
  };
}

export const TEST_METADATA = { data_version: '0.0.0-test', last_updated: '2099-01-01', schema_version: '0.1.0' };
