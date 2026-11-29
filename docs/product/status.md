# Status

Updated: 2026-11-29

## Milestone: v1 (everything in the README)

SM-001, SM-002, SM-003 and SM-004 done (4 of 27), plus SM-046 (proposed, not approved); the backlog was written today. The repo is public under MIT with `LICENSE`. These docs and the README are the first content.

## Now

Layer 0 is done and on `main` (SM-001 `a8d8fca`, SM-002 `6096d0b`, SM-003 `cc729bb`, SM-004 `c42b23c`; CI, release-please and Dependabot passed; the `main` ruleset is applied and active). `shotmask.vercel.app` serves the shell in production with the 8 security headers. Layer 1 (SM-010 to SM-014) and SM-021 are groomed to `Ready` with acceptance criteria in the backlog. SM-043 waits on a public URL.

Open questions: Q-009 (how URL loading works) and Q-011 (Dockerfile and Node entry, not approved). See [decisions.md](decisions.md).

## Log

- 2026-11-29: SM-001, SM-003 and SM-004 moved to `Done`. SM-003 (headers and CSP) and SM-004 (i18n) are on `main` (`cc729bb`, `c42b23c`) with CI green, and the 8 security headers were confirmed in production on `shotmask.vercel.app`. SM-001 closes because the `main` ruleset is applied and active. Count is now 4 of 27.
- 2026-11-29: The maintainer decided that export with zero regions runs without a confirmation step, with the "nothing was covered" notice. Recorded as D-012; SM-013 criterion updated.
- 2026-11-29: Reviewer retake. Fixed the glued SM-002 row on SM-003, SM-004 and SM-021; removed the obsolete `--passWithNoTests` note and SM-014 criterion; SM-013 confirmation now cites README line 20 and the zero-region case is D-012; D-010 (quality 0.92) and D-011 (`localStorage` language) recorded as defaults the maintainer can change.
- 2026-11-29: SM-001 and SM-002 marked from `main`. Reviewer notes recorded in the backlog. SM-010 to SM-014 and SM-021 groomed to `Ready`; no open questions, no scope change.

## Rule

Layer order is build order, not scope. Nothing is cut or postponed without the maintainer's direct yes.
