<!-- PR title must follow Conventional Commits, e.g. "fix: keep the cover when the image is resized". It becomes the squash commit and the changelog line. -->

## What and why

<!-- One change per PR. Link the issue ("Closes #123"). New features need an accepted issue first. -->

## Checklist

- [ ] `pnpm check` and `pnpm test` pass
- [ ] `pnpm test:e2e` passes (loading, detection, covers, export, accessibility, network)
- [ ] One change in this PR, linked to an issue
- [ ] Screenshot attached for UI changes. Use a synthetic image with fake secrets, nothing real.
- [ ] Docs updated (README, `docs/`) if behavior, privacy or the supported inputs changed
- [ ] No new requests that carry image data, outside URL loading. No analytics.
- [ ] No `*:Zone.Identifier` files in the commit
