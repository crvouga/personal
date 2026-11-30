<!-- Baseline: the previous www.chrisvouga.dev homepage (six-section, role-tailored site), captured 2026-11-30 before the one-page rewrite. Replace with `bun run eval --save-baseline`. -->

Chris Vouga — Senior Software Engineer

- Skip to content
  Chris Vouga Résumé
  // senior product engineer

## Chris Vouga

I own product features end to end, from design doc to reliable production, and ship with AI coding agents behind automated tests and human review.
Open to senior product engineering roles
Phoenix, AZ · open to remote · US citizen · no sponsorship needed · UTC−7 (Arizona, no daylight saving)
crvouga@gmail.com · www.chrisvouga.dev
Email
(https://github.com/crvouga) (https://www.linkedin.com/in/chris-vouga)
01

## Shipped and owned

## Geviti (https://www.gogeviti.com/) Jan 2026 – Present

Senior Software Engineer

- Built the path from a member's lab results to their personalized protocol (https://www.gogeviti.com/): metrics they track over time, tied to the therapies their care team prescribes.
- Shipped member-facing features on web and mobile for the Geviti member app (https://app.gogeviti.com/): lab results, personalized protocols, prescriptions, and care-team coordination.
  Images

## One Origin (https://oneorigin.us/) 2022 – 2025

Senior Software Engineer

- Designed and built the learning-management-system integration for Orchard (https://asuorchard.asu.edu/), ASU's assignment platform: single sign-on and grade sync, including recovery when a grade fails to post.
- Technical lead on Triangulator (https://www.youtube.com/watch?v=yQCrMBHQrDM), which automates university transfer-credit evaluation: staff approve, adjust, or reject ranked suggestions instead of reviewing each course by hand.
- Rebuilt payment processing for Study Hall (https://gostudyhall.com/), the learning platform ASU runs with Crash Course, cutting failed payments and making the flow safe to change.
- Built the interactive schedule and news features of Sun Devils (https://sundevils.com/), ASU's athletics site.
- Reworked the backend of ASU Earned Admissions (https://ea.asu.edu/), where learners earn credit toward admission, and built its enrollment data sync and program opt-in flow.
- Four quarterly recognition awards: 2024 Q1, 2024 Q2, 2024 Q3–Q4 (one award for both quarters), and 2025 Q1
  Images

## Freelancing 2020 – 2022

Software Engineer

- Delivered custom websites and web applications for small businesses, from scoping through launch and handoff.
- Owned the client relationship alongside the code: requirements, timelines, and post-launch support.
  02

## How I ship with AI coding agents

Specify first. Verify everything.

## Own the outcome.

A daily read-only report compares the live platform with what the repository declares, and no plan can destroy a live database or bucket.
14 health-check groups; 48 resources guarded against deletion.

- Health checks (https://github.com/crvouga/personal/tree/main/packages/infra/lib/health)
- The daily health report, which turns red when the platform drifts (https://github.com/crvouga/personal/blob/main/.github/workflows/maintenance.yml)

## Start from the spec.

A change starts as written acceptance criteria, so a teammate or an AI coding agent works to a contract rather than a guess.

- Acceptance spec for the shared sign-in service (https://github.com/crvouga/personal/blob/main/packages/auth-relay/acceptance.md)
- The pull-request checklist every agent runs (https://github.com/crvouga/personal/blob/main/.agents/commands/pr-ready.md)

## Make verification automatic.

Requirements become checks that run on every change. This site’s résumé fails the build if it spills onto a second page; its share card fails if text is clipped.
6,834 tests across three public repositories.

- Résumé one-page tests (https://github.com/crvouga/personal/blob/main/packages/portfolio/src/resume/pdf.test.ts)
- Share-card overflow tests (https://github.com/crvouga/personal/blob/main/packages/portfolio/src/social/card.test.ts)
- Structural size limits on all code (https://github.com/crvouga/personal/blob/main/packages/eslint-rules/size-limits.cjs)

## Let the pipeline decide.

Nothing merges without passing continuous integration, whoever or whatever wrote it. AI coding agents draft; the pipeline is the gate.
7 CI jobs behind 1 required checks on every pull request.

- The CI workflow (https://github.com/crvouga/personal/blob/main/.github/workflows/ci.yml)
- Required checks, declared as code (https://github.com/crvouga/personal/blob/main/packages/infra/tofu/foundation/repository.tf)
- Policy tests that hold agents to the rules (https://github.com/crvouga/personal/blob/main/scripts/iac-policy.test.ts)
  AGENTS.md — the contract every AI coding agent in my repositories works under (https://github.com/crvouga/personal/blob/main/AGENTS.md)

## A change, end to end An agent’s change failed a CI test; the fix added tests; it merged green.

An agent co-authored a change that taught the CI infrastructure step to create the sign-in service’s database schemas before migrating them. (pull request #97 (https://github.com/crvouga/personal/pull/97)) CI rejected it: the test that a schema bootstrap may only create empty schemas failed. (the failing run (https://github.com/crvouga/personal/actions/runs/39335470324)) The follow-up commit restructured the bootstrap so it could be tested, and added the tests that prove it. (fix commit 63c3757 (https://github.com/crvouga/personal/commit/63c3757bba19f541e2b48a20bc9cd482e7361f18)) It merged only once every required check was green.

## When it failed An agent broke a rule CI enforces, and a skipped check let it merge.

An agent co-authored change added direct cloud-provider calls to a deploy workflow, which breaks this repository’s rule that only declared infrastructure code may touch the cloud. (pull request #100 (https://github.com/crvouga/personal/pull/100)) The policy test that forbids it already existed, but a path filter skipped the check for that pull request, so it merged. The check on the next, unrelated pull request caught it (pull request #101 (https://github.com/crvouga/personal/pull/101)) and a fix removed the calls. (fix commit acc261f (https://github.com/crvouga/personal/commit/acc261f410800c6ab04f54b499e7eee377a83fe6)) What changed: the check no longer waits on a path filter; it runs on every pull request, whatever it touches. (the removed condition (https://github.com/crvouga/personal/commit/6522c40fc5610ad93215c68d320ecc331d7ebfd6#diff-b803fcb7f17ed9235f1e5cb1fcd2f5d3b2838429d4368ae4c57ce4436577f03fL402))
Tools. Day to day: Claude Code and Cursor, the co-authors named in this repository’s commit history. (231 and 78 co-author trailers.) One canonical command set is synced to every harness the repository supports. (https://github.com/crvouga/personal/blob/main/scripts/agent-commands.ts) (6 harnesses: Claude Code, Cursor, OpenCode, Windsurf, GitHub Copilot, Codex / Agent Skills.)
03

## Selected projects

## gamezilla.app

A local-first multiplayer game platform for phones: a live space keeps working offline, then catches up on its own when the connection returns.
The specs, not the code, define the product: a rewrite that passes them is the same app.
TypeScript React Postgres SQLite Tailwind WebSockets +1
Case study Live (https://www.gamezilla.app/) Images Source private

## Workspace platform

The monorepo and self-hosted platform behind this site and my side projects, where declared code is the only way to change infrastructure.
An AI coding agent cannot change production except through a pull request that passes every required check, and a daily drift report proves it.
TypeScript OpenTofu GitHub Actions Postgres Docker Cloudflare +6
Case study Code (https://github.com/crvouga/personal) Images

## Mockingbird

Realistic stand-ins for third-party services, so software can be tested end to end without calling the real thing.
Randomized walks check every emulator against the vendor’s own contract, so a passing test means something.
TypeScript SQLite Node.js Bun
Case study Live (https://mockingbird.chrisvouga.dev/)Code (https://github.com/crvouga/mockingbird) Images

## Image service (https://imageservice.chrisvouga.dev)

A self-hosted service that resizes and optimizes images on demand, with no configuration required.
Go
Live (https://imageservice.chrisvouga.dev)Code (https://github.com/crvouga/image-service) Images
Hand-written
Browse all 16 projects →
04

## Reliability, verified

These figures come from GitHub, computed by a script rather than typed by me. They count what the pipeline checked and stopped, not how much I committed.

- 45 pull requests failed CI, were fixed, then merged 15% of 301 merged; none merged until every required check passed
- 6,834 tests in three public repositories workspace, Mockingbird and headless-combobox
- 128 pull requests co-written with AI coding agents of the 301, through the same gates
- 7 CI jobs gate every merge behind 1 required checks: Check
  Merged pull requests in crvouga/personal (https://github.com/crvouga/personal), from its first merged pull request, 2026-09-17 → 2026-11-29 · 75 automated snapshot pull requests excluded · computed 2026-11-29 by this script (https://github.com/crvouga/personal/blob/main/packages/portfolio/scripts/refresh-verification.ts)

## Contribution calendar Raw volume, for context: every contribution GitHub attributes to me, private repositories included. It shows activity, not quality.

33,558 contributions Last 12 months · 2025-11-30 → 2026-11-30
Last 12 months: 33,558 contributions across 355 active days.
355 active days · longest streak 79 days · busiest day 1,587
Less More
Busiest day 2026-10-15: 1,587 contributions, against a typical active day of 38. 0% of the last twelve months' contributions are in private repositories, which GitHub counts but does not show.
Live data from the GitHub API at build time · 2026-11-30 · verify on GitHub (https://github.com/crvouga)
05

## About

I'm based in Phoenix, AZ. My work has been in education and health software: university platforms for transfer credit, admissions and coursework, and tools that help people act on their lab results. In both, being wrong is expensive and quiet, which is why I build the checks first.
A degree in mathematics and statistics keeps me honest on the data-heavy parts. Away from the keyboard I play drums in a band (https://www.instagram.com/tripolartheband/).
Education Bachelor of Science in Mathematics & Statistics · Arizona State University (https://www.asu.edu/) · 2015–2020

## Toolbox

AI-assisted engineering Claude Code · Cursor · spec-driven development · CI-gated agent workflows · property-based testing
Languages TypeScript · Python · JavaScript · Go · PHP · Rust
Infra & CI AWS · OpenTofu · GitHub Actions · Docker · Cloudflare · NixOS · OpenBao · Playwright · Railway · S3
Frontend React · Nuxt · React Native · Tailwind · Vue · Astro
Data Postgres · SQLite · MySQL · DynamoDB · Neo4j
Backend Express · Flask · GraphQL · Node.js · Bun · Graphene · WebSockets Also shipped with (9)
CSS · HTML · Bootstrap · Material UI · React Query · tRPC · Zod · Supabase · Heroku
06

## Contact

Email me.
The address below goes straight to my inbox. There is no contact form and no recruiter screen in between.
Open to senior product engineering roles · Phoenix, AZ · open to remote · US citizen · no sponsorship needed · UTC−7 (Arizona, no daylight saving) crvouga@gmail.com
Copy GitHub (https://github.com/crvouga)LinkedIn (https://www.linkedin.com/in/chris-vouga)
© 2026 Chris Vouga · static site · no cookies, no client-side tracking · last built 2026-11-30 Email crvouga@gmail.com
