# ebook-factory

Project root for the Claude Code Ebook Automation Blueprint. Contains rules, build scripts, and the scaffold for every new book.

---

## Project Directory Layout

```
ebook-factory/

 CLAUDE.md          # This file — writing rules, build commands & QA gates
 STARRED_REPOS.md   # Index of starred GitHub repos; each mapped to a pipeline stage
 .claude/skills/
 repos/             # Approved open-source tools (Firecrawl, Crawl4AI, Pandoc, etc.)
 books/
   <book-slug>/
     metadata.yaml   # Pandoc/Typst metadata & accessibility tags
     outline.md      # Chapter outline with Hook/Concept/Example/Takeaway per chapter
     research/       # Firecrawl / Crawl4AI output: clean Markdown sources
     chapters/       # chapter-01.md, chapter-02.md, ... (one chapter per file)
     assets/         # SVGs, raw images, audio, etc. (keep compressed ≤2 MB total)
     dist/
       book.epub     # Pandoc EPUB3 output
       book.pdf      # Typst / WeasyPrint output
       epubcheck.json # Validation report from epubcheck --json
 scripts/
   build-book.ps1   # Windows PowerShell build script (takes <book-slug>)
```

### Strict Chapter-by-Chapter Drafting Rules

- **Never** draft the entire book in a single prompt. Draft **one chapter per pass**, always grounded in `research/*.md` and the chapter's section of `outline.md`.
- Each chapter file in `chapters/` must map 1:1 to `outline.md` entries.
- After drafting a chapter, run the 3-pass editing loop before moving to the next.
- Keep voice consistent: **clear, practical, technically informed** — avoid AI cliches, filler transitions, and generic filler.

### Three-Pass Editing Workflow

#### Pass 1 — Concrete Content
- Ensure every chapter contains:
  - Concrete actionable steps (numbered procedures)
  - Worked examples with runnable code/templates
  - Clear “how-to” instructions the reader can execute
- Flag any missing commands, URLs, or figure references for verification.

#### Pass 2 — Strip AI Clichés
- Remove AI-typical phrasing: "In conclusion," "It's worth noting," "As we discussed," etc.
- Strip repetitive transition words and filler sentences that add no information.
- Tighten prose so it reads like a sharp human expert, not an LLM.
- Check for and remove any placeholder language.

#### Pass 3 — Technical & Factual Verification
- **Verify every command** — does it run on a fresh terminal? Are flags correct?
- **Verify every URL** — does it resolve in 2026? Are paths OS-appropriate (Windows vs cross-platform)?
- **Verify every figure and code block** — are labels, line numbers, and explanations accurate?
- Run any provided code snippets to confirm they produce expected output.
- This is the gate before a chapter is considered “done.”

### File Size Discipline

- **KDP EPUBs must stay under 2–3 MB** (compressed). Amazon deducts $0.15/MB from 70% royalty tiers once exceeding ~3 MB.
- Compress all raster images (JPEG quality 75–80, PNG with optimization). Use SVG whenever possible for diagrams.
- Total EPUB size = sum of all chapter contents + cover image + CSS + nav. Aim ≤3 MB.

### Automated QA Gate (Build Command)

Every build **must**:

1. Run Pandoc to convert `chapters/*.md` → EPUB3 via `pandoc chapters/*.md -o dist/<slug>.epub --epub-cover-image=assets/cover.jpg --css=assets/epub-styles.css --toc --epub-metadata=metadata.yaml`
2. Validate with `epubcheck --json` — **zero errors required** before a book can be marked ready to ship.
3. Capture `epubcheck.json` into `dist/epubcheck.json` for review.
4. (Optional) Build PDF via Typst or WeasyPrint.

**Fail fast**: If epubcheck reports errors, halt the build and print errors clearly so they can be auto-fixed.

### EU Accessibility Compliance

Required for EU sales under the European Accessibility Act. The EPUB must include:

- **Semantic headings**: Use proper H1–H3 hierarchy (no skipped levels). `outline.md` and all `chapters/*.md` must use `#` for chapter titles and `##`/`###` for sections.
- **Image alt text**: Every `<img>` in the markdown must have accessible alt text; or annotate via YAML metadata. Use the `alt` attribute in markdown image syntax `![alt text](url)`.
- **schema.org accessibility metadata**: Include in `metadata.yaml`:

```yaml
accessibility:
  type: "http://schema.org/Book"
  accessibilityHazard: ["http://schema.org/NoHazard"]
  accessibilitySummary: "Structured markdown with semantic headings, alt text on images, and accessible code blocks."
  accessMode: ["reading", "visual"]
  accessModeSufficient: ["reading+visual"]
```

### Platform Guardrails (India-to-Global Publishing)

| Platform | AI Disclosure | Format/Week Cap | Other Rules |
|---|---|---|---|
| **Amazon KDP** | Must disclose AI-generated content in metadata/description. 2-title/format/week cap enforced. | Max 2 titles per format per week. KDP Select 90-day windows optional. | INR bank deposit payout; file W-8BEN to cut US tax 30%→15%. Do **not** enable Expanded Distribution if using IngramSpark directly. |
| **Apple Books** | Accepts EPUB & PDF; bans gibberish or repetitive AI text. Must include AI credit if predominantly AI-written. | No explicit cap but strict EPUBCheck validation. | EPUB 3 only. Fixed layout EPF for children's/picture books. |
| **Google Play Books** | “AI Generated by” credit required if AI-written (even if edited). | No cap; permafree downloads count toward chart ranking. | Via PublishDrive ($9.99/mo) for reliable upload; direct account approval is slow. |
| **Payhip** | Must mark as AI-generated in product description (plain text only). | No cap. | Description: plain text only, 50–4,000 chars. No HTML, no links, no prices. |
| **Topmate** | Strict EPUBCheck validation. Must include “AI Generated by” credit. | No cap. | Best free India starter for exam notes, roadmaps, career kits, and AI playbooks. |

**Platforms to Avoid Starting On (Dec 2026):**

- **Lemon Squeezy** — closed to new sign-ups Nov 16, 2026; shuts down March 31, 2027 (use Payhip or Dodo Payments instead).
- **Etsy India** — requires GSTIN, blocks domestic Indian buyers, bans AI-generated how-to guides and prompt bundles.

### Build Process Reference

The build script `scripts/build-book.ps1` (Windows PowerShell) automates:

1. **Pandoc EPUB3**: `chapters/*.md` → `dist/<slug>.epub` with cover, CSS, TOC, metadata.
2. **PDF**: Attempt Typst compile (`typst compile <book-slug>.md`) first; fall back to WeasyPrint (pandoc HTML → weasyprint) if Typst unavailable.
3. **EPUBCheck**: Run `epubcheck --json dist/<slug>.epub` → `dist/epubcheck.json`; fail on any errors.
4. **Print size summary**: Show EPUB file size (compressed) and cover dimensions.

If any CLI dependency (pandoc, typst, weasyprint, epubcheck) is missing, the script prints a clear message with the exact install command and skips that step (the gate is flagged but the build can proceed with a warning).

### First-Book Kickoff Checklist

1. **Audit imported repos**: Read `STARRED_REPOS.md` and map each repo to pipeline stage (1–4). Flag any missing local CLI dependencies (pandoc, typst, epubcheck, etc.).
2. **Lock one narrow topic**: Define target reader, single urgent problem, 8–10 chapter outline, and 1 downloadable bonus asset (starter repo, checklist, or template).
3. **Build cited briefs**: Run Firecrawl or Crawl4AI into `research/` and verify all 2026 facts before writing Chapter 1.
4. **Draft & build continuously**: Write chapters in `chapters/`, compile via Pandoc (EPUB3) and Typst/WeasyPrint (PDF), and pass epubcheck --json with 0 errors.
5. **Package for upload**: Generate 2560×1600 px cover art at 300 DPI, store blurb, 7 KDP backend keywords, and category picks; then upload manually to chosen platform.

---

*Last updated: December 2026 — aligned with Amazon KDP title creation limits (2 titles/format/week cap) and updated platform AI-disclosure rules.*