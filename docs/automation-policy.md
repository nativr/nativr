# Repository automation and human-authored history

GitHub Actions is disabled for this repository. The workflow definitions are retained so that
a maintainer can restore them deliberately. CI, browser tests, differential conformance, CodeQL,
release previews, and publishing via Actions are paused. Run the applicable checks locally
using the commands in AGENTS.md and the README.

Dependabot version-update scheduling, security-update pull requests, and vulnerability alerts
are disabled. Review dependency advisories and proposed updates manually while automation is
paused. Apply accepted changes locally and run the relevant checks.

## Changes to main

Main requires a pull request, including for administrators. While Actions is paused, run
`pnpm authors:check` locally before merging. Approved identities are listed in
`.github/human-authors.json`. Changes to that list require review by an approved contributor.
Commit authors and attribution trailers must use approved human identities. The checker retains
narrow exceptions for already-published historical commits.

Create version and dependency-update commits locally under a verified human identity and submit
them through a pull request. Automated publishing is paused. Resume automation and its required
authorship status check only by an explicit maintainer decision.
