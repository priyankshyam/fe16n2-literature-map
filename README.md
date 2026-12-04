# Fe16N2 Literature Map

An interactive, open map of the published α″-Fe16N2 literature: one row per reported sample, every value traced to its DOI (or patent number) and the page, table or figure it came from. Under construction.

**Live site:** https://priyankshyam.github.io/fe16n2-literature-map/

## Run it locally

Requires Node 22 and TypeScript (`npm install -g typescript`).

```sh
npm test            # run the tests
npm run typecheck   # check types
npm run build       # build the site into dist/
node scripts/serve.mjs dist 8123   # preview at http://localhost:8123
```

## Licences

Code: MIT (see `LICENSE`). Dataset: CC BY 4.0 (see `data/LICENSE`).
