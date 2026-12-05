# Content questions for Chris

The portfolio never states a fact that is not derivable from a repository or already written by Chris. Where a fact is missing, the registry field is **optional and unrendered** instead of padded with a guess, and the question lands here. Answer a line, put the answer in the named registry field, and the site, résumé, `/resume.json`, `/llms.txt` and JSON-LD all pick it up on the next build.

`{{NEEDS_INPUT: …}}` is the marker for a fact that must be filled before deploy. `src/content/needs-input.test.ts` fails the build while one remains in `src/content/**` or `dist/`. Use it only when a draft must not ship half-finished; an optional field that stays unset is the normal state for an unanswered question.

Status key: **open**, **derived** (answered from repository evidence; confirm), **answered**.

## Geviti (Jan 2026 – present) — `src/knowledge/jobs.ts`

1. **open** — Member count, or order of magnitude, that the features you shipped serve. → `WORK[0].highlights`
2. **open** — Three things shipped since joining, each with a measurable effect (adoption, latency, error rate, support tickets, time saved). → `WORK[0].highlights`. Until then the bullets name what shipped and link the member app; none claims a number.
3. **open** — Team size, and who you coordinate with (clinical, product, mobile). → `WORK[0].highlights` or `WORK[0].scope`
4. **open** — Anything you own end to end (a service, a pipeline, the mobile app). → `WORK[0].highlights`
5. **derived** — Start month. The role was added to this portfolio on 2026-01-02 (`git show 5b7b5ad0`), so `start: { year: 2026, month: 1 }`. Confirm.

## One Origin (2022 – 2025) — `src/knowledge/jobs.ts`

6. **partly answered (2026-11-30)** — Triangulator: Chris chose the tech stack, approved design docs, set practices (CI/CD, feature flags) and took part in every technical design discussion (now in `jobs.ts`). Still open: institutions using it, evaluations processed, staff hours or days saved, acceptance rate of ranked suggestions, team size you led, decisions you owned. → `WORK[1].highlights` and the Triangulator case study (`src/content/case-studies/`). The homepage flagship trio uses Triangulator only once its case study exists (every homepage project needs code or a case study).
7. **open** — Orchard LMS integration: courses or students, grade-sync volume, failure-path incident count.
8. **open** — ASU Earned Admissions: learner volume, sync volume, what the opt-in flow changed.
9. **partly answered (2026-12-04)** — Chris reported that about 5% of Study Hall payments had issues before the rebuild and that the rate went to zero afterward. The 5% includes issues other than outright failures. Still open: measurement period, transaction volume, and which decisions and safeguards made the flow safe to change.
10. **open** — Sun Devils: traffic or usage numbers.
11. **open** — Award citation text for each quarterly recognition (the certificates are images only). → `WORK[1].awards`
12. **open** — Exact start and end months for One Origin and Freelancing. → `start.month` / `end.month`. Year-only ranges render as years; nothing is smoothed.

## Gap and current status — `src/knowledge/jobs.ts`, `src/knowledge/identity.ts`

13. **open** — Between leaving One Origin and starting Geviti (one honest line, e.g. "built Mockingbird full-time"). → `WORK_GAP_NOTE`. Not rendered until set; the months stay visible either way.
14. **answered (2026-10-26)** — "Open to conversations about staff roles": selective interest while employed. → `HERO.availability`

## Logistics — `src/knowledge/identity.ts` (`LOGISTICS`)

15. **answered (2026-10-26)** — US citizen, no sponsorship needed. → `LOGISTICS.authorization`
16. **derived** — Time zone: Phoenix does not observe daylight saving, so the site shows `UTC−7 (Arizona)`. Confirm, and add any cities you would relocate to. → `LOGISTICS.timeZone`
17. **open** — Remote/hybrid preference beyond "open to remote". → `LOCATION_PREFERENCE`
18. **answered (2026-10-26)** — Left off by choice; no start line renders. → `LOGISTICS.start` stays unset
19. **open** — Typical reply time. → `LOGISTICS.replyTime`
20. **open** — Team, stage and domain you want next (one line). → `CONTACT_COPY.lookingFor`
21. **open** — Scheduling link, if any. → `CONTENT.SCHEDULING_URL`
22. **open** — Will you set up `chris@chrisvouga.dev` forwarding? If yes, change `CONTENT.EMAIL_ADDRESS`; every surface derives from it.

## Proof — `src/content/agentic.ts`, `src/content/proof.ts`

23. **derived** — The Sep–Oct 2026 spike and the 2026-10-15 peak (1,587). GitHub's `restrictedContributionsCount` puts 82% of the trailing twelve months' contributions (84% of Sep–Oct) in private repositories, mostly employer work. The proof section states the twelve-month share, derived at build time; add the reason in your own words if you want one. → `PROOF_ANOMALY_NOTE`
24. **answered (2026-11-30)** — gamezilla's source is now public (`crvouga/gamezilla`, source-available licence, not open source); `src/knowledge/projects.ts` links it. Its measured specs (406 feature files, 2,880 scenarios at `04b586c`) are in `src/knowledge/measured/evidence.ts`.
    24a. **open — time-sensitive** — gamezilla's own CI is red as of 2026-10-26 (Verify PR, Deploy, Health and Verify Nightly all failing). The case study claims nothing about its CI, but it argues that a green pull request is releasable; get it green before pointing a reviewer at it.
25. **derived** — Agent tools: Claude Code and Cursor are the co-authors in this repository's commit trailers; `scripts/agent-commands.ts` syncs the same commands to Codex, OpenCode and Windsurf. The tooling line says exactly that. Correct it if you use something else daily.
26. **derived — please verify** — A time the method failed: PR #100 (agent co-authored) added direct Railway API calls to a deploy workflow, against the OpenTofu-only rule. A path filter skipped the `check` job, so the policy test that forbids it did not run, and it merged. The next PR's check caught it and `acc261f4` removed the calls; PR #120 later removed the path filter. `AGENTIC_CANDOR` tells this story. Confirm it, or replace it with the incident you would rather tell.
27. **open** — Two or three people who would give a one-line quote (name, title, public link). → `src/content/testimonials.ts`. The block does not render until two are filled.
28. **open** — External open-source contributions, talks, podcasts or community work. → `COMMUNITY` in `src/content/testimonials.ts`. Omitted while empty.
    29b. **open — time-sensitive** — Mockingbird PR #559 ("patch vulnerable dependencies", by outside contributor `crsiebler`, opened 2026-10-22) has no response. A security PR left unanswered on a flagship is the first thing a reviewer of the repository sees; review it, then merge or close it with a reply.

## Résumé — `src/resume/`

29. **answered (default off)** — Phone number on the public PDF. It is now behind `RESUME_INCLUDE_PHONE=1`; the public build omits it. Build the full copy for a direct application with `RESUME_INCLUDE_PHONE=1 bun run build`.
30. **open** — Certifications or security clearances.

## Writing — `src/content/writing/`

31. **open** — Three drafts are written from repository artifacts and marked `draft: true`; each lists the claims to check under `verify:` and carries `[[VERIFY: …]]` markers in its body. Publishing one means: fix every marker, delete the `verify:` entries you have checked, and set `draft: false`. A test refuses to publish a post that still has a marker. The Writing nav link and RSS appear with the first published post.

## GitHub profile and repositories (you apply these; nothing here mutates GitHub)

32. **open** — Create `crvouga/crvouga` and commit `generated/github-profile-README.md` as its `README.md` (`bun run gen:profile-readme` regenerates it).
33. **open** — Bio: the hero line plus your availability line.
34. **open** — Six pins, in order: `mockingbird`, `workspace`, `llm-server`, `violets-garden`, `moviefinder.app-rust`, `imageresizerservice.com` (swap any for your pick). gamezilla is private, so it cannot be pinned; headless-combobox stays listed on the site but is not featured or pinned. `crvouga/crvouga` currently redirects to the archived `crvouga/portfolio`; rename or recreate it so the profile README shows.
35. **open** — Repository hygiene (`bun run refresh-verification` reports the state): **no pinned repository has a LICENSE file** (GitHub reports `license: null` for mockingbird, headless-combobox and workspace; Mockingbird's README says MIT and headless-combobox's package.json says ISC), and none has a `SECURITY.md`. Add both. headless-combobox, llm-server and violets-garden have no CI badge; llm-server, workspace and violets-garden have no screenshot in the README. violets-garden's solvability test does not run in its CI.
36. **open** — Mockingbird's scheduled Junction sandbox check (`verify.yml`) has failed daily since 2026-10-06 with HTTP 402 from the sandbox. Every service's parity tier is `cold`, so the weekly live-parity run tests nothing. Restore the sandbox account, or mark the job as paused, before the case study's claims are read against the Actions tab.
37. **open** — Archive dead public repositories so the profile is a curated set.

## Other repositories

39. **open** — Any repository whose `AGENTS.md` / `CLAUDE.md` links `https://www.chrisvouga.dev/llms.txt` for the shared-infrastructure guide should link `https://www.chrisvouga.dev/llms-infra.txt` instead. The old URL now serves candidate information, with a pointer to the infra guide, so agents still find it in one hop.

## LinkedIn

38. **open** — Mirror `CONSISTENCY_CHECKLIST.md` verbatim: headline, About, Experience titles and month dates, Featured = the case studies, Open-to-work settings.

## Raised by the round-4 audit

40. **open** — The "Recognized by Cursor" badge was removed: its only public evidence is your own Short (tagged #vibecoding), which cannot be cited as Cursor's statement. If Cursor posted about it, send the link and it comes back with that receipt.
41. **open** — Retitle the Triangulator YouTube video (currently "triangulator e2e tests complete low quality"); it is the link on the One Origin bullet.
42. **open** — Retitle the open portfolio PR before merging (e.g. "feat(portfolio): case studies, verification metrics, résumé generator"); the current title stays in `main`'s history.

## Raised by the market landscape — `src/knowledge/`, `src/roles/by-id/`

`bun run roles:status` lists what job postings ask for that the knowledge base cannot back. Each answer below becomes a fact (or a capability with its evidence) and is ranked into every presentation automatically.

43. **open** — Availability lines were written per role and only the first is yours. Confirm or correct each in `src/roles/by-id/<id>.ts`: default "Open to senior and staff roles" (was "Open to conversations about staff roles", which the staff presentation keeps); startup "Open to founding and early-stage engineering roles"; corporate "Open to senior software engineering roles"; contractor "Available for contract and consulting engagements". The contract line in particular states an availability you have not confirmed.
44. **open** — Delivery process. Agile/Scrum is named by about half of corporate and contract postings and no fact mentions how your teams worked (sprints, ceremonies, ticketing, release cadence). One sentence per role. → an achievement tagged `process` in `src/knowledge/jobs.ts`, and a `CAPABILITIES` entry for `agile`.
45. **open** — Shipping speed. Startup postings over-index on it and nothing in the knowledge base is tagged `speed`. A measured example (idea to production in N days, release frequency) → an achievement or project fact tagged `speed`. The startup voice says "ship fast"; a number would make it evidence.
46. **open** — Most-requested technologies with no evidence here: Kubernetes, Java, Azure, GCP, microservices, Kafka. For any you have used in production, say where → `topics` on that role or project (new keys go in `src/content/topic.ts`). Leave the rest unclaimed: they are honest gaps, and the corporate presentation's fit score reflects them.
47. **open** — Level. Staff postings at software companies ask for a median of eight years; the roles here span about six. The default presentation targets senior roles for that reason. Say so if you would rather the default lead with staff.
48. **open** — Security clearance or public-trust eligibility (see 30): government-contractor postings that require one are excluded from the landscape entirely.
49. **open** — One Origin as client work: the contractor presentation describes "client platforms in higher education and health, from scoping through launch and handoff". Confirm that wording fits how One Origin engaged ASU.
50. **open** — The availability lines changed with the research rewrite (2026-11-09): default "Open to senior product engineering roles"; startup "Open to founding and early-stage product engineering roles"; contractor "Available for contract and consulting engagements, remote"; new AI role "Open to AI product engineering roles". Confirm each, as in 43.

## Raised by the market research — `src/market/research/`, rendered at `/gaps/`

Each role now has a cited market research of what its readers scan for. `/gaps/` (unlisted) grades every criterion against the knowledge base; these are the facts that would move the most criteria from partial or missing to proven. Answer in your own words; nothing here is assumed.

51. **open — highest payoff** — Numbers on work bullets. Every role's market research puts a measured result first, and none of the work achievements carries one (see 1–10). Even one per role (members served, payments processed, hours saved, latency, error rate before → after) changes how every presentation reads.
52. **open** — Did Triangulator rank course matches with an ML model, embeddings or an LLM? If yes, it is professional evidence for the `ai-products` theme, the AI product role's weakest point (its readiness on `/gaps/` is the lowest).
53. **open** — Any model-backed feature shipped at Geviti or One Origin (summaries, extraction, classification, chat, search). Same reason as 52; say what it did and how quality was checked.
54. **open** — The LLM proxy records usage for cost and health visibility. Publishable figures (requests routed, providers, cost per request, p95 latency, fallbacks taken) would turn it into the evals and cost evidence the AI research rates decisive. An eval write-up for any model feature is the single strongest artifact for that role.
55. **open** — Mentoring and technical direction as tech lead: who you mentored or onboarded, which decisions you set that the team adopted, any design doc or ADR you can link. The staff and senior research both weight this heavily.
56. **open** — Two or three references or one-line endorsements (see 27). The contractor and staff research list them as must-haves.
57. **open** — Engagement terms for contract work: W2, 1099 or corp-to-corp; rate band or "on request"; earliest start. The contractor research scores this as a screening item and it is the only criterion graded missing outright.
58. **open** — Certifications: the contractor research notes the AWS Solutions Architect certification as a common screen. Worth it only if you plan to pursue contract work; the market findings rate certifications below hands-on evidence for senior roles.

## Raised by the candidate panel (2026-11-30) — `eval/`

48. **answered from public evidence** — gamezilla offline conflict resolution: edits queue on the device and replay on the server's confirmed order, so a later edit or deletion by someone else is never overwritten by an earlier save's confirmation (`specs/sync-engine/note-conflicts.feature`; the gamezilla case study in `src/knowledge/case-studies/`).
49. **answered from public evidence** — Outside use: headless-combobox has 46 GitHub stars and 265 npm downloads in the last month (2026-11-30); Mockingbird has 5 stars. → `src/knowledge/measured/evidence.ts`
50. **partly answered (2026-12-04)** — Study Hall: the before and after rates for payment issues are recorded in 9. Measurement period, transaction volume, and safeguards remain open. (Asked by 4 of 12 verdicts.)
51. **open** — Triangulator: decisions you owned as tech lead, team size, staff time saved or suggestion acceptance rate, and how suggestions were generated and ranked. (Same as 6.)
52. **open** — Geviti: something you shipped alone from design to production, and how often you ship. (Same as 2 and 4.)
53. **open** — Orchard grade-sync recovery: retries, idempotency, reconciliation. (Extends 7.)
54. **open** — A One Origin reference who can speak to your scope and the recognition awards. (Extends 11 and 27.)
