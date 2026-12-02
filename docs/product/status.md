# Status

Updated: 2026-12-02

## Milestone: v1 (everything in the README)

SM-001, SM-002, SM-003, SM-004, SM-010, SM-011 and SM-021 done (7 of 30), plus SM-046 (proposed, not approved). The repo is public under MIT with `LICENSE`. These docs and the README are the first content.

## Now

Layer 0 is done and on `main` (SM-001 `a8d8fca`, SM-002 `6096d0b`, SM-003 `cc729bb`, SM-004 `c42b23c`; CI, release-please and Dependabot passed; the `main` ruleset is applied and active). `shotmask.vercel.app` serves the shell in production with the 8 security headers.

Layer 1 and SM-021:

- SM-010 (image input) is `Done`: PR #4 merged to `main` (`dee0c8b`).
- SM-021 (rules module) is `Done`: PR #6 merged to `main` (`2d0002b`), released in `v0.2.0` (`c8a9b59`); the Reviewer approved it in BLU-350.
- SM-011 (operations list) is `Done`: PR #7 merged to `main` (`55c9016`), released in `v0.3.0` (`4da8fa5`). The Reviewer's non-blocking notes from the review are in the backlog.
- SM-012 (solid-box cover into the pixels) is `Review`: committed on `feat/sm-012-solid-cover` (`f3ac4ad`), pushed to `origin`, no PR yet. Verify, test, build and e2e passed; it is going to the Reviewer.
- SM-013 and SM-014 stay `Ready` in order behind SM-012.

PR #8 `release 0.3.0` is merged to `main` in `4da8fa5`. The release covers SM-011 (`55c9016`, PR #7).

PR #5 `release 0.2.0` is merged to `main` in `c8a9b59`, and the tag `v0.2.0` was created on it. The release covers SM-010 (`dee0c8b`) and SM-021 (`2d0002b`, PR #6).

PR #3 (`docs/zero-region-reference`, `a6741d5`) is merged to `main`.

SM-047 (favicon set), SM-048 (brand system and app topbar) and SM-049 (landing page) are `Ready` in the `ui` and `ui + marketing` lanes, from the scope the maintainer approved on 2026-12-02 (D-013, D-014, D-015). Nothing was cut or postponed.

SM-043 has its public URL (`shotmask.vercel.app`) and the landing is now SM-049. It stays `Blocked` only on the link from Blur My Image, which is in the other repo and needs the maintainer. Open questions: Q-009 (how URL loading works) and Q-011 (Dockerfile and Node entry, not approved). See [decisions.md](decisions.md).

## Log

- 2026-12-02: Added SM-047 (favicon set), SM-048 (brand system and app topbar) and SM-049 (landing page) as `Ready`, from the scope the maintainer approved for SHO-54; nothing cut or postponed. SM-043 updated: the public URL exists and the landing is SM-049; it stays `Blocked` only on the Blur My Image link (other repo, needs the maintainer). D-013, D-014 and D-015 recorded. Count is now 7 of 30.
- 2026-11-30: SM-011 moved to `Done` (PR #7 merged to `main` in `55c9016`; released in `v0.3.0` `4da8fa5`, PR #8). SM-012 moved to `Review` (`feat/sm-012-solid-cover` `f3ac4ad`, pushed to `origin`, no PR yet; Verify, test, build and e2e passed, going to the Reviewer). Count is now 7 of 27.
- 2026-11-29: SM-021 moved to `Done` (PR #6 merged to `main`, `2d0002b`; released in `v0.2.0` `c8a9b59`). PR #5 `release 0.2.0` recorded as merged in `c8a9b59` with the tag `v0.2.0` created; the earlier "open/BLOCKED" note is obsolete. SM-011 stays `Review` (PR #7 open, not merged). Count is now 6 of 27.
- 2026-11-29: SM-010 moved to `Done` (PR #4 merged to `main`, `dee0c8b`). SM-021 moved to `Review` (`feat/detect` `ee625cc`, PR #6 CLEAN, Reviewer approved in BLU-350). SM-011 moved to `Review` (`feat/operations` `c2a4238`, PR #7 CLEAN); the "starts after the SM-021 commit" condition is removed. Recorded PR #5 `release 0.2.0` as a release note (BLOCKED on the ruleset because the required checks do not run on a `GITHUB_TOKEN` PR). SM-011 Reviewer notes added to the backlog for the next pass. Count is now 5 of 27.
- 2026-11-29: SM-010 moved to `Review` (PR #4, `feat/image-input` `0c7e75c`, not merged; CI green). SM-021 moved to `In progress` (`src/detect/`, untracked, with the Reviewer). SM-011 stays `Ready` and starts after the SM-021 commit so files do not mix. Ordering only; nothing cut.
- 2026-11-29: SM-001, SM-003 and SM-004 moved to `Done`. SM-003 (headers and CSP) and SM-004 (i18n) are on `main` (`cc729bb`, `c42b23c`) with CI green, and the 8 security headers were confirmed in production on `shotmask.vercel.app`. SM-001 closes because the `main` ruleset is applied and active. Count is now 4 of 27.
- 2026-11-29: The maintainer decided that export with zero regions runs without a confirmation step, with the "nothing was covered" notice. Recorded as D-012; SM-013 criterion updated.
- 2026-11-29: Reviewer retake. Fixed the glued SM-002 row on SM-003, SM-004 and SM-021; removed the obsolete `--passWithNoTests` note and SM-014 criterion; SM-013 confirmation now cites README line 20 and the zero-region case is D-012; D-010 (quality 0.92) and D-011 (`localStorage` language) recorded as defaults the maintainer can change.
- 2026-11-29: SM-001 and SM-002 marked from `main`. Reviewer notes recorded in the backlog. SM-010 to SM-014 and SM-021 groomed to `Ready`; no open questions, no scope change.

## Rule

Layer order is build order, not scope. Nothing is cut or postponed without the maintainer's direct yes.
