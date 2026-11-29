# Backlog

Single source of truth for work items. Layers set the **build order, not scope**: everything in the README enters v1. Statuses: `Idea`, `Ready`, `In progress`, `Review` (committed on a branch), `Done` (merged to `main`), `Blocked`. Decisions in [decisions.md](decisions.md), state in [status.md](status.md).

Last synced: 2026-11-29.

## Layer 0: repo and foundation

| ID | Item | Lane | Status | Depends on |
| --- | --- | --- | --- | --- |
| SM-001 | Repo, LICENSE, CONTRIBUTING, CODE_OF_CONDUCT, SECURITY, issue and PR templates, Conventional Commits check, release-please, Dependabot: all on `main` (`a8d8fca`; CI, release-please and Dependabot passed). Ruleset on `main` applied and active (2026-11-29) | git + quality | Done | |
| SM-002 | Skeleton: Vite + Vue + TS strict + Biome + pnpm (clean frozen install) + `size-limit` + CI. On `main` (`6096d0b`), CI green | quality | Done | SM-001 |
| SM-003 | Vercel project in the Blur My Image team: Git integration, Ignored Build Step, fork protection, headers and CSP. No domain purchase. Project `shotmask` (`shotmask.vercel.app`, Git integration on `main`, Ignored Build Step `test ! -f package.json`, fork protection on, no domain). Headers and CSP on `main` (`cc729bb`), CI green, the 8 headers confirmed in production | server | Done | SM-002 |
| SM-004 | i18n en and pt-BR from the start. On `main` (`c42b23c`), CI green | ui | Done | SM-002 |

## Layer 1: minimal end to end (no OCR)

Load an image, mark a rectangle by hand, solid-box cover, export PNG.

| ID | Item | Lane | Status | Depends on |
| --- | --- | --- | --- | --- |
| SM-010 | Input: file, drag and drop, paste. Committed on `feat/image-input` (`0c7e75c`), PR #4 open against `main`, not merged | ui | Review | SM-002, SM-004 |
| SM-011 | Operations list (region + cover), undo/redo. Starts after the SM-021 commit lands so files do not mix | ui | Ready | SM-010 (branch) |
| SM-012 | Solid-box cover written into the pixels | ui | Ready | SM-011 |
| SM-013 | Export PNG/JPG/WebP, no EXIF | ui | Ready | SM-012 |
| SM-014 | e2e, a11y and network test (nothing leaves the browser) | quality | Ready | SM-013 |

## Layer 2: detection

| ID | Item | Lane | Status | Depends on |
| --- | --- | --- | --- | --- |
| SM-020 | OCR in a worker, loaded on demand, outside the initial budget; light model first (D-001, D-002). The model file is served from the app's own domain, no third-party CDN | ui | Idea | Layer 1 |
| SM-021 | Pure rules module: secrets, tokens, keys, Luhn, entropy, `password=` / `senha:`. Built in `src/detect/` (6 files, untracked) and with the Reviewer; not committed yet | ui | In progress | SM-002 |
| SM-022 | User-typed text to hide (words, phrases, regex) | ui | Idea | SM-020 |
| SM-023 | Personal data (e-mail, phone, CPF/CNPJ, IBAN, IP), toggle per category | ui | Idea | SM-021 |
| SM-024 | Review: show boxes, accept, remove, add by hand | ui | Idea | SM-020 |
| SM-025 | Test corpus with fake secrets and accuracy measurement | quality | Idea | SM-020 |

## Layer 3: cover types (can run alongside Layer 2 once SM-011 exists)

| ID | Item | Lane | Status | Depends on |
| --- | --- | --- | --- | --- |
| SM-030 | Solid-box colours; cover per region or for all | ui | Idea | SM-011 |
| SM-031 | Label bar (free label) | ui | Idea | SM-030 |
| SM-032 | Replacement text of the same size | ui | Idea | SM-030 |
| SM-033 | Stripes / hatch | ui | Idea | SM-030 |
| SM-034 | Pixelate and blur with a "not redaction" warning (reuse the Blur My Image effects) | ui | Idea | SM-030 |
| SM-035 | New cover types the maintainer asks for (D-003) | ui | Idea | SM-030 |

## Layer 4: polish and distribution

| ID | Item | Lane | Status | Depends on |
| --- | --- | --- | --- | --- |
| SM-040 | URL input (how it works is open, Q-009); apply SSRF protections if a proxy is chosen | server | Idea | Layer 1 |
| SM-041 | "Review before sharing" notice and tested privacy text | ui + marketing | Idea | SM-024 |
| SM-042 | Light/dark theme, keyboard shortcuts with focus, final JS budget | ui | Idea | Layer 3 |
| SM-043 | Landing, and the link from Blur My Image's "Blur is not redaction" section, only once there is a public URL (D-008) | marketing | Blocked (needs public URL) | SM-003 |
| SM-044 | MCP for rules and text only, never images (D-006) | server | Idea | Layers 1 to 3 working end to end |
| SM-045 | Analytics only on the hosted site, with true text | server + ui | Idea | SM-003 |
| SM-046 | Dockerfile and portable Node entry. Proposed, not approved by the maintainer (Q-011); stays out of v1 until the maintainer says yes | server | Idea | SM-003 |

## Acceptance criteria (Ready and Review items)

Source: README. Each item also meets the Definition of Done (`pnpm check` and `pnpm test` pass, strings in `en` and `pt-BR`, `status.md` entry).

### SM-010 Input (M)
As a user I want to load an image by file picker, drag and drop or paste so that I can start without an account.
- [ ] File picker, drop on the page and `Ctrl/Cmd+V` each load an image into one `ImageBitmap`.
- [ ] Accepts what the browser decodes: PNG, JPEG, WebP, GIF (first frame), AVIF, BMP. A non-image or undecodable file shows a clear error in both locales and leaves the app usable.
- [ ] Image larger than `MAX_TEXTURE_SIZE` shows a warning (README, "How it works").
- [ ] Nothing is uploaded or stored on a server; the original file name is kept for export.
- [ ] URL input is not part of this item (SM-040).
- [ ] Keyboard-operable picker; drop zone has an accessible name.
- [ ] Unit tests for the loader; the loaded image is visible on screen.

### SM-011 Operations list and undo/redo (M)
As a user I want to mark regions and undo mistakes so that I control what is covered.
- [ ] State is the original image plus a list of operations (region + cover), nothing else (README, "How it works").
- [ ] Draw a rectangle by hand; select, move, resize and delete a region.
- [ ] Undo and redo for add, move, resize and delete, with `Ctrl/Cmd+Z` and `Ctrl/Cmd+Shift+Z` plus visible buttons.
- [ ] Regions use image pixel coordinates, independent of zoom or screen size.
- [ ] Pure operations module with unit tests; Playwright path for draw and undo.

### SM-012 Solid-box cover into the pixels (M)
As a user I want a solid box that really removes the original pixels so that the secret is unrecoverable.
- [ ] Default cover is solid box; black, white or a chosen colour, fully opaque.
- [ ] Render overwrites the region pixels on a canvas at original resolution, no layer kept.
- [ ] Test reads pixels back and confirms every pixel in the region equals the cover colour, with no trace of the original.
- [ ] The preview uses the same render as export.

### SM-013 Export (M)
As a user I want to download the result as PNG, JPG or WebP so that I can share it.
- [ ] Export at original resolution as PNG, JPG/JPEG or WebP, named `<name>-redacted.<ext>`.
- [ ] Output has no EXIF or other metadata (test inspects the bytes).
- [ ] JPEG and WebP quality 0.92 by default (D-010); PNG lossless. Adjustable later without scope change.
- [ ] Export is enabled only after the user confirms the marked regions. The confirmation comes from README line 20, "You review and confirm every box before export"; the full review UI is SM-024, here a confirm step on manual marks.
- [ ] Zero regions: export runs without a confirmation step and the notice says nothing was covered (D-012).

### SM-014 e2e, a11y and network test (M)
As the maintainer I want tests that prove the privacy claims so that the README only says what is tested.
- [ ] Playwright runs load, mark, cover, export on a fixture image in CI.
- [ ] Network test: no request carries the image or its bytes, for file, drop and paste (URL loading excluded).
- [ ] axe-core check with no serious or critical violations on the main screen, in `en` and `pt-BR`.
- [ ] Keyboard-only path through load, mark and export.
- [ ] Runs in CI on every push and pull request.

### SM-021 Rules module (M)
As a user I want secrets recognised in OCR text so that they are marked for me.
- [ ] Pure module, no DOM, text in and matches out (offset, length, category, rule id).
- [ ] Rules: known-prefix API keys and tokens, high-entropy strings, `password=` / `senha:` lines, JWTs, private key blocks, connection strings, card numbers checked with Luhn.
- [ ] Rule set informed by gitleaks and detect-secrets patterns; the source of each pattern is noted in the module.
- [ ] Table-driven tests with fake secrets, true positives and look-alike negatives per rule; Luhn and entropy tested on edge cases.
- [ ] Personal-data rules (SM-023) are not part of this item.

## Notes from review (no new scope)

From the reviewer. These are observations to settle in the items named, not new items.

- `size-limit` budgets of 45 kB and 195 kB are provisional, not decided. The final JS budget is set in SM-042; revisit when SM-013 lands.
- `engines.node` is `>=24` while CI runs Node 26. Align them when the Node version is next touched.
- `pnpm audit` in CI can turn `main` red on an upstream advisory. Decide whether it blocks or only warns; no change until then.
- `CONTRIBUTING.md:5` still says "spec stage"; update the wording once SM-010 is on `main`.
