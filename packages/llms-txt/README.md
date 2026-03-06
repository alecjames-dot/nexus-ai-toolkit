# @nexus/llms-txt

Generates `llms.txt` and `llms-full.txt` from Nexus developer documentation, following the [llms.txt standard](https://llmstxthub.com/).

## What it does

Reads structured markdown files from `docs/` and outputs two files to `public/`:

- **`llms.txt`** — Concise structured summary. AI tools fetch this first for quick context about chain config, RPC endpoints, SDK setup, and deployment.
- **`llms-full.txt`** — Full concatenation of all docs. Used for deep-context AI sessions that need the complete reference.

## Quickstart

```bash
cd packages/llms-txt
npm install
npm run build:llms
# Output: public/llms.txt, public/llms-full.txt
```

## Running in CI

```bash
# No interactive prompts — safe to run in CI
npm run build:llms
```

## Configuration

| Path | Description |
|---|---|
| `docs/` | Source markdown files — add new files as `NN-name.md` |
| `public/` | Output directory — created automatically |
| `scripts/build-llms-txt.ts` | Build script |

Doc files are sorted lexicographically, so prefix with a number (`01-`, `02-`, ...) to control order.

## Architecture

1. `readDocFiles()` — Reads all `.md` files from `docs/` in sorted order
2. `buildLlmsTxt()` — Produces the structured summary with required sections
3. `buildLlmsFullTxt()` — Concatenates all docs with source comments and a header
4. Both files written to `public/`

The `llms.txt` builder extracts specific code blocks from docs by pattern matching, so the structured summary stays in sync with the source docs automatically.

## Adding new doc sections

1. Add a new markdown file to `docs/` (e.g., `07-governance.md`)
2. Run `npm run build:llms`
3. The new content appears in `llms-full.txt` automatically
4. To surface content in `llms.txt`, add extraction logic to `buildLlmsTxt()` in `scripts/build-llms-txt.ts`
