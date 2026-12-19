# Precedence — what wins when two sources disagree

This file exists because the same failure recurred three times: a document
claimed something the repository did not do. A docstring promised a corpus that
did not exist, a README promised CI that was not there, a README declared the
demo application deleted while it sat in the tree.

The fix is not diligence. It is an order of authority, written down, so that a
human or an agent resolving a conflict does not have to guess.

## The order, highest first

| # | Source | What it is authoritative for |
|---|---|---|
| 1 | **The code at a named commit, and its gates** | What is true. If a document disagrees with a passing gate, the gate wins. |
| 2 | **`docs/claims.md`** | Which claims are proven and by which gate; which are positions only. |
| 3 | **`framekraft/FRAMEWORK.md`** | How the system is meant to work — the architecture contract. |
| 4 | **`Framekraft-Consolidated-Plan-v1.0.docx`** | Current plan, state snapshot, and the seven design rules. Names its commit. |
| 5 | **Superseded plans** (`v0.1`, `v0.3`) | Historical record only. Never current guidance. |
| 6 | **Conversation, decks, proposals, the Flywheel document** | Context and intent. Never a source of fact. |

## Rules for resolving a conflict

1. **Numbers are recomputed, never reconciled.** If two documents disagree about
   a line count or a test count, run the command and use that. Do not average,
   and do not trust the more recent document.
2. **A claim is only proven if a gate fails when it stops being true.** Otherwise
   it belongs in the "unproven" list in `claims.md`, labelled as intent.
3. **Design arguments are settled by the seven rules** in the plan, §3 — layout
   is a value; extensions never change decisions; the kernel never touches
   content; one element one transform owner; degrade never clip; probabilistic
   systems propose; the centre owns rules and reports.
4. **A document without a commit is undated** and ranks below any document with
   one. A document with a commit older than HEAD describes history, not state.
5. **Known defects are allowed to exist, not to grow.** `overflow-baseline.json`
   records today's clips and console findings; a new one fails the build.

## The update protocol

When something changes, update in this order and stop when a step disagrees:

1. Code.
2. Gates (`vitest`, `lint-presets`, `lint-registry`, `verify`, `overflow-probe`,
   bundle budget) — all green.
3. `docs/claims.md` — add the claim and its gate, or move it to the unproven list.
4. The plan document — correct the figures it states, and the commit it names.
5. Mark any document this supersedes.

Step 3 is the one that gets skipped, and it is the only one that prevents the
next drift.

## Where each thing lives

| Artifact | Path | Status |
|---|---|---|
| Framework source | `framekraft/src/**` | current |
| Gates | `.github/workflows/ci.yml` | enforced on every push |
| Claims register | `docs/claims.md` | current |
| Known-defect baseline | `framekraft/testdata/overflow-baseline.json` | current, ratcheted |
| Golden vectors | `framekraft/testdata/golden-vectors.json` | current, regenerated only deliberately |
| Plan (current) | `Framekraft-Consolidated-Plan-v1.0.docx` | current at `9d745da` |
| Plan (superseded) | `Framekraft-End-to-End-Framework-Plan.docx`, `Framekraft-Build-Plan-v0.3.docx` | history |
| Demo application | `src/`, `api/`, `contracts/`, `db/` | **not the library**; carries a second kernel |
