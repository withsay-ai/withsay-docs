# withsay.ai website

- `index.html`: the homepage. One self-contained page built from the December 2026 website and marketing playbook (sections 05 to 15). It opens on a simulated order cancellation (Failed, Pending, Cancelled) and continues with how it works, the local Git lab (`#start`), the framework picker (`#frameworks`), one memory example, the method-only Withsay Bench section (`#bench`), four questions and a short About.
- `previous/index.html`: the site before December 13, 2026, unchanged apart from a banner, `noindex`, a canonical link to `/` and its relative links pointing one folder up. The homepage sends the old deep links `#study`, `#receipt`, `#examples` and `#product` there, so inbound links keep working. `#demo` now lands on the new demo; the previous walkthrough is still at `/docs/demo/`.
- `tutorial/index.html`: the Withsay tutorial, interactive, at `/tutorial/` (see "The tutorial page" below). It is labelled Tutorial, not Learn, so it doesn't read as a pair with Unlearn.
- `share.png`: the 1200 x 630 social preview from the playbook's share image brief.
- `brand.html`: the brand style guide, copied from `docs/source/brand-style-guide.html` with one bug fix (item 12 below).

## The December 2026 homepage

- Copy is the playbook's public copy. Its production notes stayed internal. Two lines are not playbook copy: the closing heading reuses the positioning line "Check the action before you send the confirmation", and the section heading "Before you adopt it." introduces the four questions.
- Bench uses the method-only block. The results block (0 of 80, 10 of 10, 50 of 80) is held until the manifest, case rows, scorecard and reproduction instructions are published beside it.
- `/protected-delivery/` and `/memory-withdrawal/` are not published. Their links go to the existing docs routes, as the playbook says.
- The Git lab follows `docs/site/content/docs/first-receipt.mdx` with a temporary bare remote. It was run against core a22b4a5 on December 13, 2026: CONTRADICTED with exit 2, VERIFIED with exit 0, then `ok · 4 entries · 2 checkpoints` from `withsay verify`.
- No analytics. The page loads Libre Franklin and Sometype Mono from Google Fonts, like the previous site.
- Without JavaScript the demo shows a static three-row comparison in place of the buttons. Theme follows the system; the footer's Auto / Light / Dark control keeps the `withsay-theme` choice from the previous site.

## The tutorial page

- A ladder of playgrounds, one per level of agent: lesson 01 checks a one-prompt summary against its source report; lesson 02 breaks a refund tool in LangChain, OpenAI Agents, Google ADK or Claude Agent SDK tabs; lesson 03 is protected delivery with OpenAI Agents; lesson 04 is a Deep Agents coordinator and billing sub-agent; lesson 05 checks a coding agent's push claim. Unlearn is a featured part after the ladder: why it works at the application level, lesson 06 (a retired price, in a terminal replay) and lesson 07 (Unlearn in eight frameworks, with what each integration supports). Lesson 08 runs both on your machine.
- Every verdict and instruction on the page is the daemon's own. The 32 summaries in lesson 01, the 18 refund traces in lesson 02 and the sub-agent and coordinator traces in lesson 04 were sent to a real `withsay serve` with `Client.witness` on December 13, 2026, in the shape the adapters record. Lesson 03's results are rows of `spec/conformance/clients/protected.json`, with the order id shown as A-17. Lessons 05 to 07 replay recorded command output. Agent replies after a correction are scripted, as in the examples, and labelled "Scripted".
- Not covered, because there is no real example yet: OpenAI Agents handoffs, ADK multi-agent, and autonomous agents other than the coding agent. The MCP proxy is left out of lesson 02 because it sees only its own calls.
- Same tokens, components and motion as the homepage (copied, not shared, because each page stands alone). Progress is kept in this browser only, under `withsay-learn` in `localStorage`. Without JavaScript each lesson shows its full record as a static transcript or table.
- The homepage links it from the header ("Tutorial"), the footer and the local lab section.

## View locally

Open `website/index.html` in a browser, or serve the folder:

    python3 -m http.server -d website

Then open http://localhost:8000/. The previous site's in-browser hash check needs a secure context (`file://` or `localhost`).

The Auto / Light / Dark control in the footer switches the theme and remembers the choice.

## Previous site: changes from the mockup

1. (Superseded by item 23.) The header "Book a claim audit" button is now secondary, not primary. Rule: "One primary button per view". With it primary, Home and Try it each had two.
2. Primary button hover text uses `var(--paper)`, not `#fff`. Rule: five colours only. Bug: `#fff` on dark-theme blue was 2.3:1.
3. The receipt page shows `OK` in mono caps instead of the three ✓ glyphs. Rule: "Icons: none beyond the symbol. A label in mono caps does the work an icon would."
4. The ink band ("Start here") sets its own `--mute` and `--blue` per theme, and the hard-coded `#A3A8AF` was dropped. Rule: Access, 4.5:1 for text and 3:1 for lines. In dark mode the label was 1.9:1, and the focus outline on the band was 1.9:1 in both themes.
5. Band button hover inverts instead of turning yellow. Rules: "Hover inverts" and "Never yellow as a highlight".
6. The hero receipt strike animates `transform: scaleX`, not `width`. Rule: Motion, "Allowed properties: transform, stroke offset and background colour".
7. Reduced motion: section content and the top rule no longer stay 22 px offset until scrolled into view. Rule: "every animation is skipped and the end state appears at once".
8. Added a `button:disabled` style, copied from the guide, so the walkthrough's Back button at step 1 no longer looks active. Bug.
9. Added `.chip[hidden]{display:none}`. Bug: `display:inline-flex` overrode `hidden`, so the claim chips showed at step 1 before any claim had been extracted.
10. (Dropped with the pricing view, item 23.) "Request an audit" now adds its mockup message after "Proposed prices, not checked against the market." Before, it replaced that sentence. Requirement: keep the in-page disclaimers.
11. Copy buttons store their label once. Bug: a double click left the button reading "Copied".
12. Segmented and tab buttons (`.seg`, `.tabs`) invert on hover, in both pages. Bug: their `background:var(--paper)` came after the generic `button:hover` rule, so hovered text was paper on paper (1:1).
13. The header has the guide's Auto / Light / Dark theme control (`.seg`, group label "Theme", `aria-pressed`). Bug: the dark tokens existed but nothing could select them, so a visitor on a light OS never saw dark. The choice is saved in `localStorage` (`withsay-theme`); a one-line script in `<head>` sets `data-theme` on `<html>` before first paint, so there is no flash. Auto removes the attribute and follows the OS.
14. `:root` declares `color-scheme:light`. Bug: with Light chosen on a dark OS, scrollbars and native form controls (textarea, range, checkbox) could render dark; the dark tokens already set `color-scheme:dark`.
15. Terminal `pre` blocks get a `2px solid var(--ink)` border. Rule: terminal blocks are always ink in both themes; on the dark ground (#101214) the ink block (#15171A) had no visible edge. In light the border is the same colour as the block.
16. Added `::selection{background:var(--blue);color:var(--paper)}`. Rule: Access, 4.5:1. The browser default kept light terminal text on a light highlight inside `pre`.
17. The ink band's dashed rule moved from an inline `style="--rule:#3A3D42"` into the band's per-theme variables (`#3A3D42` in light, `#C9CCC4` in dark), like its `--mute` and `--blue`. Rule: no hard-coded colours outside the token set; the band takes the other theme's palette.
18. Positioning, per `docs/design/frameworks.md` §12: the hero lead now says Withsay checks what "coding agents and agent frameworks" say they did, and that it "starts with the transcript's own receipts and ends with the world". The hero footnote names the four supported frameworks.
19. Home has a new section 03, "Two tiers", with the §12 required copy: what tier 0 is, the three things it catches, that VERIFIED at tier 0 is not an observation of the world (a tool that reports success falsely passes), and that UNVERIFIABLE claims are never struck. Later home sections are renumbered 04 to 06. The "Works beside" chips drop OpenTelemetry (out of scope, F17) and add the four frameworks.
20. Examples has a new section D, "In your framework", after "Who runs it, and when?". Seven tabs: Start, Claude Agent SDK, LangChain create_agent · Deep Agents, OpenAI Agents SDK, Google ADK, MCP, Any code, each with the §12 caption. A Python / TypeScript switch (`.seg`) appears on the tabs that have a TypeScript adapter. The tabs reuse `.tabs` but are a real tablist: `role="tab"`, `aria-selected`, roving `tabindex`, Arrow / Home / End keys. Without JavaScript every panel shows. Install lines use repository paths (`pip install ./clients/python`, `npm install ./clients/typescript`) until the clients are published.
21. The hero sample-claim script now binds only `#home .tabs button`. Bug: with a second `.tabs` on the site it would also have bound the framework tabs.
22. Product "What it does not do" gains a "Tier 0 is not the world" row.

23. Open source, no pricing. withsay is Apache-2.0 and free, so the pricing view, its CSS (`.plans`) and script (`#book`, `#bookmsg`), the nav and footer Pricing links, the header "Book a claim audit" button and the home audit band were dropped. Calls to action are now "Get started" and "Read the docs" (both `./docs/`, the docs site built from `docs/site`; point "Get started" at the quick-start page once its URL is fixed) and "Star on GitHub". The nav has a Docs link, the header button is "Star on GitHub" (secondary), and the last home band is an open-source note linking `CONTRIBUTING.md` and the licence. The meta description no longer mentions pricing.
24. Plain language. The home view leads with four everyday stories (a refund call that failed, a rejected push, a booking error, a false claim saved to memory) told as what the agent said, what happened and what withsay did, then five plain steps, the limits, the research figures, and a short "For developers" section with the install line and the three verbs. The hero receipt plays five samples, one of them UNVERIFIABLE. Demo copy that named commands or probes this version does not have was corrected: the "Three teams" terminal no longer shows `withsay watch`, `verify --against git-remote` or `withsay export`, the subagent scenario uses `git.push` instead of a `pg.count` probe, and the claim reader labels `pkg.publish` and `deploy.live` as having no built-in probe.

25. December 2026 review response (`docs/design/review-response.md`, WP18). Home gained section 04 "Evidence levels" and 05 "What a check states", then 10 "Three paths" (each marked scripted, offline), 11 "Status" (a table headed "Next (unreleased)", no version label, each row with its limit) and 12 "Reviewed 12 December 2026"; later sections were renumbered. Everything stated there is read from the merged code and `spec/conformance/scenarios/README.md`, and each statement carries its limit. Where the plan's sentence was wider than the code it was narrowed: the default `on_incomplete="proceed"` goes on and only the returned fields say the check was partial (nothing else says so); `on_incomplete="stop"` raises or holds, nothing waits; `target_mismatch` is the code for a near miss or a declared `id_arg` holding another value, and an unrelated order is simply not a match.
26. The hero receipt no longer shows rows that say what a customer or a guest saw, or "cannot be saved again": the ledger does not record those (`docs/design/lineage.md` draws them as "not recorded"). The rows name the adapter or the connector that acted.
27. The old tagline was reworded to "Struck, left readable" in `index.html`, `brand.html` and the docs index, and the brand vocabulary line no longer lists the house-banned words. Other wording that used them (a heading about forgetting, a line about the next session, a test count, removal wording) was rewritten. The claim-matching patterns in the demo script read `pass(?:ed)`, so the page holds no banned word in its text and still matches an agent that writes it.
28. Open: the "Three paths" row for `examples/approved-plan-python` links an example that another package adds; the link is dead until that package lands. The compatibility table of the documentation package is not linked: the README lists the version labels, taken from the manifests, and no number was changed.
29. No site check is defined for `website/` beyond the Pages workflow, which copies it. The checks run for item 25 to 28 were: every tag balanced, the script parsed by `node --check`, the page loaded in a browser with no console error, and the words of the house list searched for in the page, the README and the docs index.

Snippets follow §7 to §9 of the design. §12 asks that each be copied from a marked region of an `examples/` file; those files did not exist when this was written, so the snippets must be re-checked against `examples/` once it lands.

Noted and not changed, because they are design drift and not rule breaks: the receipt's top edge is solid where the guide shows it dashed, and some sizes and durations are slightly off the type and motion scales. In `brand.html`, mute on paper is stated as 6.6:1 but computes to 6.25:1 (it is 6.65:1 on sheet). It still passes 4.5:1, so the figure was left as it is.
