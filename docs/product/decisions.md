# Decisions

Newest first. Each decision says what was decided, why, who decided and what it affects. Product scope decisions are the maintainer's. "Direct from the maintainer" means they answered directly; "default in force" means they did not answer and the stated default applies. No default cuts scope.

## Open questions

Each carries a recommendation and a default in force.

### Q-009 — How does URL loading work?

Default in force: the item stays in scope (SM-040); the mode is decided when the layer starts.
Options: direct fetch with CORS only, or a stateless proxy as in Blur My Image (SSRF checks per redirect, size and time caps).
Recommendation: direct fetch first; add a proxy only if the maintainer wants it, since a proxy is the one place an image could touch a server.

### Q-011 — Does a Dockerfile and Node entry belong in v1?

Not approved: it was proposed, not requested by the maintainer (SM-046 is an `Idea`).
Default in force: it stays out until the maintainer says yes.
Recommendation: leave it out of v1; the web app is the product, and a portable image can come later if people ask.

## Decided

### D-012 — Export with zero regions needs no confirmation
Direct from the maintainer, 2026-11-29. With zero regions the export runs without a confirmation step; the notice says nothing was covered. There is nothing to confirm when there are no boxes. Affects SM-013.

### D-011 — Manual language switch saved in `localStorage`
Default chosen, 2026-11-29 (the maintainer can change it): when the user switches language by hand, the choice is saved in `localStorage` and restored on the next visit. The Reviewer noted this in SM-004; it is not new scope. Affects SM-004.

### D-010 — JPEG and WebP quality 0.92
Default chosen, 2026-11-29 (the maintainer can change it): JPEG and WebP export at quality 0.92; PNG stays lossless. The Reviewer noted this in SM-013; it is not new scope. Affects SM-013.

### D-009 — Agent files live in the repository
Decided by the maintainer, 2026-11-28. The agent configuration files (instructions and skills for coding agents) are committed to this repository, as in Blur My Image. They are added in a separate task from the product docs.

### D-008 — Link from Blur My Image waits for a public URL
Direct from the maintainer, 2026-11-28. The "Blur is not redaction" section of Blur My Image links to shotmask only when shotmask has a public URL. Affects SM-043.

### D-007 — Repo, Vercel and domain
Direct from the maintainer, 2026-11-28. The repo came after the name. The Vercel project goes in the same team as Blur My Image with the same rules. No domain is bought without the maintainer. Affects SM-003.

### D-006 — MCP is in the plan, as a layer after the web app
Direct from the maintainer, 2026-11-28. MCP: yes, built after the web app works end to end. It only exposes text and rules logic, never an image. It stays in the plan; it is not a cut. Affects SM-044.

### D-005 — Browser only, no server
Direct from the maintainer, 2026-11-28. Detection and cover run only in the browser. No server for OCR.

### D-004 — Name, repo and license
Direct from the maintainer, 2026-11-28. Name: **shotmask**. Repo `icaromol/shotmask`, public, **MIT**.

### D-003 — Cover types
Default in force, 2026-11-28 (no answer from the maintainer): all five covers of the spec (solid box, label bar, replacement text, stripes/hatch, pixelate/blur with warning). New types become new items (SM-035).

### D-002 — OCR languages
Default in force, 2026-11-28 (no answer from the maintainer): English and Portuguese in the first version. More languages are new items, not a cut.

### D-001 — OCR size and loading
Direct from the maintainer, 2026-11-28. OCR on demand, light model first, then measure accuracy. Affects SM-020, SM-025 and the JS budget.
