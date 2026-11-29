# Status

Updated: 2026-11-29

## Milestone: v1 (everything in the README)

SM-001, SM-002, SM-003 and SM-004 done (4 of 27), plus SM-046 (proposed, not approved). The repo is public under MIT with `LICENSE`. These docs and the README are the first content.

## Now

Layer 0 is done and on `main` (SM-001 `a8d8fca`, SM-002 `6096d0b`, SM-003 `cc729bb`, SM-004 `c42b23c`; CI, release-please and Dependabot passed; the `main` ruleset is applied and active). `shotmask.vercel.app` serves the shell in production with the 8 security headers.

Layer 1 and SM-021:

- SM-010 (image input) is `Review`: committed on `feat/image-input` (`0c7e75c`), pushed, PR #4 open against `main`, not merged. CI green (Verify, E2E (Chromium), title, Vercel); CodeRabbit was running at handoff. The merge is the maintainer's.
- SM-021 (rules module) is `In progress`: built in `src/detect/` (6 files, untracked) and with the Reviewer. `pnpm check` (43 files), 105 tests, build and size limits pass (36.53/45 kB and 36.9/195 kB). It becomes `Review` only when committed on a branch.
- SM-011 (operations list) is `Ready` and next, but waits for the SM-021 commit to land first so files do not mix; the SM-010 branch satisfies its dependency.
- SM-012 to SM-014 stay `Ready` in order behind SM-011.

PR #3 (`docs/zero-region-reference`, `01f9c0e`) holds this revised backlog and is open, waiting on the maintainer's merge.

SM-043 waits on a public URL. Open questions: Q-009 (how URL loading works) and Q-011 (Dockerfile and Node entry, not approved). See [decisions.md](decisions.md).

## Log

- 2026-11-29: SM-010 moved to `Review` (PR #4, `feat/image-input` `0c7e75c`, not merged; CI green). SM-021 moved to `In progress` (`src/detect/`, untracked, with the Reviewer). SM-011 stays `Ready` and starts after the SM-021 commit so files do not mix. Ordering only; nothing cut.
- 2026-11-29: SM-001, SM-003 and SM-004 moved to `Done`. SM-003 (headers and CSP) and SM-004 (i18n) are on `main` (`cc729bb`, `c42b23c`) with CI green, and the 8 security headers were confirmed in production on `shotmask.vercel.app`. SM-001 closes because the `main` ruleset is applied and active. Count is now 4 of 27.
- 2026-11-29: The maintainer decided that export with zero regions runs without a confirmation step, with the "nothing was covered" notice. Recorded as D-012; SM-013 criterion updated.
- 2026-11-29: Reviewer retake. Fixed the glued SM-002 row on SM-003, SM-004 and SM-021; removed the obsolete `--passWithNoTests` note and SM-014 criterion; SM-013 confirmation now cites README line 20 and the zero-region case is D-012; D-010 (quality 0.92) and D-011 (`localStorage` language) recorded as defaults the maintainer can change.
- 2026-11-29: SM-001 and SM-002 marked from `main`. Reviewer notes recorded in the backlog. SM-010 to SM-014 and SM-021 groomed to `Ready`; no open questions, no scope change.

## Rule

Layer order is build order, not scope. Nothing is cut or postponed without the maintainer's direct yes.
