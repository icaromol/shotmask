# Backlog

Single source of truth for work items. Layers set the **build order, not scope**: everything in the README enters v1. Statuses: `Idea`, `Ready`, `In progress`, `Review` (committed on a branch), `Done` (merged to `main`), `Blocked`. Decisions in [decisions.md](decisions.md), state in [status.md](status.md).

Last synced: 2026-11-28.

## Layer 0: repo and foundation

| ID | Item | Lane | Status | Depends on |
| --- | --- | --- | --- | --- |
| SM-001 | Repo (done) and LICENSE (done); CONTRIBUTING, CODE_OF_CONDUCT, SECURITY, issue and PR templates, Conventional Commits check, release-please, Dependabot (the open source files are being written); ruleset on `main` (waits on the maintainer's yes) | git + quality | In progress | |
| SM-002 | Skeleton: Vite + Vue + TS strict + Biome + pnpm (clean frozen install) + `size-limit` + CI | quality | Ready | SM-001 |
| SM-003 | Vercel project in the Blur My Image team: Git integration, Ignored Build Step, fork protection, headers and CSP. No domain purchase. Project `shotmask` exists (`shotmask.vercel.app`, Git integration on `main`, Ignored Build Step `test ! -f package.json`, fork protection on, no domain). Remaining: headers and CSP | server | In progress (project done; headers and CSP wait on SM-002) | SM-002 |
| SM-004 | i18n en and pt-BR from the start | ui | Ready | SM-002 |

## Layer 1: minimal end to end (no OCR)

Load an image, mark a rectangle by hand, solid-box cover, export PNG.

| ID | Item | Lane | Status | Depends on |
| --- | --- | --- | --- | --- |
| SM-010 | Input: file, drag and drop, paste | ui | Idea | SM-002 |
| SM-011 | Operations list (region + cover), undo/redo | ui | Idea | SM-010 |
| SM-012 | Solid-box cover written into the pixels | ui | Idea | SM-011 |
| SM-013 | Export PNG/JPG/WebP, no EXIF | ui | Idea | SM-012 |
| SM-014 | e2e, a11y and network test (nothing leaves the browser) | quality | Idea | SM-013 |

## Layer 2: detection

| ID | Item | Lane | Status | Depends on |
| --- | --- | --- | --- | --- |
| SM-020 | OCR in a worker, loaded on demand, outside the initial budget; light model first (D-001, D-002). The model file is served from the app's own domain, no third-party CDN | ui | Idea | Layer 1 |
| SM-021 | Pure rules module: secrets, tokens, keys, Luhn, entropy, `password=` / `senha:` | ui | Idea | SM-002 |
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
