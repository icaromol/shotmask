# Security policy

**Status:** the project is at the spec stage and the app is not built yet. The scope below describes what v1 will be; until it ships, reports about the specification or the repository setup are welcome too.

## Reporting a vulnerability

Report privately through GitHub: [Report a vulnerability](https://github.com/icaromol/shotmask/security/advisories/new). Do not open a public issue, pull request or discussion for it.

Include what you found, the steps or a proof of concept, and what an attacker gains.

This is a single-maintainer project. Targets, counted from the day you report:

| Step | Target |
| --- | --- |
| Acknowledge your report | 7 days |
| Confirm and triage (severity, whether it is in scope) | 14 days |
| Fix a high-severity issue | 30 days |
| Fix a medium or low-severity issue | 90 days |

The maintainer will keep you updated in the advisory, publish it once a fix is released, and credit you if you want to be named. There is no bug bounty.

## Supported versions

Only the production deployment and the `main` branch. The project is below 1.0.0, so fixes ship in the next release and older tags are not patched.

## In scope

- **Cross-site scripting** and any other way to run attacker-controlled script in the app, including through an image, a URL or the clipboard.
- **Content Security Policy and security header bypasses** on the app's pages.
- **Violations of the privacy promise in the [README](README.md#privacy):** an image, its URL, its text or its metadata leaving the browser when it should not, tracking, EXIF data surviving an export, or a cover that leaves the original pixels recoverable in the exported file.
- **Supply chain:** a compromised or malicious dependency, workflow or build step that reaches the shipped bundle, including the OCR model or its loading.

## Out of scope

- **Detection is not a guarantee.** OCR makes mistakes, and a secret the app did not mark is a detection bug, to be reported in a public issue with a fake secret. The README says so, and the app will ask you to review every box before export.
- **Pixelate and blur covers are not redaction.** Blurred or pixelated text can sometimes be recovered. The app will warn about it and will never make it the default.
