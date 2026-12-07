# Data schema

Schema version **0.1.0** (provisional until the pilot dataset is checked; then 1.0.0).

The dataset lives in `data/` as five CSV files plus `metadata.json`. The files are linked by IDs:

```
sources.csv ──< samples.csv ──< measurements.csv
     │                                  │
     └──< debates.csv >─────────────────┘   (a debate entry cites a source and, optionally, measurements)
constants.csv ── source_id ──> sources.csv
```

## Rules that apply everywhere

1. **Blank means not reported.** If a paper does not report something, leave the cell empty. Never fill a value from memory, estimate it, or infer it. Never write `0`, `n/a` or `unknown` in place of a blank (the fixed lists below have explicit values such as `not stated` where that is meaningful).
2. **Every value is traceable.** Every measurement names its source (through its sample) and its `location`: the page, table or figure it came from, in the version of the paper named in `sources.csv` → `version_read`.
3. **Values read off a graph are flagged** with `digitised = true`, and the method goes in `notes` (for example "read from Fig. 3b with WebPlotDigitizer").
4. **Values are stored as reported.** Number and unit exactly as the paper gives them. The app converts for display (see "Units and conversion"), never in the data.
5. **Your own words only.** `notes`, `route_details` and debate `statement`s are short and in the curator's own words. Do not copy sentences, tables or figures from papers.
6. **Files:** UTF-8, comma-separated, one header row. Cells containing a comma, a double quote or a line break are wrapped in double quotes, and a double quote inside is written twice (`"A ""quoted"" note"`). Spreadsheet programs do this for you; set them to save with **comma** separators (Excel with Danish and some other language settings uses semicolons).
7. **Numbers** use a decimal point (`2.68`, not `2,68`), no thousands separators, and may use `e` notation (`1.6e7`).

## Fixed lists

Cells in these columns must use one of the listed values exactly (case and spacing included). The route and method lists will grow as more of the literature is surveyed; if a paper needs a value that is missing, propose it in your pull request rather than using `other` for something common. Each addition is a schema change (minor version).

| List | Values | Used in |
|---|---|---|
| Source type | `doi`, `patent`, `standard` (a standards body's published table, such as CIAAW atomic weights or CODATA constants) | `sources.source_type` |
| Version read | `published`, `accepted manuscript`, `repository copy`, `preprint` | `sources.version_read` |
| Category | `experimental`, `computational`, `patent` | `samples.category` |
| Sample form | `thin film`, `nanoparticles`, `powder` (micron-sized or crushed), `foil`, `bulk` (including wires), `computed`, `other` | `samples.sample_form` |
| Synthesis route *(will grow as the literature is surveyed)* | `gas nitriding (austenite, quench, temper)`, `gas nitriding (low-temperature, direct)`, `ion implantation`, `sputtering`, `evaporation`, `MBE`, `strained wire`, `chemical synthesis`, `computed`, `other` | `samples.synthesis_route` |
| α″ fraction unit | `vol%`, `wt%`, `not stated` | `samples.alpha2_fraction_unit` |
| Property | `Ms` (saturation magnetisation), `Hc` (coercivity), `BHmax` (maximum energy product), `K1` (first magnetocrystalline anisotropy constant), `Ku` (uniaxial anisotropy constant) | `measurements.property` |
| Value qualifier | `=` (exact as reported), `~` (approximate), `>` (lower bound), `<` (upper bound), `range` | `measurements.value_qualifier` |
| Field direction | `in-plane`, `out-of-plane`, `easy axis`, `hard axis`, `n/a`, `not stated` | `measurements.field_direction` |
| Magnetic measurement method *(will grow as the literature is surveyed)* | `VSM`, `SQUID`, `torque`, `PNR` (polarized neutron reflectometry), `PND` (polarized neutron diffraction), `Mössbauer`, `XMCD`, `FMR`, `DFT`, `other` | `measurements.method` |
| Basis | `measured`, `extrapolated`, `computed` | `measurements.basis` |
| Debate entry type | `claim`, `response` | `debates.entry_type` |
| Density unit | `g/cm3` | `measurements.sample_density_unit` |

### Units, by property

Data is always stored in the unit the paper used. For **display**, the app uses SI units by default (the first unit in each row, in bold); readers can switch to the others.

| Property | Allowed units (as reported) |
|---|---|
| `Ms` | **`A m2/kg`**, `emu/g`, `kA/m`, `emu/cm3`, `T` (meaning μ0Ms), `kG` (meaning 4πMs), `muB/Fe` |
| `Hc` | **`kA/m`**, `Oe`, `kOe`, `T` (meaning μ0Hc) |
| `BHmax` | **`kJ/m3`**, `MGOe` |
| `K1`, `Ku` | **`J/m3`**, `MJ/m3`, `erg/cm3` |

Values in kG (4πMs, as in many older papers) are entered in `kG` as reported; the app converts (1 kG = 0.1 T exactly). If a paper gives a magnetisation in a unit whose meaning is ambiguous (for example plain "G", which some papers use for M in emu/cm³ and others for 4πM), enter it only after deciding the meaning from the paper itself, and explain that in `notes`; if the paper does not settle it, leave the value out and note why.

## Basis and category

- **Basis** (per measurement) says what kind of number it is:
  - `measured`: measured on the sample as made, which may contain other phases.
  - `extrapolated`: the authors' value for pure α″, derived from a measurement on a mixed sample (for example corrected by the α″ fraction). Only use this when the paper itself makes the extrapolation; never compute one yourself.
  - `computed`: a theoretical result (DFT and similar). Only on samples with category `computational`.
- **Category** (per sample): `experimental` (peer-reviewed experiment), `computational` (theory), `patent`.

The app never plots measured, extrapolated and computed values as the same kind of point.

## Units and conversion

The app converts values for display only. Within one unit system (for example kOe to kA/m, MGOe to kJ/m³) it uses exact definitions. Converting **between mass-based and volume-based magnetisation** (emu/g to T, kA/m or emu/cm³) needs a density, and converting to **μB per Fe** needs atomic masses. The rule (owner's decision):

- `extrapolated` and `computed` values are converted with the α″ density, which the app computes from the cited lattice parameters and atomic masses in `constants.csv` (ρ = M / (N_A · a² · c));
- `measured` values are converted only if the paper reports its own sample density, entered in `sample_density`, `sample_density_unit` and `sample_density_location`;
- otherwise the value is not converted; charts show it in a side strip in its original unit, with a count;
- if a constant is missing, the converted value is shown as unavailable, never guessed.

---

## sources.csv

One row per paper or patent. Filled from the Crossref record (for DOIs) or the patent office record, checked, then stored.

| Column | Required | Meaning and format | Example |
|---|---|---|---|
| `source_id` | yes | Stable, unique slug: first author's family name (ASCII) + year, plus a letter if needed | `sugita1991` |
| `source_type` | yes | Fixed list: `doi`, `patent` or `standard` | `doi` |
| `identifier` | yes | The DOI (`10.xxxx/...`, without `https://doi.org/`), the patent number, or for a `standard` the https:// address of its table | `10.1063/1.350067` |
| `authors` | yes | Family name, initials; separated by `; ` | `Sugita, Y.; Mitsuoka, K.` |
| `title` | yes | Title as in the record | |
| `venue` | yes | Journal, or patent office | `Journal of Applied Physics` |
| `year` | yes | Publication year | `1991` |
| `volume` | if any | Volume | `70` |
| `pages` | if any | Page range or article number | `5977-5982` |
| `version_read` | yes | Fixed list. Which version the curator read; every `location` refers to it | `published` |

## samples.csv

One row per reported sample (or per computed structure for theory papers).

| Column | Required | Meaning and format | Example |
|---|---|---|---|
| `sample_id` | yes | Stable, unique: `source_id` + `_s` + number | `sugita1991_s1` |
| `source_id` | yes | The paper this sample is reported in | `sugita1991` |
| `same_as_sample_id` | no | If a later paper reports on the same physical sample, the `sample_id` of the earlier entry | |
| `category` | yes | Fixed list | `experimental` |
| `sample_form` | yes | Fixed list. `nanoparticles` when the paper describes its sample as nanoparticles; `powder` for micron-sized or crushed powder; wires go under `bulk` | `thin film` |
| `synthesis_route` | if reported | Fixed list | `MBE` |
| `route_details` | no | Short free text in your own words: temperatures, atmosphere, times, as reported | |
| `substrate_or_precursor` | no | Substrate for films, starting material for powders | `InGaAs(001)` |
| `alpha2_fraction` | if reported | The α″ fraction as a percentage, as reported | `85` |
| `alpha2_fraction_unit` | with the fraction | Fixed list: `vol%`, `wt%` or `not stated` | `vol%` |
| `alpha2_fraction_method` | with the fraction | How it was determined, as reported (e.g. XRD, Mössbauer) | `Mössbauer` |
| `alpha2_fraction_location` | with the fraction | Page, table or figure | `p. 5128, Fig. 4` |
| `notes` | no | Short, your own words | |

## measurements.csv

One row per reported value.

| Column | Required | Meaning and format | Example |
|---|---|---|---|
| `measurement_id` | yes | Stable, unique: `sample_id` + `_m` + number | `sugita1991_s1_m1` |
| `sample_id` | yes | The sample measured | `sugita1991_s1` |
| `property` | yes | Fixed list | `Ms` |
| `value_qualifier` | yes | Fixed list. `=` for a plain number | `range` |
| `value` | yes | Number as reported (lower end for `range`) | `2.8` |
| `value_max` | for `range` only | Upper end of a range | `3.0` |
| `uncertainty_minus` | if reported | Lower error bar (same unit) | |
| `uncertainty_plus` | if reported | Upper error bar; equal to `uncertainty_minus` for ± | |
| `unit` | yes | One of the units for this property | `T` |
| `sample_density` | if reported | The paper's own density for this sample | |
| `sample_density_unit` | with the density | Fixed list: `g/cm3` | |
| `sample_density_location` | with the density | Page, table or figure | |
| `temperature_K` | if reported | Measurement temperature in kelvin (convert °C by adding 273.15 and say so in `notes`) | `300` |
| `field_direction` | yes | Fixed list. Use `not stated` if the paper does not say | `in-plane` |
| `method` | yes | Fixed list: the magnetic measurement method | `VSM` |
| `basis` | yes | Fixed list | `measured` |
| `location` | yes | Page, table or figure in the version read | `p. 5978, Fig. 3` |
| `digitised` | yes | `true` if read off a graph, else `false` | `false` |
| `notes` | no | Short, your own words | |

## debates.csv

One row per entry in a debate. Entries of one debate share `debate_id` and `debate_topic`.

| Column | Required | Meaning and format | Example |
|---|---|---|---|
| `debate_id` | yes | Short slug, same for all entries of the debate | `giant-ms` |
| `debate_topic` | yes | One line, neutral wording | `Very high Ms reported in α″ films` |
| `entry_order` | yes | 1, 2, 3 … in date order | `1` |
| `entry_type` | yes | Fixed list | `claim` |
| `source_id` | yes | The paper making the claim or response | `kim1972` |
| `location` | yes | Where in the paper | `p. 493` |
| `measurement_ids` | no | Measurements this entry concerns, separated by `;` | |
| `statement` | yes | One factual sentence in your own words: "reported X under conditions Y". No verdicts | |

## constants.csv

Constants the app needs for conversions, each with its source.

| Column | Required | Meaning and format | Example |
|---|---|---|---|
| `name` | yes | Fixed names used by the app: `alpha2_lattice_a`, `alpha2_lattice_c` (in `Å`), `atomic_mass_Fe`, `atomic_mass_N` (in `g/mol`), `avogadro` (in `1/mol`), `bohr_magneton` (in `J/T`). The app computes the α″ density from these (one Fe16N2 per cell) and shows the working; a constant in another unit is ignored | `atomic_mass_N` |
| `applies_to` | yes | What the value describes | `nitrogen, standard atomic weight` |
| `value` | yes | Number | |
| `unit` | yes | Unit | `g/mol` |
| `source_id` | yes | Into `sources.csv` (or an ISBN for a book) | |
| `location` | yes | Page, table or section | |
| `notes` | no | | |

## metadata.json

```json
{ "data_version": "0.1.0", "last_updated": "2027-01-15", "schema_version": "0.1.0" }
```

Maintained by the maintainer at each release. Pull requests do not edit this file.

---

## Worked example (illustrative, not real data)

> Everything below is **invented** to show the format. "Doe 2099" does not exist, and none of these numbers come from a paper.

`sources.csv`
```csv
source_id,source_type,identifier,authors,title,venue,year,volume,pages,version_read
doe2099,doi,10.9999/example.2099,"Doe, J.; Roe, R.",An illustrative Fe16N2 film,Journal of Examples,2099,1,1-5,published
```

`samples.csv`
```csv
sample_id,source_id,same_as_sample_id,category,sample_form,synthesis_route,route_details,substrate_or_precursor,alpha2_fraction,alpha2_fraction_unit,alpha2_fraction_method,alpha2_fraction_location,notes
doe2099_s1,doe2099,,experimental,thin film,sputtering,"reactive sputtering in Ar/N2, then annealed",MgO(001),80,vol%,XRD,"p. 3, Fig. 2",
```

`measurements.csv`
```csv
measurement_id,sample_id,property,value_qualifier,value,value_max,uncertainty_minus,uncertainty_plus,unit,sample_density,sample_density_unit,sample_density_location,temperature_K,field_direction,method,basis,location,digitised,notes
doe2099_s1_m1,doe2099_s1,Ms,=,2.5,,0.1,0.1,T,,,,300,in-plane,VSM,measured,"p. 4, Table 1",false,
doe2099_s1_m2,doe2099_s1,Ms,~,2.9,,,,T,,,,300,in-plane,VSM,extrapolated,"p. 4, Fig. 3",true,authors' value for pure α″; read from Fig. 3 with WebPlotDigitizer
doe2099_s1_m3,doe2099_s1,Hc,range,0.5,0.8,,,kOe,,,,300,out-of-plane,VSM,measured,p. 4,false,
```
